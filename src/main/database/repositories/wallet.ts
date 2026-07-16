import { getDb } from '../index'
import type { WalletChain, WatchedWallet } from '@shared/types'

interface WalletRow {
  id: number
  label: string
  address: string
  chain: string
  created_at: number
}

const toWallet = (r: WalletRow): WatchedWallet => ({
  id: r.id,
  label: r.label,
  address: r.address,
  chain: r.chain as WalletChain,
  createdAt: r.created_at
})

export const walletRepo = {
  list(): WatchedWallet[] {
    return (getDb().prepare('SELECT * FROM wallets ORDER BY created_at DESC').all() as WalletRow[]).map(toWallet)
  },
  add(label: string, address: string, chain: WalletChain): WatchedWallet {
    const info = getDb()
      .prepare('INSERT INTO wallets (label, address, chain, created_at) VALUES (?, ?, ?, ?)')
      .run(label.trim() || 'Wallet', address.trim(), chain, Date.now())
    return toWallet(getDb().prepare('SELECT * FROM wallets WHERE id = ?').get(Number(info.lastInsertRowid)) as WalletRow)
  },
  remove(id: number): void {
    getDb().prepare('DELETE FROM wallets WHERE id = ?').run(id)
  }
}
