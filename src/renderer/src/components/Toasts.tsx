import { clsx } from 'clsx'
import { Bell, CheckCircle2, Info, X, AlertTriangle } from 'lucide-react'
import { useUi } from '../store/ui'

const ICONS = {
  info: Info,
  success: CheckCircle2,
  error: AlertTriangle,
  alert: Bell
}

export function Toasts(): JSX.Element {
  const { toasts, dismissToast } = useUi()
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-80 flex-col gap-2">
      {toasts.map((t) => {
        const Icon = ICONS[t.kind]
        return (
          <div
            key={t.id}
            className={clsx(
              'card pointer-events-auto flex items-start gap-3 p-3 shadow-glow animate-fade-in',
              t.kind === 'error' && 'border-down/40',
              t.kind === 'alert' && 'border-accent/40'
            )}
          >
            <Icon
              size={18}
              className={clsx(
                'mt-0.5 shrink-0',
                t.kind === 'success' && 'text-up',
                t.kind === 'error' && 'text-down',
                t.kind === 'alert' && 'text-accent',
                t.kind === 'info' && 'text-muted'
              )}
            />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-text">{t.title}</div>
              {t.message && <div className="text-xs text-muted">{t.message}</div>}
            </div>
            <button onClick={() => dismissToast(t.id)} className="text-muted hover:text-text">
              <X size={15} />
            </button>
          </div>
        )
      })}
    </div>
  )
}
