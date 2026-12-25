import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Globe, Plus, Trash2, X } from 'lucide-react';
import { PinnedApp } from '../../types';

export function AppsTab() {
  const [apps, setApps] = useState<PinnedApp[]>([]);
  const [iconMap, setIconMap] = useState<Record<string, string>>({});
  const requestedIconsRef = useRef<Set<string>>(new Set());
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customTarget, setCustomTarget] = useState('');

  useEffect(() => {
    window.electronAPI?.getApps().then((list) => {
      if (Array.isArray(list)) setApps(list);
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    apps.forEach((app) => {
      if (requestedIconsRef.current.has(app.id)) return;
      requestedIconsRef.current.add(app.id);
      if (/^https?:\/\//i.test(app.target)) {
        try {
          const origin = new URL(app.target).origin;
          setIconMap((prev) => ({
            ...prev,
            [app.id]: `${origin}/favicon.ico`,
          }));
        } catch {
          // ignore invalid URL
        }
        return;
      }
      window.electronAPI?.getAppIcon(app.target).then((dataUrl) => {
        if (!cancelled && dataUrl) {
          setIconMap((prev) => ({ ...prev, [app.id]: dataUrl }));
        }
      });
    });
    return () => {
      cancelled = true;
    };
  }, [apps]);

  const handleLaunch = async (app: PinnedApp) => {
    setStatusMsg(`Launching ${app.name}...`);
    const res = await window.electronAPI?.launchApp(app.target);
    if (res && !res.ok && res.error) {
      setStatusMsg(`Could not open ${app.name}`);
    }
    setTimeout(() => setStatusMsg(null), 1600);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = customName.trim();
    const target = customTarget.trim();
    if (!name || !target) return;
    const updated = await window.electronAPI?.addApp({ name, target });
    if (updated) setApps(updated);
    setCustomName('');
    setCustomTarget('');
    setAdding(false);
  };

  const handleRemove = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const updated = await window.electronAPI?.removeApp(id);
    if (updated) setApps(updated);
  };

  return (
    <div className="h-full flex flex-col justify-between gap-2.5">
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-medium tracking-tight text-zinc-400">
          Quick Launch ({apps.length})
        </span>
        <motion.button
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => setAdding((a) => !a)}
          className="px-2.5 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.1] text-[11px] text-white flex items-center gap-1 transition-colors"
        >
          {adding ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
          {adding ? 'Cancel' : 'Add Custom'}
        </motion.button>
      </div>

      {adding && (
        <form
          onSubmit={handleAdd}
          className="bg-white/[0.04] rounded-2xl p-2.5 flex items-center gap-2"
        >
          <input
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="App name (e.g. Figma)"
            className="w-36 bg-white/[0.05] focus:bg-white/[0.08] rounded-xl px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none transition-colors"
          />
          <input
            type="text"
            value={customTarget}
            onChange={(e) => setCustomTarget(e.target.value)}
            placeholder="Path or URL (e.g. https://figma.com)"
            className="flex-1 bg-white/[0.05] focus:bg-white/[0.08] rounded-xl px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none transition-colors"
          />
          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-full bg-white/[0.12] border border-white/[0.14] text-zinc-100 text-xs font-medium hover:bg-white/[0.18] transition-colors"
          >
            Add
          </button>
        </form>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto lunar-scroll">
        <div className="grid grid-cols-4 gap-2.5">
          {apps.map((app) => {
            const nativeIcon = iconMap[app.id];
            return (
              <motion.div
                key={app.id}
                whileHover={{ scale: 1.03, y: -1 }}
                whileTap={{ scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                onClick={() => handleLaunch(app)}
                className="relative group bg-white/[0.04] hover:bg-white/[0.08] rounded-2xl py-3 px-2 flex flex-col items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <button
                  onClick={(e) => handleRemove(e, app.id)}
                  className="opacity-0 group-hover:opacity-100 absolute top-1.5 right-1.5 p-1 rounded-full text-zinc-500 hover:text-red-400 transition-opacity"
                  title="Remove"
                >
                  <Trash2 className="w-3 h-3" />
                </button>

                {nativeIcon ? (
                  <img
                    src={nativeIcon}
                    alt={app.name}
                    onError={() =>
                      setIconMap((prev) => {
                        const next = { ...prev };
                        delete next[app.id];
                        return next;
                      })
                    }
                    className="w-8 h-8 rounded-lg object-contain"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-xl bg-[#121216] border border-white/[0.08] text-zinc-300 flex items-center justify-center">
                    <Globe className="w-4 h-4" />
                  </div>
                )}
                <span className="text-[11px] font-medium tracking-tight text-white truncate max-w-full">
                  {app.name}
                </span>
              </motion.div>
            );
          })}
        </div>
      </div>

      <div className="h-5 flex items-center justify-center">
        {statusMsg ? (
          <span className="text-[11px] px-3 py-0.5 rounded-full bg-[#121216] border border-white/[0.10] text-zinc-200">
            {statusMsg}
          </span>
        ) : (
          <span className="text-[11px] text-zinc-400">Click any tile to launch</span>
        )}
      </div>
    </div>
  );
}
