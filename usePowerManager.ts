import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createDefaultState, POWER_ACTION_META } from '../config/laptop';
import {
  buildPowerCommandPreview,
  playLightWarningTone,
  powerBridgeService,
} from '../services/powerBridge';
import {
  clearPowerState,
  loadPowerState,
  parseAndValidateBackupJson,
  savePowerState,
} from '../services/storage';
import type {
  ActiveTimer,
  ActivityCategory,
  ActivityLog,
  ActivityStatus,
  DayKey,
  PowerActionType,
  PowerManagerState,
  PowerSettings,
  RegisteredWindowsTask,
  ShutdownSchedule,
  WakeDiagnosticsReport,
  WakeSchedule,
  WeeklyRule,
} from '../types/power';
import { findNextShutdownEvent, findNextWakeEvent } from '../utils/time';

export interface ToastNotice {
  id: string;
  title: string;
  message: string;
  tone: 'success' | 'warning' | 'info' | 'danger';
  commandPreview?: string;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function usePowerManager() {
  const [state, setState] = useState<PowerManagerState>(() => loadPowerState());
  const [now, setNow] = useState<Date>(() => new Date());
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const [registeredTasks, setRegisteredTasks] = useState<RegisteredWindowsTask[]>([]);
  const [wakeDiagnostics, setWakeDiagnostics] = useState<WakeDiagnosticsReport | null>(null);
  const [loginItemEnabled, setLoginItemEnabled] = useState<boolean>(false);
  const [isLoadingTasks, setIsLoadingTasks] = useState<boolean>(false);
  const [isRunningDiagnostics, setIsRunningDiagnostics] = useState<boolean>(false);
  const [hydratedFromElectron, setHydratedFromElectron] = useState<boolean>(false);

  const [preShutdownWarning, setPreShutdownWarning] = useState<{
    action: PowerActionType;
    remainingSeconds: number;
    label: string;
  } | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);
  const isElectron = powerBridgeService.isElectronRuntime();

  const showToast = useCallback((notice: Omit<ToastNotice, 'id'>) => {
    setToast({ ...notice, id: makeId('toast') });
    if (toastTimeoutRef.current) {
      window.clearTimeout(toastTimeoutRef.current);
    }
    toastTimeoutRef.current = window.setTimeout(() => {
      setToast(null);
    }, 5600);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimeoutRef.current) {
      window.clearTimeout(toastTimeoutRef.current);
    }
    setToast(null);
  }, []);

  const pushLog = useCallback(
    (
      category: ActivityCategory,
      title: string,
      detail: string,
      status: ActivityStatus,
      commandPreview?: string
    ) => {
      const entry: ActivityLog = {
        id: makeId('log'),
        timestamp: new Date().toISOString(),
        category,
        title,
        detail,
        status,
        commandPreview,
      };
      setState((prev) => ({
        ...prev,
        activityLogs: [entry, ...prev.activityLogs].slice(0, 150),
      }));
    },
    []
  );

  // Hidrasi konfigurasi dari file JSON userData saat berjalan sebagai aplikasi desktop Electron
  useEffect(() => {
    if (!isElectron) return;
    let active = true;

    (async () => {
      const [persisted, openAtLogin, taskRes] = await Promise.all([
        powerBridgeService.loadPersistentConfig(),
        powerBridgeService.getLoginItem(),
        powerBridgeService.listRegisteredTasks(),
      ]);

      if (!active) return;

      if (persisted) {
        let activeTimer = persisted.activeTimer ?? null;
        if (activeTimer && activeTimer.targetIso && !activeTimer.paused) {
          const remaining = Math.floor(
            (new Date(activeTimer.targetIso).getTime() - Date.now()) / 1000
          );
          activeTimer = remaining > 0 ? { ...activeTimer, remainingSeconds: remaining } : null;
        }
        setState({
          shutdownSchedules: persisted.shutdownSchedules,
          wakeSchedules: persisted.wakeSchedules,
          weeklyRules: persisted.weeklyRules,
          activeTimer,
          activityLogs: persisted.activityLogs,
          settings: persisted.settings,
        });
      }

      setLoginItemEnabled(openAtLogin);
      if (taskRes.ok && taskRes.data) {
        setRegisteredTasks(taskRes.data);
      }
      setHydratedFromElectron(true);
    })();

    return () => {
      active = false;
    };
  }, [isElectron]);

  // Simpan state secara lokal (localStorage selalu, ditambah file JSON atomik jika di Electron)
  useEffect(() => {
    savePowerState(state);
    if (isElectron && hydratedFromElectron) {
      void powerBridgeService.savePersistentConfig(state);
    }
  }, [state, isElectron, hydratedFromElectron]);

  // Jam real-time & hitung mundur timer aktif (berbasis targetIso agar akurat saat app sempat ditutup)
  useEffect(() => {
    const interval = window.setInterval(() => {
      const currentNow = new Date();
      setNow(currentNow);
      setState((prev) => {
        if (!prev.activeTimer || prev.activeTimer.paused) return prev;
        const targetMs = new Date(prev.activeTimer.targetIso).getTime();
        const nextRemaining = Math.max(
          0,
          Math.floor((targetMs - currentNow.getTime()) / 1000)
        );
        const warningThreshold = Math.max(60, prev.settings.warningMinutesBefore * 60);

        if (nextRemaining <= 0) {
          const finishedTimer = prev.activeTimer;
          const actionLabel = POWER_ACTION_META[finishedTimer.action].label;
          const cmd = buildPowerCommandPreview(finishedTimer.action, {
            delaySeconds: 0,
            force: prev.settings.forceCloseApps,
          });
          const finishLog: ActivityLog = {
            id: makeId('log'),
            timestamp: new Date().toISOString(),
            category: 'timer',
            title: isElectron
              ? `Timer selesai — Tugas Windows ${actionLabel} terpicu`
              : `Timer selesai — Simulasi ${actionLabel}`,
            detail: isElectron
              ? `Timer "${finishedTimer.label}" telah mencapai waktu target di Windows Task Scheduler.`
              : `Timer "${finishedTimer.label}" telah mencapai 00:00:00 dalam mode DEMO. Perangkat asli tidak dimatikan.`,
            status: isElectron ? 'aktif' : 'simulasi',
            commandPreview: cmd,
          };

          window.setTimeout(() => {
            setPreShutdownWarning(null);
            showToast({
              title: isElectron
                ? `Timer ${actionLabel} selesai`
                : `Simulasi ${actionLabel} tercapai`,
              message: isElectron
                ? `Tugas "${finishedTimer.label}" telah mencapai jadwal eksekusi Windows.`
                : `Timer "${finishedTimer.label}" selesai (Mode DEMO — aman di browser).`,
              tone: 'warning',
              commandPreview: cmd,
            });
            if (prev.settings.soundAlertEnabled) {
              playLightWarningTone();
            }
          }, 0);

          return {
            ...prev,
            activeTimer: null,
            activityLogs: [finishLog, ...prev.activityLogs].slice(0, 150),
          };
        }

        let triggered = prev.activeTimer.warningTriggered;
        if (!triggered && nextRemaining <= warningThreshold) {
          triggered = true;
          const snapshot = prev.activeTimer;
          const soundOn = prev.settings.soundAlertEnabled;
          const notifOn = prev.settings.browserNotificationEnabled || isElectron;

          window.setTimeout(() => {
            setPreShutdownWarning({
              action: snapshot.action,
              remainingSeconds: nextRemaining,
              label: snapshot.label,
            });
            if (soundOn) playLightWarningTone();
            if (notifOn) {
              void powerBridgeService.notifyDesktop(
                isElectron ? 'SMART POWER MANAGER' : 'SMART POWER MANAGER (DEMO)',
                `${POWER_ACTION_META[snapshot.action].label} dijadwalkan dalam ${Math.ceil(
                  nextRemaining / 60
                )} menit. Simpan pekerjaan Anda.`
              );
            }
          }, 0);
        } else if (triggered) {
          const snapshot = prev.activeTimer;
          window.setTimeout(() => {
            setPreShutdownWarning({
              action: snapshot.action,
              remainingSeconds: nextRemaining,
              label: snapshot.label,
            });
          }, 0);
        }

        return {
          ...prev,
          activeTimer: {
            ...prev.activeTimer,
            remainingSeconds: nextRemaining,
            warningTriggered: triggered,
          },
        };
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [showToast, isElectron]);

  const refreshRegisteredTasks = useCallback(async () => {
    setIsLoadingTasks(true);
    const res = await powerBridgeService.listRegisteredTasks();
    setIsLoadingTasks(false);
    if (res.data) {
      setRegisteredTasks(res.data);
    }
    showToast({
      title: res.ok ? 'Pemeriksaan tugas selesai' : 'Gagal memeriksa tugas',
      message: res.message,
      tone: res.ok ? 'info' : 'danger',
      commandPreview: res.commandPreview,
    });
    return res;
  }, [showToast]);

  const executeQuickPower = useCallback(
    async (action: PowerActionType) => {
      const result = await powerBridgeService.executePowerAction(action, {
        delaySeconds: action === 'shutdown' || action === 'restart' ? 30 : 0,
        force: state.settings.forceCloseApps, // default false (aman untuk dokumen)
        comment: 'SMART POWER MANAGER',
      });
      const label = POWER_ACTION_META[action].label;
      pushLog(
        'aksi-cepat',
        result.mode === 'electron'
          ? `Aksi daya: ${label} (${result.ok ? 'Berhasil' : 'Gagal'})`
          : `Simulasi aksi cepat: ${label}`,
        result.message,
        result.ok ? (result.mode === 'electron' ? 'aktif' : 'simulasi') : 'peringatan',
        result.commandPreview
      );
      showToast({
        title:
          result.mode === 'electron'
            ? result.ok
              ? `Perintah ${label} dikirim`
              : `Gagal menjalankan ${label}`
            : `Perintah ${label} (Mode DEMO)`,
        message: result.message,
        tone: !result.ok
          ? 'danger'
          : action === 'shutdown'
            ? 'danger'
            : action === 'restart'
              ? 'warning'
              : 'success',
        commandPreview: result.commandPreview,
      });
    },
    [pushLog, showToast, state.settings.forceCloseApps]
  );

  const startTimer = useCallback(
    async (minutes: number, action: PowerActionType, customLabel?: string) => {
      const safeMinutes = Math.max(1, Math.min(720, Math.round(minutes)));
      const totalSeconds = safeMinutes * 60;
      const started = new Date();
      const target = new Date(started.getTime() + totalSeconds * 1000);
      const actionLabel = POWER_ACTION_META[action].label;
      const label = customLabel?.trim() || `Timer ${actionLabel} ${safeMinutes} menit`;

      const timer: ActiveTimer = {
        id: makeId('tmr'),
        action,
        totalSeconds,
        remainingSeconds: totalSeconds,
        startedAt: started.toISOString(),
        targetIso: target.toISOString(),
        paused: false,
        label,
        warningTriggered: false,
      };

      const res = await powerBridgeService.registerPersistentTimer(
        timer,
        state.settings.warningMinutesBefore,
        state.settings.forceCloseApps
      );

      setPreShutdownWarning(null);
      if (res.ok) {
        setState((prev) => ({ ...prev, activeTimer: timer }));
        if (isElectron) {
          void refreshRegisteredTasks();
        }
      }
      pushLog(
        'timer',
        res.ok
          ? `Timer ${safeMinutes} menit dimulai (${actionLabel})`
          : `Gagal memulai timer ${safeMinutes} menit`,
        res.message,
        res.ok ? 'aktif' : 'peringatan',
        res.commandPreview
      );
      showToast({
        title: res.ok ? `Timer ${safeMinutes} menit aktif` : 'Gagal mendaftarkan timer',
        message: res.message,
        tone: res.ok ? 'success' : 'danger',
        commandPreview: res.commandPreview,
      });
    },
    [
      isElectron,
      pushLog,
      refreshRegisteredTasks,
      showToast,
      state.settings.forceCloseApps,
      state.settings.warningMinutesBefore,
    ]
  );

  const togglePauseTimer = useCallback(async () => {
    const current = state.activeTimer;
    if (!current) return;

    const nextPaused = !current.paused;
    if (isElectron) {
      if (nextPaused) {
        await powerBridgeService.cancelPersistentTimer();
      } else {
        const nextTarget = new Date(Date.now() + current.remainingSeconds * 1000);
        const resumedTimer: ActiveTimer = {
          ...current,
          paused: false,
          targetIso: nextTarget.toISOString(),
        };
        const res = await powerBridgeService.registerPersistentTimer(
          resumedTimer,
          state.settings.warningMinutesBefore,
          state.settings.forceCloseApps
        );
        if (!res.ok) {
          showToast({
            title: 'Gagal melanjutkan timer',
            message: res.message,
            tone: 'danger',
          });
          return;
        }
        setState((prev) => ({ ...prev, activeTimer: resumedTimer }));
        return;
      }
    }

    setState((prev) => {
      if (!prev.activeTimer) return prev;
      if (nextPaused) {
        return {
          ...prev,
          activeTimer: {
            ...prev.activeTimer,
            paused: true,
          },
        };
      }
      return {
        ...prev,
        activeTimer: {
          ...prev.activeTimer,
          paused: false,
          targetIso: new Date(
            Date.now() + prev.activeTimer.remainingSeconds * 1000
          ).toISOString(),
        },
      };
    });
  }, [
    isElectron,
    showToast,
    state.activeTimer,
    state.settings.forceCloseApps,
    state.settings.warningMinutesBefore,
  ]);

  const snoozeTimer = useCallback(
    async (extraMinutes = 5) => {
      const current = state.activeTimer;
      if (!current) return;
      const added = extraMinutes * 60;
      const updatedRemaining = current.remainingSeconds + added;
      const updatedTotal = Math.max(current.totalSeconds, updatedRemaining);
      const updatedTimer: ActiveTimer = {
        ...current,
        remainingSeconds: updatedRemaining,
        totalSeconds: updatedTotal,
        targetIso: new Date(Date.now() + updatedRemaining * 1000).toISOString(),
        warningTriggered: false,
      };

      if (isElectron && !updatedTimer.paused) {
        const res = await powerBridgeService.registerPersistentTimer(
          updatedTimer,
          state.settings.warningMinutesBefore,
          state.settings.forceCloseApps
        );
        if (!res.ok) {
          showToast({
            title: 'Gagal menunda timer',
            message: res.message,
            tone: 'danger',
          });
          return;
        }
      }

      setState((prev) => ({ ...prev, activeTimer: updatedTimer }));
      setPreShutdownWarning(null);
      pushLog(
        'timer',
        `Timer ditunda +${extraMinutes} menit`,
        'Sisa waktu hitung mundur diperpanjang atas permintaan pengguna.',
        'info'
      );
      showToast({
        title: `Ditunda ${extraMinutes} menit`,
        message: 'Peringatan sebelum shutdown disembunyikan sementara.',
        tone: 'info',
      });
    },
    [
      isElectron,
      pushLog,
      showToast,
      state.activeTimer,
      state.settings.forceCloseApps,
      state.settings.warningMinutesBefore,
    ]
  );

  const cancelActiveTimer = useCallback(async () => {
    const result = await powerBridgeService.cancelPersistentTimer();
    setState((prev) => ({ ...prev, activeTimer: null }));
    setPreShutdownWarning(null);
    if (isElectron) {
      void refreshRegisteredTasks();
    }
    pushLog(
      'timer',
      result.ok ? 'Timer & shutdown dibatalkan' : 'Pembatalan timer mengalami kendala',
      result.message,
      result.ok ? 'dibatalkan' : 'peringatan',
      result.commandPreview
    );
    showToast({
      title: result.ok ? 'Timer dibatalkan' : 'Gagal membatalkan',
      message: result.message,
      tone: result.ok ? 'info' : 'danger',
      commandPreview: result.commandPreview,
    });
  }, [isElectron, pushLog, refreshRegisteredTasks, showToast]);

  const triggerDemoPreShutdownWarning = useCallback(() => {
    const action = state.activeTimer?.action ?? state.settings.defaultQuickAction;
    const rem = state.activeTimer ? Math.min(state.activeTimer.remainingSeconds, 120) : 120;
    setPreShutdownWarning({
      action,
      remainingSeconds: rem,
      label: state.activeTimer?.label ?? 'Simulasi Peringatan Shutdown',
    });
    if (state.settings.soundAlertEnabled) {
      playLightWarningTone();
    }
    pushLog(
      'sistem',
      'Uji notifikasi sebelum shutdown',
      'Banner peringatan pra-shutdown ditampilkan.',
      'peringatan'
    );
  }, [
    pushLog,
    state.activeTimer,
    state.settings.defaultQuickAction,
    state.settings.soundAlertEnabled,
  ]);

  const dismissPreShutdownWarning = useCallback(() => {
    setPreShutdownWarning(null);
  }, []);

  // CRUD Jadwal Mati (sinkron ke Task Scheduler di Electron)
  const addShutdownSchedule = useCallback(
    async (payload: Omit<ShutdownSchedule, 'id' | 'createdAt'>) => {
      const created: ShutdownSchedule = {
        ...payload,
        id: makeId('sd'),
        createdAt: new Date().toISOString(),
      };
      const res = await powerBridgeService.syncShutdownSchedule(created);
      setState((prev) => ({
        ...prev,
        shutdownSchedules: [created, ...prev.shutdownSchedules],
      }));
      if (isElectron) {
        void refreshRegisteredTasks();
      }
      pushLog(
        'jadwal-mati',
        `Jadwal baru: ${created.label}`,
        res.message,
        res.ok ? (created.enabled ? 'aktif' : 'info') : 'peringatan',
        res.commandPreview
      );
      showToast({
        title: res.ok ? 'Jadwal mati disimpan' : 'Tersimpan lokal (gagal sinkron Windows)',
        message: res.message,
        tone: res.ok ? 'success' : 'warning',
        commandPreview: res.commandPreview,
      });
    },
    [isElectron, pushLog, refreshRegisteredTasks, showToast]
  );

  const updateShutdownSchedule = useCallback(
    (id: string, patch: Partial<ShutdownSchedule>) => {
      setState((prev) => ({
        ...prev,
        shutdownSchedules: prev.shutdownSchedules.map((s) =>
          s.id === id ? { ...s, ...patch } : s
        ),
      }));
    },
    []
  );

  const toggleShutdownSchedule = useCallback(
    async (id: string) => {
      const target = state.shutdownSchedules.find((s) => s.id === id);
      if (!target) return;
      const updated: ShutdownSchedule = { ...target, enabled: !target.enabled };
      const res = await powerBridgeService.syncShutdownSchedule(updated);
      setState((prev) => ({
        ...prev,
        shutdownSchedules: prev.shutdownSchedules.map((s) =>
          s.id === id ? updated : s
        ),
      }));
      if (isElectron) {
        void refreshRegisteredTasks();
      }
      pushLog(
        'jadwal-mati',
        `${updated.enabled ? 'Diaktifkan' : 'Dinonaktifkan'}: ${target.label}`,
        res.message,
        res.ok ? (updated.enabled ? 'aktif' : 'dibatalkan') : 'peringatan',
        res.commandPreview
      );
    },
    [isElectron, pushLog, refreshRegisteredTasks, state.shutdownSchedules]
  );

  const deleteShutdownSchedule = useCallback(
    async (id: string) => {
      const target = state.shutdownSchedules.find((s) => s.id === id);
      const res = await powerBridgeService.removeScheduledTask('shutdown', id);
      setState((prev) => ({
        ...prev,
        shutdownSchedules: prev.shutdownSchedules.filter((s) => s.id !== id),
      }));
      if (isElectron) {
        void refreshRegisteredTasks();
      }
      if (target) {
        pushLog(
          'jadwal-mati',
          `Jadwal dihapus: ${target.label}`,
          res.message,
          'dibatalkan',
          res.commandPreview
        );
        showToast({
          title: 'Jadwal dihapus',
          message: res.message,
          tone: 'info',
        });
      }
    },
    [isElectron, pushLog, refreshRegisteredTasks, showToast, state.shutdownSchedules]
  );

  // CRUD Jadwal Hidup (Wake Timer)
  const addWakeSchedule = useCallback(
    async (payload: Omit<WakeSchedule, 'id' | 'createdAt'>) => {
      const created: WakeSchedule = {
        ...payload,
        id: makeId('wk'),
        createdAt: new Date().toISOString(),
      };
      const result = await powerBridgeService.registerWakeTimer(created);
      setState((prev) => ({
        ...prev,
        wakeSchedules: [created, ...prev.wakeSchedules],
      }));
      if (isElectron) {
        void refreshRegisteredTasks();
      }
      pushLog(
        'jadwal-hidup',
        `Jadwal bangun: ${created.label}`,
        result.message,
        result.ok ? (created.enabled ? 'aktif' : 'info') : 'peringatan',
        result.commandPreview
      );
      showToast({
        title: result.ok ? 'Jadwal bangun disimpan' : 'Gagal mendaftarkan Wake Timer',
        message: result.message,
        tone: result.ok ? 'success' : 'warning',
        commandPreview: result.commandPreview,
      });
    },
    [isElectron, pushLog, refreshRegisteredTasks, showToast]
  );

  const toggleWakeSchedule = useCallback(
    async (id: string) => {
      const target = state.wakeSchedules.find((w) => w.id === id);
      if (!target) return;
      const updated: WakeSchedule = { ...target, enabled: !target.enabled };
      const res = await powerBridgeService.registerWakeTimer(updated);
      setState((prev) => ({
        ...prev,
        wakeSchedules: prev.wakeSchedules.map((w) =>
          w.id === id ? updated : w
        ),
      }));
      if (isElectron) {
        void refreshRegisteredTasks();
      }
      pushLog(
        'jadwal-hidup',
        `Jadwal bangun ${updated.enabled ? 'diaktifkan' : 'dinonaktifkan'}`,
        res.message,
        res.ok ? (updated.enabled ? 'aktif' : 'dibatalkan') : 'peringatan',
        res.commandPreview
      );
    },
    [isElectron, pushLog, refreshRegisteredTasks, state.wakeSchedules]
  );

  const deleteWakeSchedule = useCallback(
    async (id: string) => {
      const target = state.wakeSchedules.find((w) => w.id === id);
      const res = await powerBridgeService.removeScheduledTask('wake', id);
      setState((prev) => ({
        ...prev,
        wakeSchedules: prev.wakeSchedules.filter((w) => w.id !== id),
      }));
      if (isElectron) {
        void refreshRegisteredTasks();
      }
      if (target) {
        pushLog(
          'jadwal-hidup',
          `Jadwal bangun dihapus: ${target.label}`,
          res.message,
          'dibatalkan',
          res.commandPreview
        );
      }
    },
    [isElectron, pushLog, refreshRegisteredTasks, state.wakeSchedules]
  );

  const runWakeDiagnostics = useCallback(async () => {
    setIsRunningDiagnostics(true);
    const res = await powerBridgeService.runWakeDiagnostics();
    setIsRunningDiagnostics(false);
    if (res.data) {
      setWakeDiagnostics(res.data);
    }
    pushLog(
      'jadwal-hidup',
      'Diagnostik Wake Timer dijalankan',
      res.message,
      res.ok ? 'info' : 'peringatan',
      res.commandPreview
    );
    showToast({
      title: res.ok ? 'Diagnostik selesai' : 'Diagnostik gagal',
      message: res.message,
      tone: res.ok ? 'info' : 'warning',
    });
  }, [pushLog, showToast]);

  // Jadwal Mingguan
  const updateWeeklyRule = useCallback((day: DayKey, patch: Partial<WeeklyRule>) => {
    setState((prev) => ({
      ...prev,
      weeklyRules: prev.weeklyRules.map((rule) =>
        rule.day === day ? { ...rule, ...patch } : rule
      ),
    }));
  }, []);

  const applyWeeklyTemplate = useCallback(
    (template: 'workdays' | 'all-on' | 'all-off') => {
      setState((prev) => ({
        ...prev,
        weeklyRules: prev.weeklyRules.map((rule) => {
          const isWeekend = rule.day === 'sabtu' || rule.day === 'minggu';
          if (template === 'workdays') {
            return {
              ...rule,
              wakeEnabled: !isWeekend,
              shutdownEnabled: !isWeekend,
              shutdownAction: 'shutdown',
              shutdownTime: '22:00',
              wakeTime: '07:30',
            };
          }
          if (template === 'all-on') {
            return { ...rule, wakeEnabled: true, shutdownEnabled: true };
          }
          return { ...rule, wakeEnabled: false, shutdownEnabled: false };
        }),
      }));

      const names = {
        workdays: 'Templat Hari Kerja (Senin–Jumat)',
        'all-on': 'Aktifkan seluruh hari',
        'all-off': 'Nonaktifkan seluruh jadwal mingguan',
      };
      pushLog('mingguan', names[template], 'Perubahan diterapkan ke matriks mingguan.', 'info');
      showToast({
        title: 'Jadwal mingguan diperbarui',
        message: names[template],
        tone: 'success',
      });
    },
    [pushLog, showToast]
  );

  const saveWeeklySnapshotLog = useCallback(async () => {
    const res = await powerBridgeService.syncWeeklyRules(
      state.weeklyRules,
      state.settings.forceCloseApps
    );
    if (isElectron) {
      void refreshRegisteredTasks();
    }
    pushLog(
      'mingguan',
      res.ok ? 'Jadwal mingguan disimpan' : 'Gagal sinkron jadwal mingguan',
      res.message,
      res.ok ? 'aktif' : 'peringatan',
      res.commandPreview
    );
    showToast({
      title: res.ok ? 'Jadwal mingguan tersimpan' : 'Gagal sinkron Task Scheduler',
      message: res.message,
      tone: res.ok ? 'success' : 'warning',
      commandPreview: res.commandPreview,
    });
  }, [
    isElectron,
    pushLog,
    refreshRegisteredTasks,
    showToast,
    state.settings.forceCloseApps,
    state.weeklyRules,
  ]);

  // Pengaturan & Auto-Start Windows
  const updateSettings = useCallback((patch: Partial<PowerSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }));
  }, []);

  const toggleLoginItem = useCallback(async () => {
    const next = !loginItemEnabled;
    const res = await powerBridgeService.setLoginItem(next);
    if (res.ok) {
      setLoginItemEnabled(next);
      updateSettings({ launchAtLogin: next });
    }
    pushLog(
      'pengaturan',
      `Auto-start Windows ${next ? 'diaktifkan' : 'dinonaktifkan'}`,
      res.message,
      res.ok ? 'info' : 'peringatan',
      res.commandPreview
    );
    showToast({
      title: res.ok ? 'Pengaturan startup diperbarui' : 'Gagal mengubah startup',
      message: res.message,
      tone: res.ok ? 'success' : 'danger',
    });
  }, [loginItemEnabled, pushLog, showToast, updateSettings]);

  // Backup & Restore
  const exportBackup = useCallback(async () => {
    const res = await powerBridgeService.exportBackup(state);
    if (res.ok) {
      pushLog('pengaturan', 'Backup konfigurasi diekspor', res.message, 'info', res.commandPreview);
    }
    showToast({
      title: res.ok ? 'Backup berhasil' : 'Backup dibatalkan',
      message: res.message,
      tone: res.ok ? 'success' : 'info',
    });
  }, [pushLog, showToast, state]);

  const importBackupFromFile = useCallback(
    async (file?: File) => {
      try {
        if (!file && isElectron) {
          const res = await powerBridgeService.importBackupElectron();
          if (!res) return;
          if (!res.ok || !res.data) {
            showToast({
              title: 'Restore dibatalkan',
              message: res.message,
              tone: 'info',
            });
            return;
          }
          setState({
            shutdownSchedules: res.data.shutdownSchedules,
            wakeSchedules: res.data.wakeSchedules,
            weeklyRules: res.data.weeklyRules,
            activeTimer: null,
            activityLogs: res.data.activityLogs,
            settings: res.data.settings,
          });
          pushLog('pengaturan', 'Backup dipulihkan (Electron)', res.message, 'aktif');
          showToast({
            title: 'Konfigurasi dipulihkan',
            message: res.message,
            tone: 'success',
          });
          return;
        }

        if (!file) return;
        if (file.size > 2 * 1024 * 1024) {
          throw new Error('Ukuran file melebihi batas aman 2 MB.');
        }
        const text = await file.text();
        const validated = parseAndValidateBackupJson(text);
        setState(validated);
        pushLog(
          'pengaturan',
          'Backup konfigurasi dipulihkan',
          `Memulihkan dari ${file.name} (${validated.shutdownSchedules.length} jadwal mati, ${validated.wakeSchedules.length} jadwal bangun).`,
          'aktif'
        );
        showToast({
          title: 'Backup berhasil dipulihkan',
          message: `Konfigurasi dari ${file.name} telah dimuat.`,
          tone: 'success',
        });
      } catch (err) {
        showToast({
          title: 'File backup tidak valid',
          message: err instanceof Error ? err.message : 'Gagal membaca file JSON.',
          tone: 'danger',
        });
      }
    },
    [isElectron, pushLog, showToast]
  );

  const clearLogs = useCallback(() => {
    setState((prev) => ({
      ...prev,
      activityLogs: [
        {
          id: makeId('log'),
          timestamp: new Date().toISOString(),
          category: 'sistem',
          title: 'Riwayat aktivitas dibersihkan',
          detail: 'Seluruh catatan lama telah dihapus oleh pengguna.',
          status: 'info',
        },
      ],
    }));
    showToast({
      title: 'Riwayat dibersihkan',
      message: 'Seluruh log aktivitas sebelumnya telah dihapus.',
      tone: 'info',
    });
  }, [showToast]);

  const resetDemoData = useCallback(() => {
    clearPowerState();
    const fresh = createDefaultState();
    setState(fresh);
    setPreShutdownWarning(null);
    showToast({
      title: 'Data dikembalikan ke awal',
      message: 'Seluruh jadwal dan pengaturan kembali ke nilai contoh awal.',
      tone: 'info',
    });
  }, [showToast]);

  const nextShutdown = useMemo(
    () => findNextShutdownEvent(state.shutdownSchedules, state.weeklyRules, now),
    [state.shutdownSchedules, state.weeklyRules, now]
  );

  const nextWake = useMemo(
    () => findNextWakeEvent(state.wakeSchedules, state.weeklyRules, now),
    [state.wakeSchedules, state.weeklyRules, now]
  );

  const todayWeeklyRule = useMemo(
    () => state.weeklyRules.find((r) => r.jsDayIndex === now.getDay()) ?? state.weeklyRules[0],
    [state.weeklyRules, now]
  );

  return {
    state,
    now,
    toast,
    dismissToast,
    preShutdownWarning,
    dismissPreShutdownWarning,
    triggerDemoPreShutdownWarning,
    nextShutdown,
    nextWake,
    todayWeeklyRule,
    isElectron,
    registeredTasks,
    isLoadingTasks,
    wakeDiagnostics,
    isRunningDiagnostics,
    loginItemEnabled,
    refreshRegisteredTasks,
    runWakeDiagnostics,
    executeQuickPower,
    startTimer,
    togglePauseTimer,
    snoozeTimer,
    cancelActiveTimer,
    addShutdownSchedule,
    updateShutdownSchedule,
    toggleShutdownSchedule,
    deleteShutdownSchedule,
    addWakeSchedule,
    toggleWakeSchedule,
    deleteWakeSchedule,
    updateWeeklyRule,
    applyWeeklyTemplate,
    saveWeeklySnapshotLog,
    updateSettings,
    toggleLoginItem,
    exportBackup,
    importBackupFromFile,
    clearLogs,
    resetDemoData,
    pushLog,
    showToast,
  };
}
