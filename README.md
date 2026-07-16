# Nexus Crypto

**An all-in-one cryptocurrency desktop platform for Windows** — market tracking,
portfolio management, watch-only wallets, watchlists & alerts, a crypto news reader,
an events calendar, and an optional **local** AI research assistant. Built with
Electron, React, TypeScript, Vite, Tailwind CSS and SQLite, with a hardened,
privacy-first architecture.

> **Not financial advice.** Nexus Crypto is an educational and informational tool.
> Nothing in the app — including AI-generated content — is financial advice.

---

## Highlights

| Module | What it does |
|---|---|
| **Dashboard** | Customizable widgets: portfolio, market overview, gainers/losers, trending, Fear & Greed, global market cap, BTC/ETH dominance, 24h volume, news. Reorder, resize and toggle widgets. |
| **Market Explorer** | Live prices, 24h/7d change, market cap, volume, supply, ranking, category filters (L1, DeFi, AI, Gaming, Meme…), search, sparklines. |
| **Coin detail** | Interactive candlestick / line charts (lightweight-charts), multiple timeframes, volume, stats, description, quick alerts. |
| **Portfolio** | Multiple portfolios, manual transactions, weighted-average cost basis, realized & unrealized P&L, allocation donut, performance snapshots, CSV export, multi-fiat valuation. |
| **Watchlists** | Unlimited lists with colors, live prices and quick add/remove. |
| **Alerts** | Price above/below, % change, volume, portfolio-value milestones → native desktop notifications. |
| **Wallets** | **Watch-only** balance tracking for Ethereum, Bitcoin and Solana via public nodes. No private keys, ever. |
| **News** | Aggregated public RSS feeds with category filters and bookmarks. |
| **AI Assistant** | Runs **locally** on [Ollama](https://ollama.com) — explain concepts, tokenomics, risks, comparisons. Streaming responses, private by design. |
| **Calendar** | Track upgrades, unlocks, governance votes and conferences. |
| **Settings** | Dark/light/system themes, 8 accent colors, font scaling, base currency, refresh interval, app password + auto-lock, encrypted-at-rest options, backup / restore, auto-updates. |

---

## Quick start (development)

Requires **Node.js 20+** and **npm**. On Windows, building the native SQLite module
may require the *Desktop development with C++* workload (Visual Studio Build Tools) —
though a prebuilt binary is used when available.

```bash
npm install          # installs deps and rebuilds better-sqlite3 for Electron
npm run dev          # launches the app with hot reload
```

Other scripts:

```bash
npm run build        # type-agnostic production bundle (out/)
npm run typecheck    # strict TypeScript check (main + renderer)
npm run start        # run the built app without packaging
npm run build:win    # build a Windows NSIS installer (release/)
npm run rebuild      # rebuild better-sqlite3 against Electron manually
```

See **[docs/BUILD.md](docs/BUILD.md)** for packaging, code-signing and auto-update
setup, **[docs/SECURITY.md](docs/SECURITY.md)** for the security model, and
**[docs/USER_GUIDE.md](docs/USER_GUIDE.md)** for a walkthrough.

---

## Architecture

A strict main/preload/renderer split with **context isolation on, node integration
off, sandbox on**. The renderer never touches Node, the network or the database — it
talks only to a small, typed `window.nexus` bridge exposed via `contextBridge`.

```
src
├── main/                 # Node-privileged process
│   ├── index.ts          # app lifecycle, hardened BrowserWindow, CSP, nav guards
│   ├── ipc.ts            # typed ipcMain handlers + event streaming
│   ├── database/         # better-sqlite3 connection, migrations, repositories
│   ├── services/         # market data (CoinGecko), news (RSS), AI (Ollama),
│   │                     #   wallet balances, portfolio calc, alerts engine, cache
│   ├── security/         # scrypt/AES-GCM crypto, app lock, backup/restore
│   └── updater/          # electron-updater integration
├── preload/              # contextBridge: the only renderer <-> main surface
├── renderer/             # React + TypeScript + Tailwind UI
│   └── src/
│       ├── pages/        # dashboard, market, portfolio, wallet, news, ...
│       ├── components/   # layout, charts, UI primitives
│       ├── store/        # zustand stores (settings, ui)
│       └── lib/          # api bridge, hooks, formatters, theme
└── shared/               # types, IPC contract & constants shared by all layers
```

### Data providers

- **Market data:** [CoinGecko](https://www.coingecko.com/en/api) public API (no key
  required; an optional Demo key raises the rate limit — set it in Settings).
- **Fear & Greed:** [alternative.me](https://alternative.me/crypto/fear-and-greed-index/).
- **News:** public RSS feeds (CoinDesk, Cointelegraph, Decrypt, Bitcoin Magazine, The Block).
- **Wallet balances:** public RPC / explorer endpoints (llamarpc, blockstream, Solana mainnet).
- **AI:** local Ollama instance — nothing leaves your machine.

All network access happens in the **main process**, with an aggressive TTL cache and a
request queue that respects free-tier rate limits and serves stale data (partial
offline support) when a request fails.

### Plugin-ready data layer

The market layer is modular (`src/main/services/marketData.ts`) so additional
providers, exchanges, importers or widgets can be added behind the same IPC contract.
See **[docs/BUILD.md](docs/BUILD.md#extending-nexus--plugin-model)**.

---

## Tech stack

Electron 33 · React 18 · TypeScript 5 · Vite 5 (electron-vite) · Tailwind CSS 3 ·
better-sqlite3 · Recharts · lightweight-charts · zustand · electron-builder · electron-updater.

## License

MIT. Market/news data belongs to the respective providers and is subject to their terms.
