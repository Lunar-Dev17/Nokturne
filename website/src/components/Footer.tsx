import { RotateCcw } from 'lucide-react';
import { NokturneFlame } from './NokturneFlame';

interface FooterProps {
  onReplayIntro: () => void;
}

export function Footer({ onReplayIntro }: FooterProps) {
  return (
    <footer className="border-t border-white/[0.12] bg-[#08080c]">
      <div className="mx-auto max-w-6xl px-6 py-12">
        <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2.5">
              <NokturneFlame size="sm" />
              <span className="text-sm font-medium tracking-tight text-white">Nokturne</span>
              <span className="rounded border border-white/[0.14] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                v1.0.0
              </span>
            </div>
            <p className="font-mono text-xs text-zinc-500">
              Windows SmartScreen note: unsigned indie build — click{' '}
              <span className="text-zinc-300">More info → Run anyway</span> on first launch.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 font-mono text-xs text-zinc-400">
            <a
              href="https://github.com/Lunar-Dev17/LunarBook/releases"
              target="_blank"
              rel="noreferrer"
              className="text-zinc-200 transition hover:text-white"
            >
              Download (.exe)
            </a>
            <a
              href="https://github.com/Lunar-Dev17/LunarBook"
              target="_blank"
              rel="noreferrer"
              className="transition hover:text-white"
            >
              GitHub
            </a>
            <a
              href="https://github.com/Lunar-Dev17/LunarBook/issues"
              target="_blank"
              rel="noreferrer"
              className="transition hover:text-white"
            >
              Issues
            </a>
            <button
              type="button"
              onClick={onReplayIntro}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.16] bg-white/[0.03] px-3.5 py-1.5 text-zinc-200 transition hover:border-white/35 hover:bg-white/[0.07] hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
              Replay intro
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
