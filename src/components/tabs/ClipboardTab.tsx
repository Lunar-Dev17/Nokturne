import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Copy, ExternalLink, Pin, Search, Trash2, X } from 'lucide-react';
import { ClipboardItem } from '../../types';

type FilterKind = 'all' | 'links' | 'text' | 'pinned';

interface ClipboardTabProps {
  focusTrigger?: number;
  onQuickPaste?: () => void;
}

const URL_REGEX = /^https?:\/\/\S+$/i;
const HEX_REGEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function ClipboardTab({ focusTrigger = 0, onQuickPaste }: ClipboardTabProps) {
  const [items, setItems] = useState<ClipboardItem[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterKind>('all');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const rowRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    window.electronAPI?.getClipboardHistory().then((history) => {
      if (Array.isArray(history)) setItems(history);
    });
    const unsub = window.electronAPI?.onClipboardUpdate((next) => {
      if (Array.isArray(next)) setItems(next);
    });
    return () => unsub?.();
  }, []);

  useEffect(() => {
    if (focusTrigger > 0) {
      setTimeout(() => searchRef.current?.focus(), 40);
    }
  }, [focusTrigger]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      const isUrl = URL_REGEX.test(item.text.trim());
      if (filter === 'links' && !isUrl) return false;
      if (filter === 'text' && isUrl) return false;
      if (filter === 'pinned' && !item.pinned) return false;
      if (q && !item.text.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, query, filter]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, filter]);

  useEffect(() => {
    rowRefs.current[selectedIndex]?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

  const handleCopy = (item: ClipboardItem) => {
    window.electronAPI?.copyClipboardItem(item.text);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 1200);
  };

  const handlePasteItem = async (item: ClipboardItem) => {
    onQuickPaste?.();
    await window.electronAPI?.pasteClipboardItem(item.text);
  };

  const handlePin = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setItems((prev) => {
      const toggled = prev.map((i) => (i.id === id ? { ...i, pinned: !i.pinned } : i));
      return [...toggled.filter((i) => i.pinned), ...toggled.filter((i) => !i.pinned)];
    });
    const updated = await window.electronAPI?.togglePinClipboardItem(id);
    if (updated) setItems(updated);
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setItems((prev) => prev.filter((i) => i.id !== id));
    const updated = await window.electronAPI?.deleteClipboardItem(id);
    if (updated) setItems(updated);
  };

  const handleClear = async () => {
    const next = await window.electronAPI?.clearClipboardHistory();
    if (next) setItems(next);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      e.stopPropagation();
      setSelectedIndex((i) => (filtered.length > 0 ? Math.min(filtered.length - 1, i + 1) : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      setSelectedIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && filtered[selectedIndex]) {
      e.preventDefault();
      e.stopPropagation();
      handlePasteItem(filtered[selectedIndex]);
    } else if (e.key === 'Escape' && query.trim().length > 0) {
      e.preventDefault();
      e.stopPropagation();
      setQuery('');
    }
  };

  const pills: { id: FilterKind; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'links', label: 'Links' },
    { id: 'text', label: 'Text' },
    { id: 'pinned', label: 'Pinned' },
  ];

  return (
    <div className="h-full flex flex-col gap-2" onKeyDown={handleKeyDown}>
      {/* Search Bar */}
      <div className="flex items-center gap-2 bg-white/[0.05] rounded-full px-3 py-1.5">
        <Search className="w-3.5 h-3.5 text-white/45 shrink-0" />
        <input
          ref={searchRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search clipboard... (Enter to paste)"
          className="flex-1 bg-transparent text-xs text-white/95 placeholder:text-white/40 focus:outline-none"
        />
        {query && (
          <button
            onClick={() => setQuery('')}
            className="text-white/45 hover:text-white transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Filter Pills + Clear */}
      <div className="flex items-center justify-between px-0.5">
        <div className="flex items-center gap-1">
          {pills.map((p) => (
            <button
              key={p.id}
              onClick={() => setFilter(p.id)}
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium transition-colors ${
                filter === p.id
                  ? 'bg-white/15 text-white'
                  : 'text-white/45 hover:text-white/80 hover:bg-white/[0.05]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <button
          onClick={handleClear}
          className="text-[11px] text-white/45 hover:text-red-400 flex items-center gap-1 transition-colors"
        >
          <Trash2 className="w-3 h-3" />
          Clear
        </button>
      </div>

      {/* Results List */}
      <div className="flex-1 min-h-0 overflow-y-auto lunar-scroll space-y-1">
        {filtered.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-white/40">
            {query ? 'No matching snippets' : 'Clipboard history is empty'}
          </div>
        ) : (
          <AnimatePresence>
            {filtered.map((item, idx) => {
              const trimmed = item.text.trim();
              const isUrl = URL_REGEX.test(trimmed);
              const isHex = HEX_REGEX.test(trimmed);
              const isSelected = idx === selectedIndex;
              const isCopied = copiedId === item.id;

              return (
                <motion.div
                  key={item.id}
                  ref={(el) => {
                    rowRefs.current[idx] = el;
                  }}
                  layout
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.94 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                  onClick={() => handleCopy(item)}
                  onDoubleClick={() => handlePasteItem(item)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`w-full rounded-xl px-3 py-2 flex items-center justify-between gap-2.5 transition-colors cursor-pointer group ${
                    isSelected ? 'bg-white/[0.1]' : 'bg-white/[0.03] hover:bg-white/[0.07]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    {isHex && (
                      <span
                        className="w-3 h-3 rounded-full shrink-0 ring-1 ring-white/25"
                        style={{ backgroundColor: trimmed }}
                      />
                    )}
                    <span className="text-xs text-white/95 truncate font-mono">
                      {item.text}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {isCopied ? (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/15 text-zinc-100">
                        Copied
                      </span>
                    ) : (
                      <>
                        {isUrl && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              window.electronAPI?.openClipboardUrl(trimmed);
                            }}
                            title="Open link"
                            className="opacity-0 group-hover:opacity-100 p-1 rounded-full text-white/50 hover:text-white hover:bg-white/10 transition-all"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          onClick={(e) => handlePin(e, item.id)}
                          title={item.pinned ? 'Unpin' : 'Pin'}
                          className={`p-1 rounded-full transition-all ${
                            item.pinned
                              ? 'text-zinc-100 opacity-100'
                              : 'opacity-0 group-hover:opacity-100 text-white/45 hover:text-white hover:bg-white/10'
                          }`}
                        >
                          <Pin className="w-3 h-3" />
                        </button>
                        <button
                          onClick={(e) => handleDelete(e, item.id)}
                          title="Delete"
                          className="opacity-0 group-hover:opacity-100 p-1 rounded-full text-white/45 hover:text-red-400 hover:bg-white/10 transition-all"
                        >
                          <X className="w-3 h-3" />
                        </button>
                        <Copy className="w-3 h-3 text-white/35 group-hover:text-white/70 ml-0.5" />
                      </>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
