import {
  app,
  BrowserWindow,
  clipboard,
  desktopCapturer,
  dialog,
  ipcMain,
  nativeImage,
  Notification,
  screen,
  shell,
} from 'electron';
import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import Store from 'electron-store';
import si from 'systeminformation';
import {
  FunctionCallingConfigMode,
  GoogleGenAI,
  Type,
  type FunctionDeclaration,
} from '@google/genai';

export interface ClipboardItem {
  id: string;
  text: string;
  timestamp: number;
  pinned?: boolean;
}

export type PowerModeLabel = 'Power Saver' | 'Balanced' | 'Best Performance';

export interface PowerStatus {
  hasBattery: boolean;
  percent: number;
  charging: boolean;
  powerMode: PowerModeLabel;
}

export interface QuickTogglesState {
  wifi: boolean;
  wifiSsid?: string;
  bluetooth: boolean;
  nightLight: boolean;
  focus: boolean;
}

export interface SystemStats {
  cpu: number;
  gpu: number;
  ram: number;
  disk: number;
  downMbps: number;
  upMbps: number;
  cpuLabel: string;
  gpuLabel: string;
  ramLabel: string;
  diskLabel: string;
}

export interface PinnedApp {
  id: string;
  name: string;
  target: string;
}

export interface AutostartItem {
  id: string;
  name: string;
  path: string;
  enabled: boolean;
}

export interface TodoItem {
  id: string;
  text: string;
  completed: boolean;
  dueTime?: string;
  notified?: boolean;
}

export interface ThemeTokens {
  bg: string;
  surface: string;
  border: string;
  accent: string;
  text: string;
  textMuted: string;
  radius: number;
}

export interface CustomTheme {
  id: string;
  name: string;
  tokens: ThemeTokens;
}

export interface AppSettings {
  geminiApiKey: string;
  geminiModel: string;
  circleHotkey: string;
  voiceHotkey: string;
  clipboardHotkey: string;
  autoHideFullscreen: boolean;
  uiSounds: boolean;
  dictationMode: 'smart' | 'raw';
  customDictionary: string[];
  activeThemeId?: string;
  customThemes?: CustomTheme[];
  loadout: {
    soul: string;
    personality: string;
    voice: string;
    drop: string;
    appearance: string;
  };
}

export interface ShelfFile {
  id: string;
  name: string;
  path: string;
  iconDataUrl?: string | null;
  previewText?: string | null;
}

interface StoreSchema {
  clipboardHistory: ClipboardItem[];
  pinnedApps: PinnedApp[];
  autostartItems: AutostartItem[];
  activeWallpaperPath: string;
  customWallpapers: string[];
  selectedDisplayId: number | null;
  settings: AppSettings;
  tasks: TodoItem[];
  shelfFiles: ShelfFile[];
}

const DEFAULT_APPS: PinnedApp[] = [
  { id: 'whatsapp', name: 'WhatsApp', target: 'whatsapp.exe' },
  { id: 'discord', name: 'Discord', target: 'discord.exe' },
  { id: 'notion', name: 'Notion', target: 'notion.exe' },
  { id: 'spotify', name: 'Spotify', target: 'spotify.exe' },
  { id: 'chrome', name: 'Chrome', target: 'chrome.exe' },
  { id: 'vscode', name: 'VS Code', target: 'code' },
  { id: 'terminal', name: 'Terminal', target: 'wt.exe' },
  { id: 'explorer', name: 'Explorer', target: 'explorer.exe' },
];

const DEFAULT_AUTOSTART: AutostartItem[] = [
  { id: '1', name: 'Lunar', path: process.execPath, enabled: false },
  { id: '2', name: 'Spotify', path: 'spotify.exe', enabled: true },
  { id: '3', name: 'Discord', path: 'discord.exe', enabled: false },
  { id: '4', name: 'PowerToys', path: 'C:\\Program Files\\PowerToys\\PowerToys.exe', enabled: true },
  { id: '5', name: 'Steam', path: 'C:\\Program Files (x86)\\Steam\\steam.exe', enabled: false },
];

const DEFAULT_SETTINGS: AppSettings = {
  geminiApiKey: '',
  geminiModel: 'gemini-2.5-flash',
  circleHotkey: 'CommandOrControl+Shift+A',
  voiceHotkey: 'CommandOrControl+Shift+Space',
  clipboardHotkey: 'CommandOrControl+Shift+V',
  autoHideFullscreen: true,
  uiSounds: true,
  dictationMode: 'smart',
  customDictionary: ['Lunar'],
  activeThemeId: 'default',
  customThemes: [],
  loadout: {
    soul: 'Lunar',
    personality: 'True Chad',
    voice: 'Charon',
    drop: 'Liquid Drop',
    appearance: 'Pick one',
  },
};

const DEFAULT_TASKS: TodoItem[] = [
  { id: '1', text: 'Review Lunar Control Centre UI', completed: true },
  { id: '2', text: 'Test Dynamic Island click-through', completed: false },
  { id: '3', text: 'Prepare Gemini BYOK integration', completed: false },
];

const STORE_DEFAULTS: StoreSchema = {
  clipboardHistory: [],
  pinnedApps: DEFAULT_APPS,
  autostartItems: DEFAULT_AUTOSTART,
  activeWallpaperPath: '',
  customWallpapers: [],
  selectedDisplayId: null,
  settings: DEFAULT_SETTINGS,
  tasks: DEFAULT_TASKS,
  shelfFiles: [],
};

function createSafeStore(): Store<StoreSchema> {
  const deserialize = (raw: string) =>
    JSON.parse(raw.replace(/^\uFEFF/, '')) as StoreSchema;
  try {
    return new Store<StoreSchema>({
      defaults: STORE_DEFAULTS,
      deserialize,
    });
  } catch {
    return new Store<StoreSchema>({
      defaults: STORE_DEFAULTS,
      clearInvalidConfig: true,
      deserialize,
    });
  }
}

const store = createSafeStore();

export function getSelectedDisplayId(): number | null {
  return store.get('selectedDisplayId') ?? null;
}

export function setSelectedDisplayId(id: number): void {
  store.set('selectedDisplayId', id);
}

export function isAutoHideFullscreenEnabled(): boolean {
  return store.get('settings')?.autoHideFullscreen ?? true;
}

export function getCircleHotkey(): string {
  return store.get('settings')?.circleHotkey || 'CommandOrControl+Shift+A';
}

export function getVoiceHotkey(): string {
  return store.get('settings')?.voiceHotkey || 'CommandOrControl+Shift+Space';
}

export function getClipboardHotkey(): string {
  return store.get('settings')?.clipboardHotkey || 'CommandOrControl+Shift+V';
}

export async function captureScreenRegion(bounds: {
  x: number;
  y: number;
  width: number;
  height: number;
}): Promise<string | null> {
  try {
    const primary = screen.getPrimaryDisplay();
    const scale = primary.scaleFactor || 1;
    const targetWidth = Math.max(1, Math.round(primary.size.width * scale));
    const targetHeight = Math.max(1, Math.round(primary.size.height * scale));

    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: targetWidth, height: targetHeight },
    });

    const source = sources[0];
    if (!source || source.thumbnail.isEmpty()) return null;

    const cropRect = {
      x: Math.max(0, Math.round(bounds.x * scale)),
      y: Math.max(0, Math.round(bounds.y * scale)),
      width: Math.max(1, Math.round(bounds.width * scale)),
      height: Math.max(1, Math.round(bounds.height * scale)),
    };

    const cropped = source.thumbnail.crop(cropRect);
    return cropped.toDataURL();
  } catch {
    return null;
  }
}

export function resolveWindowsAppPath(target: string): string | null {
  if (!target || /^https?:\/\//i.test(target)) return null;
  if (fs.existsSync(target)) return target;

  const localAppData = process.env.LOCALAPPDATA || '';
  const appData = process.env.APPDATA || '';
  const programFiles = process.env.ProgramFiles || 'C:\\Program Files';
  const programFilesX86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
  const winDir = process.env.SystemRoot || 'C:\\Windows';

  const candidates: Record<string, string[]> = {
    'chrome.exe': [
      path.join(programFiles, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(programFilesX86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(localAppData, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    ],
    code: [
      path.join(localAppData, 'Programs', 'Microsoft VS Code', 'Code.exe'),
      path.join(programFiles, 'Microsoft VS Code', 'Code.exe'),
    ],
    'discord.exe': [path.join(localAppData, 'Discord', 'Update.exe')],
    'spotify.exe': [
      path.join(appData, 'Spotify', 'Spotify.exe'),
      path.join(localAppData, 'Microsoft', 'WindowsApps', 'Spotify.exe'),
    ],
    'whatsapp.exe': [path.join(localAppData, 'WhatsApp', 'WhatsApp.exe')],
    'notion.exe': [path.join(localAppData, 'Programs', 'Notion', 'Notion.exe')],
    'wt.exe': [path.join(localAppData, 'Microsoft', 'WindowsApps', 'wt.exe')],
    'explorer.exe': [path.join(winDir, 'explorer.exe')],
    'notepad.exe': [path.join(winDir, 'System32', 'notepad.exe')],
    'calc.exe': [path.join(winDir, 'System32', 'calc.exe')],
  };

  const key = target.toLowerCase();
  const list = candidates[key] || [
    path.join(winDir, 'System32', target),
    path.join(programFiles, target),
  ];

  for (const p of list) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function applyWindowsWallpaper(imagePath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const escaped = imagePath.replace(/'/g, "''");
    const ps = `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class Wallpaper {
  [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
  public static extern bool SystemParametersInfoW(uint uiAction, uint uiParam, string pvParam, uint fWinIni);
}
"@
[Wallpaper]::SystemParametersInfoW(0x0014, 0, '${escaped}', 0x01 -bor 0x02) | Out-Null
`;
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', ps],
      { windowsHide: true, timeout: 8000 },
      (err) => {
        if (err) reject(err);
        else resolve();
      }
    );
  });
}

let lastStats: SystemStats = {
  cpu: 0,
  gpu: 0,
  ram: 0,
  disk: 0,
  downMbps: 0,
  upMbps: 0,
  cpuLabel: 'CPU',
  gpuLabel: 'GPU',
  ramLabel: 'RAM',
  diskLabel: 'Disk',
};

let prevCpuSnapshot = os.cpus().map((c) => ({ ...c.times }));

function sampleCpuUsage(): number {
  const current = os.cpus();
  let idleDelta = 0;
  let totalDelta = 0;
  for (let i = 0; i < current.length; i++) {
    const cur = current[i].times;
    const prev = prevCpuSnapshot[i] || cur;
    const curTotal = cur.user + cur.nice + cur.sys + cur.idle + cur.irq;
    const prevTotal = prev.user + prev.nice + prev.sys + prev.idle + prev.irq;
    idleDelta += Math.max(0, cur.idle - prev.idle);
    totalDelta += Math.max(0, curTotal - prevTotal);
  }
  prevCpuSnapshot = current.map((c) => ({ ...c.times }));
  if (totalDelta <= 0) return lastStats.cpu;
  return Math.min(100, Math.max(0, Math.round(((totalDelta - idleDelta) / totalDelta) * 100)));
}

let gpuPollSupported: 'nvidia' | 'counter' | 'unknown' = 'unknown';

function sampleGpuUsage(): Promise<{ gpu: number; label: string }> {
  return new Promise((resolve) => {
    if (gpuPollSupported === 'counter') {
      execFile(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          "try { $s = (Get-Counter '\\GPU Engine(*engtype_3D)\\Utilization Percentage' -ErrorAction Stop).CounterSamples; $v = [math]::Min(100, [math]::Round(($s | Measure-Object -Property CookedValue -Sum).Sum)); Write-Output $v } catch { Write-Output 'NA' }",
        ],
        { windowsHide: true, timeout: 2200 },
        (err, stdout) => {
          const out = (stdout || '').trim();
          const num = Number(out);
          if (!err && out && out !== 'NA' && Number.isFinite(num)) {
            resolve({ gpu: Math.min(100, Math.max(0, num)), label: '3D Engine' });
          } else {
            resolve({ gpu: 0, label: 'N/A' });
          }
        }
      );
      return;
    }

    execFile(
      'nvidia-smi',
      ['--query-gpu=utilization.gpu,temperature.gpu', '--format=csv,noheader,nounits'],
      { windowsHide: true, timeout: 1500 },
      (err, stdout) => {
        if (!err && stdout) {
          const parts = stdout.trim().split('\n')[0]?.split(',').map((s) => s.trim());
          const util = Number(parts?.[0]);
          const temp = Number(parts?.[1]);
          if (Number.isFinite(util)) {
            gpuPollSupported = 'nvidia';
            resolve({
              gpu: Math.min(100, Math.max(0, Math.round(util))),
              label: Number.isFinite(temp) ? `${Math.round(temp)}°C` : 'NVIDIA',
            });
            return;
          }
        }
        gpuPollSupported = 'counter';
        execFile(
          'powershell.exe',
          [
            '-NoProfile',
            '-NonInteractive',
            '-Command',
            "try { $s = (Get-Counter '\\GPU Engine(*engtype_3D)\\Utilization Percentage' -ErrorAction Stop).CounterSamples; $v = [math]::Min(100, [math]::Round(($s | Measure-Object -Property CookedValue -Sum).Sum)); Write-Output $v } catch { Write-Output 'NA' }",
          ],
          { windowsHide: true, timeout: 2200 },
          (err2, stdout2) => {
            const out2 = (stdout2 || '').trim();
            const num2 = Number(out2);
            if (!err2 && out2 && out2 !== 'NA' && Number.isFinite(num2)) {
              resolve({ gpu: Math.min(100, Math.max(0, num2)), label: '3D Engine' });
            } else {
              resolve({ gpu: 0, label: 'N/A' });
            }
          }
        );
      }
    );
  });
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      }
    );
  });
}

function sampleDiskFallback(): Promise<{ disk: number; diskLabel: string } | null> {
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        "try { $d = Get-PSDrive -Name C -ErrorAction Stop; @{ used = $d.Used; free = $d.Free } | ConvertTo-Json -Compress } catch { '' }",
      ],
      { windowsHide: true, timeout: 2200 },
      (err, stdout) => {
        if (err || !stdout) return resolve(null);
        try {
          const parsed = JSON.parse(stdout.trim()) as { used?: number; free?: number };
          const used = Number(parsed.used || 0);
          const free = Number(parsed.free || 0);
          const total = used + free;
          if (total <= 0) return resolve(null);
          const pct = Math.round((used / total) * 100);
          const usedGb = Math.round(used / 1024 ** 3);
          const totalGb = Math.round(total / 1024 ** 3);
          resolve({ disk: pct, diskLabel: `${usedGb} / ${totalGb} GB` });
        } catch {
          resolve(null);
        }
      }
    );
  });
}

let prevNetSample: { rx: number; tx: number; ts: number } | null = null;

function sampleNetworkFallback(): Promise<{ downMbps: number; upMbps: number } | null> {
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        "try { $s = Get-NetAdapterStatistics | Measure-Object -Property ReceivedBytes,SentBytes -Sum; @{ rx = $s[0].Sum; tx = $s[1].Sum } | ConvertTo-Json -Compress } catch { '' }",
      ],
      { windowsHide: true, timeout: 2200 },
      (err, stdout) => {
        if (err || !stdout) return resolve(null);
        try {
          const parsed = JSON.parse(stdout.trim()) as { rx?: number; tx?: number };
          const rx = Number(parsed.rx || 0);
          const tx = Number(parsed.tx || 0);
          const now = Date.now();
          if (!prevNetSample) {
            prevNetSample = { rx, tx, ts: now };
            return resolve({ downMbps: 0, upMbps: 0 });
          }
          const dtSec = Math.max(0.2, (now - prevNetSample.ts) / 1000);
          const rxSec = Math.max(0, rx - prevNetSample.rx) / dtSec;
          const txSec = Math.max(0, tx - prevNetSample.tx) / dtSec;
          prevNetSample = { rx, tx, ts: now };
          resolve({
            downMbps: Number(((rxSec * 8) / 1e6).toFixed(1)),
            upMbps: Number(((txSec * 8) / 1e6).toFixed(1)),
          });
        } catch {
          resolve(null);
        }
      }
    );
  });
}

function getCoreStatsSnapshot(): SystemStats {
  const cpu = sampleCpuUsage();
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = Math.max(0, totalMem - freeMem);
  const ram = totalMem > 0 ? Math.round((usedMem / totalMem) * 100) : lastStats.ram;
  const ramLabel =
    totalMem > 0
      ? `${(usedMem / 1024 ** 3).toFixed(1)} / ${(totalMem / 1024 ** 3).toFixed(0)} GB`
      : lastStats.ramLabel;

  lastStats = {
    ...lastStats,
    cpu,
    ram,
    cpuLabel: `${cpu}% Load`,
    ramLabel,
  };
  return lastStats;
}

async function collectStats(): Promise<SystemStats> {
  getCoreStatsSnapshot();

  const [fsRes, netRes, gpuSample] = await Promise.allSettled([
    withTimeout(si.fsSize(), 1800),
    withTimeout(si.networkStats(), 1800),
    sampleGpuUsage(),
  ]);

  if (fsRes.status === 'rejected') {
    console.error('[Lunar Stats] si.fsSize error:', fsRes.reason);
  }
  if (netRes.status === 'rejected') {
    console.error('[Lunar Stats] si.networkStats error:', netRes.reason);
  }
  if (gpuSample.status === 'rejected') {
    console.error('[Lunar Stats] sampleGpuUsage error:', gpuSample.reason);
  }

  let disk = lastStats.disk;
  let diskLabel = lastStats.diskLabel;
  if (fsRes.status === 'fulfilled' && fsRes.value.length > 0 && fsRes.value[0].size > 0) {
    const primary = fsRes.value[0];
    disk = Math.round(primary.use || 0);
    const usedGb = Math.round((primary.used || 0) / 1024 ** 3);
    const sizeGb = Math.round((primary.size || 0) / 1024 ** 3);
    diskLabel = `${usedGb} / ${sizeGb} GB`;
  } else {
    const fb = await sampleDiskFallback();
    if (fb) {
      disk = fb.disk;
      diskLabel = fb.diskLabel;
    }
  }

  let downMbps = lastStats.downMbps;
  let upMbps = lastStats.upMbps;
  let gotNet = false;
  if (netRes.status === 'fulfilled' && netRes.value.length > 0) {
    const rx = netRes.value.reduce((acc, n) => acc + Math.max(0, n.rx_sec || 0), 0);
    const tx = netRes.value.reduce((acc, n) => acc + Math.max(0, n.tx_sec || 0), 0);
    if (rx > 0 || tx > 0) {
      downMbps = Number(((rx * 8) / 1e6).toFixed(1));
      upMbps = Number(((tx * 8) / 1e6).toFixed(1));
      gotNet = true;
    }
  }
  if (!gotNet) {
    const netFb = await sampleNetworkFallback();
    if (netFb) {
      downMbps = netFb.downMbps;
      upMbps = netFb.upMbps;
    }
  }

  let gpu = lastStats.gpu;
  let gpuLabel = lastStats.gpuLabel;
  if (gpuSample.status === 'fulfilled') {
    gpu = gpuSample.value.gpu;
    gpuLabel = gpuSample.value.label;
  }

  const core = getCoreStatsSnapshot();
  lastStats = {
    ...core,
    gpu,
    disk,
    downMbps,
    upMbps,
    gpuLabel,
    diskLabel,
  };
  return lastStats;
}

export function registerPhase2Services(
  getIslandWindow: () => BrowserWindow | null,
  onHotkeyChanged?: (circleHotkey: string, voiceHotkey: string, clipboardHotkey: string) => void
): () => void {
  // 1. Clipboard polling (500ms)
  let lastClipboardText = clipboard.readText().trim();
  const clipboardTimer = setInterval(() => {
    try {
      const current = clipboard.readText().trim();
      if (!current || current === lastClipboardText) return;
      lastClipboardText = current;

      const prev = store.get('clipboardHistory');
      const existingMatch = prev.find((item) => item.text === current);
      if (prev[0]?.text === current) return;

      const newItem: ClipboardItem = {
        id: existingMatch?.id || Date.now().toString(),
        text: current,
        timestamp: Date.now(),
        pinned: existingMatch?.pinned || false,
      };

      const withoutCurrent = prev.filter((item) => item.text !== current);
      const pinned = [
        ...(newItem.pinned ? [newItem] : []),
        ...withoutCurrent.filter((i) => i.pinned),
      ];
      const unpinned = [
        ...(!newItem.pinned ? [newItem] : []),
        ...withoutCurrent.filter((i) => !i.pinned),
      ].slice(0, 30);

      const next = [...pinned, ...unpinned];
      store.set('clipboardHistory', next);
      const win = getIslandWindow();
      if (win && !win.isDestroyed()) {
        win.webContents.send('clipboard-update', next);
      }
    } catch {
      // ignore transient clipboard lock errors on Windows
    }
  }, 500);

  ipcMain.handle('clipboard-get', () => store.get('clipboardHistory'));
  ipcMain.handle('clipboard-copy', (_event, text: string) => {
    lastClipboardText = text.trim();
    clipboard.writeText(text);
  });
  ipcMain.handle('clipboard-paste', async (_event, text: string) => {
    lastClipboardText = text.trim();
    clipboard.writeText(text);
    const win = getIslandWindow();
    if (win && !win.isDestroyed()) {
      win.setIgnoreMouseEvents(true, { forward: true });
      win.blur();
    }
    await new Promise((r) => setTimeout(r, 90));
    await new Promise<void>((resolve) => {
      execFile(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          'Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait("^v")',
        ],
        { windowsHide: true, timeout: 4000 },
        () => resolve()
      );
    });
  });
  ipcMain.handle('clipboard-toggle-pin', (_event, id: string) => {
    const prev = store.get('clipboardHistory');
    const toggled = prev.map((item) =>
      item.id === id ? { ...item, pinned: !item.pinned } : item
    );
    const sorted = [
      ...toggled.filter((i) => i.pinned),
      ...toggled.filter((i) => !i.pinned),
    ];
    store.set('clipboardHistory', sorted);
    return sorted;
  });
  ipcMain.handle('clipboard-delete', (_event, id: string) => {
    const next = store.get('clipboardHistory').filter((item) => item.id !== id);
    store.set('clipboardHistory', next);
    return next;
  });
  ipcMain.handle('clipboard-open-url', async (_event, url: string) => {
    if (!/^https?:\/\//i.test(url)) return false;
    await shell.openExternal(url);
    return true;
  });
  ipcMain.handle('clipboard-clear', () => {
    const pinnedOnly = store.get('clipboardHistory').filter((i) => i.pinned);
    store.set('clipboardHistory', pinnedOnly);
    return pinnedOnly;
  });

  // 2. System stats polling (1500ms)
  let statsInFlight = false;
  const pollStats = async () => {
    if (statsInFlight) return;
    statsInFlight = true;
    try {
      const stats = await collectStats();
      const win = getIslandWindow();
      if (win && !win.isDestroyed()) {
        win.webContents.send('stats-update', stats);
      }
    } catch (err) {
      console.error('[Lunar Stats] pollStats error:', err);
    } finally {
      statsInFlight = false;
    }
  };
  pollStats();
  const statsTimer = setInterval(pollStats, 1500);
  ipcMain.handle('stats-get', () => {
    const snapshot = getCoreStatsSnapshot();
    void pollStats();
    return snapshot;
  });

  // 3. Apps & native icons
  ipcMain.handle('get-app-icon', async (_event, target: string) => {
    try {
      const resolved = resolveWindowsAppPath(target);
      if (!resolved) return null;
      const icon = await app.getFileIcon(resolved, { size: 'normal' });
      if (icon.isEmpty()) return null;
      return icon.toDataURL();
    } catch {
      return null;
    }
  });

  ipcMain.handle('apps-get', () => store.get('pinnedApps'));
  ipcMain.handle('apps-add', (_event, payload: { name: string; target: string }) => {
    const next: PinnedApp[] = [
      ...store.get('pinnedApps'),
      { id: Date.now().toString(), name: payload.name, target: payload.target },
    ];
    store.set('pinnedApps', next);
    return next;
  });
  ipcMain.handle('apps-remove', (_event, id: string) => {
    const next = store.get('pinnedApps').filter((a) => a.id !== id);
    store.set('pinnedApps', next);
    return next;
  });
  ipcMain.handle('apps-launch', async (_event, target: string) => {
    try {
      if (/^https?:\/\//i.test(target)) {
        await shell.openExternal(target);
        return { ok: true };
      }
      const resolved = resolveWindowsAppPath(target);
      if (resolved) {
        const err = await shell.openPath(resolved);
        return err ? { ok: false, error: err } : { ok: true };
      }
      // Fallback for Windows PATH commands like 'code' or 'wt.exe'
      execFile('cmd.exe', ['/c', 'start', '', target], { windowsHide: true });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String(err) };
    }
  });

  // 4. Autostart
  ipcMain.handle('autostart-get', () => store.get('autostartItems'));
  ipcMain.handle('autostart-toggle', (_event, id: string) => {
    const next = store.get('autostartItems').map((item) => {
      if (item.id !== id) return item;
      const updated = { ...item, enabled: !item.enabled };
      if (item.id === '1') {
        try {
          app.setLoginItemSettings({ openAtLogin: updated.enabled });
        } catch {
          // ignore in unpackaged dev mode if restricted
        }
      }
      return updated;
    });
    store.set('autostartItems', next);
    return next;
  });

  // 5. Real Recent Windows Wallpapers + Custom History
  async function readRecentWindowsWallpapers(): Promise<string[]> {
    const paths: string[] = [];

    // Read BackgroundHistoryPath0..4 from Windows Registry
    await new Promise<void>((resolve) => {
      execFile(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          '$k = Get-ItemProperty -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Wallpapers" -ErrorAction SilentlyContinue; if ($k) { 0..4 | ForEach-Object { $v = $k."BackgroundHistoryPath$_"; if ($v) { Write-Output $v } } }',
        ],
        { windowsHide: true, timeout: 4000 },
        (_err, stdout) => {
          if (stdout) {
            stdout
              .split(/\r?\n/)
              .map((s) => s.trim())
              .filter(Boolean)
              .forEach((p) => paths.push(p));
          }
          resolve();
        }
      );
    });

    // Current active TranscodedWallpaper
    const appData = process.env.APPDATA || '';
    const transcoded = path.join(
      appData,
      'Microsoft',
      'Windows',
      'Themes',
      'TranscodedWallpaper'
    );
    if (fs.existsSync(transcoded)) {
      paths.unshift(transcoded);
    }

    // Merge with persisted customWallpapers
    const custom = store.get('customWallpapers') || [];
    const merged = [...custom, ...paths];

    const seen = new Set<string>();
    const valid: string[] = [];
    for (const p of merged) {
      const norm = path.normalize(p).toLowerCase();
      if (seen.has(norm)) continue;
      if (fs.existsSync(p)) {
        seen.add(norm);
        valid.push(p);
      }
    }
    return valid;
  }

  function buildWallpaperItems(filePaths: string[]) {
    return filePaths.map((filePath, idx) => {
      let dataUrl = '';
      try {
        const img = nativeImage.createFromPath(filePath);
        if (!img.isEmpty()) {
          dataUrl = img.resize({ width: 380 }).toDataURL();
        }
      } catch {
        dataUrl = '';
      }
      const base = path.basename(filePath);
      const name =
        base === 'TranscodedWallpaper'
          ? 'Current Wallpaper'
          : base.replace(/\.[^.]+$/, '') || `Wallpaper ${idx + 1}`;
      return {
        id: `${idx}-${base}`,
        name,
        path: filePath,
        dataUrl,
      };
    });
  }

  ipcMain.handle('wallpaper-get-list', async () => {
    const validPaths = await readRecentWindowsWallpapers();
    const items = buildWallpaperItems(validPaths);
    const activePath = store.get('activeWallpaperPath') || validPaths[0] || '';
    return { items, activePath };
  });

  ipcMain.handle('wallpaper-set-path', async (_event, filePath: string) => {
    try {
      if (!filePath || !fs.existsSync(filePath)) {
        return { ok: false, error: 'Wallpaper file not found on disk.' };
      }
      await applyWindowsWallpaper(filePath);
      store.set('activeWallpaperPath', filePath);
      const win = getIslandWindow();
      if (win && !win.isDestroyed()) win.webContents.send('wallpaper-updated');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String(err) };
    }
  });

  ipcMain.handle('wallpaper-pick-file', async () => {
    const win = getIslandWindow();
    const options: Electron.OpenDialogOptions = {
      title: 'Choose Wallpaper Image',
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'bmp', 'webp'] }],
    };
    const res =
      win && !win.isDestroyed()
        ? await dialog.showOpenDialog(win, options)
        : await dialog.showOpenDialog(options);
    if (res.canceled || res.filePaths.length === 0) return null;
    const chosen = res.filePaths[0];
    const custom = store.get('customWallpapers') || [];
    const updatedCustom = [chosen, ...custom.filter((p) => p !== chosen)].slice(0, 12);
    store.set('customWallpapers', updatedCustom);
    await applyWindowsWallpaper(chosen);
    store.set('activeWallpaperPath', chosen);
    if (win && !win.isDestroyed()) win.webContents.send('wallpaper-updated');
    const validPaths = await readRecentWindowsWallpapers();
    return { items: buildWallpaperItems(validPaths), activePath: chosen };
  });

  // 5b. Background Pomodoro / Countdown Timer
  let timerMode: 'focus' | 'break' = 'focus';
  let timerRunning = false;
  let timerRemainingSec = 25 * 60;
  let targetEndTimestamp: number | null = null;

  function getTimerSnapshot() {
    if (timerRunning && targetEndTimestamp !== null) {
      timerRemainingSec = Math.max(0, Math.ceil((targetEndTimestamp - Date.now()) / 1000));
      if (timerRemainingSec === 0) {
        timerRunning = false;
        targetEndTimestamp = null;
        try {
          new Notification({
            title: 'Lunar Timer',
            body: timerMode === 'focus' ? 'Focus session complete!' : 'Break is over!',
          }).show();
        } catch {
          // ignore
        }
      }
    }
    return {
      mode: timerMode,
      running: timerRunning,
      remainingSec: timerRemainingSec,
      totalSec: timerMode === 'focus' ? 25 * 60 : 5 * 60,
    };
  }

  function broadcastTimer() {
    const snapshot = getTimerSnapshot();
    const win = getIslandWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.send('timer:tick', snapshot);
    }
    return snapshot;
  }

  const timerInterval = setInterval(() => {
    if (timerRunning) broadcastTimer();
  }, 1000);

  ipcMain.handle('timer:getState', () => getTimerSnapshot());
  ipcMain.handle('timer:start', () => {
    if (timerRemainingSec <= 0) {
      timerRemainingSec = timerMode === 'focus' ? 25 * 60 : 5 * 60;
    }
    targetEndTimestamp = Date.now() + timerRemainingSec * 1000;
    timerRunning = true;
    return broadcastTimer();
  });
  ipcMain.handle('timer:pause', () => {
    const snap = getTimerSnapshot();
    timerRunning = false;
    targetEndTimestamp = null;
    timerRemainingSec = snap.remainingSec;
    return broadcastTimer();
  });
  ipcMain.handle('timer:reset', () => {
    timerRunning = false;
    targetEndTimestamp = null;
    timerRemainingSec = timerMode === 'focus' ? 25 * 60 : 5 * 60;
    return broadcastTimer();
  });
  ipcMain.handle('timer:switchMode', (_event, nextMode: 'focus' | 'break') => {
    timerMode = nextMode;
    timerRunning = false;
    targetEndTimestamp = null;
    timerRemainingSec = nextMode === 'focus' ? 25 * 60 : 5 * 60;
    return broadcastTimer();
  });

  // 6. Settings & Gemini Vision
  ipcMain.handle('settings-get', () => store.get('settings'));
  ipcMain.handle('settings-save', (_event, partial: Partial<AppSettings>) => {
    const current = store.get('settings');
    const next: AppSettings = {
      ...current,
      ...partial,
      loadout: {
        ...current.loadout,
        ...(partial.loadout || {}),
      },
    };
    store.set('settings', next);
    if (
      (partial.circleHotkey || partial.voiceHotkey || partial.clipboardHotkey) &&
      onHotkeyChanged
    ) {
      onHotkeyChanged(next.circleHotkey, next.voiceHotkey, next.clipboardHotkey);
    }
    return next;
  });

  ipcMain.handle(
    'gemini-ask-vision',
    async (_event, payload: { prompt: string; imageDataUrl?: string | null }) => {
      const { geminiApiKey, geminiModel } = store.get('settings');
      if (!geminiApiKey || !geminiApiKey.trim()) {
        return {
          ok: false,
          error: 'Missing Gemini API key. Add your key in Settings → API & Hotkeys.',
        };
      }

      try {
        const ai = new GoogleGenAI({ apiKey: geminiApiKey.trim() });
        const contents: Array<
          | { text: string }
          | { inlineData: { mimeType: string; data: string } }
        > = [];

        if (payload.imageDataUrl) {
          const base64 = payload.imageDataUrl.replace(/^data:image\/\w+;base64,/, '');
          contents.push({
            inlineData: {
              mimeType: 'image/png',
              data: base64,
            },
          });
        }

        contents.push({
          text:
            payload.prompt?.trim() ||
            'Describe what is shown in this screenshot concisely.',
        });

        const response = await ai.models.generateContent({
          model: geminiModel || 'gemini-2.5-flash',
          contents,
        });

        return {
          ok: true,
          text: response.text || 'No response returned.',
        };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    }
  );

  // 7. Phase 4: Safe Desktop Tool Handlers & Gemini Function Calling
  const LUNAR_TOOLS: FunctionDeclaration[] = [
    {
      name: 'open_app',
      description: 'Launch a Windows application by name (e.g., Spotify, Chrome, VS Code, Notepad, Discord, Terminal).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING, description: 'The application name to launch.' },
        },
        required: ['name'],
      },
    },
    {
      name: 'open_url',
      description: 'Open an http:// or https:// URL in the default web browser.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          url: { type: Type.STRING, description: 'The full URL starting with https:// or http://.' },
        },
        required: ['url'],
      },
    },
    {
      name: 'search_youtube',
      description: 'Search YouTube for a query in the default browser.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          query: { type: Type.STRING, description: 'The YouTube search query.' },
        },
        required: ['query'],
      },
    },
    {
      name: 'toggle_dark_mode',
      description: 'Enable or disable Windows system and app dark mode.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          enabled: { type: Type.BOOLEAN, description: 'True for dark mode, false for light mode.' },
        },
        required: ['enabled'],
      },
    },
    {
      name: 'type_text',
      description: 'Type or dictate text directly into the currently focused Windows input.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          text: { type: Type.STRING, description: 'The exact text to type.' },
        },
        required: ['text'],
      },
    },
  ];

  async function pasteTextSafely(text: string): Promise<void> {
    const prevText = clipboard.readText();
    lastClipboardText = text.trim();
    clipboard.writeText(text);

    await new Promise<void>((resolve) => {
      execFile(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          'Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait("^v")',
        ],
        { windowsHide: true, timeout: 4000 },
        () => resolve()
      );
    });

    setTimeout(() => {
      try {
        lastClipboardText = prevText.trim();
        clipboard.writeText(prevText);
      } catch {
        // ignore
      }
    }, 150);
  }

  async function getActiveWindowContext(): Promise<string> {
    return new Promise((resolve) => {
      const ps = `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public class FgWin {
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
}
"@
$h = [FgWin]::GetForegroundWindow()
$sb = New-Object System.Text.StringBuilder 256
[FgWin]::GetWindowText($h, $sb, 256) | Out-Null
$pid = 0
[FgWin]::GetWindowThreadProcessId($h, [ref]$pid) | Out-Null
$proc = (Get-Process -Id $pid -ErrorAction SilentlyContinue).ProcessName
Write-Output "$proc | $($sb.ToString())"
`;
      execFile(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-Command', ps],
        { windowsHide: true, timeout: 1500 },
        (_err, stdout) => {
          resolve(stdout ? stdout.trim() : '');
        }
      );
    });
  }

  async function executeToolCall(
    name: string,
    args: Record<string, unknown>
  ): Promise<{ ok: boolean; status: string }> {
    try {
      if (name === 'open_app') {
        const appName = String(args.name || '').trim();
        const pinned = store.get('pinnedApps');
        const match = pinned.find(
          (a) => a.name.toLowerCase() === appName.toLowerCase()
        );
        const target = match ? match.target : `${appName.toLowerCase()}.exe`;
        if (/^https?:\/\//i.test(target)) {
          await shell.openExternal(target);
        } else {
          const resolved = resolveWindowsAppPath(target);
          if (resolved) {
            await shell.openPath(resolved);
          } else {
            execFile('cmd.exe', ['/c', 'start', '', target], { windowsHide: true });
          }
        }
        return { ok: true, status: `Opened ${match?.name || appName}` };
      }

      if (name === 'open_url') {
        const url = String(args.url || '').trim();
        if (!/^https?:\/\//i.test(url)) {
          return { ok: false, status: 'Invalid URL protocol' };
        }
        await shell.openExternal(url);
        return { ok: true, status: `Opened ${new URL(url).hostname}` };
      }

      if (name === 'search_youtube') {
        const query = String(args.query || '').trim();
        const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
        await shell.openExternal(url);
        return { ok: true, status: `YouTube: ${query}` };
      }

      if (name === 'toggle_dark_mode') {
        const enabled = Boolean(args.enabled);
        const val = enabled ? 0 : 1;
        await new Promise<void>((resolve, reject) => {
          execFile(
            'powershell.exe',
            [
              '-NoProfile',
              '-NonInteractive',
              '-Command',
              `Set-ItemProperty -Path "HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize" -Name "AppsUseLightTheme" -Value ${val}; Set-ItemProperty -Path "HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize" -Name "SystemUsesLightTheme" -Value ${val}`,
            ],
            { windowsHide: true, timeout: 5000 },
            (err) => (err ? reject(err) : resolve())
          );
        });
        return { ok: true, status: enabled ? 'Dark mode on' : 'Light mode on' };
      }

      if (name === 'type_text') {
        const text = String(args.text || '');
        if (text) await pasteTextSafely(text);
        return { ok: true, status: 'Pasted.' };
      }

      return { ok: false, status: `Unknown tool: ${name}` };
    } catch (err) {
      return {
        ok: false,
        status: err instanceof Error ? err.message : 'Tool execution failed',
      };
    }
  }

  async function runGeminiAssistant(
    contents: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>
  ): Promise<{ ok: boolean; status?: string; error?: string }> {
    const { geminiApiKey, geminiModel } = store.get('settings');
    if (!geminiApiKey || !geminiApiKey.trim()) {
      return {
        ok: false,
        error: 'Missing Gemini API key. Add it in Settings → API & Hotkeys.',
      };
    }

    try {
      const ai = new GoogleGenAI({ apiKey: geminiApiKey.trim() });
      const modelName = geminiModel || 'gemini-2.5-flash';
      const systemInstruction =
        'You are Lunar, a concise Windows desktop assistant. If the user asks to perform an action (open app, open url, search youtube, toggle dark mode, or type/dictate text), call the appropriate tool. If the user speaks pure dictation without a command, call type_text with the cleaned transcript. Keep text replies under 12 words.';

      const response = await ai.models.generateContent({
        model: modelName,
        contents,
        config: {
          systemInstruction,
          tools: [{ functionDeclarations: LUNAR_TOOLS }],
          toolConfig: {
            functionCallingConfig: {
              mode: FunctionCallingConfigMode.AUTO,
            },
          },
        },
      });

      const calls = response.functionCalls;
      if (calls && calls.length > 0) {
        const call = calls[0];
        const toolName = call.name || '';
        const toolArgs = (call.args || {}) as Record<string, unknown>;
        const result = await executeToolCall(toolName, toolArgs);

        // Send function result back to the model cleanly
        try {
          await ai.models.generateContent({
            model: modelName,
            contents: [
              ...contents,
              {
                text: `Executed ${toolName} with result: ${JSON.stringify(result)}. Confirm briefly.`,
              },
            ],
            config: { systemInstruction },
          });
        } catch {
          // Non-fatal if confirmation roundtrip fails
        }

        return { ok: result.ok, status: result.status };
      }

      return { ok: true, status: response.text?.trim() || 'Good.' };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  ipcMain.handle(
    'voice-process-audio',
    async (_event, payload: { audioBase64: string; mimeType: string }) => {
      const { geminiApiKey, geminiModel, dictationMode, customDictionary } =
        store.get('settings');
      if (!geminiApiKey || !geminiApiKey.trim()) {
        return {
          ok: false,
          error: 'Missing Gemini API key.',
        };
      }

      const activeContext = await getActiveWindowContext();
      const dictList =
        customDictionary && customDictionary.length > 0
          ? customDictionary.join(', ')
          : 'Lunar';

      const cleanupRules =
        dictationMode === 'raw'
          ? 'Transcribe the spoken audio accurately with basic punctuation. Output ONLY the transcript text.'
          : [
              'You are a Wispr Flow-style dictation engine for Windows.',
              `Active target window: ${activeContext || 'General desktop app'}.`,
              `Custom dictionary (always spell these terms accurately): ${dictList}.`,
              'Rules:',
              '1. If the user explicitly commands a Windows action (open app, open url, search youtube, toggle dark mode), call that tool.',
              '2. Otherwise, transcribe the speech and call type_text with the cleaned text (or output ONLY the final cleaned text with zero conversational wrapper).',
              '3. Remove filler words ("um", "uh", "like", repeated false starts).',
              '4. Apply inline self-corrections automatically (e.g., "Tuesday—wait no, Wednesday" -> "Wednesday").',
              '5. Match tone and formatting to the active app: casual/concise for Discord/WhatsApp, polished punctuation for email/docs, preserve exact code/technical terms in VS Code/terminals.',
            ].join('\n');

      try {
        const ai = new GoogleGenAI({ apiKey: geminiApiKey.trim() });
        const modelName = geminiModel || 'gemini-2.5-flash';

        const response = await ai.models.generateContent({
          model: modelName,
          contents: [
            {
              inlineData: {
                mimeType: payload.mimeType || 'audio/webm',
                data: payload.audioBase64,
              },
            },
            {
              text: 'Process this dictation audio following your system instructions.',
            },
          ],
          config: {
            systemInstruction: cleanupRules,
            tools: [{ functionDeclarations: LUNAR_TOOLS }],
            toolConfig: {
              functionCallingConfig: {
                mode: FunctionCallingConfigMode.AUTO,
              },
            },
          },
        });

        const calls = response.functionCalls;
        if (calls && calls.length > 0) {
          const call = calls[0];
          const toolName = call.name || '';
          const toolArgs = (call.args || {}) as Record<string, unknown>;
          const result = await executeToolCall(toolName, toolArgs);
          return { ok: result.ok, status: result.status };
        }

        const cleaned = (response.text || '').trim();
        if (cleaned) {
          await pasteTextSafely(cleaned);
          return { ok: true, status: 'Pasted.' };
        }
        return { ok: true, status: 'Quiet.' };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    }
  );

  ipcMain.handle('voice-run-command', async (_event, text: string) => {
    return runGeminiAssistant([{ text }]);
  });

  ipcMain.handle('toggle-dark-mode', async (_event, enabled: boolean) => {
    return executeToolCall('toggle_dark_mode', { enabled });
  });

  const readQuickToggles = (): Promise<QuickTogglesState> =>
    new Promise((resolve) => {
      const ps = `
        $wifi = $false
        $wifiSsid = ''
        try {
          $wlan = netsh wlan show interfaces 2>$null
          if ($wlan) {
            $stateLine = ($wlan | Select-String '^\\s*State\\s*:\\s*(.+)$' | Select-Object -First 1)
            $ssidLine = ($wlan | Select-String '^\\s*SSID\\s*:\\s*(.+)$' | Select-Object -First 1)
            if ($stateLine -and $stateLine.Matches[0].Groups[1].Value.Trim() -eq 'connected') {
              $wifi = $true
              if ($ssidLine) { $wifiSsid = $ssidLine.Matches[0].Groups[1].Value.Trim() }
            }
          }
        } catch {}
        if (-not $wifi) {
          try {
            $a = Get-NetAdapter | Where-Object { $_.InterfaceDescription -match 'Wi-Fi|Wireless|802\\.11' -or $_.Name -match 'Wi-Fi|WLAN' } | Select-Object -First 1
            if ($a -and $a.Status -eq 'Up') { $wifi = $true }
          } catch {}
        }
        $bt = $false
        try {
          Add-Type -AssemblyName System.Runtime.WindowsRuntime
          $asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
          $null = [Windows.Devices.Radios.Radio,Windows.System.Devices,ContentType=WindowsRuntime]
          $op = [Windows.Devices.Radios.Radio]::GetRadiosAsync()
          $task = $asTaskGeneric.MakeGenericMethod([System.Collections.Generic.IReadOnlyList[Windows.Devices.Radios.Radio]]).Invoke($null, @($op))
          $radios = $task.Result
          $r = $radios | Where-Object { $_.Kind -eq 'Bluetooth' } | Select-Object -First 1
          if ($r -and $r.State -eq 'On') { $bt = $true }
        } catch {}
        $nl = $false
        try {
          $p = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\CloudStore\\Store\\DefaultAccount\\Current\\default$windows.data.bluelightreduction.bluelightreductionstate\\windows.data.bluelightreduction.bluelightreductionstate'
          $d = (Get-ItemProperty -Path $p -Name Data -ErrorAction Stop).Data
          if ($d.Length -gt 18 -and $d[18] -eq 0x15) { $nl = $true }
        } catch {}
        $focus = $false
        try {
          $v = (Get-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Notifications\\Settings' -Name 'NOC_GLOBAL_SETTING_TOASTS_ENABLED' -ErrorAction Stop).NOC_GLOBAL_SETTING_TOASTS_ENABLED
          if ($v -eq 0) { $focus = $true }
        } catch {}
        @{ wifi = $wifi; wifiSsid = $wifiSsid; bluetooth = $bt; nightLight = $nl; focus = $focus } | ConvertTo-Json -Compress
      `;
      execFile(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-Command', ps],
        { windowsHide: true, timeout: 4000 },
        (err, stdout) => {
          if (err || !stdout) {
            return resolve({ wifi: false, wifiSsid: '', bluetooth: false, nightLight: false, focus: false });
          }
          try {
            const parsed = JSON.parse(stdout.trim()) as QuickTogglesState;
            resolve({
              wifi: Boolean(parsed.wifi),
              wifiSsid: typeof parsed.wifiSsid === 'string' ? parsed.wifiSsid : '',
              bluetooth: Boolean(parsed.bluetooth),
              nightLight: Boolean(parsed.nightLight),
              focus: Boolean(parsed.focus),
            });
          } catch {
            resolve({ wifi: false, wifiSsid: '', bluetooth: false, nightLight: false, focus: false });
          }
        }
      );
    });

  ipcMain.handle('quick-toggles:get', () => readQuickToggles());

  ipcMain.handle(
    'quick-toggles:toggle',
    async (_event, key: keyof QuickTogglesState) => {
      if (key === 'nightLight') {
        await shell.openExternal('ms-settings:nightlight');
        const state = await readQuickToggles();
        return { ok: true, state, openedSettings: true };
      }

      if (key === 'focus') {
        const current = await readQuickToggles();
        const nextVal = current.focus ? 1 : 0;
        const ps = `
          try {
            $p = 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Notifications\\Settings'
            if (-not (Test-Path $p)) { New-Item -Path $p -Force -ErrorAction Stop | Out-Null }
            Set-ItemProperty -Path $p -Name 'NOC_GLOBAL_SETTING_TOASTS_ENABLED' -Value ${nextVal} -Type DWord -ErrorAction Stop
            Write-Output 'OK'
          } catch {
            Write-Output 'FALLBACK'
          }
        `;
        const outcome = await new Promise<'ok' | 'fallback'>((resolve) => {
          execFile(
            'powershell.exe',
            ['-NoProfile', '-NonInteractive', '-Command', ps],
            { windowsHide: true, timeout: 3000 },
            (_err, stdout) => {
              resolve((stdout || '').trim() === 'OK' ? 'ok' : 'fallback');
            }
          );
        });
        if (outcome === 'fallback') {
          await shell.openExternal('ms-settings:notifications');
          const state = await readQuickToggles();
          return { ok: true, state, openedSettings: true };
        }
        const state = await readQuickToggles();
        return { ok: true, state };
      }

      if (key === 'wifi') {
        const result = await new Promise<{ ok: boolean; error?: string }>((resolve) => {
          const ps = `
            try {
              $a = Get-NetAdapter | Where-Object { $_.InterfaceDescription -match 'Wi-Fi|Wireless|802\\.11' -or $_.Name -match 'Wi-Fi|WLAN' } | Select-Object -First 1
              if (-not $a) { Write-Output 'NO_ADAPTER'; exit 0 }
              if ($a.Status -eq 'Up') {
                Disable-NetAdapter -Name $a.Name -Confirm:$false -ErrorAction Stop
              } else {
                Enable-NetAdapter -Name $a.Name -Confirm:$false -ErrorAction Stop
              }
              Write-Output 'OK'
            } catch {
              Write-Output "ERR:$($_.Exception.Message)"
            }
          `;
          execFile(
            'powershell.exe',
            ['-NoProfile', '-NonInteractive', '-Command', ps],
            { windowsHide: true, timeout: 4500 },
            (_err, stdout) => {
              const out = (stdout || '').trim();
              if (out === 'OK') resolve({ ok: true });
              else if (out === 'NO_ADAPTER') resolve({ ok: false, error: 'No Wi-Fi adapter found' });
              else if (out.toLowerCase().includes('access') || out.toLowerCase().includes('denied') || out.toLowerCase().includes('permission')) {
                resolve({ ok: false, error: 'Admin required for Wi-Fi toggle' });
              } else {
                resolve({ ok: false, error: 'Wi-Fi toggle blocked' });
              }
            }
          );
        });
        const state = await readQuickToggles();
        return { ...result, state };
      }

      // Bluetooth via WinRT Radio API, fallback to ms-settings:bluetooth
      const btRes = await new Promise<{ ok: boolean; openedSettings?: boolean }>((resolve) => {
        const ps = `
          try {
            Add-Type -AssemblyName System.Runtime.WindowsRuntime
            $asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
            $null = [Windows.Devices.Radios.Radio,Windows.System.Devices,ContentType=WindowsRuntime]
            $op = [Windows.Devices.Radios.Radio]::GetRadiosAsync()
            $task = $asTaskGeneric.MakeGenericMethod([System.Collections.Generic.IReadOnlyList[Windows.Devices.Radios.Radio]]).Invoke($null, @($op))
            $radios = $task.Result
            $r = $radios | Where-Object { $_.Kind -eq 'Bluetooth' } | Select-Object -First 1
            if (-not $r) { Write-Output 'FALLBACK'; exit 0 }
            $target = if ($r.State -eq 'On') { [Windows.Devices.Radios.RadioState]::Off } else { [Windows.Devices.Radios.RadioState]::On }
            $setOp = $r.SetStateAsync($target)
            $setTask = $asTaskGeneric.MakeGenericMethod([Windows.Devices.Radios.RadioAccessStatus]).Invoke($null, @($setOp))
            $status = $setTask.Result
            if ($status -eq 'Allowed') { Write-Output 'OK' } else { Write-Output 'FALLBACK' }
          } catch {
            Write-Output 'FALLBACK'
          }
        `;
        execFile(
          'powershell.exe',
          ['-NoProfile', '-NonInteractive', '-Command', ps],
          { windowsHide: true, timeout: 4500 },
          async (_err, stdout) => {
            if ((stdout || '').trim() === 'OK') {
              resolve({ ok: true });
            } else {
              await shell.openExternal('ms-settings:bluetooth');
              resolve({ ok: true, openedSettings: true });
            }
          }
        );
      });
      const state = await readQuickToggles();
      return { ...btRes, state };
    }
  );

  // 8. Background Task / Reminder Scheduler (30s interval)
  ipcMain.handle('tasks-get', () => store.get('tasks'));
  ipcMain.handle('tasks-add', (_event, payload: { text: string; dueTime?: string }) => {
    const next: TodoItem[] = [
      ...store.get('tasks'),
      {
        id: Date.now().toString(),
        text: payload.text,
        completed: false,
        dueTime: payload.dueTime || undefined,
        notified: false,
      },
    ];
    store.set('tasks', next);
    return next;
  });
  ipcMain.handle('tasks-toggle', (_event, id: string) => {
    const next = store.get('tasks').map((t) =>
      t.id === id ? { ...t, completed: !t.completed } : t
    );
    store.set('tasks', next);
    return next;
  });
  ipcMain.handle('tasks-delete', (_event, id: string) => {
    const next = store.get('tasks').filter((t) => t.id !== id);
    store.set('tasks', next);
    return next;
  });

  const schedulerTimer = setInterval(() => {
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    const tasks = store.get('tasks');
    let changed = false;

    const updated = tasks.map((task) => {
      if (!task.completed && !task.notified && task.dueTime === hhmm) {
        changed = true;
        try {
          new Notification({ title: 'Lunar Reminder', body: task.text }).show();
        } catch {
          // ignore notification error
        }
        const win = getIslandWindow();
        if (win && !win.isDestroyed()) {
          win.webContents.send('scheduler-alert', task);
        }
        return { ...task, notified: true };
      }
      return task;
    });

    if (changed) {
      store.set('tasks', updated);
      const win = getIslandWindow();
      if (win && !win.isDestroyed()) {
        win.webContents.send('tasks-update', updated);
      }
    }
  }, 30000);

  // 9. Synced Lyrics (LRCLIB) with in-memory cache
  interface LyricsCacheEntry {
    found: boolean;
    instrumental?: boolean;
    synced: { timeMs: number; text: string }[];
    plain?: string[];
  }
  const lyricsCache = new Map<string, LyricsCacheEntry>();

  function parseLrc(lrc: string): { timeMs: number; text: string }[] {
    const lines: { timeMs: number; text: string }[] = [];
    const regex = /\[(\d{2}):(\d{2})\.(\d{2,3})\]\s*(.*)/;
    for (const raw of lrc.split(/\r?\n/)) {
      const match = raw.match(regex);
      if (!match) continue;
      const mins = Number(match[1]);
      const secs = Number(match[2]);
      const msPart = match[3].length === 2 ? Number(match[3]) * 10 : Number(match[3]);
      const text = match[4].trim();
      if (text) {
        lines.push({ timeMs: mins * 60000 + secs * 1000 + msPart, text });
      }
    }
    return lines;
  }

  ipcMain.handle(
    'lyrics:get',
    async (
      _event,
      payload: { title: string; artist: string; duration?: number }
    ): Promise<LyricsCacheEntry> => {
      const title = (payload.title || '').trim();
      const artist = (payload.artist || '').trim();
      if (!title) return { found: false, synced: [] };

      const key = `${title.toLowerCase()}|${artist.toLowerCase()}`;
      const cached = lyricsCache.get(key);
      if (cached) return cached;

      try {
        const params = new URLSearchParams({
          track_name: title,
          artist_name: artist,
        });
        if (payload.duration && payload.duration > 0) {
          params.set('duration', String(Math.round(payload.duration)));
        }

        const res = await fetch(`https://lrclib.net/api/get?${params.toString()}`, {
          headers: { 'User-Agent': 'Lunar/1.0.0' },
          signal: AbortSignal.timeout(5000),
        });

        if (!res.ok) {
          const miss: LyricsCacheEntry = { found: false, synced: [] };
          lyricsCache.set(key, miss);
          return miss;
        }

        const data = (await res.json()) as {
          instrumental?: boolean;
          syncedLyrics?: string | null;
          plainLyrics?: string | null;
        };

        const synced = data.syncedLyrics ? parseLrc(data.syncedLyrics) : [];
        const plain = data.plainLyrics
          ? data.plainLyrics
              .split(/\r?\n/)
              .map((l) => l.trim())
              .filter(Boolean)
          : undefined;

        const entry: LyricsCacheEntry = {
          found: Boolean(data.instrumental || synced.length > 0 || (plain && plain.length > 0)),
          instrumental: Boolean(data.instrumental),
          synced,
          plain,
        };
        lyricsCache.set(key, entry);
        return entry;
      } catch {
        return { found: false, synced: [] };
      }
    }
  );

  // 10. Auto-Hide on Windows Fullscreen (SHQueryUserNotificationState every 1000ms)
  let fullscreenInFlight = false;
  let lastFullscreenState = false;

  const fullscreenTimer = setInterval(() => {
    const win = getIslandWindow();
    if (!win || win.isDestroyed()) return;

    if (!isAutoHideFullscreenEnabled()) {
      if (lastFullscreenState) {
        lastFullscreenState = false;
        win.webContents.send('fullscreen-state', false);
      }
      return;
    }

    if (fullscreenInFlight) return;
    fullscreenInFlight = true;

    const ps = `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class FullscreenCheck {
  [DllImport("shell32.dll")]
  public static extern int SHQueryUserNotificationState(out int pquns);
}
"@
$state = 0
[FullscreenCheck]::SHQueryUserNotificationState([ref]$state) | Out-Null
Write-Output $state
`;
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', ps],
      { windowsHide: true, timeout: 2500 },
      (err, stdout) => {
        fullscreenInFlight = false;
        if (err || !stdout || win.isDestroyed()) return;
        const code = parseInt(stdout.trim(), 10);
        // Only hide on exclusive D3D fullscreen (3 = QUNS_RUNNING_D3D_FULL_SCREEN), not QUNS_BUSY (2)
        const isFullscreen = code === 3;
        if (isFullscreen !== lastFullscreenState) {
          lastFullscreenState = isFullscreen;
          if (isFullscreen) {
            win.setIgnoreMouseEvents(true, { forward: true });
          }
          win.webContents.send('fullscreen-state', isFullscreen);
        }
      }
    );
  }, 1000);

  // 11. Inline Volume & Brightness HUD Polling (450ms)
  let audioInFlight = false;
  let lastVolume: number | null = null;
  let lastMuted: boolean | null = null;
  let lastBrightness: number | null = null;

  const audioScriptPath = fs.existsSync(path.join(__dirname, '../electron/audio.ps1'))
    ? path.join(__dirname, '../electron/audio.ps1')
    : path.join(process.resourcesPath, 'electron/audio.ps1');

  const audioTimer = setInterval(() => {
    const win = getIslandWindow();
    if (!win || win.isDestroyed() || audioInFlight) return;
    audioInFlight = true;

    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', audioScriptPath],
      { windowsHide: true, timeout: 2000 },
      (err, stdout) => {
        audioInFlight = false;
        if (err || !stdout || win.isDestroyed()) return;
        try {
          const data = JSON.parse(stdout.trim()) as {
            volume: number;
            muted: boolean;
            brightness: number;
          };

          if (data.volume >= 0) {
            if (
              lastVolume !== null &&
              (data.volume !== lastVolume || data.muted !== lastMuted)
            ) {
              win.webContents.send('system-hud-update', {
                kind: 'volume',
                value: data.volume,
                muted: data.muted,
              });
            }
            lastVolume = data.volume;
            lastMuted = data.muted;
          }

          if (data.brightness >= 0) {
            if (lastBrightness !== null && data.brightness !== lastBrightness) {
              win.webContents.send('system-hud-update', {
                kind: 'brightness',
                value: data.brightness,
              });
            }
            lastBrightness = data.brightness;
          }
        } catch {
          // ignore parse error
        }
      }
    );
  }, 450);

  // 12. Drag-and-Drop File Shelf (persisted in electron-store, max 10 items)
  ipcMain.handle('shelf:get', () => store.get('shelfFiles') || []);
  ipcMain.handle('shelf:add', async (_event, filePaths: string[]) => {
    const existing = store.get('shelfFiles') || [];
    const added: ShelfFile[] = [];

    for (const filePath of filePaths) {
      if (!filePath || !fs.existsSync(filePath)) continue;
      let iconDataUrl: string | null = null;
      const ext = path.extname(filePath).toLowerCase();
      try {
        if (['.png', '.jpg', '.jpeg', '.webp', '.bmp'].includes(ext)) {
          const img = nativeImage.createFromPath(filePath);
          if (!img.isEmpty()) iconDataUrl = img.resize({ width: 64 }).toDataURL();
        }
        if (!iconDataUrl) {
          const icon = await app.getFileIcon(filePath, { size: 'normal' });
          if (!icon.isEmpty()) iconDataUrl = icon.toDataURL();
        }
      } catch {
        iconDataUrl = null;
      }

      let previewText: string | null = null;
      if (['.txt', '.md', '.json', '.ts', '.tsx', '.js', '.csv'].includes(ext)) {
        try {
          const stat = fs.statSync(filePath);
          if (stat.size <= 64 * 1024) {
            previewText = fs.readFileSync(filePath, 'utf-8').slice(0, 1200);
          }
        } catch {
          previewText = null;
        }
      }

      added.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: path.basename(filePath),
        path: filePath,
        iconDataUrl,
        previewText,
      });
    }

    const deduped = [
      ...added,
      ...existing.filter((e) => !added.some((a) => a.path === e.path)),
    ].slice(0, 10);

    store.set('shelfFiles', deduped);
    return deduped;
  });

  ipcMain.handle('shelf:remove', (_event, id: string) => {
    const next = (store.get('shelfFiles') || []).filter((f) => f.id !== id);
    store.set('shelfFiles', next);
    return next;
  });

  ipcMain.handle('shelf:open', async (_event, filePath: string) => {
    if (filePath && fs.existsSync(filePath)) {
      await shell.openPath(filePath);
    }
  });

  ipcMain.handle('shelf:copyPath', (_event, filePath: string) => {
    if (!filePath) return;
    lastClipboardText = filePath.trim();
    clipboard.writeText(filePath);
  });

  ipcMain.on('shelf:startDrag', async (event, filePath: string) => {
    if (!filePath || !fs.existsSync(filePath)) return;
    try {
      let icon = nativeImage.createEmpty();
      const ext = path.extname(filePath).toLowerCase();
      if (['.png', '.jpg', '.jpeg', '.webp', '.bmp'].includes(ext)) {
        const img = nativeImage.createFromPath(filePath);
        if (!img.isEmpty()) icon = img.resize({ width: 48 });
      }
      if (icon.isEmpty()) {
        icon = await app.getFileIcon(filePath, { size: 'normal' });
      }
      event.sender.startDrag({ file: filePath, icon });
    } catch {
      // ignore drag errors
    }
  });

  const readPowerStatus = (): Promise<PowerStatus> =>
    new Promise((resolve) => {
      const ps = `
        $hasBat = $false
        $pct = 100
        $chg = $false
        try {
          $b = Get-CimInstance Win32_Battery -ErrorAction Stop | Select-Object -First 1
          if ($b) {
            $hasBat = $true
            $pct = [int]$b.EstimatedChargeRemaining
            $st = [int]$b.BatteryStatus
            if ($st -eq 2 -or $st -eq 6 -or $st -eq 7 -or $st -eq 8 -or $st -eq 9) { $chg = $true }
          }
        } catch {}
        $mode = 'Balanced'
        try {
          $scheme = (powercfg /getactivescheme 2>$null) -join ' '
          if ($scheme -match 'a1841308-3541-4fab-bc81-f71556f20b4a' -or $scheme -match 'Power Saver') {
            $mode = 'Power Saver'
          } elseif ($scheme -match '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c' -or $scheme -match 'High performance|Best Performance|Ultimate') {
            $mode = 'Best Performance'
          }
        } catch {}
        @{ hasBattery = $hasBat; percent = $pct; charging = $chg; powerMode = $mode } | ConvertTo-Json -Compress
      `;
      execFile(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-Command', ps],
        { windowsHide: true, timeout: 3500 },
        (err, stdout) => {
          if (err || !stdout) {
            return resolve({
              hasBattery: false,
              percent: 100,
              charging: false,
              powerMode: 'Balanced',
            });
          }
          try {
            const p = JSON.parse(stdout.trim()) as Partial<PowerStatus>;
            const mode: PowerModeLabel =
              p.powerMode === 'Power Saver' || p.powerMode === 'Best Performance'
                ? p.powerMode
                : 'Balanced';
            resolve({
              hasBattery: Boolean(p.hasBattery),
              percent: Math.min(100, Math.max(0, Number(p.percent ?? 100))),
              charging: Boolean(p.charging),
              powerMode: mode,
            });
          } catch {
            resolve({
              hasBattery: false,
              percent: 100,
              charging: false,
              powerMode: 'Balanced',
            });
          }
        }
      );
    });

  ipcMain.handle('power:get', () => readPowerStatus());

  ipcMain.handle('power:setMode', async (_event, mode: PowerModeLabel) => {
    const guid =
      mode === 'Power Saver'
        ? 'a1841308-3541-4fab-bc81-f71556f20b4a'
        : mode === 'Best Performance'
        ? '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c'
        : '381b4222-f694-41f0-9685-ff5bb260df2e';

    const ok = await new Promise<boolean>((resolve) => {
      execFile(
        'powercfg',
        ['/setactive', guid],
        { windowsHide: true, timeout: 2500 },
        (err) => resolve(!err)
      );
    });
    const status = await readPowerStatus();
    return {
      ok,
      status,
      error: ok ? undefined : 'Power scheme unavailable on this device',
    };
  });

  ipcMain.handle('app:get-login-item', () => {
    try {
      return app.getLoginItemSettings().openAtLogin;
    } catch {
      return false;
    }
  });

  ipcMain.handle('app:set-login-item', (_event, openAtLogin: boolean) => {
    try {
      app.setLoginItemSettings({ openAtLogin: Boolean(openAtLogin) });
      return app.getLoginItemSettings().openAtLogin;
    } catch {
      return false;
    }
  });

  ipcMain.handle('app:reset-config', () => {
    try {
      store.clear();
      store.store = { ...STORE_DEFAULTS };
    } catch {
      try {
        fs.writeFileSync(store.path, JSON.stringify(STORE_DEFAULTS, null, 2), 'utf8');
      } catch {
        // ignore write fallback error
      }
    }
    const win = getIslandWindow();
    if (win && !win.isDestroyed()) {
      const primary = screen.getPrimaryDisplay();
      const bounds = win.getBounds();
      const nextX = Math.round(primary.bounds.x + (primary.bounds.width - bounds.width) / 2);
      const nextY = Math.round(primary.bounds.y);
      win.setPosition(nextX, nextY, true);
      win.webContents.send('display-metrics', { width: primary.bounds.width });
    }
    return { ok: true, settings: store.get('settings') };
  });

  return () => {
    clearInterval(clipboardTimer);
    clearInterval(statsTimer);
    clearInterval(schedulerTimer);
    clearInterval(timerInterval);
    clearInterval(fullscreenTimer);
    clearInterval(audioTimer);
  };
}
