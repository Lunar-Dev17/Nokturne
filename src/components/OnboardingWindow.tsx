import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Code2, Sparkles } from 'lucide-react';
import { UserProfile } from '../types';
import { applyThemeTokens, resolveThemeTokens } from '../utils/theme';
import { LunarOrb } from './LunarOrb';

export function OnboardingWindow() {
  const [profile, setProfile] = useState<UserProfile>('standard');
  const [launchOnStartup, setLaunchOnStartup] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    window.electronAPI?.setIgnoreMouse(false);
    window.electronAPI?.getSettings().then((s) => {
      if (!s) return;
      if (s.userProfile === 'developer' || s.userProfile === 'standard') {
        setProfile(s.userProfile);
      }
      if (typeof s.launchOnStartup === 'boolean') {
        setLaunchOnStartup(s.launchOnStartup);
      }
      applyThemeTokens(resolveThemeTokens(s.activeThemeId, s.customThemes));
    });
  }, []);

  const handleComplete = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await window.electronAPI?.completeOnboarding({
        userProfile: profile,
        launchOnStartup,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-screen h-screen bg-transparent flex items-center justify-center p-2 select-none">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 380, damping: 28 }}
        style={{
          backgroundColor: 'var(--lunar-bg, #08080c)',
          borderColor: 'var(--lunar-border, rgba(255, 255, 255, 0.16))',
          color: 'var(--lunar-text, #f4f4f5)',
        }}
        className="w-full h-full rounded-[24px] border p-6 flex flex-col justify-between"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#121216] border border-white/[0.10] flex items-center justify-center shrink-0">
            <LunarOrb size="sm" />
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-tight text-white text-balance">
              Welcome to Nokturne
            </h1>
            <p className="text-[11px] text-zinc-400 mt-0.5 text-pretty">
              Choose how you want to run Nokturne. You can change this anytime in Settings.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 my-4">
          <button
            type="button"
            onClick={() => setProfile('standard')}
            className={`text-left rounded-2xl p-4 border transition-[background-color,border-color,transform] active:scale-[0.98] flex flex-col justify-between gap-3 ${
              profile === 'standard'
                ? 'bg-white/[0.08] border-white/[0.24] text-white'
                : 'bg-[#121216] border-white/[0.08] text-zinc-300 hover:bg-white/[0.05]'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="w-8 h-8 rounded-xl bg-white/[0.06] flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-zinc-200" />
              </div>
              <span
                className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                  profile === 'standard'
                    ? 'bg-zinc-100 border-zinc-100 text-zinc-950'
                    : 'border-white/[0.16]'
                }`}
              >
                {profile === 'standard' && <Check className="w-2.5 h-2.5 stroke-[3]" />}
              </span>
            </div>
            <div>
              <div className="text-xs font-semibold tracking-tight text-white">
                Standard / Everyday
              </div>
              <div className="text-[11px] text-zinc-400 leading-relaxed mt-1">
                Clock, Pomodoro, tasks, quick Windows Settings links, stats, and shelf. Keeps AI agent alerts and process monitoring turned off.
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setProfile('developer')}
            className={`text-left rounded-2xl p-4 border transition-[background-color,border-color,transform] active:scale-[0.98] flex flex-col justify-between gap-3 ${
              profile === 'developer'
                ? 'bg-white/[0.08] border-white/[0.24] text-white'
                : 'bg-[#121216] border-white/[0.08] text-zinc-300 hover:bg-white/[0.05]'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="w-8 h-8 rounded-xl bg-white/[0.06] flex items-center justify-center">
                <Code2 className="w-4 h-4 text-zinc-200" />
              </div>
              <span
                className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                  profile === 'developer'
                    ? 'bg-zinc-100 border-zinc-100 text-zinc-950'
                    : 'border-white/[0.16]'
                }`}
              >
                {profile === 'developer' && <Check className="w-2.5 h-2.5 stroke-[3]" />}
              </span>
            </div>
            <div>
              <div className="text-xs font-semibold tracking-tight text-white">
                Developer
              </div>
              <div className="text-[11px] text-zinc-400 leading-relaxed mt-1">
                Everything in Standard, plus AI coding agent monitoring and task-done alerts.
              </div>
            </div>
          </button>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-white/[0.08]">
          <button
            type="button"
            onClick={() => setLaunchOnStartup((v) => !v)}
            className="flex items-center gap-2.5 text-xs text-zinc-300 hover:text-white transition-colors"
          >
            <span
              className={`w-4 h-4 rounded-md border flex items-center justify-center transition-colors ${
                launchOnStartup
                  ? 'bg-zinc-100 border-zinc-100 text-zinc-950'
                  : 'bg-[#121216] border-white/[0.16]'
              }`}
            >
              {launchOnStartup && <Check className="w-3 h-3 stroke-[2.5]" />}
            </span>
            Launch Nokturne at Windows startup
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={handleComplete}
            className="px-4 py-2 rounded-xl bg-zinc-100 hover:bg-white active:scale-[0.96] text-zinc-950 text-xs font-semibold transition-[background-color,transform] disabled:opacity-60"
          >
            {submitting ? 'Starting...' : 'Get Started'}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
