import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Layers, Send, Sparkles, X } from 'lucide-react';
import { SelectionBounds } from '../types';

interface Point {
  x: number;
  y: number;
}

export function CircleOverlay() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointsRef = useRef<Point[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [bounds, setBounds] = useState<SelectionBounds | null>(null);
  const [prompt, setPrompt] = useState('');

  const resetSelection = () => {
    pointsRef.current = [];
    setBounds(null);
    setPrompt('');
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        resetSelection();
        window.electronAPI?.closeCircleOverlay();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const drawSmoothPath = (pts: Point[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (pts.length < 2) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#f4f4f5';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = 'rgba(255, 255, 255, 0.35)';
    ctx.shadowBlur = 8;

    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const midX = (pts[i].x + pts[i + 1].x) / 2;
      const midY = (pts[i].y + pts[i + 1].y) / 2;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
    ctx.restore();
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (bounds) resetSelection();
    const pt = { x: e.clientX, y: e.clientY };
    pointsRef.current = [pt];
    setDrawing(true);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!drawing) return;
    pointsRef.current.push({ x: e.clientX, y: e.clientY });
    drawSmoothPath(pointsRef.current);
  };

  const handleMouseUp = () => {
    if (!drawing) return;
    setDrawing(false);
    const pts = pointsRef.current;
    if (pts.length < 5) {
      resetSelection();
      return;
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }

    const pad = 12;
    const x = Math.max(0, Math.round(minX - pad));
    const y = Math.max(0, Math.round(minY - pad));
    const width = Math.max(24, Math.round(maxX - minX + pad * 2));
    const height = Math.max(24, Math.round(maxY - minY + pad * 2));

    setBounds({ x, y, width, height });
  };

  const triggerAction = (mode: 'ask' | 'both') => {
    if (!bounds) return;
    const selected = bounds;
    const currentPrompt = prompt.trim();
    resetSelection();
    window.electronAPI?.submitCircleAsk({
      mode,
      bounds: selected,
      prompt: currentPrompt || undefined,
    });
  };

  const actionLeft = bounds
    ? Math.min(window.innerWidth - 280, Math.max(16, bounds.x + bounds.width / 2 - 130))
    : 0;
  const actionTop = bounds
    ? Math.min(window.innerHeight - 105, bounds.y + bounds.height + 12)
    : 0;

  return (
    <div className="w-screen h-screen bg-black/15 relative select-none cursor-crosshair overflow-hidden">
      <canvas
        ref={canvasRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        className="w-full h-full block"
      />

      {/* Top hint pill */}
      <div className="fixed top-4 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-[#08080c] border border-white/[0.14] text-[11px] text-zinc-200 flex items-center gap-2 pointer-events-none">
        <span className="w-2 h-2 rounded-full bg-zinc-200" />
        Draw a circle around anything on screen · Esc to cancel
      </div>

      {/* Compact Dark Floating Action Bar + Inline Prompt Bubble */}
      <AnimatePresence>
        {bounds && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            style={{ left: actionLeft, top: actionTop }}
            className="fixed z-20 flex flex-col gap-1.5 cursor-default w-[264px]"
          >
            <div className="px-2 py-1.5 rounded-2xl bg-[#08080c] border border-white/[0.14] flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => triggerAction('ask')}
                  className="px-3 py-1 rounded-full bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-medium flex items-center gap-1.5 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Ask
                </button>
                <button
                  onClick={() => triggerAction('both')}
                  className="px-3 py-1 rounded-full bg-white/[0.07] hover:bg-white/[0.12] text-zinc-200 text-xs font-medium flex items-center gap-1.5 transition-colors"
                >
                  <Layers className="w-3.5 h-3.5" />
                  Both
                </button>
              </div>
              <button
                onClick={() => {
                  resetSelection();
                  window.electronAPI?.closeCircleOverlay();
                }}
                className="p-1 rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
                title="Cancel"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Inline prompt bubble */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                triggerAction('ask');
              }}
              className="px-3 py-1.5 rounded-full bg-[#08080c] border border-white/[0.14] flex items-center gap-1.5"
            >
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ask about this selection..."
                autoFocus
                className="flex-1 bg-transparent text-[11px] text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
              />
              <button
                type="submit"
                className="p-1 rounded-lg text-zinc-200 hover:bg-white/[0.10] transition-colors"
                title="Send"
              >
                <Send className="w-3 h-3" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
