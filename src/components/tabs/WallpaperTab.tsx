import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, FolderOpen, Image as ImageIcon } from 'lucide-react';
import { WallpaperItem } from '../../types';

export function WallpaperTab() {
  const [wallpapers, setWallpapers] = useState<WallpaperItem[]>([]);
  const [centerIndex, setCenterIndex] = useState(0);
  const [activePath, setActivePath] = useState('');
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    window.electronAPI?.getWallpapers().then((res) => {
      if (!res) return;
      setWallpapers(res.items);
      setActivePath(res.activePath);
      const idx = res.items.findIndex((w) => w.path === res.activePath);
      if (idx >= 0) setCenterIndex(idx);
    });
  }, []);

  const prev = () => setCenterIndex((i) => Math.max(0, i - 1));
  const next = () =>
    setCenterIndex((i) => Math.min(Math.max(0, wallpapers.length - 1), i + 1));

  const applyWallpaper = async (wp: WallpaperItem, idx: number) => {
    setCenterIndex(idx);
    setActivePath(wp.path);
    setStatus('Applying...');
    const res = await window.electronAPI?.setWallpaperPath(wp.path);
    setStatus(res?.ok ? 'Applied' : 'Failed');
    setTimeout(() => setStatus(null), 1600);
  };

  const handleBrowse = async () => {
    const res = await window.electronAPI?.pickCustomWallpaper();
    if (!res) return;
    setWallpapers(res.items);
    setActivePath(res.activePath);
    const idx = res.items.findIndex((w) => w.path === res.activePath);
    if (idx >= 0) setCenterIndex(idx);
    setStatus('Applied');
    setTimeout(() => setStatus(null), 1600);
  };

  const activeName =
    wallpapers.find((w) => w.path === activePath)?.name || 'Recent Windows Wallpapers';

  return (
    <div
      className="h-full flex flex-col justify-between py-1"
      onWheel={(e) => {
        if (e.deltaY > 0 || e.deltaX > 0) next();
        else prev();
      }}
    >
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-medium tracking-tight text-zinc-300 truncate max-w-[260px]">
            {activeName}
          </span>
          {status && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#121216] border border-white/[0.10] text-zinc-200 shrink-0">
              {status}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={handleBrowse}
            className="px-2.5 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.1] text-[11px] text-white flex items-center gap-1.5 transition-colors"
          >
            <FolderOpen className="w-3 h-3 text-zinc-300" />
            Browse
          </button>
          <button
            onClick={prev}
            disabled={centerIndex === 0}
            className="p-1.5 rounded-full bg-white/[0.04] text-zinc-300 disabled:opacity-30 hover:bg-white/[0.09] transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={next}
            disabled={centerIndex >= wallpapers.length - 1}
            className="p-1.5 rounded-full bg-white/[0.04] text-zinc-300 disabled:opacity-30 hover:bg-white/[0.09] transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Horizontal Recent Windows Wallpapers Strip */}
      <div className="relative flex-1 flex items-center justify-center overflow-hidden">
        {wallpapers.length === 0 ? (
          <button
            onClick={handleBrowse}
            className="px-4 py-2.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] text-xs text-zinc-300 flex items-center gap-2 transition-colors"
          >
            <ImageIcon className="w-4 h-4 text-zinc-300" />
            No recent wallpapers found — click to browse
          </button>
        ) : (
          wallpapers.map((wp, idx) => {
            const offset = idx - centerIndex;
            const isCenter = offset === 0;
            const isSelected = activePath === wp.path;

            return (
              <motion.div
                key={wp.id}
                animate={{
                  x: offset * 185,
                  scale: isCenter ? 1.05 : 0.84,
                  opacity: Math.abs(offset) > 2 ? 0 : isCenter ? 1 : 0.45,
                  zIndex: 10 - Math.abs(offset),
                }}
                transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                onClick={() => applyWallpaper(wp, idx)}
                className={`absolute w-60 h-36 rounded-2xl cursor-pointer overflow-hidden bg-zinc-900 ${
                  isSelected ? 'ring-2 ring-zinc-100/80' : 'ring-1 ring-white/[0.08]'
                }`}
              >
                {wp.dataUrl ? (
                  <img
                    src={wp.dataUrl}
                    alt={wp.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-zinc-500">
                    <ImageIcon className="w-6 h-6" />
                  </div>
                )}
                <div className="absolute inset-0 p-3 flex flex-col justify-end bg-gradient-to-t from-black/80 via-black/15 to-transparent">
                  <div className="text-xs font-semibold tracking-tight text-white truncate">
                    {wp.name}
                  </div>
                </div>
              </motion.div>
            );
          })
        )}
      </div>
    </div>
  );
}
