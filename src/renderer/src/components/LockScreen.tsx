import { useState } from 'react'
import { Coins, Lock } from 'lucide-react'
import { api } from '../lib/api'
import { useUi } from '../store/ui'

export function LockScreen(): JSX.Element {
  const { setLocked } = useUi()
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    setBusy(true)
    setError('')
    const res = await api.security.unlock(password)
    setBusy(false)
    if (res.ok) {
      setLocked(false)
      setPassword('')
    } else {
      setError(res.error ?? 'Incorrect password')
      setPassword('')
    }
  }

  return (
    <div className="flex h-full w-full items-center justify-center bg-bg">
      <form onSubmit={submit} className="card w-80 p-6 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-accent-fg">
          <Coins size={26} />
        </div>
        <h1 className="text-lg font-semibold text-text">Nexus Crypto</h1>
        <p className="mb-5 mt-1 flex items-center justify-center gap-1 text-xs text-muted">
          <Lock size={12} /> Locked — enter your password
        </p>
        <input
          type="password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          className="input text-center"
        />
        {error && <p className="mt-2 text-xs text-down">{error}</p>}
        <button type="submit" disabled={busy || !password} className="btn-primary mt-4 w-full">
          Unlock
        </button>
      </form>
    </div>
  )
}
