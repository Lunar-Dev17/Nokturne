import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowUp, Battery, BatteryCharging, Cpu, HardDrive, MemoryStick, Plug, Wifi } from 'lucide-react';
import { PowerModeLabel, PowerStatus, SystemStats } from '../../types';

interface GaugeProps {
  label: string;
  value: number;
  sublabel: string;
  color: string;
}

function CircularGauge({ label, value, sublabel, color }: GaugeProps) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.min(100, Math.max(0, value)) / 100);

  return (
    <div className="bg-white/[0.04] hover:bg-white/[0.06] rounded-2xl p-2 flex flex-col items-center justify-center transition-colors">
      <div className="relative w-16 h-16 flex items-center justify-center">
        <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.07)"
            strokeWidth="5"
          />
          <motion.circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            animate={{ strokeDashoffset: offset }}
            transition={{ type: 'spring', stiffness: 120, damping: 20 }}
          />
        </svg>
        <span className="absolute text-xs font-semibold tracking-tight tabular-nums text-white">
          {value}%
        </span>
      </div>
      <div className="text-[11px] font-medium tracking-tight text-white mt-1">{label}</div>
      <div className="text-[9px] text-zinc-400 tabular-nums truncate max-w-full">
        {sublabel}
      </div>
    </div>
  );
}

export function StatsTab() {
  const [stats, setStats] = useState<SystemStats>({
    cpu: 0,
    gpu: 0,
    ram: 0,
    disk: 0,
    downMbps: 0,
    upMbps: 0,
    cpuLabel: 'CPU',
    gpuLabel: 'GPU',
    ramLabel: 'RAM',
    diskLabel: 'Disk',
  });

  const [power, setPower] = useState<PowerStatus>({
    hasBattery: false,
    percent: 100,
    charging: false,
    powerMode: 'Balanced',
  });
  const [powerErr, setPowerErr] = useState<string | null>(null);

  useEffect(() => {
    const fetchStats = () => {
      window.electronAPI
        ?.getSystemStats()
        .then((initial) => {
          if (initial) setStats(initial);
        })
        .catch((err) => console.error('[StatsTab] getSystemStats error:', err));
    };
    const fetchPower = () => {
      window.electronAPI
        ?.getPowerStatus()
        .then((p) => {
          if (p) setPower(p);
        })
        .catch((err) => console.error('[StatsTab] getPowerStatus error:', err));
    };
    fetchStats();
    fetchPower();
    const unsub = window.electronAPI?.onStatsUpdate((next) => {
      if (next) setStats(next);
    });
    const fallbackTimer = setInterval(fetchStats, 1500);
    const powerTimer = setInterval(fetchPower, 5000);
    return () => {
      unsub?.();
      clearInterval(fallbackTimer);
      clearInterval(powerTimer);
    };
  }, []);

  const handlePowerMode = async (mode: PowerModeLabel) => {
    setPowerErr(null);
    const res = await window.electronAPI?.setPowerMode(mode);
    if (res?.status) setPower(res.status);
    if (res && !res.ok && res.error) {
      setPowerErr(res.error);
      setTimeout(() => setPowerErr(null), 2200);
    }
  };

  return (
    <div className="h-full flex flex-col justify-between gap-3">
      {/* Top Row: 4 Circular SVG Ring Gauges */}
      <div className="grid grid-cols-4 gap-3">
        <CircularGauge label="CPU" value={stats.cpu} sublabel={stats.cpuLabel} color="#f4f4f5" />
        <CircularGauge label="GPU" value={stats.gpu} sublabel={stats.gpuLabel} color="#d4d4d8" />
        <CircularGauge label="RAM" value={stats.ram} sublabel={stats.ramLabel} color="#a1a1aa" />
        <CircularGauge label="Disk" value={stats.disk} sublabel={stats.diskLabel} color="#71717a" />
      </div>

      {/* Bottom Section: Hardware & Network Grid */}
      <div className="flex-1 min-h-0 grid grid-cols-12 gap-3">
        <div className="col-span-7 bg-[#121216] border border-white/[0.08] rounded-2xl p-3.5 flex flex-col justify-between">
          <div className="text-[11px] font-medium tracking-tight text-zinc-400">
            System Telemetry
          </div>
          <div className="space-y-2 mt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 text-zinc-300">
                <Cpu className="w-3.5 h-3.5 text-zinc-400" />
                Processor
              </span>
              <span className="text-zinc-400 tabular-nums">{stats.cpuLabel}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 text-zinc-300">
                <MemoryStick className="w-3.5 h-3.5 text-zinc-400" />
                Memory
              </span>
              <span className="text-zinc-400 tabular-nums">{stats.ramLabel}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 text-zinc-300">
                <HardDrive className="w-3.5 h-3.5 text-zinc-400" />
                Primary Disk
              </span>
              <span className="text-zinc-400 tabular-nums">{stats.diskLabel}</span>
            </div>
          </div>
        </div>

        <div className="col-span-5 bg-[#121216] border border-white/[0.08] rounded-2xl p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium tracking-tight text-zinc-400 flex items-center gap-1.5">
              <Wifi className="w-3.5 h-3.5 text-zinc-300" />
              Network
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.06] text-zinc-300">
              Live
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 mt-1">
            <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-2.5">
              <div className="flex items-center gap-1 text-[10px] text-zinc-400">
                <ArrowDown className="w-3 h-3 text-zinc-300" />
                Download
              </div>
              <div className="text-base font-semibold tracking-tight tabular-nums text-white mt-0.5">
                {stats.downMbps}
                <span className="text-[10px] font-normal text-zinc-400 ml-1">Mbps</span>
              </div>
            </div>

            <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-2.5">
              <div className="flex items-center gap-1 text-[10px] text-zinc-400">
                <ArrowUp className="w-3 h-3 text-zinc-400" />
                Upload
              </div>
              <div className="text-base font-semibold tracking-tight tabular-nums text-white mt-0.5">
                {stats.upMbps}
                <span className="text-[10px] font-normal text-zinc-400 ml-1">Mbps</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Compact Battery & Power Mode Bar */}
      <div className="bg-[#121216] border border-white/[0.08] rounded-2xl px-3.5 py-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          {power.hasBattery ? (
            <>
              {power.charging ? (
                <BatteryCharging className="w-3.5 h-3.5 text-zinc-200" />
              ) : (
                <Battery className="w-3.5 h-3.5 text-zinc-300" />
              )}
              <span className="font-semibold tabular-nums text-white">{power.percent}%</span>
              <span className="text-[11px] text-zinc-400">
                {power.charging ? 'Charging' : 'On Battery'}
              </span>
            </>
          ) : (
            <>
              <Plug className="w-3.5 h-3.5 text-zinc-300" />
              <span className="text-xs font-medium text-zinc-200">AC Power</span>
            </>
          )}
          {powerErr && <span className="text-[10px] text-amber-300 ml-2">{powerErr}</span>}
        </div>

        <div className="flex items-center gap-1 bg-white/[0.04] p-0.5 rounded-xl">
          {(['Power Saver', 'Balanced', 'Best Performance'] as const).map((m) => {
            const active = power.powerMode === m;
            return (
              <button
                key={m}
                onClick={() => handlePowerMode(m)}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-medium transition-colors ${
                  active
                    ? 'bg-white/[0.12] text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {m}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
