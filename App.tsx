import { useState } from 'react';
import { ConfirmActionModal } from './components/ConfirmActionModal';
import { Header } from './components/Header';
import { PreShutdownBanner } from './components/PreShutdownBanner';
import { Sidebar } from './components/Sidebar';
import { ToastNotice } from './components/ToastNotice';
import { POWER_ACTION_META } from './config/laptop';
import { usePowerManager } from './hooks/usePowerManager';
import { ActivityHistoryPage } from './pages/ActivityHistoryPage';
import { DashboardPage } from './pages/DashboardPage';
import { HelpPage } from './pages/HelpPage';
import { LaptopSettingsPage } from './pages/LaptopSettingsPage';
import { ShutdownSchedulePage } from './pages/ShutdownSchedulePage';
import { TimerPage } from './pages/TimerPage';
import { WakeSchedulePage } from './pages/WakeSchedulePage';
import { WeeklySchedulePage } from './pages/WeeklySchedulePage';
import { buildPowerCommandPreview } from './services/powerBridge';
import type { NavPageId, PowerActionType } from './types/power';

type PendingConfirm =
  | { kind: 'power'; action: PowerActionType }
  | { kind: 'clear-logs' }
  | { kind: 'reset-demo' }
  | null;

export default function App() {
  const [activePage, setActivePage] = useState<NavPageId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm>(null);

  const pm = usePowerManager();

  const handleRequestQuickAction = (action: PowerActionType) => {
    if (pm.state.settings.confirmBeforeAction) {
      setPendingConfirm({ kind: 'power', action });
    } else {
      void pm.executeQuickPower(action);
    }
  };

  const handleRequestBrowserNotification = async () => {
    if (typeof Notification === 'undefined') {
      pm.showToast({
        title: 'Tidak didukung',
        message: 'Browser ini tidak mendukung API Notifikasi desktop.',
        tone: 'warning',
      });
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        pm.updateSettings({ browserNotificationEnabled: true });
        pm.showToast({
          title: 'Notifikasi diaktifkan',
          message: 'Peringatan sebelum shutdown dapat ditampilkan di desktop.',
          tone: 'success',
        });
      } else {
        pm.updateSettings({ browserNotificationEnabled: false });
        pm.showToast({
          title: 'Izin ditolak',
          message: 'Anda tetap menerima banner peringatan di dalam aplikasi.',
          tone: 'info',
        });
      }
    } catch {
      pm.updateSettings({ browserNotificationEnabled: false });
    }
  };

  const activeShutdownCount = pm.state.shutdownSchedules.filter((s) => s.enabled).length;
  const activeWakeCount = pm.state.wakeSchedules.filter((w) => w.enabled).length;

  const confirmModalContent = (() => {
    if (!pendingConfirm) return null;
    if (pendingConfirm.kind === 'power') {
      const meta = POWER_ACTION_META[pendingConfirm.action];
      const cmd = buildPowerCommandPreview(pendingConfirm.action, {
        delaySeconds:
          pendingConfirm.action === 'shutdown' || pendingConfirm.action === 'restart'
            ? 30
            : 0,
        force: pm.state.settings.forceCloseApps,
      });
      return {
        title: `Konfirmasi ${meta.label} (Mode DEMO)`,
        description: `${meta.description} Pada mode web ini, aksi hanya disimulasikan dan tidak memengaruhi laptop asli Anda.`,
        commandPreview: cmd,
        confirmLabel: `Simulasikan ${meta.label}`,
        tone:
          pendingConfirm.action === 'shutdown'
            ? ('danger' as const)
            : pendingConfirm.action === 'restart'
              ? ('warning' as const)
              : ('primary' as const),
        onConfirm: () => {
          void pm.executeQuickPower(pendingConfirm.action);
          setPendingConfirm(null);
        },
      };
    }

    if (pendingConfirm.kind === 'clear-logs') {
      return {
        title: 'Bersihkan seluruh riwayat?',
        description:
          'Catatan aktivitas simulasi dan jadwal yang tersimpan di riwayat akan dihapus.',
        confirmLabel: 'Hapus Riwayat',
        tone: 'danger' as const,
        onConfirm: () => {
          pm.clearLogs();
          setPendingConfirm(null);
        },
      };
    }

    return {
      title: 'Reset seluruh data DEMO?',
      description:
        'Semua jadwal mati, jadwal bangun, jadwal mingguan, timer, dan pengaturan akan dikembalikan ke contoh awal.',
      confirmLabel: 'Reset Data',
      tone: 'warning' as const,
      onConfirm: () => {
        pm.resetDemoData();
        setPendingConfirm(null);
      },
    };
  })();

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return (
          <DashboardPage
            now={pm.now}
            activeTimer={pm.state.activeTimer}
            nextShutdown={pm.nextShutdown}
            nextWake={pm.nextWake}
            todayWeeklyRule={pm.todayWeeklyRule}
            recentLogs={pm.state.activityLogs}
            activeShutdownCount={activeShutdownCount}
            activeWakeCount={activeWakeCount}
            isElectron={pm.isElectron}
            onQuickAction={handleRequestQuickAction}
            onTogglePauseTimer={pm.togglePauseTimer}
            onCancelTimer={() => void pm.cancelActiveTimer()}
            onTestWarning={pm.triggerDemoPreShutdownWarning}
            onNavigate={setActivePage}
          />
        );
      case 'shutdown-schedule':
        return (
          <ShutdownSchedulePage
            now={pm.now}
            schedules={pm.state.shutdownSchedules}
            registeredTasks={pm.registeredTasks}
            isLoadingTasks={pm.isLoadingTasks}
            isElectron={pm.isElectron}
            onRefreshTasks={() => void pm.refreshRegisteredTasks()}
            onAdd={(payload) => void pm.addShutdownSchedule(payload)}
            onToggle={(id) => void pm.toggleShutdownSchedule(id)}
            onDelete={(id) => void pm.deleteShutdownSchedule(id)}
          />
        );
      case 'wake-schedule':
        return (
          <WakeSchedulePage
            now={pm.now}
            schedules={pm.state.wakeSchedules}
            diagnostics={pm.wakeDiagnostics}
            isRunningDiagnostics={pm.isRunningDiagnostics}
            onRunDiagnostics={() => void pm.runWakeDiagnostics()}
            onAdd={(payload) => void pm.addWakeSchedule(payload)}
            onToggle={(id) => void pm.toggleWakeSchedule(id)}
            onDelete={(id) => void pm.deleteWakeSchedule(id)}
          />
        );
      case 'timer':
        return (
          <TimerPage
            activeTimer={pm.state.activeTimer}
            warningMinutesBefore={pm.state.settings.warningMinutesBefore}
            forceCloseApps={pm.state.settings.forceCloseApps}
            isElectron={pm.isElectron}
            onStartTimer={(mins, act, lbl) => void pm.startTimer(mins, act, lbl)}
            onTogglePause={() => void pm.togglePauseTimer()}
            onSnooze={(extra) => void pm.snoozeTimer(extra)}
            onCancel={() => void pm.cancelActiveTimer()}
            onTestWarning={pm.triggerDemoPreShutdownWarning}
          />
        );
      case 'weekly-schedule':
        return (
          <WeeklySchedulePage
            rules={pm.state.weeklyRules}
            onUpdateRule={pm.updateWeeklyRule}
            onApplyTemplate={pm.applyWeeklyTemplate}
            onSaveSnapshot={() => void pm.saveWeeklySnapshotLog()}
          />
        );
      case 'laptop-settings':
        return (
          <LaptopSettingsPage
            settings={pm.state.settings}
            isElectron={pm.isElectron}
            loginItemEnabled={pm.loginItemEnabled}
            onUpdateSettings={pm.updateSettings}
            onToggleLoginItem={() => void pm.toggleLoginItem()}
            onExportBackup={() => void pm.exportBackup()}
            onImportBackup={(file) => void pm.importBackupFromFile(file)}
            onRequestBrowserNotification={() => void handleRequestBrowserNotification()}
            onResetDemo={() => setPendingConfirm({ kind: 'reset-demo' })}
          />
        );
      case 'activity-history':
        return (
          <ActivityHistoryPage
            logs={pm.state.activityLogs}
            onClearLogs={() => setPendingConfirm({ kind: 'clear-logs' })}
          />
        );
      case 'help':
        return <HelpPage />;
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#0F1F3D]">
      <Sidebar
        activePage={activePage}
        onSelectPage={setActivePage}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        hasActiveTimer={Boolean(pm.state.activeTimer)}
      />

      <div className="flex min-h-screen flex-col lg:pl-[260px]">
        <Header
          activePage={activePage}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          activeTimer={pm.state.activeTimer}
          onCancelTimer={() => void pm.cancelActiveTimer()}
          isElectron={pm.isElectron}
        />

        <PreShutdownBanner
          warning={pm.preShutdownWarning}
          onCancelTimer={() => void pm.cancelActiveTimer()}
          onSnooze={() => void pm.snoozeTimer(5)}
          onDismiss={pm.dismissPreShutdownWarning}
          hasActiveTimer={Boolean(pm.state.activeTimer)}
        />

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {renderPage()}
        </main>

        <footer className="border-t border-[#E2E8F0] bg-white px-4 py-4 text-[12px] text-[#64748B] sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <span>
              SMART POWER MANAGER · Lenovo V14-IIL (82C4 · BIOS DKCN49WW · Windows 11 Pro)
            </span>
            <span>
              {pm.isElectron
                ? 'Mode Desktop Electron — Terhubung ke Windows Task Scheduler & powercfg'
                : 'Mode DEMO Browser — Fungsi OS aktif saat dijalankan sebagai aplikasi Electron'}
            </span>
          </div>
        </footer>
      </div>

      <ConfirmActionModal
        open={Boolean(confirmModalContent)}
        title={confirmModalContent?.title ?? ''}
        description={confirmModalContent?.description ?? ''}
        commandPreview={confirmModalContent?.commandPreview}
        confirmLabel={confirmModalContent?.confirmLabel ?? 'Konfirmasi'}
        tone={confirmModalContent?.tone}
        onConfirm={() => confirmModalContent?.onConfirm()}
        onCancel={() => setPendingConfirm(null)}
      />

      <ToastNotice toast={pm.toast} onDismiss={pm.dismissToast} />
    </div>
  );
}
