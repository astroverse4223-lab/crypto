# Nexus Crypto — User Guide

Welcome! This guide walks through each part of the app. Nothing here is financial
advice — Nexus Crypto is an informational and educational tool.

## Getting started

1. Launch **Nexus Crypto**. On first run it creates a local database, a "Main
   Portfolio" and a starter watchlist.
2. Pick your **display currency** (top-right) and your **theme / accent** in
   **Settings**. All values throughout the app update to your chosen currency.
3. (Optional) Set an **app password** in Settings → Security to lock the app.

> **Tip:** Press `Ctrl+K` anywhere to search for a coin.

## Dashboard

Your at-a-glance home screen, built from widgets:

- Portfolio summary, market overview, top gainers/losers, trending, Fear & Greed,
  global market cap, BTC/ETH dominance, 24h volume and latest news.
- Click **Customize** to **show/hide**, **resize** (S/M/L) and **reorder** (▲▼) each
  widget. Your layout is saved automatically.

## Market Explorer

- Browse live prices with 24h and 7d change, market cap, volume and 7-day sparklines.
- Filter by **category** (Layer 1, DeFi, AI, Gaming, Meme, Stablecoins, …).
- Type in the filter box to narrow the loaded list, or use `Ctrl+K` to search the
  whole market.
- Click any coin to open its **detail page**.

### Coin detail

- **Candlestick or line** chart with volume, across 24H / 7D / 30D / 90D / 1Y.
- Key stats (market cap, supply, ATH, 24h high/low), project description and links.
- **Alert** button to quickly create a price alert; **Watch** to add it to a list.

## Portfolio

Track holdings manually — no exchange connection required.

1. Choose or create a portfolio (folder icon).
2. **+ Transaction** → pick the coin, choose *Buy / Sell / Transfer In / Out*, enter
   quantity, price per coin, fee, date, notes and tags.
3. The app computes **cost basis (weighted average)**, **unrealized** and **realized
   P&L**, and an **allocation** donut.
4. **Snapshot** records the current value so the **performance** chart can plot it over
   time. Take snapshots periodically (or let a habit form) to build history.
5. **CSV** exports every transaction for taxes or spreadsheets.

You can keep multiple portfolios (e.g. long-term, trading, cold storage).

## Watchlists

- Create unlimited lists, each with a **color**.
- Add coins with the search box; see live price, 24h/7d change, market cap and trend.
- Click a row to open the coin; use the ✕ to remove it.

## Alerts

Create alerts that fire a **desktop notification**:

- **Price above / below** a target
- **24h % change** exceeds a threshold
- **24h volume** above a value
- **Total portfolio value** reaches a milestone

Toggle **Repeat** to re-arm an alert after it fires (with a cooldown); otherwise it's
one-time. Alerts are evaluated in the background on your refresh interval.

## Wallets (watch-only)

- Add a **public address** for Ethereum, Bitcoin or Solana to track its balance and
  fiat value.
- **Read-only:** Nexus never asks for or stores private keys and cannot send funds.
- Open any address in a block explorer with one click.

## News & Research

- A feed aggregated from public crypto news sources, filterable by category.
- **Bookmark** articles to read later (the *Saved* tab).
- Click **Read** to open the full article in your browser.

## AI Assistant (local)

Runs entirely on your machine via **Ollama** — private by design.

1. Install Ollama from [ollama.com/download](https://ollama.com/download).
2. Pull a model, e.g. `ollama pull llama3.2`.
3. Open the **AI Assistant** tab. Pick a model and ask about concepts, tokenomics,
   risks, or to compare projects. Responses **stream** in real time.

The assistant is educational only and is instructed never to give buy/sell advice or
price predictions.

## Calendar

Track upcoming **network upgrades, token unlocks, governance votes and conferences**.
Add events with a date, category and optional reminder flag; upcoming and past events
are listed separately.

## Settings

- **Appearance:** dark / light / system, 8 accent colors, font size, sparklines.
- **Data:** base currency, refresh interval, optional CoinGecko Demo API key.
- **AI:** Ollama host and active model.
- **Security:** set/change/remove app password, auto-lock timeout.
- **Backup & Updates:** export/import your data, check for updates.

## Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+K` | Search coins |
| `Ctrl+R` | Reload data |
| `Esc` | Close a dialog |
| `Enter` | Send (AI) · submit forms |

## Troubleshooting

- **Prices look stale / "failed to load":** you may have hit CoinGecko's free rate
  limit. The app serves cached data and retries automatically; add a Demo API key in
  Settings for a higher limit.
- **AI says "Ollama not detected":** ensure Ollama is installed and running, then
  press *Retry*. Check the host in Settings (`http://127.0.0.1:11434`).
- **A wallet balance won't load:** the public node may be busy — press *Refresh*.
- **Forgot your app password:** it can't be recovered (it's a one-way hash). You'd
  need to reset app data in `%APPDATA%/nexus-crypto`.
