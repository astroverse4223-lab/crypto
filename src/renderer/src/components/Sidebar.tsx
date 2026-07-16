import { NavLink } from 'react-router-dom'
import { clsx } from 'clsx'
import {
  LayoutDashboard,
  LineChart,
  Wallet2,
  Star,
  Bell,
  Newspaper,
  Bot,
  CalendarDays,
  Settings as SettingsIcon,
  Coins,
  Eye
} from 'lucide-react'

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/market', label: 'Market', icon: LineChart },
  { to: '/portfolio', label: 'Portfolio', icon: Wallet2 },
  { to: '/watchlists', label: 'Watchlists', icon: Star },
  { to: '/alerts', label: 'Alerts', icon: Bell },
  { to: '/wallet', label: 'Wallets', icon: Eye },
  { to: '/news', label: 'News', icon: Newspaper },
  { to: '/assistant', label: 'AI Assistant', icon: Bot },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays }
]

export function Sidebar(): JSX.Element {
  return (
    <aside className="flex h-full w-60 flex-col border-r border-border bg-surface">
      <div className="flex items-center gap-2.5 px-5 py-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-accent-fg">
          <Coins size={20} />
        </div>
        <div>
          <div className="text-sm font-semibold leading-tight text-text">Nexus Crypto</div>
          <div className="text-[10px] uppercase tracking-wider text-muted">All-in-one platform</div>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => clsx('nav-link', isActive && 'nav-link-active')}
          >
            <Icon size={18} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-border px-3 py-2">
        <NavLink to="/settings" className={({ isActive }) => clsx('nav-link', isActive && 'nav-link-active')}>
          <SettingsIcon size={18} />
          <span>Settings</span>
        </NavLink>
      </div>
    </aside>
  )
}
