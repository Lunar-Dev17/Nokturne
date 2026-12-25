import { useEffect, useState } from 'react';
import {
  BellOff,
  Bluetooth,
  Check,
  Clock,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Wifi,
} from 'lucide-react';
import { QuickTogglesState, TimerState, TodoItem } from '../../types';

export function TodayTab() {
  const [now, setNow] = useState(new Date());
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [newTodo, setNewTodo] = useState('');
  const [dueTime, setDueTime] = useState('');

  const [toggles, setToggles] = useState<QuickTogglesState>({
    wifi: false,
    bluetooth: false,
    nightLight: false,
    focus: false,
  });
  const [toggleBusy, setToggleBusy] = useState<keyof QuickTogglesState | null>(null);
  const [toggleFeedback, setToggleFeedback] = useState<string | null>(null);

  const [timer, setTimer] = useState<TimerState>({
    mode: 'focus',
    running: false,
    remainingSec: 25 * 60,
    totalSec: 25 * 60,
  });

  useEffect(() => {
    window.electronAPI?.getTasks().then((list) => {
      if (Array.isArray(list)) setTodos(list);
    });
    window.electronAPI?.timerGetState().then((s) => {
      if (s) setTimer(s);
    });
    window.electronAPI?.getQuickToggles().then((qt) => {
      if (qt) setToggles(qt);
    });
    const unsubTasks = window.electronAPI?.onTasksUpdate((next) => {
      if (Array.isArray(next)) setTodos(next);
    });
    const unsubTimer = window.electronAPI?.onTimerTick((s) => {
      if (s) setTimer(s);
    });
    return () => {
      unsubTasks?.();
      unsubTimer?.();
    };
  }, []);

  useEffect(() => {
    const clockTimer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(clockTimer);
  }, []);

  const switchMode = async (nextMode: 'focus' | 'break') => {
    const prev = timer;
    const total = nextMode === 'focus' ? 25 * 60 : 5 * 60;
    setTimer({ mode: nextMode, running: false, remainingSec: total, totalSec: total });
    try {
      const s = await window.electronAPI?.timerSwitchMode(nextMode);
      if (s) setTimer(s);
    } catch {
      setTimer(prev);
    }
  };

  const toggleTimer = async () => {
    const prev = timer;
    setTimer((t) => ({ ...t, running: !t.running }));
    try {
      const s = prev.running
        ? await window.electronAPI?.timerPause()
        : await window.electronAPI?.timerStart();
      if (s) setTimer(s);
    } catch {
      setTimer(prev);
    }
  };

  const resetTimer = async () => {
    const prev = timer;
    setTimer((t) => ({ ...t, running: false, remainingSec: t.totalSec }));
    try {
      const s = await window.electronAPI?.timerReset();
      if (s) setTimer(s);
    } catch {
      setTimer(prev);
    }
  };

  const progress = timer.totalSec > 0 ? 1 - timer.remainingSec / timer.totalSec : 0;
  const mins = String(Math.floor(timer.remainingSec / 60)).padStart(2, '0');
  const secs = String(timer.remainingSec % 60).padStart(2, '0');
  const mode = timer.mode;
  const running = timer.running;

  const addTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = newTodo.trim();
    if (!text) return;
    const updated = await window.electronAPI?.addTask({
      text,
      dueTime: dueTime || undefined,
    });
    if (updated) setTodos(updated);
    setNewTodo('');
    setDueTime('');
  };

  const handleQuickToggle = async (key: keyof QuickTogglesState) => {
    if (toggleBusy) return;
    setToggleBusy(key);
    setToggleFeedback(null);
    try {
      const res = await window.electronAPI?.toggleQuickControl(key);
      if (res?.state) setToggles(res.state);
      if (res?.error) {
        setToggleFeedback(res.error);
        setTimeout(() => setToggleFeedback(null), 2600);
      } else if (res?.openedSettings) {
        setToggleFeedback('Opened Windows settings');
        setTimeout(() => setToggleFeedback(null), 2000);
      } else if (res?.ok) {
        setToggleFeedback('Updated');
        setTimeout(() => setToggleFeedback(null), 1400);
      }
    } catch {
      setToggleFeedback('Control failed');
      setTimeout(() => setToggleFeedback(null), 2200);
    } finally {
      setToggleBusy(null);
    }
  };

  const quickTiles = [
    {
      key: 'wifi' as const,
      label: 'Wi-Fi',
      sub: toggles.wifiSsid || 'Connected',
      icon: Wifi,
    },
    { key: 'bluetooth' as const, label: 'Bluetooth', sub: 'On', icon: Bluetooth },
    { key: 'nightLight' as const, label: 'Night Light', sub: 'Warm', icon: Moon },
    { key: 'focus' as const, label: 'Mute Notifs', sub: 'DND', icon: BellOff },
  ];

  return (
    <div className="h-full grid grid-cols-12 gap-3">
      {/* Left Column: Clock + Circular Pomodoro */}
      <div className="col-span-5 flex flex-col gap-2 min-h-0">
        <div className="bg-white/[0.03] rounded-2xl px-3.5 py-2">
          <div className="text-2xl font-bold tracking-tight tabular-nums text-white leading-none">
            {now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
          </div>
          <div className="text-[10px] text-zinc-400 mt-1">
            {now.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })}
          </div>
        </div>

        <div className="flex-1 bg-white/[0.03] rounded-2xl p-2.5 flex flex-col items-center justify-between">
          <div className="w-full flex items-center justify-between">
            <span className="text-[10px] font-medium tracking-tight text-zinc-300">
              Pomodoro
            </span>
            <div className="flex items-center gap-0.5 bg-white/[0.04] p-0.5 rounded-full">
              <button
                onClick={() => switchMode('focus')}
                className={`text-[9px] px-2 py-0.5 rounded-full transition-colors ${
                  mode === 'focus'
                    ? 'bg-amber-500/20 text-amber-300 font-medium'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                25m
              </button>
              <button
                onClick={() => switchMode('break')}
                className={`text-[9px] px-2 py-0.5 rounded-full transition-colors ${
                  mode === 'break'
                    ? 'bg-white/[0.12] text-zinc-100 font-medium'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                5m
              </button>
            </div>
          </div>

          <div className="relative w-20 h-20 flex items-center justify-center">
            <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
              <circle
                cx="40"
                cy="40"
                r="33"
                fill="none"
                stroke="rgba(255,255,255,0.07)"
                strokeWidth="5"
              />
              <circle
                cx="40"
                cy="40"
                r="33"
                fill="none"
                stroke={mode === 'focus' ? '#f59e0b' : '#e4e4e7'}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 33}
                strokeDashoffset={2 * Math.PI * 33 * (1 - progress)}
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              <span className="text-sm font-semibold tracking-tight tabular-nums text-white leading-none">
                {mins}:{secs}
              </span>
            </div>
          </div>

          <div className="w-full flex items-center justify-center gap-1.5">
            <button
              onClick={toggleTimer}
              className={`flex-1 py-1 rounded-full transition-colors text-[10px] font-medium flex items-center justify-center gap-1 border ${
                running && mode === 'focus'
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/25 hover:bg-amber-500/25'
                  : 'bg-[#121216] text-zinc-100 border-white/[0.12] hover:bg-white/[0.08]'
              }`}
            >
              {running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              {running ? 'Pause' : 'Start'}
            </button>
            <button
              onClick={resetTimer}
              className="px-2.5 py-1 rounded-full bg-white/[0.05] text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors text-[10px] flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* Right Column: Quick Tiles + To-Do + Schedule */}
      <div className="col-span-7 flex flex-col gap-2.5 min-h-0">
        <div className="grid grid-cols-4 gap-2">
          {quickTiles.map((tile) => {
            const Icon = tile.icon;
            const active = toggles[tile.key];
            return (
              <button
                key={tile.key}
                disabled={toggleBusy === tile.key}
                onClick={() => handleQuickToggle(tile.key)}
                className={`rounded-2xl p-2.5 text-left transition-colors border disabled:opacity-60 ${
                  active
                    ? 'bg-white/[0.08] border-white/[0.14] text-white hover:bg-white/[0.11]'
                    : 'bg-[#121216] border-white/[0.06] text-zinc-400 hover:bg-white/[0.05]'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-zinc-100' : 'text-zinc-500'}`} />
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      active ? 'bg-zinc-100' : 'bg-zinc-700'
                    }`}
                  />
                </div>
                <div className="text-[11px] font-medium tracking-tight leading-tight">
                  {tile.label}
                </div>
                <div className="text-[9px] text-zinc-400 mt-0.5">
                  {toggleBusy === tile.key ? '...' : active ? tile.sub : 'Off'}
                </div>
              </button>
            );
          })}
        </div>
        {toggleFeedback && (
          <div className="text-[10px] text-amber-300 px-1 truncate">{toggleFeedback}</div>
        )}

        <div className="flex-1 min-h-0 bg-white/[0.03] rounded-2xl p-3 flex flex-col">
          <form onSubmit={addTodo} className="flex items-center gap-2 mb-2">
            <input
              type="text"
              value={newTodo}
              onChange={(e) => setNewTodo(e.target.value)}
              placeholder="Add task or reminder..."
              className="flex-1 bg-white/[0.04] focus:bg-white/[0.06] rounded-xl px-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none transition-colors"
            />
            <input
              type="time"
              value={dueTime}
              onChange={(e) => setDueTime(e.target.value)}
              title="Optional reminder time"
              className="bg-white/[0.04] rounded-xl px-2 py-1.5 text-[11px] text-zinc-300 focus:outline-none"
            />
            <button
              type="submit"
              className="p-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-zinc-200 transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
          </form>

          <div className="flex-1 overflow-y-auto lunar-scroll space-y-1.5">
            {todos.map((todo) => (
              <div
                key={todo.id}
                className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] group transition-colors"
              >
                <button
                  onClick={async () => {
                    const updated = await window.electronAPI?.toggleTask(todo.id);
                    if (updated) setTodos(updated);
                  }}
                  className="flex items-center gap-2.5 text-left flex-1 min-w-0"
                >
                  <span
                    className={`w-4 h-4 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                      todo.completed
                        ? 'bg-zinc-100 text-zinc-950'
                        : 'bg-white/[0.08]'
                    }`}
                  >
                    {todo.completed && <Check className="w-3 h-3 stroke-[2.5]" />}
                  </span>
                  <span
                    className={`text-xs truncate ${
                      todo.completed ? 'line-through text-zinc-500' : 'text-zinc-200'
                    }`}
                  >
                    {todo.text}
                  </span>
                  {todo.dueTime && (
                    <span className="text-[10px] text-zinc-400 tabular-nums shrink-0">
                      {todo.dueTime}
                    </span>
                  )}
                </button>
                <button
                  onClick={async () => {
                    const updated = await window.electronAPI?.deleteTask(todo.id);
                    if (updated) setTodos(updated);
                  }}
                  className="opacity-0 group-hover:opacity-100 text-zinc-500 hover:text-red-400 transition-opacity ml-2"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white/[0.03] rounded-2xl px-3.5 py-2 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Clock className="w-3.5 h-3.5 text-zinc-400" />
            <span className="text-[11px] font-medium tracking-tight text-zinc-200">
              Deep Work Sprint · 25m
            </span>
          </div>
          <span className="text-[10px] text-zinc-400">9:00 AM</span>
        </div>
      </div>
    </div>
  );
}
