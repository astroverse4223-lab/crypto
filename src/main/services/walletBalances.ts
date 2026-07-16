import { cache } from './cache'
import { fetchJson } from './http'
import { marketData } from './marketData'
import { log } from '../lib/logger'
import type { WalletBalance, WalletChain } from '@shared/types'

const NATIVE: Record<WalletChain, { symbol: string; coinId: string }> = {
  ethereum: { symbol: 'ETH', coinId: 'ethereum' },
  bitcoin: { symbol: 'BTC', coinId: 'bitcoin' },
  solana: { symbol: 'SOL', coinId: 'solana' }
}

export function isValidAddress(address: string, chain: WalletChain): boolean {
  const a = address.trim()
  switch (chain) {
    case 'ethereum':
      return /^0x[a-fA-F0-9]{40}$/.test(a)
    case 'bitcoin':
      return /^(bc1[a-z0-9]{20,90}|[13][a-km-zA-HJ-NP-Z1-9]{25,39})$/.test(a)
    case 'solana':
      return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a)
    default:
      return false
  }
}

async function ethBalance(address: string): Promise<number> {
  const res = await fetchJson<{ result?: string; error?: { message: string } }>('https://eth.llamarpc.com', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_getBalance', params: [address, 'latest'] })
  })
  if (res.error) throw new Error(res.error.message)
  return parseInt(res.result ?? '0x0', 16) / 1e18
}

async function btcBalance(address: string): Promise<number> {
  const r = await fetchJson<{
    chain_stats: { funded_txo_sum: number; spent_txo_sum: number }
  }>(`https://blockstream.info/api/address/${address}`)
  return (r.chain_stats.funded_txo_sum - r.chain_stats.spent_txo_sum) / 1e8
}

async function solBalance(address: string): Promise<number> {
  const res = await fetchJson<{ result?: { value: number }; error?: { message: string } }>(
    'https://api.mainnet-beta.solana.com',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getBalance', params: [address] })
    }
  )
  if (res.error) throw new Error(res.error.message)
  return (res.result?.value ?? 0) / 1e9
}

export async function getBalance(
  address: string,
  chain: WalletChain,
  vsCurrency: string
): Promise<WalletBalance> {
  const native = NATIVE[chain]
  const base: WalletBalance = {
    address,
    chain,
    nativeSymbol: native.symbol,
    nativeBalance: 0,
    fiatValue: null,
    updatedAt: Date.now()
  }
  if (!isValidAddress(address, chain)) {
    return { ...base, error: 'Invalid address for selected chain' }
  }
  const key = `wallet:${chain}:${address}:${vsCurrency}`
  return cache.wrap(key, 60_000, async () => {
    try {
      let nativeBalance = 0
      if (chain === 'ethereum') nativeBalance = await ethBalance(address)
      else if (chain === 'bitcoin') nativeBalance = await btcBalance(address)
      else if (chain === 'solana') nativeBalance = await solBalance(address)

      let fiatValue: number | null = null
      try {
        const prices = await marketData.getSimplePrices([native.coinId], vsCurrency)
        const price = prices[native.coinId]
        if (typeof price === 'number') fiatValue = nativeBalance * price
      } catch {
        /* price optional */
      }
      return { ...base, nativeBalance, fiatValue, updatedAt: Date.now() }
    } catch (err) {
      log.warn(`wallet balance failed (${chain}):`, (err as Error).message)
      return { ...base, error: (err as Error).message }
    }
  })
}
