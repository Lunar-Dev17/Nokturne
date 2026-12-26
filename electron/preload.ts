import { contextBridge, ipcRenderer, webUtils } from 'electron';
contextBridge.exposeInMainWorld('electronAPI', {
  setIgnoreMouse: (ignore: boolean) => {
    ipcRenderer.send('set-ignore-mouse', ignore);
  },
  openCircleOverlay: () => {
    ipcRenderer.send('open-circle-overlay');
  },
  closeCircleOverlay: () => {
    ipcRenderer.send('close-circle-overlay');
  },
  submitCircleAsk: (payload: {
    mode: 'ask' | 'both';
    bounds: {
      x: number;
      y: number;
      width: number;
      height: number;
    };
    prompt?: string;
  }) => {
    ipcRenderer.send('circle-ask-action', payload);
  },
  onCircleAskResult: (cb: (payload: {
    mode: 'ask' | 'both';
    bounds: {
      x: number;
      y: number;
      width: number;
      height: number;
    };
    imageDataUrl?: string | null;
    prompt?: string;
  }) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: {
      mode: 'ask' | 'both';
      bounds: {
        x: number;
        y: number;
        width: number;
        height: number;
      };
      imageDataUrl?: string | null;
      prompt?: string;
    }) => cb(payload);
    ipcRenderer.on('circle-ask-result', listener);
    return () => ipcRenderer.removeListener('circle-ask-result', listener);
  },
  controlMedia: (action: 'playpause' | 'next' | 'prev') => {
    ipcRenderer.send('media-control', action);
  },
  seekMedia: (seconds: number) => {
    ipcRenderer.send('media-seek', seconds);
  },
  onMediaSessionUpdate: (cb: (info: unknown) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, info: unknown) => cb(info);
    ipcRenderer.on('media-session-update', listener);
    return () => ipcRenderer.removeListener('media-session-update', listener);
  },
  getAppIcon: (target: string): Promise<string | null> => {
    return ipcRenderer.invoke('get-app-icon', target);
  },
  getClipboardHistory: () => ipcRenderer.invoke('clipboard-get'),
  copyClipboardItem: (text: string) => ipcRenderer.invoke('clipboard-copy', text),
  pasteClipboardItem: (text: string) => ipcRenderer.invoke('clipboard-paste', text),
  togglePinClipboardItem: (id: string) => ipcRenderer.invoke('clipboard-toggle-pin', id),
  deleteClipboardItem: (id: string) => ipcRenderer.invoke('clipboard-delete', id),
  openClipboardUrl: (url: string) => ipcRenderer.invoke('clipboard-open-url', url),
  clearClipboardHistory: () => ipcRenderer.invoke('clipboard-clear'),
  onClipboardUpdate: (cb: (items: unknown[]) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, items: unknown[]) => cb(items);
    ipcRenderer.on('clipboard-update', listener);
    return () => ipcRenderer.removeListener('clipboard-update', listener);
  },
  onOpenClipboardSearch: (cb: () => void) => {
    const listener = () => cb();
    ipcRenderer.on('open-clipboard-search', listener);
    return () => ipcRenderer.removeListener('open-clipboard-search', listener);
  },
  getSystemStats: () => ipcRenderer.invoke('stats-get'),
  onStatsUpdate: (cb: (stats: unknown) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, stats: unknown) => cb(stats);
    ipcRenderer.on('stats-update', listener);
    return () => ipcRenderer.removeListener('stats-update', listener);
  },
  getPowerStatus: () => ipcRenderer.invoke('power:get'),
  setPowerMode: (mode: 'Power Saver' | 'Balanced' | 'Best Performance') => ipcRenderer.invoke('power:setMode', mode),
  getApps: () => ipcRenderer.invoke('apps-get'),
  addApp: (app: {
    name: string;
    target: string;
  }) => ipcRenderer.invoke('apps-add', app),
  removeApp: (id: string) => ipcRenderer.invoke('apps-remove', id),
  launchApp: (target: string) => ipcRenderer.invoke('apps-launch', target),
  getAutostartItems: () => ipcRenderer.invoke('autostart-get'),
  toggleAutostartItem: (id: string) => ipcRenderer.invoke('autostart-toggle', id),
  getWallpapers: () => ipcRenderer.invoke('wallpaper-get-list'),
  setWallpaperPath: (filePath: string) => ipcRenderer.invoke('wallpaper-set-path', filePath),
  pickCustomWallpaper: () => ipcRenderer.invoke('wallpaper-pick-file'),
  resizeIslandWindow: (width: number, height: number) => ipcRenderer.send('resize-island-window', { width, height }),
  onIslandBlur: (cb: () => void) => {
    const listener = () => cb();
    ipcRenderer.on('island-blur', listener);
    return () => ipcRenderer.removeListener('island-blur', listener);
  },
  moveIslandWindow: (dx: number) => ipcRenderer.send('move-island-window', { dx }),
  snapIslandWindow: () => ipcRenderer.send('snap-island-window'),
  timerGetState: () => ipcRenderer.invoke('timer:getState'),
  timerStart: () => ipcRenderer.invoke('timer:start'),
  timerPause: () => ipcRenderer.invoke('timer:pause'),
  timerReset: () => ipcRenderer.invoke('timer:reset'),
  timerSwitchMode: (mode: 'focus' | 'break') => ipcRenderer.invoke('timer:switchMode', mode),
  onTimerTick: (cb: (state: unknown) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, state: unknown) => cb(state);
    ipcRenderer.on('timer:tick', listener);
    return () => ipcRenderer.removeListener('timer:tick', listener);
  },
  getSettings: () => ipcRenderer.invoke('settings-get'),
  saveSettings: (settings: unknown) => ipcRenderer.invoke('settings-save', settings),
  askGeminiVision: (payload: {
    prompt: string;
    imageDataUrl?: string | null;
  }) => ipcRenderer.invoke('gemini-ask-vision', payload),
  onVoiceHotkeyToggle: (cb: () => void) => {
    const listener = () => cb();
    ipcRenderer.on('voice-hotkey-toggle', listener);
    return () => ipcRenderer.removeListener('voice-hotkey-toggle', listener);
  },
  processVoiceAudio: (payload: {
    audioBase64: string;
    mimeType: string;
  }) => ipcRenderer.invoke('voice-process-audio', payload),
  runTextCommand: (text: string) => ipcRenderer.invoke('voice-run-command', text),
  toggleDarkMode: (enabled: boolean) => ipcRenderer.invoke('toggle-dark-mode', enabled),
  getQuickToggles: () => ipcRenderer.invoke('quick-toggles:get'),
  toggleQuickControl: (key: 'wifi' | 'bluetooth' | 'nightLight' | 'focus') => ipcRenderer.invoke('quick-toggles:toggle', key),
  getTasks: () => ipcRenderer.invoke('tasks-get'),
  addTask: (payload: {
    text: string;
    dueTime?: string;
  }) => ipcRenderer.invoke('tasks-add', payload),
  toggleTask: (id: string) => ipcRenderer.invoke('tasks-toggle', id),
  deleteTask: (id: string) => ipcRenderer.invoke('tasks-delete', id),
  onTasksUpdate: (cb: (tasks: unknown[]) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, tasks: unknown[]) => cb(tasks);
    ipcRenderer.on('tasks-update', listener);
    return () => ipcRenderer.removeListener('tasks-update', listener);
  },
  onSchedulerAlert: (cb: (task: unknown) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, task: unknown) => cb(task);
    ipcRenderer.on('scheduler-alert', listener);
    return () => ipcRenderer.removeListener('scheduler-alert', listener);
  },
  getLyrics: (payload: {
    title: string;
    artist: string;
    duration?: number;
  }) => ipcRenderer.invoke('lyrics:get', payload),
  onFullscreenChange: (cb: (hidden: boolean) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, hidden: boolean) => cb(hidden);
    ipcRenderer.on('fullscreen-state', listener);
    return () => ipcRenderer.removeListener('fullscreen-state', listener);
  },
  onDisplayMetrics: (cb: (metrics: {
    width: number;
  }) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, metrics: {
      width: number;
    }) => cb(metrics);
    ipcRenderer.on('display-metrics', listener);
    return () => ipcRenderer.removeListener('display-metrics', listener);
  },
  onWallpaperUpdated: (cb: () => void) => {
    const listener = () => cb();
    ipcRenderer.on('wallpaper-updated', listener);
    return () => ipcRenderer.removeListener('wallpaper-updated', listener);
  },
  onSystemHudUpdate: (cb: (hud: unknown) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, hud: unknown) => cb(hud);
    ipcRenderer.on('system-hud-update', listener);
    return () => ipcRenderer.removeListener('system-hud-update', listener);
  },
  getFilePath: (file: File) => webUtils.getPathForFile(file),
  getShelfFiles: () => ipcRenderer.invoke('shelf:get'),
  addShelfFiles: (filePaths: string[]) => ipcRenderer.invoke('shelf:add', filePaths),
  removeShelfFile: (id: string) => ipcRenderer.invoke('shelf:remove', id),
  openShelfFile: (filePath: string) => ipcRenderer.invoke('shelf:open', filePath),
  copyShelfPath: (filePath: string) => ipcRenderer.invoke('shelf:copyPath', filePath),
  startShelfDrag: (filePath: string) => ipcRenderer.send('shelf:startDrag', filePath),
  getLoginItem: () => ipcRenderer.invoke('app:get-login-item'),
  setLoginItem: (openAtLogin: boolean) => ipcRenderer.invoke('app:set-login-item', openAtLogin),
  resetWindowAndConfig: () => ipcRenderer.invoke('app:reset-config'),
  completeOnboarding: (payload: {
    userProfile: 'standard' | 'developer';
    launchOnStartup: boolean;
  }) => ipcRenderer.invoke('onboarding:complete', payload),
  replayOnboarding: () => ipcRenderer.invoke('onboarding:replay'),
  getAgentCheckerState: () => ipcRenderer.invoke('agent-checker:get'),
  dismissAgentAlert: () => ipcRenderer.invoke('agent-checker:dismiss'),
  testAgentAlert: () => ipcRenderer.invoke('agent-checker:test'),
  pickAgentLogFile: () => ipcRenderer.invoke('agent-checker:pick-log'),
  pickAgentFolder: () => ipcRenderer.invoke('agent-checker:pick-folder'),
  openIssueReport: () => ipcRenderer.invoke('open-issue-report'),
  onAgentCheckerUpdate: (cb: (state: unknown) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, state: unknown) => cb(state);
    ipcRenderer.on('agent-checker:update', listener);
    return () => ipcRenderer.removeListener('agent-checker:update', listener);
  },
});
