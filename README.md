# Lunar

A Windows desktop top-bar utility built with Electron, React, TypeScript, Tailwind CSS, and Vite.

Lunar sits at the top center of the screen as a small pill that expands on hover (for active media controls) or click / scroll-down (for the full panel). Outside the pill bounds, mouse clicks pass through to whatever window is behind it.

## What's Included

- **Island:** Text command bar, hold-to-talk voice dictation, Circle-to-Ask screen region capture (`Ctrl+Shift+A`), and active Windows media controls with synced lyrics (via LRCLIB). Requires your own Gemini API key in Settings for AI/voice features.
- **Today:** Live clock, background Pomodoro timer (25m / 5m) that keeps running when collapsed, persistent to-do / reminder list, and read-only Windows status tiles (Wi-Fi SSID, Bluetooth, Night Light, Mute Notifs) that open their corresponding `ms-settings:` pages on click.
- **Stats:** CPU (`os.cpus()` delta), RAM (`os.totalmem` / `os.freemem`), Disk, GPU (`nvidia-smi` or Windows performance counter fallback), live Download / Upload Mbps, and Battery / AC Power status with a Windows power scheme switcher.
- **Clipboard:** Polls clipboard text every 500ms, stores up to 30 recent items locally, and supports search (`Ctrl+Shift+V`), type filters, pinning, and click-to-paste.
- **Apps & Autostart:** Pinned app/URL launcher with native Windows file icons and startup item toggles.
- **Wallpaper:** Reads recent Windows desktop wallpapers from the registry/theme folder and applies selected images via `SystemParametersInfoW`.
- **Drag-and-Drop Shelf:** Drop files onto the notch to stash them; drag stashed chips back out to Explorer, Discord, or a browser via `webContents.startDrag`.
- **Settings & Theme Editor:** Gemini API key & model selection, global hotkey configuration, Windows startup toggle, one-click window/config reset, a Christmas preset, and custom CSS-variable theme editing.

## Setup & Scripts

Requires Node.js and Windows 10/11.

```bash
npm install
```

Available scripts in `package.json`:

- `npm run dev` — start the Vite dev server
- `npm run typecheck` — run TypeScript checks for both renderer and `tsconfig.electron.json`
- `npm run build` — build the Vite renderer into `dist/`
- `npm run build:electron` — compile Electron main/preload scripts into `dist-electron/`
- `npm start` — build renderer + Electron and launch `electron .`
- `npm run dist` — build a Windows NSIS installer via `electron-builder` (requires `electron-builder` installed)

## Notes on Windows Behavior

- **System toggles:** Clicking Wi-Fi, Bluetooth, Night Light, or Mute Notifs in the Today tab opens the matching Windows Settings page (`ms-settings:network-wifi`, `ms-settings:bluetooth`, `ms-settings:nightlight`, `ms-settings:notifications`) and collapses the panel, rather than requesting UAC admin elevation.
- **Local storage:** Settings, tasks, clipboard history, custom themes, and shelf items are stored locally in `config.json` via `electron-store` (with UTF-8 BOM stripping and invalid-config recovery on startup).
- **Fullscreen auto-hide:** The notch hides automatically when Windows reports an exclusive D3D fullscreen app (`SHQueryUserNotificationState`).
