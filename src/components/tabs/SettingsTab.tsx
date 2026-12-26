import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Bot, Bug, Check, Copy, ExternalLink, FolderOpen, KeyRound, Keyboard, Palette, Plus, RotateCcw, Sparkles, Trash2, X } from 'lucide-react';
import { AgentCheckerConfig, AgentCheckerState, CustomTheme, LoadoutConfig, ThemeTokens, UserProfile } from '../../types';
import { setSoundEnabled } from '../../utils/sound';
import { applyThemeTokens, CHRISTMAS_PRESET, DEFAULT_THEME_TOKENS, formatBorderRgba, parseBorderRgba, resolveThemeTokens, } from '../../utils/theme';
import { LunarOrb } from '../LunarOrb';
type SlotKey = keyof LoadoutConfig;
const SLOT_META: {
  key: SlotKey;
  label: string;
  options: string[];
  dotColor: string;
  posClass: string;
}[] = [
    {
      key: 'soul',
      label: 'Soul',
      options: ['Lunar', 'Hitodama', 'Nova'],
      dotColor: 'bg-zinc-100',
      posClass: 'top-2 left-1/2 -translate-x-1/2',
    },
    {
      key: 'appearance',
      label: 'Appearance',
      options: ['Pick one', 'Obsidian Matte', 'Anodized Zinc'],
      dotColor: 'bg-zinc-400',
      posClass: 'top-10 left-8',
    },
    {
      key: 'personality',
      label: 'Personality',
      options: ['True Chad', 'Helpful', 'Concise'],
      dotColor: 'bg-zinc-300',
      posClass: 'top-10 right-8',
    },
    {
      key: 'drop',
      label: 'Drop',
      options: ['Liquid Drop', 'Spring', 'Fade'],
      dotColor: 'bg-zinc-500',
      posClass: 'bottom-2 left-16',
    },
    {
      key: 'voice',
      label: 'Voice',
      options: ['Charon', 'Aoede', 'Fenrir'],
      dotColor: 'bg-zinc-200',
      posClass: 'bottom-2 right-16',
    },
  ];
export function SettingsTab({ onCollapse }: { onCollapse?: () => void }) {
  const [subTab, setSubTab] = useState<'loadout' | 'api' | 'theme'>('loadout');
  const [selectedSlot, setSelectedSlot] = useState<SlotKey>('soul');
  const [loadout, setLoadout] = useState<LoadoutConfig>({
    soul: 'Lunar',
    personality: 'True Chad',
    voice: 'Charon',
    drop: 'Liquid Drop',
    appearance: 'Pick one',
  });
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState('gemini-2.5-flash');
  const [circleHotkey, setCircleHotkey] = useState('CommandOrControl+Shift+A');
  const [voiceHotkey, setVoiceHotkey] = useState('CommandOrControl+Shift+Space');
  const [clipboardHotkey, setClipboardHotkey] = useState('CommandOrControl+Shift+V');
  const [autoHideFullscreen, setAutoHideFullscreen] = useState(true);
  const [uiSounds, setUiSounds] = useState(true);
  const [dictationMode, setDictationMode] = useState<'smart' | 'raw'>('smart');
  const [customDictionary, setCustomDictionary] = useState<string[]>(['Lunar']);
  const [newWord, setNewWord] = useState('');
  const [saved, setSaved] = useState(false);
  const [launchAtStartup, setLaunchAtStartup] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile>('standard');
  const [agentChecker, setAgentChecker] = useState<AgentCheckerConfig>({
    processCheckEnabled: true,
    processExitAlert: true,
    logFilePath: '',
    quietTimeoutSec: 10,
    soundAlert: true,
    customKeywords: [],
  });
  const [newAgentKw, setNewAgentKw] = useState('');
  const [agentTestFeedback, setAgentTestFeedback] = useState(false);
  const [agentDiag, setAgentDiag] = useState<AgentCheckerState | null>(null);
  const [resetDone, setResetDone] = useState(false);
  const [activeThemeId, setActiveThemeId] = useState<string>('default');
  const [customThemes, setCustomThemes] = useState<CustomTheme[]>([]);
  const [draftTokens, setDraftTokens] = useState<ThemeTokens>(DEFAULT_THEME_TOKENS);
  const [themeName, setThemeName] = useState('');
  useEffect(() => {
    window.electronAPI?.getLoginItem().then((enabled) => {
      if (typeof enabled === 'boolean')
        setLaunchAtStartup(enabled);
    });
    window.electronAPI?.getSettings().then((s) => {
      if (!s)
        return;
      setApiKey(s.geminiApiKey || '');
      setModel(s.geminiModel || 'gemini-2.5-flash');
      setCircleHotkey(s.circleHotkey || 'CommandOrControl+Shift+A');
      setVoiceHotkey(s.voiceHotkey || 'CommandOrControl+Shift+Space');
      setClipboardHotkey(s.clipboardHotkey || 'CommandOrControl+Shift+V');
      setAutoHideFullscreen(s.autoHideFullscreen ?? true);
      setUiSounds(s.uiSounds ?? true);
      setDictationMode(s.dictationMode || 'smart');
      setUserProfile(s.userProfile === 'developer' ? 'developer' : 'standard');
      if (s.agentChecker) {
        setAgentChecker({
          processCheckEnabled: s.agentChecker.processCheckEnabled ?? true,
          processExitAlert: s.agentChecker.processExitAlert ?? true,
          logFilePath: s.agentChecker.logFilePath || '',
          quietTimeoutSec: s.agentChecker.quietTimeoutSec ?? 10,
          soundAlert: s.agentChecker.soundAlert ?? true,
          customKeywords: Array.isArray(s.agentChecker.customKeywords)
            ? s.agentChecker.customKeywords
            : [],
        });
      }
      if (Array.isArray(s.customDictionary))
        setCustomDictionary(s.customDictionary);
      if (s.loadout)
        setLoadout(s.loadout);
      const tid = s.activeThemeId || 'default';
      const cThemes = Array.isArray(s.customThemes) ? s.customThemes : [];
      setActiveThemeId(tid);
      setCustomThemes(cThemes);
      setDraftTokens(resolveThemeTokens(tid, cThemes));
    });
    window.electronAPI?.getAgentCheckerState().then((st) => {
      if (st) setAgentDiag(st);
    });
    const unsubAgent = window.electronAPI?.onAgentCheckerUpdate((st) => {
      if (st) setAgentDiag(st);
    });
    return () => unsubAgent?.();
  }, []);
  const handleSave = async () => {
    await window.electronAPI?.saveSettings({
      geminiApiKey: apiKey,
      geminiModel: model,
      circleHotkey,
      voiceHotkey,
      clipboardHotkey,
      autoHideFullscreen,
      uiSounds,
      dictationMode,
      customDictionary,
      loadout,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };
  const updateLoadout = (key: SlotKey, value: string) => {
    const next = { ...loadout, [key]: value };
    setLoadout(next);
    window.electronAPI?.saveSettings({ loadout: next });
  };
  const pushThemeLive = (tokens: ThemeTokens, themeId: string) => {
    setDraftTokens(tokens);
    applyThemeTokens(tokens);
    window.dispatchEvent(new CustomEvent('lunar-theme-change', {
      detail: { accent: tokens.accent, activeThemeId: themeId },
    }));
  };
  const activateTheme = (id: string, tokens: ThemeTokens, nextCustomThemes = customThemes) => {
    setActiveThemeId(id);
    setCustomThemes(nextCustomThemes);
    pushThemeLive(tokens, id);
    window.electronAPI?.saveSettings({
      activeThemeId: id,
      customThemes: nextCustomThemes,
    });
  };
  const updateDraftToken = <K extends keyof ThemeTokens>(key: K, value: ThemeTokens[K]) => {
    const next = { ...draftTokens, [key]: value };
    pushThemeLive(next, activeThemeId);
    const isCustom = customThemes.some((t) => t.id === activeThemeId);
    if (isCustom) {
      const updatedThemes = customThemes.map((t) => t.id === activeThemeId ? { ...t, tokens: next } : t);
      setCustomThemes(updatedThemes);
      window.electronAPI?.saveSettings({ customThemes: updatedThemes });
    }
  };
  const handleSaveCustomTheme = (e: React.FormEvent) => {
    e.preventDefault();
    const name = themeName.trim() || `Custom ${customThemes.length + 1}`;
    const id = `custom-${Date.now().toString(36)}`;
    const nextTheme: CustomTheme = { id, name, tokens: { ...draftTokens } };
    const nextList = [...customThemes, nextTheme];
    setThemeName('');
    activateTheme(id, nextTheme.tokens, nextList);
  };
  const updateAgentChecker = (partial: Partial<AgentCheckerConfig>) => {
    const next = { ...agentChecker, ...partial };
    setAgentChecker(next);
    window.electronAPI?.saveSettings({ agentChecker: next });
  };

  const activeMeta = SLOT_META.find((s) => s.key === selectedSlot)!;
  return (<div className="h-full flex flex-col gap-2.5">

    <div className="flex items-center justify-between px-1">
      <div className="flex items-center gap-1 bg-white/[0.03] p-0.5 rounded-xl">
        <button onClick={() => setSubTab('loadout')} className={`px-3 py-1 rounded-lg text-[11px] font-medium transition-colors flex items-center gap-1.5 ${subTab === 'loadout'
          ? 'bg-white/[0.1] text-white'
          : 'text-zinc-400 hover:text-zinc-200'}`}>
          <Sparkles className="w-3 h-3" />
          Loadout
        </button>
        <button onClick={() => setSubTab('api')} className={`px-3 py-1 rounded-lg text-[11px] font-medium transition-colors flex items-center gap-1.5 ${subTab === 'api'
          ? 'bg-white/[0.1] text-white'
          : 'text-zinc-400 hover:text-zinc-200'}`}>
          <KeyRound className="w-3 h-3" />
          API & Hotkeys
        </button>
        <button onClick={() => setSubTab('theme')} className={`px-3 py-1 rounded-lg text-[11px] font-medium transition-colors flex items-center gap-1.5 ${subTab === 'theme'
          ? 'bg-white/[0.1] text-white'
          : 'text-zinc-400 hover:text-zinc-200'}`}>
          <Palette className="w-3 h-3" />
          Theme Editor
        </button>
      </div>
      <span className="text-[11px] text-zinc-400">
        {subTab === 'loadout'
          ? 'Shape your Lunar'
          : subTab === 'theme'
            ? 'Live Tokens · Local'
            : 'BYOK · Local Storage'}
      </span>
    </div>

    {subTab === 'loadout' ? (<div className="flex-1 min-h-0 flex flex-col justify-between gap-2">

      <div className="relative flex-1 bg-white/[0.03] rounded-2xl overflow-hidden flex items-center justify-center">
        <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 700 240" preserveAspectRatio="none">
          <g stroke="rgba(255, 255, 255, 0.12)" strokeWidth="1.2">
            <line x1="350" y1="120" x2="350" y2="42" />
            <line x1="350" y1="120" x2="155" y2="88" />
            <line x1="350" y1="120" x2="545" y2="88" />
            <line x1="350" y1="120" x2="205" y2="198" />
            <line x1="350" y1="120" x2="495" y2="198" />
          </g>
        </svg>

        <div className="relative z-10 w-12 h-12 rounded-full bg-[#121216] border border-white/[0.12] flex items-center justify-center">
          <LunarOrb size="md" active />
        </div>

        {SLOT_META.map((slot) => {
          const isSelected = selectedSlot === slot.key;
          return (<motion.button key={slot.key} whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }} onClick={() => setSelectedSlot(slot.key)} className={`absolute z-10 px-3 py-1.5 rounded-xl text-left transition-colors flex items-center gap-2.5 min-w-[130px] ${slot.posClass} ${isSelected
            ? 'bg-white/[0.10] border border-white/[0.16]'
            : 'bg-[#121216] border border-white/[0.08] hover:bg-white/[0.06]'}`}>
            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${slot.dotColor}`} />
            <div className="min-w-0">
              <div className="text-xs font-medium tracking-tight text-white truncate leading-tight">
                {loadout[slot.key]}
              </div>
              <div className="text-[9px] text-zinc-400 leading-tight mt-0.5">
                {slot.label}
              </div>
            </div>
          </motion.button>);
        })}
      </div>

      <div className="flex justify-center">
        <div className="bg-white/[0.04] rounded-2xl px-3 py-1.5 flex items-center gap-2">
          <span className="text-[11px] font-medium text-zinc-400 pr-2 border-r border-white/[0.08]">
            {activeMeta.label}
          </span>
          {activeMeta.options.map((opt) => {
            const active = loadout[activeMeta.key] === opt;
            return (<button key={opt} onClick={() => updateLoadout(activeMeta.key, opt)} className={`px-3 py-1 rounded-xl text-[11px] font-medium transition-colors ${active
              ? 'bg-white/[0.12] text-white border border-white/[0.14]'
              : 'text-zinc-400 hover:bg-white/[0.06]'}`}>
              {opt}
            </button>);
          })}
        </div>
      </div>
    </div>) : subTab === 'theme' ? (<div className="flex-1 overflow-y-auto lunar-scroll space-y-2.5 pr-0.5">

      <div className="bg-white/[0.03] rounded-2xl p-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium text-zinc-300">Preset</span>
          <button onClick={() => activateTheme(CHRISTMAS_PRESET.id, CHRISTMAS_PRESET.tokens)} className={`px-3 py-1 rounded-xl text-[11px] font-medium transition-colors border flex items-center gap-1.5 ${activeThemeId === CHRISTMAS_PRESET.id
            ? 'bg-[#0a0f0d] border-[#d4a259]/60 text-[#d4a259]'
            : 'bg-[#121216] border-white/[0.10] text-zinc-300 hover:bg-white/[0.06]'}`}>
            <span className="w-2 h-2 rounded-full bg-[#d4a259]" />
            Christmas
          </button>
        </div>
        <button onClick={() => activateTheme('default', DEFAULT_THEME_TOKENS)} className="px-2.5 py-1 rounded-xl bg-[#121216] border border-white/[0.10] hover:bg-white/[0.07] text-[11px] text-zinc-300 flex items-center gap-1.5 transition-colors">
          <RotateCcw className="w-3 h-3" />
          Reset to Default
        </button>
      </div>

      <div className="bg-white/[0.03] rounded-2xl p-3 space-y-2.5">
        <div className="grid grid-cols-3 gap-2">
          {([
            { key: 'bg', label: 'Surface (--lunar-bg)' },
            { key: 'surface', label: 'Elevated (--lunar-surface)' },
            { key: 'accent', label: 'Accent (--lunar-accent)' },
            { key: 'text', label: 'Text (--lunar-text)' },
            { key: 'textMuted', label: 'Muted (--lunar-text-muted)' },
          ] as const).map(({ key, label }) => (<div key={key} className="bg-[#121216] border border-white/[0.08] rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] text-zinc-400 truncate">{label.split(' ')[0]}</div>
              <input type="text" value={draftTokens[key]} onChange={(e) => updateDraftToken(key, e.target.value)} className="w-16 bg-transparent text-[11px] font-mono text-zinc-100 focus:outline-none" />
            </div>
            <input type="color" value={/^#[0-9a-f]{6}$/i.test(draftTokens[key]) ? draftTokens[key] : '#08080c'} onChange={(e) => updateDraftToken(key, e.target.value)} className="w-6 h-6 rounded-md bg-transparent border-0 cursor-pointer shrink-0" />
          </div>))}

          {(() => {
            const { hex, alpha } = parseBorderRgba(draftTokens.border);
            return (<div className="bg-[#121216] border border-white/[0.08] rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="text-[10px] text-zinc-400 flex items-center justify-between">
                  <span>Border</span>
                  <span className="tabular-nums">{Math.round(alpha * 100)}%</span>
                </div>
                <input type="range" min={0.04} max={0.5} step={0.02} value={alpha} onChange={(e) => updateDraftToken('border', formatBorderRgba(hex, Number(e.target.value)))} className="w-full accent-zinc-200 h-1 mt-1 cursor-pointer" />
              </div>
              <input type="color" value={hex} onChange={(e) => updateDraftToken('border', formatBorderRgba(e.target.value, alpha))} className="w-6 h-6 rounded-md bg-transparent border-0 cursor-pointer shrink-0" />
            </div>);
          })()}
        </div>

        <div className="bg-[#121216] border border-white/[0.08] rounded-xl px-3 py-1.5 flex items-center gap-3">
          <span className="text-[11px] text-zinc-400 shrink-0">Corner Radius</span>
          <input type="range" min={10} max={32} step={1} value={draftTokens.radius} onChange={(e) => updateDraftToken('radius', Number(e.target.value))} className="flex-1 accent-zinc-200 h-1 cursor-pointer" />
          <span className="text-[11px] font-mono tabular-nums text-zinc-200 w-9 text-right">
            {draftTokens.radius}px
          </span>
        </div>
      </div>

      <div className="bg-white/[0.03] rounded-2xl p-3 space-y-2">
        <form onSubmit={handleSaveCustomTheme} className="flex items-center gap-2">
          <input type="text" value={themeName} onChange={(e) => setThemeName(e.target.value)} placeholder="Name your custom theme..." className="flex-1 bg-[#121216] border border-white/[0.08] rounded-xl px-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none" />
          <button type="submit" className="px-3 py-1.5 rounded-xl bg-white/[0.12] border border-white/[0.14] hover:bg-white/[0.18] text-xs font-medium text-zinc-100 transition-colors shrink-0">
            Save as Custom Theme
          </button>
        </form>

        {customThemes.length > 0 && (<div className="flex flex-wrap gap-1.5 pt-0.5">
          {customThemes.map((ct) => {
            const isActive = activeThemeId === ct.id;
            return (<div key={ct.id} className={`rounded-xl px-2.5 py-1 flex items-center gap-2 border text-[11px] transition-colors ${isActive
              ? 'bg-white/[0.10] border-white/[0.18] text-white'
              : 'bg-[#121216] border-white/[0.08] text-zinc-300 hover:bg-white/[0.06]'}`}>
              <button onClick={() => activateTheme(ct.id, ct.tokens)} className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full border border-white/20" style={{ backgroundColor: ct.tokens.bg }} />
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: ct.tokens.accent }} />
                <span>{ct.name}</span>
              </button>
              <button onClick={() => {
                const dup: CustomTheme = {
                  id: `custom-${Date.now().toString(36)}`,
                  name: `${ct.name} Copy`,
                  tokens: { ...ct.tokens },
                };
                activateTheme(dup.id, dup.tokens, [...customThemes, dup]);
              }} title="Duplicate" className="text-zinc-400 hover:text-zinc-100 transition-colors">
                <Copy className="w-3 h-3" />
              </button>
              <button onClick={() => {
                const remaining = customThemes.filter((t) => t.id !== ct.id);
                if (activeThemeId === ct.id) {
                  activateTheme('default', DEFAULT_THEME_TOKENS, remaining);
                }
                else {
                  setCustomThemes(remaining);
                  window.electronAPI?.saveSettings({ customThemes: remaining });
                }
              }} title="Delete" className="text-zinc-400 hover:text-red-400 transition-colors">
                <Trash2 className="w-3 h-3" />
              </button>
            </div>);
          })}
        </div>)}
      </div>
    </div>) : (<div className="flex-1 overflow-y-auto lunar-scroll space-y-3">
      <div className="bg-white/[0.03] rounded-2xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-medium tracking-tight text-zinc-200">
            <KeyRound className="w-3.5 h-3.5 text-zinc-300" />
            Google AI Studio (BYOK)
          </div>
          <select value={model} onChange={(e) => setModel(e.target.value)} className="bg-white/[0.05] rounded-lg px-2 py-1 text-[11px] text-zinc-200 focus:outline-none">
            <option value="gemini-2.5-flash" className="bg-zinc-900">
              gemini-2.5-flash
            </option>
            <option value="gemini-2.5-flash-lite" className="bg-zinc-900">
              gemini-2.5-flash-lite
            </option>
            <option value="gemini-2.5-pro" className="bg-zinc-900">
              gemini-2.5-pro
            </option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="Paste your Gemini API key..." className="flex-1 bg-[#121216] border border-white/[0.08] focus:border-white/[0.18] rounded-xl px-3 py-1.5 text-xs text-zinc-100 focus:outline-none transition-colors" />
          <button onClick={handleSave} className="px-3.5 py-1.5 rounded-xl bg-white/[0.12] border border-white/[0.14] text-zinc-100 text-xs font-medium hover:bg-white/[0.18] active:scale-[0.96] transition-[background-color,transform] flex items-center gap-1">
            {saved ? <Check className="w-3.5 h-3.5" /> : null}
            {saved ? 'Saved' : 'Save'}
          </button>
        </div>
      </div>

      <div className="bg-white/[0.03] rounded-2xl p-3.5">
        <div className="flex items-center gap-2 text-xs font-medium tracking-tight text-zinc-200 mb-2.5">
          <Keyboard className="w-3.5 h-3.5 text-zinc-300" />
          Global Hotkeys
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div className="flex items-center justify-between bg-white/[0.04] rounded-xl px-3 py-2">
            <span className="text-xs text-zinc-300">Circle to Ask</span>
            <select value={circleHotkey} onChange={(e) => {
              const val = e.target.value;
              setCircleHotkey(val);
              window.electronAPI?.saveSettings({ circleHotkey: val });
            }} className="bg-white/[0.07] rounded px-2 py-0.5 text-[11px] text-zinc-200 font-mono focus:outline-none">
              <option value="CommandOrControl+Shift+A" className="bg-zinc-900">
                Ctrl + Shift + A
              </option>
              <option value="CommandOrControl+Shift+Space" className="bg-zinc-900">
                Ctrl + Shift + Space
              </option>
              <option value="Alt+A" className="bg-zinc-900">
                Alt + A
              </option>
            </select>
          </div>
          <div className="flex items-center justify-between bg-white/[0.04] rounded-xl px-3 py-2">
            <span className="text-xs text-zinc-300">Hold-to-Talk</span>
            <select value={voiceHotkey} onChange={(e) => {
              const val = e.target.value;
              setVoiceHotkey(val);
              window.electronAPI?.saveSettings({ voiceHotkey: val });
            }} className="bg-white/[0.07] rounded px-2 py-0.5 text-[11px] text-zinc-200 font-mono focus:outline-none">
              <option value="CommandOrControl+Shift+Space" className="bg-zinc-900">
                Ctrl + Shift + Space
              </option>
              <option value="Alt+Space" className="bg-zinc-900">
                Alt + Space
              </option>
              <option value="CommandOrControl+Alt+V" className="bg-zinc-900">
                Ctrl + Alt + V
              </option>
            </select>
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between bg-white/[0.04] rounded-xl px-3 py-2">
          <span className="text-xs text-zinc-300">Clipboard Search</span>
          <select value={clipboardHotkey} onChange={(e) => {
            const val = e.target.value;
            setClipboardHotkey(val);
            window.electronAPI?.saveSettings({ clipboardHotkey: val });
          }} className="bg-white/[0.07] rounded px-2 py-0.5 text-[11px] text-zinc-200 font-mono focus:outline-none">
            <option value="CommandOrControl+Shift+V" className="bg-zinc-900">
              Ctrl + Shift + V
            </option>
            <option value="Alt+V" className="bg-zinc-900">
              Alt + V
            </option>
            <option value="CommandOrControl+Alt+C" className="bg-zinc-900">
              Ctrl + Alt + C
            </option>
          </select>
        </div>

        <div className="mt-2.5 flex items-center justify-between bg-white/[0.04] rounded-xl px-3 py-2">
          <span className="text-xs text-zinc-300">Auto-hide in fullscreen</span>
          <button onClick={() => {
            const next = !autoHideFullscreen;
            setAutoHideFullscreen(next);
            window.electronAPI?.saveSettings({ autoHideFullscreen: next });
          }} className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center border border-white/[0.10] ${autoHideFullscreen ? 'bg-zinc-200' : 'bg-[#121216]'}`}>
            <motion.div layout transition={{ type: 'spring', stiffness: 500, damping: 32 }} className={`w-4 h-4 rounded-full shadow ${autoHideFullscreen ? 'ml-auto bg-zinc-950' : 'ml-0 bg-zinc-500'}`} />
          </button>
        </div>

        <div className="mt-2 flex items-center justify-between bg-white/[0.04] rounded-xl px-3 py-2">
          <span className="text-xs text-zinc-300">Subtle UI sound feedback</span>
          <button onClick={() => {
            const next = !uiSounds;
            setUiSounds(next);
            setSoundEnabled(next);
            window.electronAPI?.saveSettings({ uiSounds: next });
          }} className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center border border-white/[0.10] ${uiSounds ? 'bg-zinc-200' : 'bg-[#121216]'}`}>
            <motion.div layout transition={{ type: 'spring', stiffness: 500, damping: 32 }} className={`w-4 h-4 rounded-full shadow ${uiSounds ? 'ml-auto bg-zinc-950' : 'ml-0 bg-zinc-500'}`} />
          </button>
        </div>

        <div className="mt-2 flex items-center justify-between bg-white/[0.04] rounded-xl px-3 py-2">
          <span className="text-xs text-zinc-300">Dictation Cleanup</span>
          <div className="flex items-center gap-1 bg-white/[0.05] p-0.5 rounded-full">
            <button onClick={() => {
              setDictationMode('smart');
              window.electronAPI?.saveSettings({ dictationMode: 'smart' });
            }} className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium transition-colors ${dictationMode === 'smart'
              ? 'bg-white/[0.14] text-white'
              : 'text-zinc-400 hover:text-zinc-200'}`}>
              Smart
            </button>
            <button onClick={() => {
              setDictationMode('raw');
              window.electronAPI?.saveSettings({ dictationMode: 'raw' });
            }} className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium transition-colors ${dictationMode === 'raw'
              ? 'bg-white/[0.14] text-white'
              : 'text-zinc-400 hover:text-zinc-200'}`}>
              Raw
            </button>
          </div>
        </div>

        <div className="mt-2 bg-white/[0.04] rounded-xl px-3 py-2 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-300">Custom Dictionary</span>
            <form onSubmit={(e) => {
              e.preventDefault();
              const w = newWord.trim();
              if (!w || customDictionary.includes(w))
                return;
              const next = [...customDictionary, w];
              setCustomDictionary(next);
              setNewWord('');
              window.electronAPI?.saveSettings({ customDictionary: next });
            }} className="flex items-center gap-1">
              <input type="text" value={newWord} onChange={(e) => setNewWord(e.target.value)} placeholder="Add term..." className="w-24 bg-white/[0.06] rounded-lg px-2 py-0.5 text-[11px] text-white placeholder:text-zinc-500 focus:outline-none" />
              <button type="submit" className="p-1 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-zinc-200">
                <Plus className="w-3 h-3" />
              </button>
            </form>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {customDictionary.map((term) => (<span key={term} className="px-2 py-0.5 rounded-full bg-white/[0.07] text-[11px] text-zinc-200 flex items-center gap-1">
              {term}
              <button onClick={() => {
                const next = customDictionary.filter((t) => t !== term);
                setCustomDictionary(next);
                window.electronAPI?.saveSettings({ customDictionary: next });
              }} className="text-zinc-400 hover:text-red-400">
                <X className="w-2.5 h-2.5" />
              </button>
            </span>))}
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between bg-white/[0.04] rounded-xl px-3 py-2">
          <div>
            <div className="text-xs text-zinc-300">Usage Mode</div>
            <div className="text-[10px] text-zinc-500">
              Developer enables AI agent monitoring & alerts
            </div>
          </div>
          <div className="flex items-center gap-1 bg-white/[0.05] p-0.5 rounded-full">
            <button
              onClick={() => {
                setUserProfile('standard');
                window.electronAPI?.saveSettings({ userProfile: 'standard' });
              }}
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium transition-colors ${
                userProfile === 'standard'
                  ? 'bg-white/[0.14] text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Standard
            </button>
            <button
              onClick={() => {
                setUserProfile('developer');
                window.electronAPI?.saveSettings({ userProfile: 'developer' });
              }}
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium transition-colors ${
                userProfile === 'developer'
                  ? 'bg-white/[0.14] text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Developer
            </button>
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between bg-white/[0.04] rounded-xl px-3 py-2">
          <span className="text-xs text-zinc-300">Launch at Windows startup</span>
          <button onClick={async () => {
            const next = !launchAtStartup;
            setLaunchAtStartup(next);
            const actual = await window.electronAPI?.setLoginItem(next);
            if (typeof actual === 'boolean')
              setLaunchAtStartup(actual);
          }} className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center border border-white/[0.10] ${launchAtStartup ? 'bg-zinc-200' : 'bg-[#121216]'}`}>
            <motion.div layout transition={{ type: 'spring', stiffness: 500, damping: 32 }} className={`w-4 h-4 rounded-full shadow ${launchAtStartup ? 'ml-auto bg-zinc-950' : 'ml-0 bg-zinc-500'}`} />
          </button>
        </div>

        {userProfile === 'developer' && (
          <div className="mt-2 bg-white/[0.03] border border-white/[0.08] rounded-2xl p-3 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-medium tracking-tight text-zinc-200">
                <Bot className="w-3.5 h-3.5 text-zinc-300" />
                AI Agent Checker
              </div>
              <button
                onClick={async () => {
                  await window.electronAPI?.testAgentAlert();
                  setAgentTestFeedback(true);
                  setTimeout(() => setAgentTestFeedback(false), 1500);
                }}
                className="px-2.5 py-1 rounded-xl bg-[#121216] border border-white/[0.12] hover:bg-white/[0.08] text-[11px] font-medium text-zinc-200 transition-colors"
              >
                {agentTestFeedback ? 'Alert sent' : 'Test Alert'}
              </button>
            </div>

            <div className="text-[10px] text-zinc-400 bg-[#121216] border border-white/[0.06] rounded-xl px-2.5 py-1.5 space-y-0.5 tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <span>
                  Mode: <span className="text-zinc-200">{userProfile === 'developer' ? 'Developer' : 'Standard'}</span>
                </span>
                <span>
                  Last poll:{' '}
                  <span className="text-zinc-200">
                    {agentDiag?.lastPollAt
                      ? new Date(agentDiag.lastPollAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })
                      : 'Pending'}
                  </span>
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 truncate">
                <span className="truncate">
                  Matched:{' '}
                  <span className="text-zinc-200">
                    {agentDiag?.activeAgents.length
                      ? agentDiag.activeAgents.map((a) => `${a.label} (${a.count})`).join(', ')
                      : 'None'}
                  </span>
                </span>
                <span className="shrink-0">
                  {agentDiag?.watchKind === 'folder'
                    ? 'Folder'
                    : agentDiag?.watchKind === 'file'
                    ? 'File'
                    : 'Watch'}:{' '}
                  <span className="text-zinc-200">
                    {agentDiag?.lastActivityAt
                      ? new Date(agentDiag.lastActivityAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })
                      : agentDiag?.watchingLog
                      ? 'Active'
                      : 'Off'}
                  </span>
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={agentChecker.logFilePath}
                onChange={(e) => updateAgentChecker({ logFilePath: e.target.value })}
                placeholder="Log file or project folder path..."
                className="flex-1 bg-[#121216] border border-white/[0.08] rounded-xl px-2.5 py-1 text-[11px] text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
              />
              <button
                onClick={async () => {
                  const chosen = await window.electronAPI?.pickAgentLogFile();
                  if (chosen) setAgentChecker((prev) => ({ ...prev, logFilePath: chosen }));
                }}
                className="px-2 py-1 rounded-xl bg-[#121216] border border-white/[0.10] hover:bg-white/[0.08] text-[11px] text-zinc-200 flex items-center gap-1 shrink-0"
              >
                <FolderOpen className="w-3 h-3" />
                File
              </button>
              <button
                onClick={async () => {
                  const chosen = await window.electronAPI?.pickAgentFolder();
                  if (chosen) setAgentChecker((prev) => ({ ...prev, logFilePath: chosen }));
                }}
                className="px-2 py-1 rounded-xl bg-[#121216] border border-white/[0.10] hover:bg-white/[0.08] text-[11px] text-zinc-200 flex items-center gap-1 shrink-0"
              >
                <FolderOpen className="w-3 h-3" />
                Folder
              </button>
              {agentChecker.logFilePath && (
                <button
                  onClick={() => updateAgentChecker({ logFilePath: '' })}
                  className="p-1 rounded-lg text-zinc-400 hover:text-red-400"
                  title="Clear log path"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center justify-between bg-white/[0.04] rounded-xl px-3 py-1.5">
                <span className="text-[11px] text-zinc-300">Process Check</span>
                <button
                  onClick={() =>
                    updateAgentChecker({ processCheckEnabled: !agentChecker.processCheckEnabled })
                  }
                  className={`w-8 h-4 rounded-full p-0.5 transition-colors flex items-center border border-white/[0.10] ${
                    agentChecker.processCheckEnabled ? 'bg-zinc-200' : 'bg-[#121216]'
                  }`}
                >
                  <span
                    className={`w-3 h-3 rounded-full ${
                      agentChecker.processCheckEnabled ? 'ml-auto bg-zinc-950' : 'ml-0 bg-zinc-500'
                    }`}
                  />
                </button>
              </div>
              <div className="flex items-center justify-between bg-white/[0.04] rounded-xl px-3 py-1.5">
                <span className="text-[11px] text-zinc-300">Exit Alert</span>
                <button
                  onClick={() =>
                    updateAgentChecker({ processExitAlert: !agentChecker.processExitAlert })
                  }
                  className={`w-8 h-4 rounded-full p-0.5 transition-colors flex items-center border border-white/[0.10] ${
                    agentChecker.processExitAlert ? 'bg-zinc-200' : 'bg-[#121216]'
                  }`}
                >
                  <span
                    className={`w-3 h-3 rounded-full ${
                      agentChecker.processExitAlert ? 'ml-auto bg-zinc-950' : 'ml-0 bg-zinc-500'
                    }`}
                  />
                </button>
              </div>
              <div className="flex items-center justify-between bg-white/[0.04] rounded-xl px-3 py-1.5">
                <span className="text-[11px] text-zinc-300">Sound Alert</span>
                <button
                  onClick={() => updateAgentChecker({ soundAlert: !agentChecker.soundAlert })}
                  className={`w-8 h-4 rounded-full p-0.5 transition-colors flex items-center border border-white/[0.10] ${
                    agentChecker.soundAlert ? 'bg-zinc-200' : 'bg-[#121216]'
                  }`}
                >
                  <span
                    className={`w-3 h-3 rounded-full ${
                      agentChecker.soundAlert ? 'ml-auto bg-zinc-950' : 'ml-0 bg-zinc-500'
                    }`}
                  />
                </button>
              </div>
              <div className="flex items-center justify-between bg-white/[0.04] rounded-xl px-3 py-1.5">
                <span className="text-[11px] text-zinc-300">Quiet Timeout</span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={3}
                    max={60}
                    value={agentChecker.quietTimeoutSec}
                    onChange={(e) =>
                      updateAgentChecker({
                        quietTimeoutSec: Math.max(3, Math.min(60, Number(e.target.value) || 10)),
                      })
                    }
                    className="w-11 bg-[#121216] border border-white/[0.08] rounded px-1.5 py-0.5 text-[11px] text-zinc-100 tabular-nums text-right focus:outline-none"
                  />
                  <span className="text-[10px] text-zinc-500">s</span>
                </div>
              </div>
            </div>

            <div className="bg-white/[0.04] rounded-xl px-3 py-2 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-zinc-300">Custom Keywords</span>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const kw = newAgentKw.trim();
                    if (!kw || agentChecker.customKeywords.includes(kw)) return;
                    setNewAgentKw('');
                    updateAgentChecker({
                      customKeywords: [...agentChecker.customKeywords, kw],
                    });
                  }}
                  className="flex items-center gap-1"
                >
                  <input
                    type="text"
                    value={newAgentKw}
                    onChange={(e) => setNewAgentKw(e.target.value)}
                    placeholder="Process keyword..."
                    className="w-28 bg-[#121216] border border-white/[0.08] rounded-lg px-2 py-0.5 text-[11px] text-white placeholder:text-zinc-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="p-1 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-zinc-200"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </form>
              </div>
              {agentChecker.customKeywords.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {agentChecker.customKeywords.map((kw) => (
                    <span
                      key={kw}
                      className="px-2 py-0.5 rounded-full bg-[#121216] border border-white/[0.08] text-[10px] text-zinc-200 flex items-center gap-1"
                    >
                      {kw}
                      <button
                        onClick={() =>
                          updateAgentChecker({
                            customKeywords: agentChecker.customKeywords.filter((k) => k !== kw),
                          })
                        }
                        className="text-zinc-400 hover:text-red-400"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        <div className="mt-2 flex items-center justify-between bg-white/[0.04] rounded-xl px-3 py-2">
          <div>
            <div className="text-xs text-zinc-300">Replay Onboarding</div>
            <div className="text-[10px] text-zinc-500">
              Preview the first-run setup window
            </div>
          </div>
          <button
            onClick={() => window.electronAPI?.replayOnboarding()}
            className="px-3 py-1 rounded-xl bg-[#121216] border border-white/[0.12] hover:bg-white/[0.08] text-[11px] font-medium text-zinc-200 transition-colors shrink-0"
          >
            Replay
          </button>
        </div>

        <div className="mt-2 flex items-center justify-between bg-white/[0.04] rounded-xl px-3 py-2">
          <div>
            <div className="text-xs text-zinc-300">Reset Window Position & Config</div>
            <div className="text-[10px] text-zinc-500">
              Re-anchors notch to primary top-center and resets config.json
            </div>
          </div>
          <button onClick={async () => {
            const res = await window.electronAPI?.resetWindowAndConfig();
            if (res?.ok && res.settings) {
              setApiKey(res.settings.geminiApiKey || '');
              setModel(res.settings.geminiModel || 'gemini-2.5-flash');
              setCircleHotkey(res.settings.circleHotkey || 'CommandOrControl+Shift+A');
              setVoiceHotkey(res.settings.voiceHotkey || 'CommandOrControl+Shift+Space');
              setClipboardHotkey(res.settings.clipboardHotkey || 'CommandOrControl+Shift+V');
              setAutoHideFullscreen(res.settings.autoHideFullscreen ?? true);
              setUiSounds(res.settings.uiSounds ?? true);
              setSoundEnabled(res.settings.uiSounds ?? true);
              setDictationMode(res.settings.dictationMode || 'smart');
              if (Array.isArray(res.settings.customDictionary)) {
                setCustomDictionary(res.settings.customDictionary);
              }
              if (res.settings.loadout)
                setLoadout(res.settings.loadout);
              setActiveThemeId('default');
              setCustomThemes([]);
              pushThemeLive(DEFAULT_THEME_TOKENS, 'default');
            }
            setResetDone(true);
            setTimeout(() => setResetDone(false), 1800);
          }} className="px-3 py-1 rounded-xl bg-[#121216] border border-white/[0.12] hover:bg-white/[0.08] text-[11px] font-medium text-zinc-200 transition-colors shrink-0">
            {resetDone ? 'Reset complete' : 'Reset'}
          </button>
        </div>

        <div className="mt-2 flex items-center justify-between bg-white/[0.04] rounded-xl px-3 py-2">
          <div className="flex items-center gap-2">
            <Bug className="w-3.5 h-3.5 text-zinc-400" />
            <div>
              <div className="text-xs text-zinc-300">Report an Issue</div>
              <div className="text-[10px] text-zinc-500">
                Opens GitHub with version & OS info pre-filled
              </div>
            </div>
          </div>
          <button
            onClick={async () => {
              await window.electronAPI?.openIssueReport();
              onCollapse?.();
            }}
            className="px-3 py-1 rounded-xl bg-[#121216] border border-white/[0.12] hover:bg-white/[0.08] active:scale-[0.96] text-[11px] font-medium text-zinc-200 transition-[background-color,transform] flex items-center gap-1.5 shrink-0"
          >
            Report
            <ExternalLink className="w-3 h-3 text-zinc-400" />
          </button>
        </div>
      </div>
    </div>)}
  </div>);
}
