import { useEffect, useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import { api } from './lib/api'
import { useSettings } from './store/settings'
import { useUi } from './store/ui'
import { Layout } from './components/Layout'
import { LockScreen } from './components/LockScreen'
import { Toasts } from './components/Toasts'
import { Spinner } from './components/ui'

import Dashboard from './pages/Dashboard'
import Market from './pages/Market'
import CoinDetail from './pages/CoinDetail'
import Portfolio from './pages/Portfolio'
import Watchlists from './pages/Watchlists'
import Alerts from './pages/Alerts'
import News from './pages/News'
import Assistant from './pages/Assistant'
import Wallet from './pages/Wallet'
import CalendarPage from './pages/Calendar'
import Settings from './pages/Settings'

export default function App(): JSX.Element {
  const { load, loaded, setLocal } = useSettings()
  const { locked, setLocked, setHasPassword, pushToast } = useUi()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    void (async () => {
      await load()
      const [hasPw, isLocked] = await Promise.all([api.security.hasPassword(), api.security.isLocked()])
      setHasPassword(hasPw)
      setLocked(isLocked)
      setReady(true)
    })()

    const unsubs = [
      api.on.appLocked((l) => setLocked(l)),
      api.on.settingsChanged((s) => setLocal(s)),
      api.on.alertTriggered((e) =>
        pushToast({ kind: 'alert', title: 'Price alert', message: e.message })
      ),
      api.on.updateStatus((s) => {
        if (s.status === 'downloaded') pushToast({ kind: 'success', title: 'Update ready', message: s.message })
        if (s.status === 'available') pushToast({ kind: 'info', title: `Update ${s.version} available`, message: 'Downloading…' })
      })
    ]
    return () => unsubs.forEach((u) => u())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!ready || !loaded) {
    return (
      <div className="flex h-full items-center justify-center bg-bg">
        <Spinner className="h-6 w-6" />
      </div>
    )
  }

  if (locked) return <LockScreen />

  return (
    <>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/market" element={<Market />} />
          <Route path="/market/:id" element={<CoinDetail />} />
          <Route path="/portfolio" element={<Portfolio />} />
          <Route path="/watchlists" element={<Watchlists />} />
          <Route path="/alerts" element={<Alerts />} />
          <Route path="/news" element={<News />} />
          <Route path="/assistant" element={<Assistant />} />
          <Route path="/wallet" element={<Wallet />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </Layout>
      <Toasts />
    </>
  )
}
