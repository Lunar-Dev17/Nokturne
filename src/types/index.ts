export type TabId = 'island' | 'today' | 'stats' | 'clipboard' | 'apps' | 'autostart' | 'wallpaper' | 'settings';
export interface TodoItem {
  id: string;
  text: string;
  completed: boolean;
  dueTime?: string;
  notified?: boolean;
}
export interface ClipboardItem {
  id: string;
  text: string;
  timestamp: number;
  pinned?: boolean;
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
export interface WallpaperItem {
  id: string;
  name: string;
  path: string;
  dataUrl: string;
}
export interface TimerState {
  mode: 'focus' | 'break';
  running: boolean;
  remainingSec: number;
  totalSec: number;
}
export interface LoadoutConfig {
  soul: string;
  personality: string;
  voice: string;
  drop: string;
  appearance: string;
}
export interface SelectionBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface CircleAskResult {
  mode: 'ask' | 'both';
  bounds: SelectionBounds;
  imageDataUrl?: string | null;
  prompt?: string;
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
export type UserProfile = 'standard' | 'developer';

export interface AgentCheckerConfig {
  processCheckEnabled: boolean;
  processExitAlert: boolean;
  logFilePath: string;
  quietTimeoutSec: number;
  soundAlert: boolean;
  customKeywords: string[];
}

export interface ActiveAgentGroup {
  id: string;
  label: string;
  count: number;
}

export interface AgentAlert {
  id: string;
  kind: 'done' | 'error';
  title: string;
  detail: string;
  timestamp: number;
}

export interface AgentCheckerState {
  enabled: boolean;
  activeAgents: ActiveAgentGroup[];
  watchingLog: boolean;
  watchKind: 'none' | 'file' | 'folder';
  logFilePath: string;
  lastPollAt: number | null;
  lastActivityAt: number | null;
  latestAlert: AgentAlert | null;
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
  hasCompletedOnboarding?: boolean;
  userProfile?: UserProfile;
  launchOnStartup?: boolean;
  agentChecker?: AgentCheckerConfig;
  loadout: LoadoutConfig;
}
export interface LyricsLine {
  timeMs: number;
  text: string;
}
export interface LyricsResult {
  found: boolean;
  instrumental?: boolean;
  synced: LyricsLine[];
  plain?: string[];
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
export interface SystemHudState {
  kind: 'volume' | 'brightness';
  value: number;
  muted?: boolean;
}
export interface ShelfFile {
  id: string;
  name: string;
  path: string;
  iconDataUrl?: string | null;
  previewText?: string | null;
}
export interface MediaSessionInfo {
  active: boolean;
  title?: string;
  artist?: string;
  album?: string;
  status?: 'Playing' | 'Paused' | 'Stopped' | 'Closed' | string;
  position?: number;
  duration?: number;
  thumbnail?: string | null;
}
declare global {
  interface Window {
    electronAPI?: {
      setIgnoreMouse: (ignore: boolean) => void;
      openCircleOverlay: () => void;
      closeCircleOverlay: () => void;
      submitCircleAsk: (payload: {
        mode: 'ask' | 'both';
        bounds: SelectionBounds;
        prompt?: string;
      }) => void;
      onCircleAskResult: (cb: (payload: CircleAskResult) => void) => () => void;
      controlMedia: (action: 'playpause' | 'next' | 'prev') => void;
      seekMedia: (seconds: number) => void;
      onMediaSessionUpdate: (cb: (info: MediaSessionInfo) => void) => () => void;
      getAppIcon: (target: string) => Promise<string | null>;
      getClipboardHistory: () => Promise<ClipboardItem[]>;
      copyClipboardItem: (text: string) => Promise<void>;
      pasteClipboardItem: (text: string) => Promise<void>;
      togglePinClipboardItem: (id: string) => Promise<ClipboardItem[]>;
      deleteClipboardItem: (id: string) => Promise<ClipboardItem[]>;
      openClipboardUrl: (url: string) => Promise<boolean>;
      clearClipboardHistory: () => Promise<ClipboardItem[]>;
      onClipboardUpdate: (cb: (items: ClipboardItem[]) => void) => () => void;
      onOpenClipboardSearch: (cb: () => void) => () => void;
      getSystemStats: () => Promise<SystemStats>;
      onStatsUpdate: (cb: (stats: SystemStats) => void) => () => void;
      getPowerStatus: () => Promise<PowerStatus>;
      setPowerMode: (mode: PowerModeLabel) => Promise<{
        ok: boolean;
        status: PowerStatus;
        error?: string;
      }>;
      getApps: () => Promise<PinnedApp[]>;
      addApp: (app: {
        name: string;
        target: string;
      }) => Promise<PinnedApp[]>;
      removeApp: (id: string) => Promise<PinnedApp[]>;
      launchApp: (target: string) => Promise<{
        ok: boolean;
        error?: string;
      }>;
      getAutostartItems: () => Promise<AutostartItem[]>;
      toggleAutostartItem: (id: string) => Promise<AutostartItem[]>;
      getWallpapers: () => Promise<{
        items: WallpaperItem[];
        activePath: string;
      }>;
      setWallpaperPath: (filePath: string) => Promise<{
        ok: boolean;
        error?: string;
      }>;
      pickCustomWallpaper: () => Promise<{
        items: WallpaperItem[];
        activePath: string;
      } | null>;
      resizeIslandWindow: (width: number, height: number) => void;
      onIslandBlur: (cb: () => void) => () => void;
      moveIslandWindow: (dx: number) => void;
      snapIslandWindow: () => void;
      timerGetState: () => Promise<TimerState>;
      timerStart: () => Promise<TimerState>;
      timerPause: () => Promise<TimerState>;
      timerReset: () => Promise<TimerState>;
      timerSwitchMode: (mode: 'focus' | 'break') => Promise<TimerState>;
      onTimerTick: (cb: (state: TimerState) => void) => () => void;
      getLyrics: (payload: {
        title: string;
        artist: string;
        duration?: number;
      }) => Promise<LyricsResult>;
      onFullscreenChange: (cb: (hidden: boolean) => void) => () => void;
      onDisplayMetrics: (cb: (metrics: {
        width: number;
      }) => void) => () => void;
      onWallpaperUpdated: (cb: () => void) => () => void;
      onSystemHudUpdate: (cb: (hud: SystemHudState) => void) => () => void;
      getFilePath: (file: File) => string;
      getShelfFiles: () => Promise<ShelfFile[]>;
      addShelfFiles: (filePaths: string[]) => Promise<ShelfFile[]>;
      removeShelfFile: (id: string) => Promise<ShelfFile[]>;
      openShelfFile: (filePath: string) => Promise<void>;
      copyShelfPath: (filePath: string) => Promise<void>;
      startShelfDrag: (filePath: string) => void;
      getLoginItem: () => Promise<boolean>;
      setLoginItem: (openAtLogin: boolean) => Promise<boolean>;
      resetWindowAndConfig: () => Promise<{
        ok: boolean;
        settings?: AppSettings;
      }>;
      completeOnboarding: (payload: {
        userProfile: UserProfile;
        launchOnStartup: boolean;
      }) => Promise<AppSettings>;
      replayOnboarding: () => Promise<void>;
      getAgentCheckerState: () => Promise<AgentCheckerState>;
      dismissAgentAlert: () => Promise<AgentCheckerState>;
      testAgentAlert: () => Promise<{ ok: boolean; state: AgentCheckerState }>;
      pickAgentLogFile: () => Promise<string | null>;
      pickAgentFolder: () => Promise<string | null>;
      openIssueReport: () => Promise<boolean>;
      onAgentCheckerUpdate: (cb: (state: AgentCheckerState) => void) => () => void;
      getSettings: () => Promise<AppSettings>;
      saveSettings: (settings: Partial<AppSettings>) => Promise<AppSettings>;
      askGeminiVision: (payload: {
        prompt: string;
        imageDataUrl?: string | null;
      }) => Promise<{
        ok: boolean;
        text?: string;
        error?: string;
      }>;
      onVoiceHotkeyToggle: (cb: () => void) => () => void;
      processVoiceAudio: (payload: {
        audioBase64: string;
        mimeType: string;
      }) => Promise<{
        ok: boolean;
        status?: string;
        transcript?: string;
        error?: string;
      }>;
      runTextCommand: (text: string) => Promise<{
        ok: boolean;
        status?: string;
        error?: string;
      }>;
      getQuickToggles: () => Promise<QuickTogglesState>;
      toggleQuickControl: (key: keyof QuickTogglesState) => Promise<{
        ok: boolean;
        state: QuickTogglesState;
        openedSettings?: boolean;
        error?: string;
      }>;
      toggleDarkMode: (enabled: boolean) => Promise<{
        ok: boolean;
        status: string;
      }>;
      getTasks: () => Promise<TodoItem[]>;
      addTask: (payload: {
        text: string;
        dueTime?: string;
      }) => Promise<TodoItem[]>;
      toggleTask: (id: string) => Promise<TodoItem[]>;
      deleteTask: (id: string) => Promise<TodoItem[]>;
      onTasksUpdate: (cb: (tasks: TodoItem[]) => void) => () => void;
      onSchedulerAlert: (cb: (task: TodoItem) => void) => () => void;
    };
  }
}
