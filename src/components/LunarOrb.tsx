import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { playSpin } from '../utils/sound';

export type SpiritMood = 'idle' | 'music' | 'listening' | 'thinking' | 'success';

interface LunarOrbProps {
  size?: 'sm' | 'md' | 'lg';
  active?: boolean;
  thinking?: boolean;
  mood?: SpiritMood;
  micEnergy?: number;
  burstKey?: number;
}

export function LunarOrb({
  size = 'sm',
  active = false,
  thinking = false,
  mood,
  micEnergy = 0,
  burstKey = 0,
}: LunarOrbProps) {
  const effectiveMood: SpiritMood =
    mood ?? (thinking ? 'thinking' : active ? 'music' : 'idle');

  const orbRef = useRef<HTMLDivElement | null>(null);
  const [lean, setLean] = useState({ x: 0, rotate: 0 });
  const [spinCount, setSpinCount] = useState(0);

  const hour = new Date().getHours();
  const isLateNight = hour >= 22 || hour < 6;

  const dimensions =
    size === 'sm' ? 'w-4 h-4' : size === 'md' ? 'w-7 h-7' : 'w-12 h-12';

  const auraAnim =
    effectiveMood === 'thinking'
      ? { scale: [1, 1.55, 1], opacity: [0.7, 1, 0.7] }
      : effectiveMood === 'listening'
      ? { scale: [1.1, 1.65, 1.1], opacity: [0.65, 0.95, 0.65] }
      : effectiveMood === 'success'
      ? { scale: [1, 1.7, 1], opacity: [0.85, 1, 0.45] }
      : effectiveMood === 'music'
      ? { scale: [1, 1.38, 1.08, 1.32, 1], opacity: [0.55, 0.85, 0.6, 0.8, 0.55] }
      : {
          scale: [1, 1.18, 1],
          opacity: isLateNight ? [0.18, 0.34, 0.18] : [0.3, 0.52, 0.3],
        };

  const auraDuration =
    effectiveMood === 'thinking'
      ? 0.75
      : effectiveMood === 'listening'
      ? 1.05
      : effectiveMood === 'success'
      ? 0.55
      : effectiveMood === 'music'
      ? 1.4
      : isLateNight
      ? 4.2
      : 3.4;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!orbRef.current) return;
    const rect = orbRef.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const clamped = Math.max(-1, Math.min(1, dx));
    setLean({ x: clamped * 2, rotate: clamped * 10 });
  };

  return (
    <motion.div
      ref={orbRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setLean({ x: 0, rotate: 0 })}
      onDoubleClick={(e) => {
        e.stopPropagation();
        playSpin();
        setSpinCount((c) => c + 1);
      }}
      whileHover={{ scaleX: 1.12, scaleY: 0.9 }}
      whileTap={{ scaleX: 0.86, scaleY: 1.14 }}
      transition={{ type: 'spring', stiffness: 450, damping: 18 }}
      className={`relative flex items-center justify-center ${dimensions}`}
    >
      {/* Subtle accent ring ripple on meaningful completions */}
      <AnimatePresence>
        {burstKey > 0 && (
          <motion.span
            key={burstKey}
            initial={{ scale: 0.8, opacity: 0.55 }}
            animate={{ scale: 1.9, opacity: 0 }}
            transition={{ duration: 0.48, ease: 'easeOut' }}
            style={{ borderColor: 'var(--lunar-accent, #f4f4f5)' }}
            className="pointer-events-none absolute inset-0 rounded-full border-2"
          />
        )}
      </AnimatePresence>

      {/* Subtle ambient aura only when actively listening/thinking/music */}
      {effectiveMood !== 'idle' && (
        <motion.div
          animate={auraAnim}
          transition={{
            duration: auraDuration,
            repeat: effectiveMood === 'success' ? 0 : Infinity,
            ease: 'easeInOut',
          }}
          style={{ backgroundColor: 'var(--lunar-accent, #f4f4f5)' }}
          className="absolute inset-0 rounded-full opacity-20 blur-[5px]"
        />
      )}

      {/* Orbiting glow particles when active/playing */}
      {(effectiveMood === 'music' ||
        effectiveMood === 'thinking' ||
        effectiveMood === 'listening') && (
        <motion.div
          animate={{ rotate: 360 }}
          transition={{
            duration: effectiveMood === 'thinking' ? 1.4 : 3.2,
            repeat: Infinity,
            ease: 'linear',
          }}
          className="absolute -inset-1 pointer-events-none"
        >
          <span
            style={{ backgroundColor: 'var(--lunar-accent, #f4f4f5)' }}
            className="absolute top-0 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full opacity-80"
          />
          <span
            style={{ backgroundColor: 'var(--lunar-accent, #f4f4f5)' }}
            className="absolute bottom-0 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full opacity-50"
          />
        </motion.div>
      )}

      {/* Radiant ring for listening / orbiting ring for thinking */}
      {(effectiveMood === 'listening' || effectiveMood === 'thinking') && (
        <motion.div
          animate={
            effectiveMood === 'thinking'
              ? { rotate: -360, scale: [0.95, 1.1, 0.95] }
              : { scale: [1, 1.45, 1], opacity: [0.7, 0.15, 0.7] }
          }
          transition={{
            duration: effectiveMood === 'thinking' ? 1.1 : 1.3,
            repeat: Infinity,
            ease: 'linear',
          }}
          style={{ borderColor: 'var(--lunar-accent, #f4f4f5)' }}
          className="absolute -inset-1 rounded-full border border-dashed opacity-70"
        />
      )}

      {/* Spirit glyph with cursor lean & playful double-click spin */}
      <motion.svg
        viewBox="0 0 24 24"
        fill="none"
        animate={
          effectiveMood === 'success'
            ? { scale: [1, 1.32, 0.94, 1], y: [0, -2.2, 0], rotate: spinCount * 360 }
            : effectiveMood === 'thinking'
            ? { y: [0, -1.6, 0], rotate: spinCount * 360 + 8 }
            : effectiveMood === 'listening'
            ? {
                scale: 1 + micEnergy * 0.22,
                rotate: spinCount * 360 + (micEnergy > 0.05 ? micEnergy * 10 : 0),
                y: -micEnergy * 2.2,
              }
            : effectiveMood === 'music'
            ? { y: [0, -1.2, 0], scale: [1, 1.06, 1], rotate: spinCount * 360 + lean.rotate }
            : { y: [0, -0.7, 0], x: lean.x, rotate: spinCount * 360 + lean.rotate }
        }
        transition={
          effectiveMood === 'listening'
            ? { type: 'spring', stiffness: 420, damping: 20 }
            : {
                duration:
                  effectiveMood === 'success'
                    ? 0.48
                    : effectiveMood === 'thinking'
                    ? 0.8
                    : effectiveMood === 'music'
                    ? 1.2
                    : 3.0,
                repeat: effectiveMood === 'success' ? 0 : Infinity,
                ease: 'easeInOut',
              }
        }
        className="relative w-full h-full"
      >
        <defs>
          <linearGradient id="lunarSpiritGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="60%" stopColor="#E4E4E7" />
            <stop offset="100%" stopColor="#A1A1AA" />
          </linearGradient>
        </defs>
        <path
          d="M12 2.2C12 2.2 14.2 5.4 14.8 7.5C15.5 6.8 16.4 6.2 16.4 6.2C16.4 6.2 18.8 9.2 18.8 13.1C18.8 17.2 15.8 20.5 12 20.5C8.2 20.5 5.2 17.2 5.2 13.1C5.2 9.4 7.7 6.3 10.1 4.1C10.9 3.3 12 2.2 12 2.2Z"
          fill="url(#lunarSpiritGrad)"
        />
        <circle cx="10.2" cy="13.8" r="1.05" fill="#09090B" fillOpacity="0.85" />
        <circle cx="13.8" cy="13.8" r="1.05" fill="#09090B" fillOpacity="0.85" />
      </motion.svg>
    </motion.div>
  );
}
