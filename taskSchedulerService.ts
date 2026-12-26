import type {
  BackendResponse,
  PersistentTimerInput,
  RegisteredWindowsTask,
  ShutdownScheduleInput,
  WakeScheduleInput,
  WeeklyRuleInput,
} from '../types/windows';
import {
  encodePowerShellScript,
  runAllowedWindowsCommand,
} from './commandRunner';
import {
  sanitizeTaskId,
  sanitizeTextLabel,
  validateShutdownSchedule,
  validateTimeHHMM,
  validateWakeSchedule,
} from './validation';

const TASK_FOLDER = '\\SmartPowerManager\\';
const SHUTDOWN_PREFIX = 'SPM_Shutdown_';
const WAKE_PREFIX = 'SPM_Wake_';
const WEEKLY_PREFIX = 'SPM_Weekly_';
const TIMER_TASK_NAME = 'SPM_ActiveTimer';
const TIMER_REMINDER_NAME = 'SPM_ActiveTimer_Reminder';

function nowIso(): string {
  return new Date().toISOString();
}

function escapePsSingleQuoted(value: string): string {
  return value.replace(/'/g, "''");
}

function buildActionScriptForPs(action: ShutdownScheduleInput['action'], forceClose: boolean): {
  execute: string;
  arguments: string;
} {
  if (action === 'shutdown') {
    return {
      execute: 'shutdown.exe',
      arguments: forceClose
        ? '/s /t 30 /f /c "SMART POWER MANAGER: Jadwal shutdown."'
        : '/s /t 30 /c "SMART POWER MANAGER: Jadwal shutdown."',
    };
  }
  if (action === 'restart') {
    return {
      execute: 'shutdown.exe',
      arguments: forceClose
        ? '/r /t 30 /f /c "SMART POWER MANAGER: Jadwal restart."'
        : '/r /t 30 /c "SMART POWER MANAGER: Jadwal restart."',
    };
  }
  if (action === 'hibernate') {
    return {
      execute: 'shutdown.exe',
      arguments: '/h',
    };
  }
  // Sleep
  const suspendScript = `Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.Application]::SetSuspendState('Suspend', $false, $false) | Out-Null`;
  return {
    execute: 'powershell.exe',
    arguments: `-NoProfile -NonInteractive -WindowStyle Hidden -EncodedCommand ${encodePowerShellScript(suspendScript)}`,
  };
}

function buildTriggerPs(
  frequency: ShutdownScheduleInput['frequency'],
  timeHHMM: string,
  targetDate?: string
): string {
  if (frequency === 'daily') {
    return `New-ScheduledTaskTrigger -Daily -At '${timeHHMM}'`;
  }
  if (frequency === 'weekdays') {
    return `New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday,Tuesday,Wednesday,Thursday,Friday -At '${timeHHMM}'`;
  }
  if (frequency === 'weekends') {
    return `New-ScheduledTaskTrigger -Weekly -DaysOfWeek Saturday,Sunday -At '${timeHHMM}'`;
  }
  const datePart = targetDate ?? new Date().toISOString().slice(0, 10);
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm] = timeHHMM.split(':').map(Number);
  return `New-ScheduledTaskTrigger -Once -At (Get-Date -Year ${y} -Month ${m} -Day ${d} -Hour ${hh} -Minute ${mm} -Second 0)`;
}

function taskFullName(shortName: string): string {
  return `${TASK_FOLDER}${shortName}`;
}

/**
 * Menghapus tugas Windows jika sudah ada (mencegah tugas ganda).
 */
async function unregisterTaskIfExists(shortName: string): Promise<void> {
  const safeName = escapePsSingleQuoted(shortName);
  const script = `
$ErrorActionPreference = 'SilentlyContinue'
Unregister-ScheduledTask -TaskPath '${TASK_FOLDER}' -TaskName '${safeName}' -Confirm:$false | Out-Null
`.trim();
  await runAllowedWindowsCommand('powershell.exe', [
    '-NoProfile',
    '-NonInteractive',
    '-WindowStyle',
    'Hidden',
    '-EncodedCommand',
    encodePowerShellScript(script),
  ]);
}

export async function syncShutdownScheduleTask(
  raw: unknown
): Promise<BackendResponse> {
  let schedule: ShutdownScheduleInput;
  try {
    schedule = validateShutdownSchedule(raw);
  } catch (err) {
    return {
      ok: false,
      mode: 'electron',
      message: err instanceof Error ? err.message : 'Jadwal mati tidak valid.',
      commandPreview: '-',
      timestamp: nowIso(),
    };
  }

  const shortName = `${SHUTDOWN_PREFIX}${schedule.id}`;

  // Jika jadwal dinonaktifkan, pastikan tidak ada tugas duplikat/aktif tersisa
  if (!schedule.enabled) {
    await unregisterTaskIfExists(shortName);
    return {
      ok: true,
      mode: 'electron',
      message: `Tugas Windows "${shortName}" dinonaktifkan/dihapus dari Task Scheduler.`,
      commandPreview: `Unregister-ScheduledTask -TaskPath "${TASK_FOLDER}" -TaskName "${shortName}"`,
      timestamp: nowIso(),
    };
  }

  const act = buildActionScriptForPs(schedule.action, schedule.forceClose);
  const triggerExpr = buildTriggerPs(schedule.frequency, schedule.time, schedule.targetDate);
  const desc = escapePsSingleQuoted(`SMART POWER MANAGER: ${schedule.label}`);

  // Menggunakan -Force agar menimpa tugas dengan nama sama dan mencegah duplikasi.
  const registerScript = `
$ErrorActionPreference = 'Stop'
$action = New-ScheduledTaskAction -Execute '${escapePsSingleQuoted(act.execute)}' -Argument '${escapePsSingleQuoted(act.arguments)}'
$trigger = ${triggerExpr}
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 5)
Register-ScheduledTask -TaskPath '${TASK_FOLDER}' -TaskName '${escapePsSingleQuoted(shortName)}' -Action $action -Trigger $trigger -Settings $settings -Description '${desc}' -Force | Out-Null
Write-Output 'OK'
`.trim();

  const res = await runAllowedWindowsCommand('powershell.exe', [
    '-NoProfile',
    '-NonInteractive',
    '-WindowStyle',
    'Hidden',
    '-EncodedCommand',
    encodePowerShellScript(registerScript),
  ]);

  return {
    ok: res.ok,
    mode: 'electron',
    message: res.ok
      ? `Jadwal "${schedule.label}" (${schedule.time}) terdaftar di Windows Task Scheduler.`
      : `Gagal mendaftarkan jadwal di Task Scheduler: ${res.errorMessage}`,
    commandPreview: `Register-ScheduledTask -TaskPath "${TASK_FOLDER}" -TaskName "${shortName}" (${act.execute} ${act.arguments})`,
    exitCode: res.exitCode,
    stdout: res.stdout,
    stderr: res.stderr,
    timestamp: nowIso(),
  };
}

export async function syncWakeScheduleTask(raw: unknown): Promise<BackendResponse> {
  let schedule: WakeScheduleInput;
  try {
    schedule = validateWakeSchedule(raw);
  } catch (err) {
    return {
      ok: false,
      mode: 'electron',
      message: err instanceof Error ? err.message : 'Jadwal bangun tidak valid.',
      commandPreview: '-',
      timestamp: nowIso(),
    };
  }

  const shortName = `${WAKE_PREFIX}${schedule.id}`;

  if (!schedule.enabled || schedule.mode === 'bios_rtc_info') {
    await unregisterTaskIfExists(shortName);
    const noteMsg =
      schedule.mode === 'bios_rtc_info'
        ? 'Mode bangun dari Shutdown total (S5) tidak didukung oleh Windows Task Scheduler dan tidak didaftarkan sebagai Wake Timer.'
        : `Wake Timer "${shortName}" dihapus dari Windows Task Scheduler.`;
    return {
      ok: true,
      mode: 'electron',
      message: noteMsg,
      commandPreview: `Unregister-ScheduledTask -TaskPath "${TASK_FOLDER}" -TaskName "${shortName}"`,
      timestamp: nowIso(),
    };
  }

  const triggerExpr = buildTriggerPs(schedule.frequency, schedule.time);
  const batteryFlag = schedule.requireAcPower
    ? '-DisallowStartIfOnBatteries'
    : '-AllowStartIfOnBatteries';
  const desc = escapePsSingleQuoted(
    `SMART POWER MANAGER Wake Timer (Sleep/Hibernate): ${schedule.label}`
  );

  // Tugas ringan hanya membangunkan Windows (tanpa membuka jendela berat)
  const registerScript = `
$ErrorActionPreference = 'Stop'
$action = New-ScheduledTaskAction -Execute 'cmd.exe' -Argument '/c exit 0'
$trigger = ${triggerExpr}
$settings = New-ScheduledTaskSettingsSet -WakeToRun ${batteryFlag} -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 2)
Register-ScheduledTask -TaskPath '${TASK_FOLDER}' -TaskName '${escapePsSingleQuoted(shortName)}' -Action $action -Trigger $trigger -Settings $settings -Description '${desc}' -Force | Out-Null
Write-Output 'OK'
`.trim();

  const res = await runAllowedWindowsCommand('powershell.exe', [
    '-NoProfile',
    '-NonInteractive',
    '-WindowStyle',
    'Hidden',
    '-EncodedCommand',
    encodePowerShellScript(registerScript),
  ]);

  return {
    ok: res.ok,
    mode: 'electron',
    message: res.ok
      ? `Wake Timer "${schedule.label}" (${schedule.time}) terdaftar dengan opsi WakeToRun (berlaku dari Sleep bila didukung Windows/BIOS).`
      : `Gagal mendaftarkan Wake Timer: ${res.errorMessage}`,
    commandPreview: `Register-ScheduledTask -TaskPath "${TASK_FOLDER}" -TaskName "${shortName}" -WakeToRun ${batteryFlag}`,
    exitCode: res.exitCode,
    stdout: res.stdout,
    stderr: res.stderr,
    timestamp: nowIso(),
  };
}

export async function syncWeeklyRulesToWindows(
  rawRules: unknown,
  forceClose: boolean
): Promise<BackendResponse> {
  if (!Array.isArray(rawRules) || rawRules.length !== 7) {
    return {
      ok: false,
      mode: 'electron',
      message: 'Jadwal mingguan harus berisi 7 hari.',
      commandPreview: '-',
      timestamp: nowIso(),
    };
  }

  const dayMap: Record<number, string> = {
    0: 'Sunday',
    1: 'Monday',
    2: 'Tuesday',
    3: 'Wednesday',
    4: 'Thursday',
    5: 'Friday',
    6: 'Saturday',
  };

  let created = 0;
  let errors: string[] = [];

  for (const item of rawRules as WeeklyRuleInput[]) {
    const dayIdx = Number(item.jsDayIndex);
    const psDay = dayMap[dayIdx];
    if (!psDay) continue;

    const sdTaskName = `${WEEKLY_PREFIX}Off_${psDay}`;
    const wkTaskName = `${WEEKLY_PREFIX}Wake_${psDay}`;

    try {
      if (item.shutdownEnabled) {
        const sdTime = validateTimeHHMM(item.shutdownTime);
        const act = buildActionScriptForPs(item.shutdownAction, forceClose);
        const script = `
$ErrorActionPreference = 'Stop'
$action = New-ScheduledTaskAction -Execute '${escapePsSingleQuoted(act.execute)}' -Argument '${escapePsSingleQuoted(act.arguments)}'
$trigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek ${psDay} -At '${sdTime}'
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable
Register-ScheduledTask -TaskPath '${TASK_FOLDER}' -TaskName '${sdTaskName}' -Action $action -Trigger $trigger -Settings $settings -Description 'SMART POWER MANAGER Mingguan (${psDay})' -Force | Out-Null
`.trim();
        const r = await runAllowedWindowsCommand('powershell.exe', [
          '-NoProfile',
          '-NonInteractive',
          '-WindowStyle',
          'Hidden',
          '-EncodedCommand',
          encodePowerShellScript(script),
        ]);
        if (r.ok) created += 1;
        else errors.push(`${psDay} mati: ${r.errorMessage}`);
      } else {
        await unregisterTaskIfExists(sdTaskName);
      }

      if (item.wakeEnabled) {
        const wkTime = validateTimeHHMM(item.wakeTime);
        const script = `
$ErrorActionPreference = 'Stop'
$action = New-ScheduledTaskAction -Execute 'cmd.exe' -Argument '/c exit 0'
$trigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek ${psDay} -At '${wkTime}'
$settings = New-ScheduledTaskSettingsSet -WakeToRun -DisallowStartIfOnBatteries -DontStopIfGoingOnBatteries
Register-ScheduledTask -TaskPath '${TASK_FOLDER}' -TaskName '${wkTaskName}' -Action $action -Trigger $trigger -Settings $settings -Description 'SMART POWER MANAGER Wake Mingguan (${psDay})' -Force | Out-Null
`.trim();
        const r = await runAllowedWindowsCommand('powershell.exe', [
          '-NoProfile',
          '-NonInteractive',
          '-WindowStyle',
          'Hidden',
          '-EncodedCommand',
          encodePowerShellScript(script),
        ]);
        if (r.ok) created += 1;
        else errors.push(`${psDay} bangun: ${r.errorMessage}`);
      } else {
        await unregisterTaskIfExists(wkTaskName);
      }
    } catch (err) {
      errors.push(`${psDay}: ${err instanceof Error ? err.message : 'Error tidak dikenal'}`);
    }
  }

  return {
    ok: errors.length === 0,
    mode: 'electron',
    message:
      errors.length === 0
        ? `Jadwal mingguan disinkronkan (${created} tugas aktif di Windows Task Scheduler, tanpa duplikat).`
        : `Sebagian jadwal gagal disinkronkan: ${errors.join('; ')}`,
    commandPreview: `Register-ScheduledTask -TaskPath "${TASK_FOLDER}" (${WEEKLY_PREFIX}*)`,
    timestamp: nowIso(),
  };
}

export async function removeWindowsScheduleTask(
  kind: 'shutdown' | 'wake' | 'timer',
  id?: string
): Promise<BackendResponse> {
  try {
    let shortName = TIMER_TASK_NAME;
    if (kind === 'shutdown') {
      shortName = `${SHUTDOWN_PREFIX}${sanitizeTaskId(id)}`;
    } else if (kind === 'wake') {
      shortName = `${WAKE_PREFIX}${sanitizeTaskId(id)}`;
    }

    await unregisterTaskIfExists(shortName);
    if (kind === 'timer') {
      await unregisterTaskIfExists(TIMER_REMINDER_NAME);
    }

    return {
      ok: true,
      mode: 'electron',
      message: `Tugas Windows "${taskFullName(shortName)}" dihapus.`,
      commandPreview: `Unregister-ScheduledTask -TaskPath "${TASK_FOLDER}" -TaskName "${shortName}"`,
      timestamp: nowIso(),
    };
  } catch (err) {
    return {
      ok: false,
      mode: 'electron',
      message: err instanceof Error ? err.message : 'ID tugas tidak valid.',
      commandPreview: '-',
      timestamp: nowIso(),
    };
  }
}

/**
 * Mendaftarkan timer satu kali ke Windows Task Scheduler agar tetap berjalan
 * walaupun aplikasi Electron ditutup atau laptop di-restart.
 */
export async function registerPersistentTimerTask(
  timer: PersistentTimerInput
): Promise<BackendResponse> {
  const target = new Date(timer.targetIso);
  if (Number.isNaN(target.getTime()) || target.getTime() <= Date.now() + 5_000) {
    return {
      ok: false,
      mode: 'electron',
      message: 'Waktu target timer harus minimal 5 detik dari sekarang.',
      commandPreview: '-',
      timestamp: nowIso(),
    };
  }

  const act = buildActionScriptForPs(timer.action, timer.forceClose);
  const safeLabel = escapePsSingleQuoted(sanitizeTextLabel(timer.label, 60, 'Timer Daya'));

  const y = target.getFullYear();
  const m = target.getMonth() + 1;
  const d = target.getDate();
  const hh = target.getHours();
  const mm = target.getMinutes();
  const ss = target.getSeconds();

  const reminderMs = Math.max(60, timer.warningMinutesBefore * 60) * 1000;
  const reminderTime = new Date(target.getTime() - reminderMs);
  const shouldScheduleReminder = reminderTime.getTime() > Date.now() + 5_000;

  let reminderBlock = '';
  if (shouldScheduleReminder) {
    const ry = reminderTime.getFullYear();
    const rm = reminderTime.getMonth() + 1;
    const rd = reminderTime.getDate();
    const rh = reminderTime.getHours();
    const rmin = reminderTime.getMinutes();
    const rsec = reminderTime.getSeconds();
    const msgScript = `Add-Type -AssemblyName PresentationFramework; [System.Windows.MessageBox]::Show('SMART POWER MANAGER: ${safeLabel} akan dijalankan dalam ${timer.warningMinutesBefore} menit. Simpan dokumen Anda sekarang.','Peringatan Daya','OK','Warning') | Out-Null`;
    reminderBlock = `
$remAction = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument '-NoProfile -NonInteractive -WindowStyle Hidden -EncodedCommand ${encodePowerShellScript(msgScript)}'
$remTrigger = New-ScheduledTaskTrigger -Once -At (Get-Date -Year ${ry} -Month ${rm} -Day ${rd} -Hour ${rh} -Minute ${rmin} -Second ${rsec})
$remSettings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -DeleteExpiredTaskAfter (New-TimeSpan -Hours 1)
Register-ScheduledTask -TaskPath '${TASK_FOLDER}' -TaskName '${TIMER_REMINDER_NAME}' -Action $remAction -Trigger $remTrigger -Settings $remSettings -Description 'SMART POWER MANAGER Reminder' -Force | Out-Null
`.trim();
  }

  const registerScript = `
$ErrorActionPreference = 'Stop'
$action = New-ScheduledTaskAction -Execute '${escapePsSingleQuoted(act.execute)}' -Argument '${escapePsSingleQuoted(act.arguments)}'
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date -Year ${y} -Month ${m} -Day ${d} -Hour ${hh} -Minute ${mm} -Second ${ss})
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -DeleteExpiredTaskAfter (New-TimeSpan -Hours 1)
Register-ScheduledTask -TaskPath '${TASK_FOLDER}' -TaskName '${TIMER_TASK_NAME}' -Action $action -Trigger $trigger -Settings $settings -Description 'SMART POWER MANAGER Timer: ${safeLabel}' -Force | Out-Null
${reminderBlock}
Write-Output 'OK'
`.trim();

  const res = await runAllowedWindowsCommand('powershell.exe', [
    '-NoProfile',
    '-NonInteractive',
    '-WindowStyle',
    'Hidden',
    '-EncodedCommand',
    encodePowerShellScript(registerScript),
  ]);

  return {
    ok: res.ok,
    mode: 'electron',
    message: res.ok
      ? `Timer "${timer.label}" terdaftar di Windows Task Scheduler dan tetap aktif walau aplikasi ditutup atau Windows direstart.`
      : `Gagal mendaftarkan timer di Windows Task Scheduler: ${res.errorMessage}`,
    commandPreview: `Register-ScheduledTask -TaskPath "${TASK_FOLDER}" -TaskName "${TIMER_TASK_NAME}"`,
    exitCode: res.exitCode,
    stdout: res.stdout,
    stderr: res.stderr,
    timestamp: nowIso(),
  };
}

export async function listRegisteredWindowsTasks(): Promise<
  BackendResponse<RegisteredWindowsTask[]>
> {
  const queryScript = `
$ErrorActionPreference = 'SilentlyContinue'
$tasks = Get-ScheduledTask -TaskPath '${TASK_FOLDER}' | ForEach-Object {
  $info = Get-ScheduledTaskInfo -TaskPath '${TASK_FOLDER}' -TaskName $_.TaskName
  [PSCustomObject]@{
    TaskName = $_.TaskName
    State = [string]$_.State
    NextRunTime = if ($info.NextRunTime) { $info.NextRunTime.ToString('o') } else { '' }
    Execute = ($_.Actions | Select-Object -First 1).Execute
    Arguments = ($_.Actions | Select-Object -First 1).Arguments
  }
}
if ($tasks) {
  @($tasks) | ConvertTo-Json -Compress
} else {
  '[]'
}
`.trim();

  const res = await runAllowedWindowsCommand('powershell.exe', [
    '-NoProfile',
    '-NonInteractive',
    '-WindowStyle',
    'Hidden',
    '-EncodedCommand',
    encodePowerShellScript(queryScript),
  ]);

  if (!res.ok) {
    return {
      ok: false,
      mode: 'electron',
      message: `Gagal memeriksa daftar tugas Windows: ${res.errorMessage}`,
      commandPreview: `Get-ScheduledTask -TaskPath "${TASK_FOLDER}"`,
      data: [],
      timestamp: nowIso(),
    };
  }

  let parsed: Array<{
    TaskName?: string;
    State?: string;
    NextRunTime?: string;
    Execute?: string;
    Arguments?: string;
  }> = [];

  try {
    const raw = JSON.parse(res.stdout || '[]');
    parsed = Array.isArray(raw) ? raw : [raw];
  } catch {
    parsed = [];
  }

  const tasks: RegisteredWindowsTask[] = parsed.map((t) => {
    const name = String(t.TaskName ?? '');
    let category: RegisteredWindowsTask['category'] = 'unknown';
    if (name.startsWith(SHUTDOWN_PREFIX) || name.includes('_Off_')) category = 'shutdown';
    else if (name.startsWith(WAKE_PREFIX) || name.includes('_Wake_')) category = 'wake';
    else if (name === TIMER_TASK_NAME) category = 'timer';
    else if (name === TIMER_REMINDER_NAME) category = 'reminder';

    return {
      taskName: name,
      nextRunTime: t.NextRunTime || '',
      status: t.State || 'Ready',
      taskToRun: [t.Execute, t.Arguments].filter(Boolean).join(' '),
      scheduleType: category === 'timer' || category === 'reminder' ? 'Sekali' : 'Terjadwal',
      category,
    };
  });

  return {
    ok: true,
    mode: 'electron',
    message: `Ditemukan ${tasks.length} tugas SMART POWER MANAGER terdaftar di Windows Task Scheduler.`,
    commandPreview: `Get-ScheduledTask -TaskPath "${TASK_FOLDER}"`,
    data: tasks,
    timestamp: nowIso(),
  };
}
