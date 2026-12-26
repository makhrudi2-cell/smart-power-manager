import { app, BrowserWindow, Menu, nativeImage, Tray } from 'electron';
import path from 'node:path';
import { registerPowerIpcHandlers } from './services/ipcHandlers';

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;

const DEV_SERVER_URL = process.env.VITE_DEV_SERVER_URL || 'http://127.0.0.1:3000';
const START_MINIMIZED = process.argv.includes('--minimized');

// Mencegah dua instans aplikasi berjalan bersamaan (hemat RAM 4 GB)
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function createTrayIcon() {
  // Ikon kecil 16x16 SVG navy-hijau bawaan tanpa memuat file gambar besar
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
      <rect width="32" height="32" rx="7" fill="#0F1F3D"/>
      <path d="M16 7v9" stroke="#22C55E" stroke-width="3" stroke-linecap="round"/>
      <path d="M11 10.5a8 8 0 1 0 10 0" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"/>
    </svg>
  `.trim();
  const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
  return nativeImage.createFromDataURL(dataUrl).resize({ width: 16, height: 16 });
}

function createSystemTray(): void {
  if (tray) return;
  tray = new Tray(createTrayIcon());
  tray.setToolTip('SMART POWER MANAGER — Lenovo V14-IIL');

  const menu = Menu.buildFromTemplate([
    {
      label: 'Buka SMART POWER MANAGER',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Keluar Aplikasi',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(menu);
  tray.on('double-click', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function createMainWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    show: false,
    title: 'SMART POWER MANAGER — Lenovo V14-IIL',
    backgroundColor: '#F5F7FA',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: !app.isPackaged,
    },
  });

  // Batasi navigasi eksternal agar halaman renderer tidak keluar dari aplikasi lokal
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const isAllowedDev = !app.isPackaged && url.startsWith(DEV_SERVER_URL);
    const isAllowedFile = url.startsWith('file://');
    if (!isAllowedDev && !isAllowedFile) {
      event.preventDefault();
    }
  });

  if (!app.isPackaged && process.env.VITE_DEV_SERVER_URL) {
    void mainWindow.loadURL(DEV_SERVER_URL);
  } else {
    void mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    if (!START_MINIMIZED && mainWindow) {
      mainWindow.show();
    }
  });

  // Tutup jendela -> sembunyikan ke System Tray agar tetap ringan & siap menampilkan notifikasi
  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  app.setAppUserModelId('id.smartpowermanager.lenovov14');
  registerPowerIpcHandlers(() => mainWindow);
  createMainWindow();
  createSystemTray();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    } else {
      mainWindow?.show();
    }
  });
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && isQuitting) {
    app.quit();
  }
});
