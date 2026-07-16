# Security Model

Nexus Crypto is designed to be **private and safe by default**. This document
describes the security architecture, the threat model, and the trade-offs you should
understand as a user.

## Guiding principles

1. **Your data stays on your machine.** There is no Nexus backend. All persistent
   data lives in a local SQLite database in your OS user-data directory.
2. **Watch-only by design.** The wallet feature never handles private keys or seed
   phrases and cannot move funds. See [Wallets](#wallets-watch-only).
3. **Least privilege in the renderer.** The UI runs sandboxed with no access to Node,
   the filesystem, or the network — it can only call a small, typed bridge.
4. **Local-only AI.** The assistant talks to Ollama on `127.0.0.1`. Prompts never
   leave your computer.

## Electron hardening

Configured in [`src/main/index.ts`](../src/main/index.ts):

| Control | Setting |
|---|---|
| `contextIsolation` | **true** — renderer and preload run in isolated worlds |
| `nodeIntegration` | **false** — no Node APIs in the renderer |
| `sandbox` | **true** — renderer runs in an OS sandbox |
| `webviewTag` | **false** |
| Content-Security-Policy | Applied to every response (`onHeadersReceived`) + a `<meta>` fallback |
| `setWindowOpenHandler` | All `window.open` denied; external `http(s)` links open in the OS browser |
| `will-navigate` | In-app navigation to arbitrary origins blocked |
| `shell.openExternal` | Only called for validated `http(s)` URLs |
| Single-instance lock | Prevents multiple copies racing on the same database |

### The IPC bridge

The renderer has access to exactly one global, `window.nexus`, exposed via
`contextBridge` in [`src/preload/index.ts`](../src/preload/index.ts). It is a fixed,
typed surface ([`src/shared/ipc.ts`](../src/shared/ipc.ts)) — the renderer cannot
invoke arbitrary channels or reach anything not explicitly exported. All handlers in
[`src/main/ipc.ts`](../src/main/ipc.ts) wrap their work in try/catch and return
sanitized errors.

### Content-Security-Policy

Production policy (dev relaxes `script-src`/`connect-src` for Vite HMR only):

```
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';
img-src 'self' data: https:; font-src 'self' data:; connect-src 'self';
object-src 'none'; base-uri 'self'; frame-src 'none'
```

`img-src` allows `https:` so coin/news images load; the renderer itself makes no
network requests — all data fetching happens in the main process.

## Data at rest

- **Location:** `%APPDATA%/nexus-crypto/nexus.sqlite` (Windows). The DB holds
  portfolios, transactions, watchlists, alerts, calendar events, bookmarks, watch-only
  addresses and settings.
- **App password:** optional. Stored as an **scrypt** hash with a random 16-byte salt
  (`N=16384, r=8, p=1`), never in plaintext. Verified with `timingSafeEqual`. See
  [`src/main/security/crypto.ts`](../src/main/security/crypto.ts).
- **Auto-lock:** when a password is set, the app can lock after N minutes of
  inactivity and requires the password to unlock. Locking gates the entire UI.
- **Encryption helpers:** AES-256-GCM with scrypt-derived keys are provided
  (`encryptString`/`decryptString`) for sensitive blobs.

> **What the app password protects:** casual/other-user access to the running app and
> its UI. It is **not** full-disk encryption. Because the app must read the database
> to function, the SQLite file is not encrypted on disk in this version — treat the
> device's own disk encryption (e.g. BitLocker) as the primary protection for the
> data file, and set an OS account password. The stored password hash is not
> reversible, and it is **excluded from backups**.

## Wallets (watch-only)

The wallet module is deliberately **read-only**:

- You add **public addresses** only. Balances are read from public nodes
  (llamarpc for Ethereum, blockstream for Bitcoin, Solana mainnet RPC).
- The app **never** asks for, stores, generates, or transmits a private key or seed
  phrase, and it cannot sign or broadcast transactions.
- To send funds, use a dedicated wallet (hardware wallet, MetaMask, etc.).

This removes the entire class of key-theft risks that a full custodial wallet would
introduce.

## Network & third parties

Outbound requests are made **only from the main process** to:

- `api.coingecko.com` — market data (optional Demo API key sent as a header).
- `api.alternative.me` — Fear & Greed index.
- News RSS hosts — CoinDesk, Cointelegraph, Decrypt, Bitcoin Magazine, The Block.
- Public blockchain nodes — for watch-only balances.
- `127.0.0.1:11434` — your local Ollama instance (AI).

No analytics, telemetry, or tracking are included. Your addresses are sent to public
nodes only to query their balances (inherent to reading a public chain).

## Backups

Export/import produces a JSON archive of your data via native file dialogs
([`src/main/security/backup.ts`](../src/main/security/backup.ts)). The **app password
hash is excluded** so a leaked backup can't be used to brute-force your password.

> The backup file itself is plaintext JSON — it contains your portfolio, addresses and
> settings. Store it somewhere safe (encrypted volume) if that data is sensitive.

## Updates

Auto-updates use `electron-updater` over a configurable feed. For production you
should ship **code-signed** builds so Windows verifies update authenticity; see
[BUILD.md](BUILD.md#code-signing-recommended-for-distribution).

## Reporting

Found a security issue? Please open a private report to the maintainers rather than a
public issue. Include reproduction steps and affected version.

## Known limitations (this version)

- SQLite file is not encrypted at rest (see [Data at rest](#data-at-rest)).
- Backups are unencrypted JSON.
- Public RPC endpoints are hard-coded defaults; a malicious/compromised endpoint could
  return an incorrect balance (it cannot move funds — the app only reads).
