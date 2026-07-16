# Build & Distribution Guide

## Prerequisites

- **Node.js 20 or newer** and npm.
- **Windows 10/11** to produce a Windows installer.
- To *compile* the native SQLite module from source you need the Visual Studio
  **"Desktop development with C++"** workload. A prebuilt binary is downloaded when
  available, so most machines won't need this.

## Install

```bash
npm install
```

`npm install` runs two important postinstall steps:

1. Electron downloads its runtime binary.
2. `electron-builder install-app-deps` rebuilds `better-sqlite3` against Electron's
   ABI (`npm run rebuild` does this manually if needed).

If `better-sqlite3` fails to load at runtime (`NODE_MODULE_VERSION` mismatch), run:

```bash
npm run rebuild
```

## Develop

```bash
npm run dev
```

electron-vite serves the renderer with HMR and launches Electron pointing at it.
DevTools: `Ctrl+Shift+I`.

## Validate

```bash
npm run typecheck   # strict TS for main + renderer
npm run build       # produces out/ (main, preload, renderer)
npm run start       # run the built app unpackaged
```

## Package a Windows installer

```bash
npm run build:win
```

Output lands in `release/`:

- `Nexus Crypto-<version>-Setup.exe` — NSIS installer (per-user, choose install dir,
  desktop + start-menu shortcuts). Config in [`electron-builder.yml`](../electron-builder.yml).

To produce an unpacked build for quick inspection:

```bash
npm run build:unpack   # release/win-unpacked/
```

### App icon

Drop a **512×512 `build/icon.png`** (or `build/icon.ico`) to brand the app and
installer. Without one, electron-builder falls back to the default Electron icon.

## Code signing (recommended for distribution)

Unsigned Windows apps trigger SmartScreen warnings. Configure signing via
environment variables consumed by electron-builder:

```bash
# Traditional .pfx certificate
set CSC_LINK=path\to\cert.pfx
set CSC_KEY_PASSWORD=your-password
npm run build:win
```

For **Azure Trusted Signing** or an **EV certificate on an HSM**, see the
electron-builder [code signing docs](https://www.electron.build/code-signing). Add
the `win.signtoolOptions` / `win.azureSignOptions` block to `electron-builder.yml`.

## Auto-updates

Auto-update uses [`electron-updater`](https://www.electron.build/auto-update) and is
wired in [`src/main/updater/index.ts`](../src/main/updater/index.ts). Updates are
checked ~5s after launch and downloaded in the background; the user is notified when
one is ready and it installs on quit.

1. Set the publish target in [`electron-builder.yml`](../electron-builder.yml) — the
   default is a GitHub Releases feed; replace `owner` / `repo` (or switch `provider`
   to `generic` with a `url`).
2. Build and publish:

   ```bash
   set GH_TOKEN=your_token
   npx electron-builder --win --publish always
   ```

3. electron-updater reads the generated `latest.yml` from the feed and offers the
   update. Updates require a **signed** build to install cleanly on Windows.

`dev-app-update.yml` lets you exercise the update flow locally; updates are otherwise
disabled in development.

## Extending Nexus — plugin model

The data layer is intentionally modular so the app can grow without touching the UI
contract:

- **Add a market-data provider:** implement the same shape as
  [`src/main/services/marketData.ts`](../src/main/services/marketData.ts) and route it
  through the existing `market:*` IPC handlers in [`src/main/ipc.ts`](../src/main/ipc.ts).
- **Add a widget:** register it in `DASHBOARD_WIDGETS`
  ([`src/shared/constants.ts`](../src/shared/constants.ts)) and render it in
  [`src/renderer/src/pages/Dashboard.tsx`](../src/renderer/src/pages/Dashboard.tsx).
- **Add an importer / exchange / tax tool:** add a service in `src/main/services`, a
  repository if it persists data, and expose a namespaced IPC method + a matching
  method on the `NexusAPI` contract ([`src/shared/ipc.ts`](../src/shared/ipc.ts)).

Every capability crosses the same typed `window.nexus` bridge, so new modules stay
inside the security boundary automatically.

## Project scripts reference

| Script | Purpose |
|---|---|
| `npm run dev` | Dev server + Electron with HMR |
| `npm run build` | Bundle main/preload/renderer to `out/` |
| `npm run start` | Run the built bundle unpackaged |
| `npm run typecheck` | Strict TypeScript check |
| `npm run build:win` | NSIS installer in `release/` |
| `npm run build:unpack` | Unpacked build in `release/` |
| `npm run rebuild` | Rebuild better-sqlite3 for Electron |
