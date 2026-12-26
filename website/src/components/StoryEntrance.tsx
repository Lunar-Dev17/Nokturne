import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { NokturneFlame } from './NokturneFlame';
import { playGreetingChirp } from '../utils/flameSynth';

interface StoryEntranceProps {
  soundEnabled: boolean;
  onComplete: () => void;
}

export function StoryEntrance({ soundEnabled, onComplete }: StoryEntranceProps) {
  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const totalMs = prefersReduced ? 350 : 1400;

    const chirpTimer = window.setTimeout(() => {
      playGreetingChirp(soundEnabled);
    }, prefersReduced ? 60 : 270);

    const endTimer = window.setTimeout(onComplete, totalMs);

    const handleKeyDown = () => {
      onComplete();
    };
    window.addEventListener('keydown', handleKeyDown, { once: true });

    return () => {
      window.clearTimeout(chirpTimer);
      window.clearTimeout(endTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onComplete, soundEnabled]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.24, ease: 'easeOut' }}
      onClick={onComplete}
      className="fixed inset-0 z-50 flex cursor-pointer items-center justify-center bg-[#08080c] px-6 select-none"
    >
      <div className="relative flex items-center justify-center">
        <motion.span
          initial={{ scale: 0.3, opacity: 0 }}
          animate={{ scale: [0.3, 1.8, 2.4], opacity: [0, 0.35, 0] }}
          transition={{ delay: 0.25, duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-none absolute h-14 w-14 rounded-full border border-white/[0.22]"
        />

        <motion.div
          initial={{ x: -46, y: -76, scaleX: 0.86, scaleY: 1.12, rotate: -14, opacity: 0 }}
          animate={{
            x: [-46, -12, 0, 0, 0],
            y: [-76, -24, 4, -3, 0],
            scaleX: [0.86, 0.94, 1.2, 0.95, 1],
            scaleY: [1.12, 1.06, 0.8, 1.05, 1],
            rotate: [-14, -6, 7, -2, 0],
            opacity: [0, 1, 1, 1, 1],
          }}
          transition={{
            duration: 0.52,
            times: [0, 0.38, 0.62, 0.82, 1],
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          <NokturneFlame size="xl" layoutId="nokturne-flame" mood="active" />
        </motion.div>

        <motion.span
          initial={{ opacity: 0, x: -6, y: 6, scale: 0.9 }}
          animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
          transition={{ delay: 0.34, type: 'spring', stiffness: 460, damping: 22 }}
          className="absolute -right-12 -top-1 font-mono text-xs tracking-wide text-zinc-200"
        >
          hi.
        </motion.span>
      </div>

      <motion.span
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.55 }}
        transition={{ delay: 0.25, duration: 0.25 }}
        className="fixed bottom-6 right-7 font-mono text-[11px] text-zinc-400 transition hover:opacity-100"
      >
        click or press any key to skip
      </motion.span>
    </motion.div>
  );
}
