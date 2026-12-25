import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import { AutostartItem } from '../../types';

export function AutostartTab() {
  const [items, setItems] = useState<AutostartItem[]>([]);
  const [iconMap, setIconMap] = useState<Record<string, string>>({});
  const requestedIconsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    window.electronAPI?.getAutostartItems().then((list) => {
      if (Array.isArray(list)) setItems(list);
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    items.forEach((item) => {
      if (requestedIconsRef.current.has(item.id)) return;
      requestedIconsRef.current.add(item.id);
      window.electronAPI?.getAppIcon(item.path).then((dataUrl) => {
        if (!cancelled && dataUrl) {
          setIconMap((prev) => ({ ...prev, [item.id]: dataUrl }));
        }
      });
    });
    return () => {
      cancelled = true;
    };
  }, [items]);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const toggle = async (id: string) => {
    const previous = items;
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, enabled: !item.enabled } : item))
    );
    try {
      const updated = await window.electronAPI?.toggleAutostartItem(id);
      if (updated) setItems(updated);
    } catch {
      setItems(previous);
      setErrorMsg('Could not update startup setting');
      setTimeout(() => setErrorMsg(null), 2000);
    }
  };

  return (
    <div className="h-full flex flex-col gap-2.5">
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-medium tracking-tight text-white/45">
          Windows Startup Apps
        </span>
        <span className="text-[11px] text-white/45 tabular-nums">
          {errorMsg ? (
            <span className="text-red-400">{errorMsg}</span>
          ) : (
            `${items.filter((i) => i.enabled).length} of ${items.length} enabled`
          )}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto lunar-scroll space-y-2">
        {items.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-zinc-500">
            No startup apps configured
          </div>
        ) : items.map((item) => {
          const nativeIcon = iconMap[item.id];
          return (
            <div
              key={item.id}
              className="bg-white/[0.04] hover:bg-white/[0.07] rounded-2xl px-4 py-2.5 flex items-center justify-between gap-4 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                {nativeIcon ? (
                  <img
                    src={nativeIcon}
                    alt={item.name}
                    className="w-8 h-8 rounded-lg object-contain shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-xl bg-[#121216] border border-white/[0.08] text-zinc-300 flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-medium tracking-tight text-white">
                    {item.name}
                  </div>
                  <div className="text-[10px] text-zinc-400 truncate font-mono">
                    {item.path}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <span
                  className={`text-[11px] font-medium ${
                    item.enabled ? 'text-zinc-100' : 'text-zinc-500'
                  }`}
                >
                  {item.enabled ? 'Enabled' : 'Disabled'}
                </span>
                <motion.button
                  whileTap={{ scale: 0.94 }}
                  onClick={() => toggle(item.id)}
                  className={`w-10 h-5 rounded-full p-0.5 transition-colors flex items-center border border-white/[0.10] ${
                    item.enabled ? 'bg-zinc-200' : 'bg-[#121216]'
                  }`}
                >
                  <motion.div
                    layout
                    transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                    className={`w-4 h-4 rounded-full shadow ${
                      item.enabled ? 'ml-auto bg-zinc-950' : 'ml-0 bg-zinc-500'
                    }`}
                  />
                </motion.button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
