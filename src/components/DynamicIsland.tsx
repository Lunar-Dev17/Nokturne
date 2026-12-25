import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Battery,
  BatteryCharging,
  Check,
  Copy,
  FileText,
  FileUp,
  Maximize2,
  Mic2,
  Minimize2,
  Music2,
  Pause,
  Play,
  Scan,
  SkipBack,
  SkipForward,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CircleAskResult,
  LyricsResult,
  MediaSessionInfo,
  PowerStatus,
  ShelfFile,
  SystemHudState,
  TabId,
  TimerState,
} from '../types';
import { applyLunarAccent, extractAccentFromDataUrl } from '../utils/accent';
import {
  applyThemeTokens,
  DEFAULT_THEME_TOKENS,
  resolveThemeTokens,
} from '../utils/theme';
import {
  playCollapse,
  playDropPop,
  playExpand,
  playPastePop,
  playRecordStart,
  playTick,
  playTimerDone,
  setSoundEnabled,
} from '../utils/sound';
import { LunarOrb, SpiritMood } from './LunarOrb';
import { IslandTab } from './tabs/IslandTab';
import { TodayTab } from './tabs/TodayTab';
import { StatsTab } from './tabs/StatsTab';
import { ClipboardTab } from './tabs/ClipboardTab';
import { AppsTab } from './tabs/AppsTab';
import { AutostartTab } from './tabs/AutostartTab';
import { WallpaperTab } from './tabs/WallpaperTab';
import { SettingsTab } from './tabs/SettingsTab';

interface DynamicIslandProps {
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}

type IslandMode = 'idle' | 'media' | 'expanded';

const TABS: { id: TabId; label: string }[] = [
  { id: 'island', label: 'Island' },
  { id: 'today', label: 'Today' },
  { id: 'stats', label: 'Stats' },
  { id: 'clipboard', label: 'Clipboard' },
  { id: 'apps', label: 'Apps' },
  { id: 'autostart', label: 'Autostart' },
  { id: 'wallpaper', label: 'Wallpaper' },
  { id: 'settings', label: 'Settings' },
];

const SPRING_CONFIG = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 26,
  mass: 0.75,
};

const BUTTON_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 24,
};

const CONTENT_FADE = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.14, delay: 0.03, ease: 'easeOut' as const } },
  exit: { opacity: 0, transition: { duration: 0.05, ease: 'easeOut' as const } },
};

const TAB_SLIDE_VARIANTS = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 14 }),
  center: { opacity: 1, x: 0 },
  exit: (dir: number) => ({ opacity: 0, x: -dir * 14 }),
};

function formatTimer(sec: number) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function MicWaveform({ levels }: { levels: number[] }) {
  return (
    <div className="flex items-center gap-[3px] h-4">
      {levels.map((lvl, i) => {
        const isSilent = lvl < 0.04;
        return (
          <motion.span
            key={i}
            animate={
              isSilent
                ? { height: ['4px', '7px', '4px'] }
                : { height: `${Math.max(4, Math.min(16, Math.round(4 + lvl * 13)))}px` }
            }
            transition={
              isSilent
                ? { duration: 1.4, repeat: Infinity, delay: i * 0.12, ease: 'easeInOut' }
                : { type: 'spring', stiffness: 520, damping: 26 }
            }
            style={{ backgroundColor: 'var(--lunar-accent, #f4f4f5)' }}
            className="w-[3px] rounded-full"
          />
        );
      })}
    </div>
  );
}

function AudioEqualizer({ active }: { active: boolean }) {
  if (!active) {
    return (
      <span className="w-1.5 h-1.5 rounded-full bg-zinc-500" />
    );
  }
  return (
    <div className="flex items-end gap-[2px] h-3">
      {[0.4, 0.9, 0.6].map((delay, i) => (
        <motion.span
          key={i}
          animate={{ height: ['4px', '11px', '5px', '9px', '4px'] }}
          transition={{
            duration: 1.1,
            repeat: Infinity,
            delay,
            ease: 'easeInOut',
          }}
          style={{ backgroundColor: 'var(--lunar-accent, #f4f4f5)' }}
          className="w-[2px] rounded-full"
        />
      ))}
    </div>
  );
}

export function DynamicIsland({ onMouseEnter, onMouseLeave }: DynamicIslandProps) {
  const [mode, setMode] = useState<IslandMode>('idle');
  const [isHovered, setIsHovered] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [shelfFiles, setShelfFiles] = useState<ShelfFile[]>([]);
  const [externalPrompt, setExternalPrompt] = useState<{ id: number; text: string } | null>(null);
  const [hudState, setHudState] = useState<SystemHudState | null>(null);
  const hudTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('island');
  const [tabDirection, setTabDirection] = useState(1);
  const [clipboardFocusKey, setClipboardFocusKey] = useState(0);
  const [aiBusy, setAiBusy] = useState(false);
  const [scrubHoverPct, setScrubHoverPct] = useState<number | null>(null);
  const [elasticScrub, setElasticScrub] = useState(0);
  const [sparkKey, setSparkKey] = useState(0);
  const prevTimerRunningRef = useRef(false);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const [statusChip, setStatusChip] = useState<string | null>(null);
  const [thumbFailed, setThumbFailed] = useState(false);
  const [circleCapture, setCircleCapture] = useState<CircleAskResult | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [micLevels, setMicLevels] = useState<number[]>([0.2, 0.35, 0.5, 0.35, 0.2, 0.3, 0.2]);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micAudioCtxRef = useRef<AudioContext | null>(null);
  const micAnalyserRef = useRef<AnalyserNode | null>(null);
  const micRafRef = useRef<number | null>(null);
  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resizeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastWinSizeRef = useRef<{ w: number; h: number }>({ w: 240, h: 44 });
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragStartXRef = useRef<number | null>(null);
  const dragMovedRef = useRef(false);
  const activeLyricRef = useRef<HTMLDivElement | null>(null);

  const [isFullscreenHidden, setIsFullscreenHidden] = useState(false);
  const [displayScale, setDisplayScale] = useState(1);
  const [showLyrics, setShowLyrics] = useState(false);
  const [lyrics, setLyrics] = useState<LyricsResult | null>(null);
  const lastLyricsTrackRef = useRef<string>('');
  const [playRippleKey, setPlayRippleKey] = useState(0);
  const notchRef = useRef<HTMLDivElement | null>(null);
  const themeAccentRef = useRef<string>(DEFAULT_THEME_TOKENS.accent);
  const [activeThemeId, setActiveThemeId] = useState<string>('default');
  const [powerStatus, setPowerStatus] = useState<PowerStatus | null>(null);

  const [timerState, setTimerState] = useState<TimerState>({
    mode: 'focus',
    running: false,
    remainingSec: 25 * 60,
    totalSec: 25 * 60,
  });

  useEffect(() => {
    window.electronAPI?.timerGetState().then((s) => {
      if (s) setTimerState(s);
    });
    const unsub = window.electronAPI?.onTimerTick((s) => {
      if (!s) return;
      if (prevTimerRunningRef.current && !s.running && s.remainingSec === 0) {
        playTimerDone();
        setSparkKey((k) => k + 1);
      }
      prevTimerRunningRef.current = s.running;
      setTimerState(s);
    });
    return () => unsub?.();
  }, []);

  const showStatusChip = useCallback((msg: string, ms = 1500) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setStatusChip(msg);
    toastTimeoutRef.current = setTimeout(() => setStatusChip(null), ms);
  }, []);

  useEffect(() => {
    const fetchPower = () => {
      window.electronAPI?.getPowerStatus().then((p) => {
        if (p) setPowerStatus(p);
      });
    };
    fetchPower();
    const t = setInterval(fetchPower, 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    window.electronAPI?.getSettings().then((s) => {
      if (!s) return;
      if (typeof s.uiSounds === 'boolean') {
        setSoundEnabled(s.uiSounds);
      }
      const tokens = resolveThemeTokens(s.activeThemeId, s.customThemes);
      themeAccentRef.current = tokens.accent;
      setActiveThemeId(s.activeThemeId || 'default');
      applyThemeTokens(tokens);
    });
    const onThemeChange = (e: Event) => {
      const detail = (e as CustomEvent<{ accent?: string; activeThemeId?: string }>).detail;
      if (detail?.accent) themeAccentRef.current = detail.accent;
      if (detail?.activeThemeId) setActiveThemeId(detail.activeThemeId);
    };
    window.addEventListener('lunar-theme-change', onThemeChange);
    return () => window.removeEventListener('lunar-theme-change', onThemeChange);
  }, []);

  const cleanupMicResources = useCallback(() => {
    if (micRafRef.current !== null) {
      cancelAnimationFrame(micRafRef.current);
      micRafRef.current = null;
    }
    if (micAnalyserRef.current) {
      try {
        micAnalyserRef.current.disconnect();
      } catch {
        // ignore
      }
      micAnalyserRef.current = null;
    }
    if (micAudioCtxRef.current) {
      micAudioCtxRef.current.close().catch(() => {});
      micAudioCtxRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
  }, []);

  const toggleVoiceRecording = useCallback(async () => {
    if (isListening && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsListening(false);
      cleanupMicResources();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;

      // Setup live Web Audio AnalyserNode for reactive waveform
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        const ctx = new Ctx();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 32;
        analyser.smoothingTimeConstant = 0.72;
        source.connect(analyser);
        micAudioCtxRef.current = ctx;
        micAnalyserRef.current = analyser;

        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          if (!micAnalyserRef.current) return;
          micAnalyserRef.current.getByteFrequencyData(data);
          const bars = [1, 2, 3, 4, 5, 6, 7].map((idx) => (data[idx] || 0) / 255);
          setMicLevels(bars);
          micRafRef.current = requestAnimationFrame(tick);
        };
        micRafRef.current = requestAnimationFrame(tick);
      }

      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        cleanupMicResources();
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = async () => {
          const dataUrl = String(reader.result || '');
          const base64 = dataUrl.split(',')[1] || '';
          if (!base64) return;
          setIsThinking(true);
          const res = await window.electronAPI?.processVoiceAudio({
            audioBase64: base64,
            mimeType: 'audio/webm',
          });
          setIsThinking(false);
          if (res?.ok && res.status) {
            if (res.status.toLowerCase().includes('pasted')) {
              playPastePop();
              setSparkKey((k) => k + 1);
            }
            showStatusChip(res.status, 1500);
          } else if (res?.error) {
            showStatusChip(res.error, 2400);
          }
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      playRecordStart();
      setIsListening(true);
    } catch {
      cleanupMicResources();
      showStatusChip('Mic access denied', 1800);
    }
  }, [isListening, showStatusChip, cleanupMicResources]);

  const [media, setMedia] = useState<MediaSessionInfo>({
    active: false,
    title: 'Nothing playing',
    artist: 'No active media session',
    status: 'Stopped',
    position: 0,
    duration: 0,
    thumbnail: null,
  });

  useEffect(() => {
    const unsub = window.electronAPI?.onMediaSessionUpdate((info) => {
      setThumbFailed(false);
      setMedia(info);
    });
    return () => unsub?.();
  }, []);

  useEffect(() => {
    if (!media.active || media.status !== 'Playing') return;
    const timer = setInterval(() => {
      setMedia((prev) => {
        if (!prev.active || prev.status !== 'Playing') return prev;
        const nextPos = (prev.position ?? 0) + 1;
        if (prev.duration && nextPos > prev.duration) return prev;
        return { ...prev, position: nextPos };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [media.active, media.status]);

  const selectTab = useCallback(
    (nextId: TabId) => {
      const curIdx = TABS.findIndex((t) => t.id === activeTab);
      const nextIdx = TABS.findIndex((t) => t.id === nextId);
      setTabDirection(nextIdx >= curIdx ? 1 : -1);
      setActiveTab(nextId);
    },
    [activeTab]
  );

  const handleOptimisticPlayPause = useCallback(() => {
    const currentlyPlaying = media.active && media.status === 'Playing';
    setMedia((prev) => ({
      ...prev,
      status: currentlyPlaying ? 'Paused' : 'Playing',
    }));
    setPlayRippleKey((k) => k + 1);
    playTick();
    window.electronAPI?.controlMedia('playpause');
    showStatusChip(currentlyPlaying ? 'Paused' : 'Playing', 1200);
  }, [media.active, media.status, showStatusChip]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (e.key === 'Escape' && mode !== 'idle') {
        playCollapse();
        setIsHovered(false);
        setMode('idle');
        return;
      }

      if (mode === 'expanded' && !inInput) {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          const idx = TABS.findIndex((t) => t.id === activeTab);
          const next = TABS[(idx + 1) % TABS.length].id;
          setTabDirection(1);
          setActiveTab(next);
          playTick();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          const idx = TABS.findIndex((t) => t.id === activeTab);
          const prev = TABS[(idx - 1 + TABS.length) % TABS.length].id;
          setTabDirection(-1);
          setActiveTab(prev);
          playTick();
        } else if (e.key === ' ') {
          e.preventDefault();
          handleOptimisticPlayPause();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, activeTab, handleOptimisticPlayPause]);

  useEffect(() => {
    window.electronAPI?.getShelfFiles().then((files) => {
      if (Array.isArray(files)) setShelfFiles(files);
    });
    return () => {
      if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
      if (hudTimeoutRef.current) clearTimeout(hudTimeoutRef.current);
      if (resizeTimerRef.current) clearTimeout(resizeTimerRef.current);
      cleanupMicResources();
    };
  }, [cleanupMicResources]);

  // Click-away auto-close when expanded (both inside document and on Electron window blur)
  useEffect(() => {
    if (mode !== 'expanded') return;
    const collapseFromOutside = () => {
      setIsHovered(false);
      setMode('idle');
      onMouseLeave();
    };
    const handleDocMouseDown = (e: MouseEvent) => {
      if (notchRef.current && !notchRef.current.contains(e.target as Node)) {
        collapseFromOutside();
      }
    };
    const unsubBlur = window.electronAPI?.onIslandBlur(() => {
      collapseFromOutside();
    });
    document.addEventListener('mousedown', handleDocMouseDown);
    return () => {
      document.removeEventListener('mousedown', handleDocMouseDown);
      unsubBlur?.();
    };
  }, [mode, onMouseLeave]);

  const openExpanded = useCallback(
    (nextTab?: TabId, nextHasShelf?: boolean) => {
      if (hoverTimeoutRef.current) {
        clearTimeout(hoverTimeoutRef.current);
        hoverTimeoutRef.current = null;
      }
      if (resizeTimerRef.current) {
        clearTimeout(resizeTimerRef.current);
        resizeTimerRef.current = null;
      }
      const hasShelf = nextHasShelf ?? shelfFiles.length > 0;
      const targetW = Math.round(760 * displayScale) + 4;
      const targetH = Math.round((hasShelf ? 420 : 380) * displayScale) + 4;
      lastWinSizeRef.current = { w: targetW, h: targetH };
      window.electronAPI?.resizeIslandWindow(targetW, targetH);
      onMouseEnter();
      playExpand();
      if (nextTab) selectTab(nextTab);
      setMode('expanded');
    },
    [displayScale, onMouseEnter, selectTab, shelfFiles.length]
  );

  useEffect(() => {
    const unsub = window.electronAPI?.onCircleAskResult((result) => {
      setCircleCapture(result);
      openExpanded('island');
      showStatusChip(
        `${result.mode === 'both' ? 'Both' : 'Ask'} · ${result.bounds.width}×${result.bounds.height}`,
        2600
      );
    });
    return () => unsub?.();
  }, [openExpanded, showStatusChip]);

  useEffect(() => {
    const unsubVoice = window.electronAPI?.onVoiceHotkeyToggle(() => {
      toggleVoiceRecording();
    });
    const unsubAlert = window.electronAPI?.onSchedulerAlert((task) => {
      showStatusChip(`Reminder: ${task.text}`, 3500);
    });
    const unsubFs = window.electronAPI?.onFullscreenChange((hidden) => {
      setIsFullscreenHidden(hidden);
    });
    const unsubMetrics = window.electronAPI?.onDisplayMetrics(({ width }) => {
      if (width > 2560) setDisplayScale(1.14);
      else if (width > 1920) setDisplayScale(1.07);
      else setDisplayScale(1);
    });
    const unsubClip = window.electronAPI?.onClipboardUpdate(() => {
      showStatusChip('Copied.', 1500);
    });
    const unsubWp = window.electronAPI?.onWallpaperUpdated(() => {
      showStatusChip('All set.', 1500);
    });
    const unsubHud = window.electronAPI?.onSystemHudUpdate((hud) => {
      setHudState(hud);
      if (hudTimeoutRef.current) clearTimeout(hudTimeoutRef.current);
      hudTimeoutRef.current = setTimeout(() => setHudState(null), 1200);
    });
    const unsubClipSearch = window.electronAPI?.onOpenClipboardSearch(() => {
      openExpanded('clipboard');
      setClipboardFocusKey((k) => k + 1);
    });
    return () => {
      unsubVoice?.();
      unsubAlert?.();
      unsubFs?.();
      unsubMetrics?.();
      unsubClip?.();
      unsubWp?.();
      unsubHud?.();
      unsubClipSearch?.();
    };
  }, [toggleVoiceRecording, showStatusChip, openExpanded]);

  // Functional ambient accent: theme accent when idle, crisp white when dictating, album-art tint for music, warm amber for active focus timer
  useEffect(() => {
    if (isListening) {
      applyLunarAccent('#f4f4f5');
    } else if (media.active && media.status === 'Playing' && media.thumbnail) {
      extractAccentFromDataUrl(media.thumbnail).then(applyLunarAccent);
    } else if (timerState.running && timerState.mode === 'focus') {
      applyLunarAccent('#f59e0b');
    } else {
      applyLunarAccent(themeAccentRef.current || DEFAULT_THEME_TOKENS.accent);
    }
  }, [isListening, media.active, media.status, media.thumbnail, timerState.running, timerState.mode, activeThemeId]);

  // Fetch LRCLIB synced lyrics when track changes
  useEffect(() => {
    if (!media.active || !media.title) {
      lastLyricsTrackRef.current = '';
      setLyrics(null);
      setShowLyrics(false);
      return;
    }
    const key = `${media.title}|${media.artist || ''}`;
    if (key === lastLyricsTrackRef.current) return;
    lastLyricsTrackRef.current = key;
    setShowLyrics(false);
    window.electronAPI
      ?.getLyrics({
        title: media.title,
        artist: media.artist || '',
        duration: media.duration,
      })
      .then((res) => {
        if (res) setLyrics(res);
      });
  }, [media.active, media.title, media.artist, media.duration]);

  const handleWheel = (e: React.WheelEvent) => {
    if (mode !== 'expanded' && e.deltaY > 10) {
      openExpanded();
    }
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(true);
    onMouseEnter();
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDraggingFile) setIsDraggingFile(true);
    onMouseEnter();
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDraggingFile(false);
      if (notchRef.current && !notchRef.current.matches(':hover')) {
        onMouseLeave();
      }
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(false);
    const dropped = Array.from(e.dataTransfer.files);
    const paths = dropped
      .map((f) => window.electronAPI?.getFilePath(f) || '')
      .filter(Boolean);
    if (paths.length > 0) {
      const updated = await window.electronAPI?.addShelfFiles(paths);
      if (updated) setShelfFiles(updated);
      playDropPop();
      setSparkKey((k) => k + 1);
      openExpanded(undefined, (updated?.length ?? shelfFiles.length) > 0);
      showStatusChip(`Stashed ${dropped.length} file${dropped.length > 1 ? 's' : ''}`, 1500);
    } else if (notchRef.current && !notchRef.current.matches(':hover')) {
      onMouseLeave();
    }
  };

  const isPlaying = media.active && media.status === 'Playing';
  const duration = media.duration ?? 0;
  const position = media.position ?? 0;
  const progressPct =
    duration > 0 ? Math.min(100, Math.round((position / duration) * 100)) : 0;

  const timerActive =
    timerState.running || timerState.remainingSec < timerState.totalSec;
  const isSplitActivity = isPlaying && timerActive;

  // Hovering the idle notch expands it horizontally into the Media Shelf
  const effectiveMode: IslandMode | 'drop' | 'listening' | 'thinking' | 'hud' = isDraggingFile
    ? 'drop'
    : isListening
    ? 'listening'
    : isThinking
    ? 'thinking'
    : mode === 'expanded'
    ? 'expanded'
    : hudState
    ? 'hud'
    : mode === 'media' || isHovered
    ? 'media'
    : 'idle';

  const posMs = position * 1000;
  const syncedLines = lyrics?.synced || [];
  const hasLyrics = Boolean(
    lyrics?.found && (syncedLines.length > 0 || (lyrics.plain && lyrics.plain.length > 0) || lyrics.instrumental)
  );
  const lyricsOpen = showLyrics && hasLyrics;

  const baseWidth =
    effectiveMode === 'expanded'
      ? 760
      : effectiveMode === 'media'
      ? 400
      : effectiveMode === 'drop'
      ? 320
      : effectiveMode === 'hud'
      ? 248
      : effectiveMode === 'listening' || effectiveMode === 'thinking'
      ? 236
      : statusChip
      ? 236
      : isSplitActivity
      ? 288
      : isPlaying
      ? 244
      : 220;
  const baseHeight =
    effectiveMode === 'expanded'
      ? shelfFiles.length > 0
        ? 420
        : 380
      : effectiveMode === 'media'
      ? lyricsOpen
        ? 216
        : 86
      : effectiveMode === 'drop'
      ? 76
      : 40;

  const pillWidth = Math.max(160, Math.round(baseWidth * displayScale));
  const pillHeight = Math.max(38, Math.round(baseHeight * displayScale));

  // Sync Electron BrowserWindow bounds to current notch size so no transparent/black strip lingers
  useEffect(() => {
    const extraH = statusChip && effectiveMode !== 'idle' ? 36 : 0;
    const targetW = pillWidth + 4;
    const targetH = pillHeight + extraH + 4;
    const prev = lastWinSizeRef.current;

    if (resizeTimerRef.current) {
      clearTimeout(resizeTimerRef.current);
      resizeTimerRef.current = null;
    }

    if (targetW > prev.w || targetH > prev.h) {
      lastWinSizeRef.current = { w: targetW, h: targetH };
      window.electronAPI?.resizeIslandWindow(targetW, targetH);
    } else if (targetW < prev.w || targetH < prev.h) {
      resizeTimerRef.current = setTimeout(() => {
        lastWinSizeRef.current = { w: targetW, h: targetH };
        window.electronAPI?.resizeIslandWindow(targetW, targetH);
      }, 230);
    }
  }, [pillWidth, pillHeight, statusChip, effectiveMode]);

  let activeLyricIdx = -1;
  for (let i = 0; i < syncedLines.length; i++) {
    if (posMs >= syncedLines[i].timeMs) activeLyricIdx = i;
    else break;
  }

  useEffect(() => {
    if (lyricsOpen && activeLyricRef.current) {
      activeLyricRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeLyricIdx, lyricsOpen]);

  const handlePointerEnter = () => {
    if (isFullscreenHidden) return;
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
    if (mode === 'idle' && !isHovered) {
      if (resizeTimerRef.current) {
        clearTimeout(resizeTimerRef.current);
        resizeTimerRef.current = null;
      }
      const targetW = Math.round(400 * displayScale) + 4;
      const targetH = Math.round((lyricsOpen ? 216 : 86) * displayScale) + 4;
      if (targetW > lastWinSizeRef.current.w || targetH > lastWinSizeRef.current.h) {
        lastWinSizeRef.current = { w: targetW, h: targetH };
        window.electronAPI?.resizeIslandWindow(targetW, targetH);
      }
    }
    setIsHovered(true);
    onMouseEnter();
  };

  const handlePointerLeave = () => {
    if (dragStartXRef.current !== null) return;
    if (mode === 'expanded') {
      // Never collapse expanded view on mouse leave; only allow clicks outside to pass through
      onMouseLeave();
      return;
    }
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    hoverTimeoutRef.current = setTimeout(() => {
      setIsHovered(false);
      if (!isDraggingFile) onMouseLeave();
    }, 180);
  };

  const handleNotchMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button, input, select, nav')) return;
    dragStartXRef.current = e.screenX;
    dragMovedRef.current = false;

    const onMove = (ev: MouseEvent) => {
      if (dragStartXRef.current === null) return;
      const dx = ev.screenX - dragStartXRef.current;
      if (Math.abs(dx) > 3) {
        dragMovedRef.current = true;
      }
      if (dragMovedRef.current && dx !== 0) {
        window.electronAPI?.moveIslandWindow(dx);
        dragStartXRef.current = ev.screenX;
      }
    };

    const onUp = () => {
      if (dragMovedRef.current) {
        window.electronAPI?.snapIslandWindow();
      }
      dragStartXRef.current = null;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      if (notchRef.current && !notchRef.current.matches(':hover')) {
        handlePointerLeave();
      }
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const micEnergy =
    micLevels.reduce((sum, v) => sum + v, 0) / Math.max(1, micLevels.length);

  const idleMood: SpiritMood = isThinking
    ? 'thinking'
    : isListening
    ? 'listening'
    : isPlaying
    ? 'music'
    : 'idle';

  return (
    <div className="flex flex-col items-center w-full pointer-events-none">
      {/* True Top-Edge-Attached Physical Notch */}
      <motion.div
        ref={notchRef}
        initial={false}
        animate={{
          width: Math.max(160, pillWidth),
          height: Math.max(38, pillHeight),
          y: isFullscreenHidden ? -90 : 0,
          opacity: isFullscreenHidden ? 0 : 1,
        }}
        transition={SPRING_CONFIG}
        style={{
          minWidth: 160,
          minHeight: 38,
          backgroundColor: 'var(--lunar-bg, #08080c)',
          color: 'var(--lunar-text, #f4f4f5)',
          borderBottomLeftRadius:
            effectiveMode === 'expanded'
              ? 'calc(var(--lunar-radius, 20px) + 8px)'
              : 'var(--lunar-radius, 20px)',
          borderBottomRightRadius:
            effectiveMode === 'expanded'
              ? 'calc(var(--lunar-radius, 20px) + 8px)'
              : 'var(--lunar-radius, 20px)',
          borderLeft: isDraggingFile
            ? '1px solid var(--lunar-accent, #f4f4f5)'
            : '1px solid var(--lunar-border, rgba(255, 255, 255, 0.16))',
          borderRight: isDraggingFile
            ? '1px solid var(--lunar-accent, #f4f4f5)'
            : '1px solid var(--lunar-border, rgba(255, 255, 255, 0.16))',
          borderBottom: isDraggingFile
            ? '1px solid var(--lunar-accent, #f4f4f5)'
            : '1px solid var(--lunar-border, rgba(255, 255, 255, 0.16))',
        }}
        onMouseEnter={handlePointerEnter}
        onMouseLeave={handlePointerLeave}
        onMouseDown={handleNotchMouseDown}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onWheel={handleWheel}
        onClick={() => {
          if (dragMovedRef.current) {
            dragMovedRef.current = false;
            return;
          }
          if (effectiveMode === 'idle' || effectiveMode === 'media') {
            openExpanded();
          }
        }}
        className={`pointer-events-auto will-change-transform relative overflow-hidden flex flex-col min-w-[160px] min-h-[38px] ${
          effectiveMode === 'expanded' ? '' : 'cursor-pointer'
        }`}
      >
        {/* Subtle inner top hairline highlight (machined aluminum edge) */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-white/[0.06]" />
        {/* Animated AI edge sweep along top edge when thinking/processing */}
        {(isThinking || aiBusy) && (
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: '200%' }}
            transition={{ duration: 1.35, repeat: Infinity, ease: 'easeInOut' }}
            style={{
              background:
                'linear-gradient(90deg, transparent, var(--lunar-accent, #f4f4f5), transparent)',
            }}
            className="pointer-events-none absolute top-0 left-0 w-1/2 h-[2px] opacity-80"
          />
        )}
        <AnimatePresence initial={false}>
          {effectiveMode === 'idle' && (
            <motion.div
              key="idle"
              {...CONTENT_FADE}
              style={{
                width: Math.round(
                  (statusChip ? 236 : isSplitActivity ? 288 : isPlaying ? 244 : 220) * displayScale
                ),
                height: Math.round(40 * displayScale),
              }}
              className="absolute top-0 left-1/2 -translate-x-1/2 px-4 flex items-center justify-between gap-2.5 whitespace-nowrap"
            >
            {statusChip ? (
              <motion.div
                key={statusChip}
                initial={{ opacity: 0, scale: 0.88 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 460, damping: 24 }}
                className="w-full flex items-center justify-center gap-2"
              >
                {statusChip.toLowerCase().includes('pasted') ? (
                  <>
                    <LunarOrb size="sm" mood="success" burstKey={sparkKey} />
                    <Check
                      style={{ color: 'var(--lunar-accent, #f4f4f5)' }}
                      className="w-3.5 h-3.5 stroke-[2.5] shrink-0"
                    />
                  </>
                ) : (
                  <LunarOrb size="sm" mood="success" burstKey={sparkKey} />
                )}
                <span className="text-xs font-medium tracking-tight text-white truncate">
                  {statusChip}
                </span>
              </motion.div>
            ) : isSplitActivity ? (
              <>
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  {media.thumbnail && !thumbFailed ? (
                    <img
                      src={media.thumbnail}
                      alt={media.title || 'Cover'}
                      onError={() => setThumbFailed(true)}
                      className="w-6 h-6 rounded-md object-cover shrink-0"
                    />
                  ) : (
                    <LunarOrb size="sm" active />
                  )}
                  <span className="text-xs font-medium tracking-tight text-white/95 truncate">
                    {media.title || 'Playing'}
                  </span>
                  <AudioEqualizer active />
                </div>

                <span className="w-px h-4 bg-white/10 shrink-0" />

                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      timerState.running
                        ? timerState.mode === 'focus'
                          ? 'bg-amber-400 animate-pulse'
                          : 'bg-zinc-200 animate-pulse'
                        : 'bg-zinc-500'
                    }`}
                  />
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      timerState.running ? 'text-white' : 'text-zinc-400'
                    }`}
                  >
                    {formatTimer(timerState.remainingSec)}
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2.5 min-w-0">
                  {isPlaying && media.thumbnail && !thumbFailed ? (
                    <img
                      src={media.thumbnail}
                      alt={media.title || 'Cover'}
                      onError={() => setThumbFailed(true)}
                      className="w-6 h-6 rounded-md object-cover shrink-0"
                    />
                  ) : (
                    <LunarOrb size="sm" mood={idleMood} burstKey={sparkKey} />
                  )}
                  <span className="text-xs font-medium tracking-tight text-white/95 truncate">
                    {isPlaying && media.title ? media.title : 'Lunar'}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {timerActive && (
                    <span
                      className={`text-xs font-semibold tabular-nums ${
                        timerState.running
                          ? timerState.mode === 'focus'
                            ? 'text-amber-400'
                            : 'text-zinc-100'
                          : 'text-zinc-400'
                      }`}
                    >
                      {formatTimer(timerState.remainingSec)}
                    </span>
                  )}
                  {powerStatus?.hasBattery &&
                    (powerStatus.charging || powerStatus.percent <= 25) && (
                      <span className="flex items-center gap-0.5 text-[10px] font-medium tabular-nums text-zinc-300">
                        {powerStatus.charging ? (
                          <BatteryCharging className="w-3 h-3 text-zinc-200" />
                        ) : (
                          <Battery className="w-3 h-3 text-amber-400" />
                        )}
                        {powerStatus.percent}%
                      </span>
                    )}
                  <AudioEqualizer active={isPlaying} />
                </div>
              </>
            )}
          </motion.div>
        )}

        {effectiveMode === 'thinking' && (
          <motion.div
            key="thinking"
            {...CONTENT_FADE}
            className="absolute inset-0 w-full h-full px-4 flex items-center justify-between"
          >
            <div className="flex items-center gap-2.5">
              <LunarOrb size="sm" mood="thinking" />
              <span className="text-xs font-medium tracking-tight text-white/95">
                Transcribing...
              </span>
            </div>
            <motion.span
              animate={{ scale: [0.85, 1.35, 0.85], opacity: [0.6, 1, 0.6] }}
              transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
              style={{ backgroundColor: 'var(--lunar-accent, #f4f4f5)' }}
              className="w-2.5 h-2.5 rounded-full"
            />
          </motion.div>
        )}

        {effectiveMode === 'listening' && (
          <motion.div
            key="listening"
            {...CONTENT_FADE}
            onClick={(e) => {
              e.stopPropagation();
              toggleVoiceRecording();
            }}
            className="absolute inset-0 w-full h-full px-4 flex items-center justify-between cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <LunarOrb size="sm" mood="listening" micEnergy={micEnergy} />
              <span className="text-xs font-medium tracking-tight text-zinc-100">
                Listening...
              </span>
            </div>
            <MicWaveform levels={micLevels} />
          </motion.div>
        )}

        {effectiveMode === 'hud' && hudState && (
          <motion.div
            key="hud"
            {...CONTENT_FADE}
            className="absolute inset-0 w-full h-full px-4 flex items-center gap-3"
          >
            {hudState.kind === 'brightness' ? (
              <Sun className="w-4 h-4 text-amber-300 shrink-0" />
            ) : hudState.muted ? (
              <VolumeX className="w-4 h-4 text-zinc-400 shrink-0" />
            ) : (
              <Volume2
                style={{ color: 'var(--lunar-accent, #f4f4f5)' }}
                className="w-4 h-4 shrink-0"
              />
            )}

            <div className="flex-1 h-[4px] rounded-full bg-white/10 overflow-hidden">
              <motion.div
                animate={{ width: `${hudState.muted ? 0 : hudState.value}%` }}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                style={{ backgroundColor: 'var(--lunar-accent, #f4f4f5)' }}
                className="h-full rounded-full"
              />
            </div>

            <span className="text-[11px] font-semibold tabular-nums text-white/95 w-10 text-right shrink-0">
              {hudState.muted ? 'Muted' : `${hudState.value}%`}
            </span>
          </motion.div>
        )}

        {effectiveMode === 'drop' && (
          <motion.div
            key="drop"
            {...CONTENT_FADE}
            className="absolute inset-0 w-full h-full px-4 flex items-center justify-center gap-3"
          >
            <div className="w-9 h-9 rounded-xl bg-[#121216] border border-white/[0.10] flex items-center justify-center text-zinc-200">
              <FileUp className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-medium tracking-tight text-white">
                Drop to stash
              </div>
              <div className="text-[11px] text-white/45">
                Save to Lunar Shelf or ask AI
              </div>
            </div>
          </motion.div>
        )}

        {effectiveMode === 'media' && (
          <motion.div
            key="media"
            {...CONTENT_FADE}
            style={{
              width: Math.round(400 * displayScale),
              height: Math.round((lyricsOpen ? 216 : 86) * displayScale),
            }}
            className="absolute top-0 left-1/2 -translate-x-1/2 p-3.5 flex flex-col justify-between gap-2.5"
          >
            <div className="flex items-center justify-between gap-3">
              {/* Left: Cover Art with subtle --lunar-accent glow behind thumbnail ONLY */}
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="relative shrink-0">
                  {media.thumbnail && !thumbFailed ? (
                    <img
                      src={media.thumbnail}
                      alt={media.title || 'Cover'}
                      onError={() => setThumbFailed(true)}
                      className="relative w-10 h-10 rounded-lg object-cover bg-[#121216] border border-white/[0.10]"
                    />
                  ) : (
                    <div className="relative w-10 h-10 rounded-lg bg-[#121216] border border-white/[0.10] flex items-center justify-center">
                      <Music2 className="w-4 h-4 text-zinc-400" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold tracking-tight text-white truncate max-w-[180px]">
                    {media.active && media.title ? media.title : 'Lunar'}
                  </div>
                  <div className="text-[11px] text-zinc-400 truncate max-w-[180px]">
                    {media.active && media.artist
                      ? media.artist
                      : 'Scroll down for Control Centre'}
                  </div>
                </div>
              </div>

              {/* Right: Tactile Transport Controls + Lyrics & Expand */}
              <div className="flex items-center gap-1 shrink-0">
                <motion.button
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.9 }}
                  transition={BUTTON_SPRING}
                  onClick={(e) => {
                    e.stopPropagation();
                    playTick();
                    window.electronAPI?.controlMedia('prev');
                  }}
                  className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/15 transition-colors"
                  title="Previous"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </motion.button>
                <div className="relative flex items-center justify-center">
                  {playRippleKey > 0 && (
                    <motion.span
                      key={playRippleKey}
                      initial={{ scale: 0.8, opacity: 0.55 }}
                      animate={{ scale: 1.85, opacity: 0 }}
                      transition={{ duration: 0.45, ease: 'easeOut' }}
                      style={{ borderColor: 'var(--lunar-accent, #f4f4f5)' }}
                      className="pointer-events-none absolute inset-0 rounded-full border-2"
                    />
                  )}
                  <motion.button
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.9 }}
                    transition={BUTTON_SPRING}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOptimisticPlayPause();
                    }}
                    className="relative p-1.5 rounded-full bg-white/10 hover:bg-white/15 text-white transition-colors"
                    title={isPlaying ? 'Pause' : 'Play'}
                  >
                    {isPlaying ? (
                      <Pause className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                  </motion.button>
                </div>
                <motion.button
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.9 }}
                  transition={BUTTON_SPRING}
                  onClick={(e) => {
                    e.stopPropagation();
                    playTick();
                    window.electronAPI?.controlMedia('next');
                  }}
                  className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/15 transition-colors"
                  title="Next"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </motion.button>
                {hasLyrics && (
                  <motion.button
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.9 }}
                    transition={BUTTON_SPRING}
                    onClick={(e) => {
                      e.stopPropagation();
                      playTick();
                      setShowLyrics((v) => !v);
                    }}
                    className={`p-1.5 rounded-full transition-colors ${
                      lyricsOpen
                        ? 'bg-white/15 text-white'
                        : 'text-zinc-400 hover:text-white hover:bg-white/15'
                    }`}
                    title="Synced Lyrics"
                  >
                    <Mic2 className="w-3.5 h-3.5" />
                  </motion.button>
                )}
                <motion.button
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.9 }}
                  transition={BUTTON_SPRING}
                  onClick={(e) => {
                    e.stopPropagation();
                    openExpanded();
                  }}
                  className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors"
                  title="Open Control Centre"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </motion.button>
              </div>
            </div>

            {/* Interactive Scrubbable Progress Bar with Elastic Rubber-Band */}
            <motion.div
              ref={progressBarRef}
              animate={{ x: elasticScrub }}
              transition={{ type: 'spring', stiffness: 420, damping: 24 }}
              onMouseDown={(e) => {
                e.stopPropagation();
                if (!progressBarRef.current || duration <= 0) return;
                const updateScrub = (clientX: number) => {
                  if (!progressBarRef.current) return;
                  const rect = progressBarRef.current.getBoundingClientRect();
                  const raw = (clientX - rect.left) / rect.width;
                  if (raw < 0) {
                    setElasticScrub(Math.max(-10, raw * 22));
                  } else if (raw > 1) {
                    setElasticScrub(Math.min(10, (raw - 1) * 22));
                  } else {
                    setElasticScrub(0);
                  }
                  const pct = Math.max(0, Math.min(1, raw));
                  const targetSec = Math.round(pct * duration);
                  setMedia((prev) => ({ ...prev, position: targetSec }));
                  return targetSec;
                };

                const initialSec = updateScrub(e.clientX);
                const onMove = (ev: MouseEvent) => {
                  updateScrub(ev.clientX);
                };
                const onUp = (ev: MouseEvent) => {
                  const finalSec = updateScrub(ev.clientX) ?? initialSec;
                  setElasticScrub(0);
                  if (typeof finalSec === 'number') {
                    window.electronAPI?.seekMedia(finalSec);
                  }
                  window.removeEventListener('mousemove', onMove);
                  window.removeEventListener('mouseup', onUp);
                };
                window.addEventListener('mousemove', onMove);
                window.addEventListener('mouseup', onUp);
              }}
              onMouseMove={(e) => {
                if (!progressBarRef.current || duration <= 0) return;
                const rect = progressBarRef.current.getBoundingClientRect();
                const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                setScrubHoverPct(pct);
              }}
              onMouseLeave={() => setScrubHoverPct(null)}
              className="group relative py-1 cursor-pointer shrink-0"
            >
              {scrubHoverPct !== null && duration > 0 && (
                <div
                  style={{ left: `${scrubHoverPct * 100}%` }}
                  className="pointer-events-none absolute -top-5 -translate-x-1/2 px-1.5 py-0.5 rounded bg-zinc-900 border border-white/10 text-[9px] font-medium tabular-nums text-white shadow"
                >
                  {formatTimer(Math.round(scrubHoverPct * duration))}
                </div>
              )}
              <div className="h-[3px] group-hover:h-[6px] w-full rounded-full bg-white/10 overflow-hidden transition-all duration-150">
                <div
                  className="h-full rounded-full transition-all duration-150"
                  style={{
                    width: `${progressPct}%`,
                    backgroundColor: 'var(--lunar-accent, #f4f4f5)',
                  }}
                />
              </div>
            </motion.div>

            {/* Synced Lyrics Drawer */}
            {lyricsOpen && (
              <div className="mt-1 flex-1 min-h-0 overflow-y-auto lunar-scroll text-center space-y-1.5 py-1.5">
                {lyrics?.instrumental ? (
                  <span className="inline-block text-[11px] px-2.5 py-0.5 rounded-full bg-white/[0.08] text-zinc-300">
                    Instrumental
                  </span>
                ) : syncedLines.length > 0 ? (
                  syncedLines.map((line, idx) => {
                    const isActive = idx === activeLyricIdx;
                    return (
                      <div
                        key={`${line.timeMs}-${idx}`}
                        ref={isActive ? activeLyricRef : undefined}
                        style={isActive ? { color: 'var(--lunar-accent, #ffffff)' } : undefined}
                        className={`text-xs transition-all duration-200 px-2 ${
                          isActive
                            ? 'font-semibold scale-[1.03]'
                            : 'text-zinc-400 opacity-45'
                        }`}
                      >
                        {line.text}
                      </div>
                    );
                  })
                ) : (
                  lyrics?.plain?.map((line, idx) => (
                    <div key={idx} className="text-[11px] text-zinc-300">
                      {line}
                    </div>
                  ))
                )}
              </div>
            )}
          </motion.div>
        )}

        {effectiveMode === 'expanded' && (
          <motion.div
            key="expanded"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.14, ease: 'easeOut' } }}
            exit={{ opacity: 0, transition: { duration: 0.06, ease: 'easeOut' } }}
            className="absolute inset-0 w-full h-full flex flex-col px-5 pt-3 pb-4"
          >
            {/* Clean Evenly Spaced 8-Tab Bar */}
            <div className="flex items-center justify-between pb-3">
              <div className="w-14 flex items-center pl-0.5">
                <LunarOrb size="sm" mood={idleMood} burstKey={sparkKey} />
              </div>

              <nav className="flex items-center gap-0.5">
                {TABS.map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <motion.button
                      key={tab.id}
                      whileHover={{ scale: 1.06 }}
                      whileTap={{ scale: 0.92 }}
                      transition={BUTTON_SPRING}
                      onClick={(e) => {
                        e.stopPropagation();
                        playTick();
                        selectTab(tab.id);
                      }}
                      className={`relative px-2.5 py-1 rounded-full text-[12px] font-medium transition-colors ${
                        isActive ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {isActive && (
                        <motion.div
                          layoutId="activeTabPill"
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                          className="absolute inset-0 rounded-full bg-white/10"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </motion.button>
                  );
                })}
              </nav>

              <div className="w-14 flex items-center justify-end gap-1">
                <motion.button
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.9 }}
                  transition={BUTTON_SPRING}
                  onClick={(e) => {
                    e.stopPropagation();
                    playTick();
                    window.electronAPI?.openCircleOverlay();
                  }}
                  title="Circle to Ask (Ctrl+Shift+A)"
                  className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors"
                >
                  <Scan className="w-3.5 h-3.5" />
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.9 }}
                  transition={BUTTON_SPRING}
                  onClick={(e) => {
                    e.stopPropagation();
                    playCollapse();
                    setIsHovered(false);
                    setMode('idle');
                  }}
                  title="Collapse (Esc)"
                  className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/15 transition-colors"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                </motion.button>
              </div>
            </div>

            {/* Persisted File Shelf Strip (if any) */}
            <AnimatePresence>
              {shelfFiles.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mb-2.5 flex items-center gap-2 overflow-x-auto lunar-scroll shrink-0"
                >
                  <AnimatePresence>
                    {shelfFiles.map((file) => (
                      <motion.div
                        key={file.id}
                        layout
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.85 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                        whileTap={{ scale: 0.92 }}
                        className="bg-[#121216] border border-white/[0.08] hover:bg-white/[0.06] rounded-xl px-2.5 py-1.5 flex items-center gap-2 shrink-0 transition-colors"
                      >
                        <button
                          draggable
                          onDragStart={(e) => {
                            e.preventDefault();
                            window.electronAPI?.startShelfDrag(file.path);
                          }}
                          onClick={() => window.electronAPI?.openShelfFile(file.path)}
                          title={`Drag out or click to open ${file.name}`}
                          className="flex items-center gap-2 min-w-0 cursor-grab active:cursor-grabbing"
                        >
                          {file.iconDataUrl ? (
                            <img
                              src={file.iconDataUrl}
                              alt=""
                              className="w-4 h-4 rounded object-contain shrink-0"
                            />
                          ) : (
                            <FileText className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                          )}
                          <span className="text-[11px] font-medium text-white/95 truncate max-w-[100px]">
                            {file.name}
                          </span>
                        </button>

                        <button
                          onClick={() => {
                            window.electronAPI?.copyShelfPath(file.path);
                            showStatusChip('Copied.', 1400);
                          }}
                          title="Copy path"
                          className="p-1 rounded-full text-white/45 hover:text-white hover:bg-white/10 transition-colors"
                        >
                          <Copy className="w-3 h-3" />
                        </button>

                        <button
                          onClick={() => {
                            const snippet = file.previewText
                              ? `About ${file.name}:\n${file.previewText.slice(0, 400)}`
                              : `Analyze or open file: ${file.path}`;
                            setExternalPrompt({ id: Date.now(), text: snippet });
                            selectTab('island');
                          }}
                          title="Ask Lunar"
                          className="p-1 rounded-full text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors"
                        >
                          <Sparkles className="w-3 h-3" />
                        </button>

                        <button
                          onClick={async () => {
                            setShelfFiles((prev) => prev.filter((f) => f.id !== file.id));
                            const updated = await window.electronAPI?.removeShelfFile(file.id);
                            if (updated) setShelfFiles(updated);
                          }}
                          title="Remove"
                          className="p-1 rounded-full text-white/45 hover:text-red-400 transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Tab Content with Directional Slide */}
            <div className="flex-1 min-h-0 pt-1 overflow-hidden">
              <AnimatePresence mode="wait" custom={tabDirection}>
                <motion.div
                  key={activeTab}
                  custom={tabDirection}
                  variants={TAB_SLIDE_VARIANTS}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                  className="w-full h-full"
                >
                  {activeTab === 'island' && (
                    <IslandTab
                      media={media}
                      circleCapture={circleCapture}
                      onClearCapture={() => setCircleCapture(null)}
                      isListening={isListening}
                      isThinking={isThinking}
                      onToggleVoice={toggleVoiceRecording}
                      onBusyChange={setAiBusy}
                      onOptimisticPlayPause={handleOptimisticPlayPause}
                      externalPrompt={externalPrompt}
                    />
                  )}
                  {activeTab === 'today' && <TodayTab />}
                  {activeTab === 'stats' && <StatsTab />}
                  {activeTab === 'clipboard' && (
                    <ClipboardTab
                      focusTrigger={clipboardFocusKey}
                      onQuickPaste={() => {
                        setMode('idle');
                        setIsHovered(false);
                        onMouseLeave();
                        showStatusChip('Copied.', 1200);
                      }}
                    />
                  )}
                  {activeTab === 'apps' && <AppsTab />}
                  {activeTab === 'autostart' && <AutostartTab />}
                  {activeTab === 'wallpaper' && <WallpaperTab />}
                  {activeTab === 'settings' && <SettingsTab />}
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
        )}
        </AnimatePresence>
      </motion.div>

      {/* Action / Status Chip when statusChip is active outside idle */}
      <AnimatePresence>
        {statusChip && effectiveMode !== 'idle' && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.96 }}
            animate={{ opacity: 1, y: 6, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.96 }}
            transition={{ duration: 0.15 }}
            style={{
              backgroundColor: 'var(--lunar-bg, #08080c)',
              borderColor: 'var(--lunar-border, rgba(255, 255, 255, 0.16))',
            }}
            className="px-3 py-1 rounded-full border text-[11px] text-zinc-200 pointer-events-none flex items-center gap-1.5"
          >
            <span
              style={{ backgroundColor: 'var(--lunar-accent, #f4f4f5)' }}
              className="w-1.5 h-1.5 rounded-full"
            />
            {statusChip}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
