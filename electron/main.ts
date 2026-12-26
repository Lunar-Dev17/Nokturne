import { app, BrowserWindow, globalShortcut, ipcMain, screen } from 'electron';
import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import {
  captureScreenRegion,
  completeOnboardingState,
  getCircleHotkey,
  getClipboardHotkey,
  getSelectedDisplayId,
  getVoiceHotkey,
  hasCompletedOnboarding,
  registerPhase2Services,
  resetOnboardingFlag,
  setSelectedDisplayId,
  type UserProfile,
} from './services';
const COMPACT_WIDTH = 420;
const COMPACT_HEIGHT = 94;
let islandWindow: BrowserWindow | null = null;
let overlayWindow: BrowserWindow | null = null;
let onboardingWindow: BrowserWindow | null = null;
let smtcInFlight = false;
let smtcTimer: NodeJS.Timeout | null = null;
let cleanupPhase2: (() => void) | null = null;
let registeredCircleHotkey: string | null = null;
let registeredVoiceHotkey: string | null = null;
let registeredClipboardHotkey: string | null = null;
function registerCircleHotkey(shortcut: string) {
  if (registeredCircleHotkey) {
    globalShortcut.unregister(registeredCircleHotkey);
  }
  try {
    const ok = globalShortcut.register(shortcut, () => {
      if (!overlayWindow || overlayWindow.isDestroyed())
        return;
      if (overlayWindow.isVisible()) {
        overlayWindow.hide();
      }
      else {
        overlayWindow.show();
        overlayWindow.focus();
      }
    });
    registeredCircleHotkey = ok ? shortcut : null;
  }
  catch {
    registeredCircleHotkey = null;
  }
}
function registerVoiceHotkey(shortcut: string) {
  if (registeredVoiceHotkey) {
    globalShortcut.unregister(registeredVoiceHotkey);
  }
  try {
    const ok = globalShortcut.register(shortcut, () => {
      if (islandWindow && !islandWindow.isDestroyed()) {
        islandWindow.webContents.send('voice-hotkey-toggle');
      }
    });
    registeredVoiceHotkey = ok ? shortcut : null;
  }
  catch {
    registeredVoiceHotkey = null;
  }
}
function registerClipboardHotkey(shortcut: string) {
  if (registeredClipboardHotkey) {
    globalShortcut.unregister(registeredClipboardHotkey);
  }
  try {
    const ok = globalShortcut.register(shortcut, () => {
      if (!islandWindow || islandWindow.isDestroyed())
        return;
      islandWindow.setIgnoreMouseEvents(false);
      islandWindow.show();
      islandWindow.focus();
      islandWindow.webContents.send('open-clipboard-search');
    });
    registeredClipboardHotkey = ok ? shortcut : null;
  }
  catch {
    registeredClipboardHotkey = null;
  }
}
function getSmtcScriptPath() {
  const devPath = path.join(__dirname, '../electron/smtc.ps1');
  if (fs.existsSync(devPath))
    return devPath;
  return path.join(process.resourcesPath, 'electron/smtc.ps1');
}
function querySmtc(action: 'get' | 'playpause' | 'next' | 'prev' | 'seek' = 'get', seekSeconds?: number) {
  if (smtcInFlight && action === 'get')
    return;
  if (!islandWindow || islandWindow.isDestroyed())
    return;
  smtcInFlight = true;
  const scriptPath = getSmtcScriptPath();
  const args = [
    '-NoProfile',
    '-NonInteractive',
    '-ExecutionPolicy',
    'Bypass',
    '-File',
    scriptPath,
    '-Action',
    action,
  ];
  if (action === 'seek' && typeof seekSeconds === 'number') {
    args.push('-SeekSeconds', String(seekSeconds));
  }
  execFile('powershell.exe', args, { windowsHide: true, timeout: 4500, maxBuffer: 4 * 1024 * 1024 }, (err, stdout) => {
    smtcInFlight = false;
    if (err || !stdout || !islandWindow || islandWindow.isDestroyed())
      return;
    try {
      const parsed = JSON.parse(stdout.trim());
      islandWindow.webContents.send('media-session-update', parsed);
    }
    catch {
    }
  });
}
function lockWindowNavigation(win: BrowserWindow) {
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, targetUrl) => {
    const isDev = process.argv.includes('--dev') || Boolean(process.env.VITE_DEV_SERVER_URL);
    const devBase = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';
    if (targetUrl.startsWith('file://')) return;
    if (isDev && targetUrl.startsWith(devBase)) return;
    event.preventDefault();
  });
}

function loadWindowRoute(win: BrowserWindow, route: 'island' | 'overlay' | 'onboarding') {
  const isDev = process.argv.includes('--dev') || Boolean(process.env.VITE_DEV_SERVER_URL);
  if (isDev) {
    const base = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';
    win.loadURL(`${base}?window=${route}`);
  }
  else {
    win.loadFile(path.join(__dirname, '../dist/index.html'), {
      search: `window=${route}`,
    });
  }
}
function getTargetDisplay() {
  const savedId = getSelectedDisplayId();
  const displays = screen.getAllDisplays();
  if (savedId !== null) {
    const found = displays.find((d) => d.id === savedId);
    if (found && found.bounds.width > 0 && found.bounds.height > 0) {
      return found;
    }
  }
  return screen.getPrimaryDisplay();
}
function createIslandWindow() {
  const display = getTargetDisplay();
  const x = Math.round(display.bounds.x + (display.bounds.width - COMPACT_WIDTH) / 2);
  const y = Math.round(display.bounds.y);
  islandWindow = new BrowserWindow({
    width: COMPACT_WIDTH,
    height: COMPACT_HEIGHT,
    x: Number.isFinite(x) ? x : 0,
    y: Number.isFinite(y) ? y : 0,
    show: true,
    transparent: true,
    backgroundColor: '#00000000',
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    focusable: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });
  islandWindow.setAlwaysOnTop(true, 'screen-saver');
  islandWindow.setIgnoreMouseEvents(true, { forward: true });
  islandWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  islandWindow.once('ready-to-show', () => {
    if (!islandWindow || islandWindow.isDestroyed())
      return;
    islandWindow.show();
    islandWindow.setAlwaysOnTop(true, 'screen-saver');
  });
  islandWindow.webContents.on('did-finish-load', () => {
    if (!islandWindow || islandWindow.isDestroyed())
      return;
    islandWindow.show();
    islandWindow.setAlwaysOnTop(true, 'screen-saver');
    islandWindow.webContents.send('display-metrics', {
      width: display.bounds.width,
    });
  });
  lockWindowNavigation(islandWindow);
  loadWindowRoute(islandWindow, 'island');
  islandWindow.on('blur', () => {
    if (!islandWindow || islandWindow.isDestroyed())
      return;
    islandWindow.webContents.send('island-blur');
  });
  islandWindow.on('closed', () => {
    islandWindow = null;
  });
}
function createOverlayWindow() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { x, y, width, height } = primaryDisplay.bounds;
  overlayWindow = new BrowserWindow({
    x,
    y,
    width,
    height,
    transparent: true,
    backgroundColor: '#00000000',
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    focusable: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });
  overlayWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  lockWindowNavigation(overlayWindow);
  loadWindowRoute(overlayWindow, 'overlay');
  overlayWindow.on('closed', () => {
    overlayWindow = null;
  });
}
function createOnboardingWindow() {
  if (onboardingWindow && !onboardingWindow.isDestroyed()) {
    onboardingWindow.focus();
    return;
  }
  onboardingWindow = new BrowserWindow({
    width: 560,
    height: 410,
    center: true,
    transparent: true,
    backgroundColor: '#00000000',
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: false,
    resizable: false,
    hasShadow: false,
    focusable: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });
  onboardingWindow.once('ready-to-show', () => {
    if (!onboardingWindow || onboardingWindow.isDestroyed())
      return;
    onboardingWindow.show();
    onboardingWindow.focus();
  });
  lockWindowNavigation(onboardingWindow);
  loadWindowRoute(onboardingWindow, 'onboarding');
  onboardingWindow.on('closed', () => {
    onboardingWindow = null;
  });
}
ipcMain.on('set-ignore-mouse', (event, ignore: boolean) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win.isDestroyed())
    return;
  if (ignore) {
    win.setIgnoreMouseEvents(true, { forward: true });
  }
  else {
    win.setIgnoreMouseEvents(false);
  }
});
ipcMain.on('resize-island-window', (_event, { width, height }: {
  width: number;
  height: number;
}) => {
  if (!islandWindow || islandWindow.isDestroyed())
    return;
  const w = Math.max(160, Math.round(width));
  const h = Math.max(38, Math.round(height));
  const bounds = islandWindow.getBounds();
  if (bounds.width === w && bounds.height === h)
    return;
  const display = screen.getDisplayNearestPoint({
    x: Math.round(bounds.x + bounds.width / 2),
    y: Math.round(bounds.y + 10),
  });
  const nextX = Math.round(display.bounds.x + (display.bounds.width - w) / 2);
  const nextY = Math.round(display.bounds.y);
  islandWindow.setBounds({ x: nextX, y: nextY, width: w, height: h });
});
ipcMain.on('move-island-window', (_event, { dx }: {
  dx: number;
}) => {
  if (!islandWindow || islandWindow.isDestroyed())
    return;
  const [curX, curY] = islandWindow.getPosition();
  islandWindow.setPosition(Math.round(curX + dx), curY);
});
ipcMain.on('snap-island-window', () => {
  if (!islandWindow || islandWindow.isDestroyed())
    return;
  const bounds = islandWindow.getBounds();
  const nearest = screen.getDisplayNearestPoint({
    x: Math.round(bounds.x + bounds.width / 2),
    y: Math.round(bounds.y + 20),
  });
  const snapX = Math.round(nearest.bounds.x + (nearest.bounds.width - bounds.width) / 2);
  const snapY = nearest.bounds.y;
  islandWindow.setPosition(snapX, snapY, true);
  setSelectedDisplayId(nearest.id);
});
ipcMain.on('open-circle-overlay', () => {
  if (!overlayWindow || overlayWindow.isDestroyed())
    return;
  overlayWindow.show();
  overlayWindow.focus();
});
ipcMain.on('close-circle-overlay', () => {
  if (!overlayWindow || overlayWindow.isDestroyed())
    return;
  overlayWindow.hide();
});
ipcMain.on('circle-ask-action', async (_event, payload: {
  mode: 'ask' | 'both';
  bounds: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  prompt?: string;
}) => {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.hide();
  }
  await new Promise((r) => setTimeout(r, 90));
  const imageDataUrl = await captureScreenRegion(payload.bounds);
  if (islandWindow && !islandWindow.isDestroyed()) {
    islandWindow.webContents.send('circle-ask-result', {
      ...payload,
      imageDataUrl,
    });
  }
});
ipcMain.on('media-control', (_event, action: 'playpause' | 'next' | 'prev') => {
  querySmtc(action);
});
ipcMain.on('media-seek', (_event, seconds: number) => {
  querySmtc('seek', seconds);
});
ipcMain.handle('onboarding:complete', (_event, payload: {
  userProfile: UserProfile;
  launchOnStartup: boolean;
}) => {
  const updated = completeOnboardingState(payload);
  if (onboardingWindow && !onboardingWindow.isDestroyed()) {
    onboardingWindow.close();
  }
  if (!islandWindow || islandWindow.isDestroyed()) {
    createIslandWindow();
  }
  else {
    islandWindow.show();
    islandWindow.setAlwaysOnTop(true, 'screen-saver');
  }
  return updated;
});
ipcMain.handle('onboarding:replay', () => {
  resetOnboardingFlag();
  if (islandWindow && !islandWindow.isDestroyed()) {
    islandWindow.hide();
  }
  createOnboardingWindow();
});
app.whenReady().then(() => {
  if (hasCompletedOnboarding()) {
    createIslandWindow();
  }
  else {
    createOnboardingWindow();
  }
  createOverlayWindow();
  cleanupPhase2 = registerPhase2Services(() => islandWindow, (newCircle, newVoice, newClipboard) => {
    registerCircleHotkey(newCircle);
    registerVoiceHotkey(newVoice);
    registerClipboardHotkey(newClipboard);
  });
  querySmtc('get');
  smtcTimer = setInterval(() => querySmtc('get'), 2000);
  registerCircleHotkey(getCircleHotkey());
  registerVoiceHotkey(getVoiceHotkey());
  registerClipboardHotkey(getClipboardHotkey());
  const resnapToAssignedDisplay = () => {
    if (!islandWindow || islandWindow.isDestroyed())
      return;
    const display = getTargetDisplay();
    const bounds = islandWindow.getBounds();
    const snapX = Math.round(display.bounds.x + (display.bounds.width - bounds.width) / 2);
    const snapY = display.bounds.y;
    islandWindow.setPosition(snapX, snapY, true);
    islandWindow.webContents.send('display-metrics', { width: display.bounds.width });
  };
  screen.on('display-metrics-changed', resnapToAssignedDisplay);
  screen.on('display-added', resnapToAssignedDisplay);
  screen.on('display-removed', resnapToAssignedDisplay);
  globalShortcut.register('CommandOrControl+Shift+I', () => {
    islandWindow?.webContents.toggleDevTools();
  });
  globalShortcut.register('F12', () => {
    islandWindow?.webContents.toggleDevTools();
  });
});
app.on('will-quit', () => {
  if (smtcTimer)
    clearInterval(smtcTimer);
  if (cleanupPhase2)
    cleanupPhase2();
  globalShortcut.unregisterAll();
});
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
