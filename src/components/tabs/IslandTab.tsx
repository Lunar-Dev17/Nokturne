import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowUp,
  Mic,
  Music2,
  Pause,
  Play,
  Send,
  SkipBack,
  SkipForward,
  Sparkles,
  X,
} from 'lucide-react';
import { CircleAskResult, MediaSessionInfo } from '../../types';
import { LunarOrb, SpiritMood } from '../LunarOrb';
import { SheenCard } from '../SheenCard';

interface IslandTabProps {
  media: MediaSessionInfo;
  circleCapture?: CircleAskResult | null;
  onClearCapture?: () => void;
  isListening?: boolean;
  isThinking?: boolean;
  onToggleVoice?: () => void;
  onBusyChange?: (busy: boolean) => void;
  onOptimisticPlayPause?: () => void;
  externalPrompt?: { id: number; text: string } | null;
}

export function IslandTab({
  media,
  circleCapture,
  onClearCapture,
  isListening = false,
  isThinking = false,
  onToggleVoice,
  onBusyChange,
  onOptimisticPlayPause,
  externalPrompt,
}: IslandTabProps) {
  const [thumbFailed, setThumbFailed] = useState(false);

  // Command / Circle-to-Ask state
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successFlash, setSuccessFlash] = useState(false);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  const triggerSuccessFlash = () => {
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    setSuccessFlash(true);
    flashTimerRef.current = setTimeout(() => setSuccessFlash(false), 1200);
  };

  useEffect(() => {
    setThumbFailed(false);
  }, [media.thumbnail]);

  useEffect(() => {
    if (externalPrompt?.text) {
      setPrompt(externalPrompt.text);
    }
  }, [externalPrompt]);

  useEffect(() => {
    if (!circleCapture) return;
    setAnswer(null);
    setErrorMsg(null);
    const initial = circleCapture.prompt?.trim() || '';
    setPrompt(initial);
    if (initial && circleCapture.imageDataUrl) {
      runVisionQuery(initial, circleCapture.imageDataUrl);
    }
  }, [circleCapture]);

  const runVisionQuery = async (text: string, imageDataUrl?: string | null) => {
    setLoading(true);
    onBusyChange?.(true);
    setErrorMsg(null);
    setAnswer(null);
    const res = await window.electronAPI?.askGeminiVision({
      prompt: text,
      imageDataUrl,
    });
    setLoading(false);
    onBusyChange?.(false);
    if (!res) {
      setErrorMsg('Connection unavailable.');
      return;
    }
    if (res.ok && res.text) {
      setAnswer(res.text);
      triggerSuccessFlash();
    } else {
      setErrorMsg(res.error || 'Could not reach Gemini.');
    }
  };

  const handleAskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = prompt.trim() || 'What is in this screenshot?';
    runVisionQuery(q, circleCapture?.imageDataUrl);
  };

  const handleQuickCommand = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = prompt.trim();
    if (!text) return;
    setLoading(true);
    onBusyChange?.(true);
    setErrorMsg(null);
    setAnswer(null);
    const res = await window.electronAPI?.runTextCommand(text);
    setLoading(false);
    onBusyChange?.(false);
    if (res?.ok) {
      setAnswer(res.status || 'Got it.');
      setPrompt('');
      triggerSuccessFlash();
    } else {
      setErrorMsg(res?.error || 'Command failed.');
    }
  };

  if (circleCapture) {
    return (
      <div className="h-full flex flex-col justify-between gap-3">
        <SheenCard className="bg-white/[0.04] rounded-2xl p-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {circleCapture.imageDataUrl ? (
                <img
                  src={circleCapture.imageDataUrl}
                  alt="Captured region"
                  className="w-20 h-14 rounded-xl object-cover shrink-0 bg-black/50"
                />
              ) : (
                <div className="w-20 h-14 rounded-xl bg-[#121216] border border-white/[0.10] flex items-center justify-center text-zinc-300 shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-medium tracking-tight text-white">
                  Selection · {circleCapture.bounds.width}×{circleCapture.bounds.height}
                </div>
                <div className="text-[11px] text-zinc-400 truncate mt-0.5">
                  Ask Lunar about what you circled
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                setAnswer(null);
                setErrorMsg(null);
                setPrompt('');
                onClearCapture?.();
              }}
              className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
              title="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </SheenCard>

        <div className="flex-1 min-h-0 overflow-y-auto lunar-scroll bg-white/[0.03] rounded-2xl p-3.5">
          {loading ? (
            <div className="text-xs text-zinc-200 animate-pulse">On it...</div>
          ) : errorMsg ? (
            <div className="text-xs text-red-400">{errorMsg}</div>
          ) : answer ? (
            <div className="text-xs text-zinc-100 leading-relaxed whitespace-pre-wrap">
              {answer}
            </div>
          ) : (
            <div className="text-xs text-zinc-400">
              Ask a question below and Lunar will inspect this capture.
            </div>
          )}
        </div>

        <form onSubmit={handleAskSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask about this selection..."
            autoFocus
            className="flex-1 bg-white/[0.05] focus:bg-white/[0.08] rounded-full px-4 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none transition-colors"
          />
          <button
            type="submit"
            disabled={loading}
            className="p-2 rounded-full bg-white/[0.10] border border-white/[0.12] text-zinc-100 hover:bg-white/[0.16] disabled:opacity-40 transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    );
  }

  const isPlaying = media.active && media.status === 'Playing';
  const duration = media.duration ?? 0;
  const position = media.position ?? 0;
  const progressPct =
    duration > 0 ? Math.min(100, Math.round((position / duration) * 100)) : 0;

  const spiritMood: SpiritMood = successFlash
    ? 'success'
    : loading || isThinking
    ? 'thinking'
    : isListening
    ? 'listening'
    : isPlaying
    ? 'music'
    : 'idle';

  const statusLine = loading || isThinking
    ? 'On it...'
    : isListening
    ? 'Listening to you...'
    : errorMsg
    ? errorMsg
    : answer
    ? answer
    : isPlaying
    ? 'Vibing along.'
    : 'Quiet right now.';

  return (
    <div className="h-full flex flex-col justify-between gap-3">
      {/* Top: Expressive Spirit Presence + Quick AI Command Bar */}
      <SheenCard className="bg-white/[0.04] rounded-2xl p-3.5">
        <div className="flex flex-col justify-between h-full gap-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-full bg-white/[0.04] flex items-center justify-center shrink-0">
                <LunarOrb size="md" mood={spiritMood} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold tracking-tight text-white">
                  Lunar
                </div>
                <div
                  className={`text-[11px] truncate mt-0.5 ${
                    errorMsg ? 'text-red-400' : 'text-zinc-300'
                  }`}
                >
                  {statusLine}
                </div>
              </div>
            </div>

            <motion.button
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => onToggleVoice?.()}
              className={`px-3 py-1.5 rounded-full text-[11px] font-medium flex items-center gap-1.5 transition-colors shrink-0 border ${
                isListening
                  ? 'bg-zinc-100 text-zinc-950 border-white/20'
                  : 'bg-[#121216] hover:bg-white/[0.08] text-zinc-100 border-white/[0.10]'
              }`}
            >
              <Mic className="w-3.5 h-3.5" />
              {isListening ? 'Listening' : 'Talk'}
            </motion.button>
          </div>

          <form
            onSubmit={handleQuickCommand}
            className="flex items-center gap-2 bg-[#121216] border border-white/[0.10] rounded-full px-3.5 py-1.5"
          >
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask Lunar to open Spotify, toggle dark mode, or search..."
              className="flex-1 bg-transparent text-xs text-white placeholder:text-zinc-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white disabled:opacity-40 transition-colors"
              title="Send"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </SheenCard>

      {/* Bottom: Active Media Spotlight */}
      <SheenCard className="bg-[#121216] border border-white/[0.10] rounded-2xl">
        <div className="relative z-10 px-4 py-3 flex items-center justify-between gap-4 h-full">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {media.thumbnail && !thumbFailed ? (
              <img
                src={media.thumbnail}
                alt={media.title || 'Cover'}
                onError={() => setThumbFailed(true)}
                className="w-11 h-11 rounded-xl object-cover shrink-0 border border-white/[0.10]"
              />
            ) : (
              <div className="w-11 h-11 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center shrink-0">
                <Music2 className="w-5 h-5 text-zinc-400" />
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold tracking-tight text-white truncate">
                  {media.active && media.title ? media.title : 'Quiet right now'}
                </span>
                <span className="text-[11px] text-zinc-400 shrink-0 truncate max-w-[150px]">
                  {media.active && media.artist ? media.artist : 'No audio'}
                </span>
              </div>
              <div className="mt-2 h-1 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${progressPct}%`,
                    backgroundColor: 'var(--lunar-accent, #f4f4f5)',
                  }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => window.electronAPI?.controlMedia('prev')}
              className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
              title="Previous"
            >
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              onClick={() =>
                onOptimisticPlayPause
                  ? onOptimisticPlayPause()
                  : window.electronAPI?.controlMedia('playpause')
              }
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
              title={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4" />
              )}
            </button>
            <button
              onClick={() => window.electronAPI?.controlMedia('next')}
              className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
              title="Next"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>
        </div>
      </SheenCard>
    </div>
  );
}
