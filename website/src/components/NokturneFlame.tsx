import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  playBoop,
  playPetChirp,
  playZipSnap,
  unlockFlameAudio,
} from '../utils/flameSynth';

interface Spark {
  id: number;
  angle: number;
  distance: number;
  size: number;
}

interface NoiseTag {
  id: number;
  text: string;
  x: number;
}

interface NokturneFlameProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  layoutId?: string;
  interactive?: boolean;
  draggable?: boolean;
  soundEnabled?: boolean;
  pulseKey?: number;
  mood?: 'idle' | 'active' | 'agent';
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-5 h-5',
  md: 'w-6 h-6',
  lg: 'w-10 h-10',
  xl: 'w-16 h-16',
};

export function NokturneFlame({
  size = 'md',
  layoutId,
  interactive = false,
  draggable = false,
  soundEnabled = true,
  pulseKey = 0,
  mood = 'idle',
  className = '',
}: NokturneFlameProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [lean, setLean] = useState({ x: 0, rotate: 0 });
  const [hopCount, setHopCount] = useState(0);
  const [rippleKey, setRippleKey] = useState(0);
  const [sparks, setSparks] = useState<Spark[]>([]);
  const [noiseTags, setNoiseTags] = useState<NoiseTag[]>([]);
  const [isDucking, setIsDucking] = useState(false);
  const [isIdle, setIsIdle] = useState(false);

  const clickTimesRef = useRef<number[]>([]);
  const sparkIdRef = useRef(0);
  const noiseIdRef = useRef(0);
  const lastPetRef = useRef(0);
  const lastMouseRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const duckTimeoutRef = useRef<number | null>(null);
  const idleTimeoutRef = useRef<number | null>(null);
  const wasDraggedRef = useRef(false);

  const spawnNoiseTag = (text: string) => {
    noiseIdRef.current += 1;
    const id = noiseIdRef.current;
    const x = (Math.random() - 0.5) * 24;
    setNoiseTags((prev) => [...prev.slice(-2), { id, text, x }]);
    window.setTimeout(() => {
      setNoiseTags((prev) => prev.filter((n) => n.id !== id));
    }, 680);
  };

  const spawnSparks = (count = 8, minDist = 16, maxDist = 32) => {
    const newSparks: Spark[] = Array.from({ length: count }, (_, i) => {
      sparkIdRef.current += 1;
      const baseAngle = (Math.PI * 2 * i) / count;
      return {
        id: sparkIdRef.current,
        angle: baseAngle + (Math.random() - 0.5) * 0.5,
        distance: minDist + Math.random() * (maxDist - minDist),
        size: 2 + Math.random() * 1.8,
      };
    });
    setSparks((prev) => [...prev.slice(-16), ...newSparks]);
    window.setTimeout(() => {
      setSparks((prev) => prev.filter((s) => !newSparks.some((ns) => ns.id === s.id)));
    }, 560);
  };

  useEffect(() => {
    if (!interactive) return;

    const resetIdle = () => {
      setIsIdle(false);
      if (idleTimeoutRef.current) window.clearTimeout(idleTimeoutRef.current);
      idleTimeoutRef.current = window.setTimeout(() => {
        setIsIdle(true);
      }, 4500);
    };

    const handleGlobalMove = (e: MouseEvent) => {
      resetIdle();
      const now = performance.now();
      const prev = lastMouseRef.current;
      if (prev) {
        const dt = Math.max(8, now - prev.t);
        const dist = Math.hypot(e.clientX - prev.x, e.clientY - prev.y);
        const speed = dist / dt;

        if (speed > 3.2) {
          setIsDucking(true);
          if (duckTimeoutRef.current) window.clearTimeout(duckTimeoutRef.current);
          duckTimeoutRef.current = window.setTimeout(() => {
            setIsDucking(false);
          }, 260);
        }
      }
      lastMouseRef.current = { x: e.clientX, y: e.clientY, t: now };
    };

    resetIdle();
    window.addEventListener('mousemove', handleGlobalMove, { passive: true });
    window.addEventListener('pointerdown', resetIdle, { passive: true });
    return () => {
      window.removeEventListener('mousemove', handleGlobalMove);
      window.removeEventListener('pointerdown', resetIdle);
      if (duckTimeoutRef.current) window.clearTimeout(duckTimeoutRef.current);
      if (idleTimeoutRef.current) window.clearTimeout(idleTimeoutRef.current);
    };
  }, [interactive]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!interactive || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const clamped = Math.max(-1, Math.min(1, dx));
    setLean({ x: clamped * 2.5, rotate: clamped * 14 });

    const now = performance.now();
    if (now - lastPetRef.current > 290) {
      lastPetRef.current = now;
      playPetChirp(soundEnabled);
      const petWords = ['chirp', 'hum', 'purr'];
      spawnNoiseTag(petWords[Math.floor(Math.random() * petWords.length)]);
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!interactive) return;
    if (wasDraggedRef.current) {
      wasDraggedRef.current = false;
      return;
    }
    e.stopPropagation();
    unlockFlameAudio();
    setHopCount((c) => c + 1);
    playBoop(soundEnabled);
    spawnNoiseTag('boop');

    const now = performance.now();
    clickTimesRef.current = [...clickTimesRef.current.filter((t) => now - t < 450), now];

    if (clickTimesRef.current.length >= 2) {
      spawnSparks(7, 14, 28);
    }
  };

  const combinedPulseKey = pulseKey + rippleKey;

  return (
    <motion.div
      ref={ref}
      layoutId={layoutId}
      drag={draggable}
      dragConstraints={{ top: 0, left: 0, right: 0, bottom: 0 }}
      dragElastic={0.48}
      dragTransition={{ bounceStiffness: 520, bounceDamping: 16 }}
      onDragStart={() => {
        setIsIdle(false);
        unlockFlameAudio();
        wasDraggedRef.current = true;
      }}
      onDragEnd={() => {
        playZipSnap(soundEnabled);
        spawnSparks(10, 18, 36);
        setRippleKey((k) => k + 1);
        spawnNoiseTag(Math.random() > 0.45 ? 'zip!' : 'whee!');
        window.setTimeout(() => {
          wasDraggedRef.current = false;
        }, 60);
      }}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => interactive && setLean({ x: 0, rotate: 0 })}
      onClick={handleClick}
      whileDrag={{ scale: 1.16, cursor: 'grabbing' }}
      transition={{
        layout: { type: 'spring', stiffness: 260, damping: 26, mass: 0.9 },
      }}
      className={`relative inline-flex items-center justify-center select-none touch-none ${
        draggable ? 'cursor-grab active:cursor-grabbing' : interactive ? 'cursor-pointer' : ''
      } ${SIZE_MAP[size]} ${className}`}
      title={
        draggable
          ? 'Pet me · Click to boop · Pull & release to snap'
          : interactive
            ? 'Click to boop · Rapid-click for sparks'
            : undefined
      }
    >
      <AnimatePresence>
        {noiseTags.map((tag) => (
          <motion.span
            key={tag.id}
            initial={{ opacity: 0, y: -6, x: tag.x, scale: 0.85 }}
            animate={{ opacity: 0.95, y: -24, x: tag.x, scale: 1 }}
            exit={{ opacity: 0, y: -34, scale: 0.9 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute -top-3 whitespace-nowrap rounded-full border border-white/[0.16] bg-[#0d0d14]/90 px-2 py-0.5 font-mono text-[10px] tracking-wide text-zinc-100"
          >
            {tag.text}
          </motion.span>
        ))}
      </AnimatePresence>

      <AnimatePresence>
        {combinedPulseKey > 0 && (
          <motion.span
            key={combinedPulseKey}
            initial={{ scale: 0.7, opacity: 0.85 }}
            animate={{ scale: 2.6, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute inset-0 rounded-full border border-white/80"
          />
        )}
      </AnimatePresence>

      <motion.div
        animate={
          isIdle
            ? { scale: [1, 1.06, 1], opacity: [0.04, 0.08, 0.04] }
            : mood === 'agent'
              ? { scale: [1, 1.38, 1], opacity: [0.22, 0.42, 0.22] }
              : mood === 'active'
                ? { scale: [1, 1.22, 1], opacity: [0.14, 0.26, 0.14] }
                : { scale: [1, 1.12, 1], opacity: [0.08, 0.16, 0.08] }
        }
        transition={{
          duration: isIdle ? 5.2 : mood === 'agent' ? 1.4 : 3.2,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="pointer-events-none absolute inset-0 rounded-full bg-white blur-[6px]"
      />

      <AnimatePresence>
        {sparks.map((spark) => (
          <motion.span
            key={spark.id}
            initial={{ x: 0, y: 0, scale: 1, opacity: 0.95 }}
            animate={{
              x: Math.cos(spark.angle) * spark.distance,
              y: Math.sin(spark.angle) * spark.distance,
              scale: 0.15,
              opacity: 0,
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
            style={{ width: spark.size, height: spark.size }}
            className="pointer-events-none absolute rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.9)]"
          />
        ))}
      </AnimatePresence>

      <motion.div
        key={hopCount}
        initial={hopCount > 0 ? { y: -8, scaleY: 1.16, scaleX: 0.88 } : false}
        animate={
          isDucking
            ? { y: 3, scaleY: 0.74, scaleX: 1.2, rotate: [0, -8, 8, -4, 0] }
            : { y: 0, scaleY: 1, scaleX: 1, rotate: 0 }
        }
        transition={
          isDucking
            ? { duration: 0.22, ease: 'easeOut' }
            : { type: 'spring', stiffness: 520, damping: 16 }
        }
        className="w-full h-full"
      >
        <motion.svg
          viewBox="0 0 24 24"
          fill="none"
          animate={{
            y: isIdle ? [0, -0.5, 0] : [0, -1.1, 0],
            opacity: isIdle ? 0.55 : 1,
            x: lean.x,
            rotate: lean.rotate,
          }}
          transition={{
            y: { duration: isIdle ? 5.0 : 2.8, repeat: Infinity, ease: 'easeInOut' },
            opacity: { duration: 0.6 },
            x: { type: 'spring', stiffness: 360, damping: 24 },
            rotate: { type: 'spring', stiffness: 360, damping: 24 },
          }}
          className="relative w-full h-full drop-shadow-[0_0_8px_rgba(255,255,255,0.2)]"
        >
          <defs>
            <linearGradient id="nokturneFlameGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="62%" stopColor="#E4E4E7" />
              <stop offset="100%" stopColor="#A1A1AA" />
            </linearGradient>
          </defs>
          <path
            d="M12 2.2C12 2.2 14.2 5.4 14.8 7.5C15.5 6.8 16.4 6.2 16.4 6.2C16.4 6.2 18.8 9.2 18.8 13.1C18.8 17.2 15.8 20.5 12 20.5C8.2 20.5 5.2 17.2 5.2 13.1C5.2 9.4 7.7 6.3 10.1 4.1C10.9 3.3 12 2.2 12 2.2Z"
            fill="url(#nokturneFlameGrad)"
          />
          <circle cx="10.2" cy="13.8" r="1.05" fill="#08080c" fillOpacity="0.9" />
          <circle cx="13.8" cy="13.8" r="1.05" fill="#08080c" fillOpacity="0.9" />
        </motion.svg>
      </motion.div>
    </motion.div>
  );
}
