import { ACCENTS } from '@shared/constants'
import type { AppSettings } from '@shared/types'

function resolveDark(theme: AppSettings['theme']): boolean {
  if (theme === 'system') return window.matchMedia('(prefers-color-scheme: dark)').matches
  return theme === 'dark'
}

export function applyTheme(settings: AppSettings): void {
  const root = document.documentElement
  const dark = resolveDark(settings.theme)
  root.classList.toggle('dark', dark)
  root.classList.toggle('light', !dark)

  const accent = ACCENTS[settings.accent] ?? ACCENTS.violet
  root.style.setProperty('--c-accent', accent.accent)
  root.style.setProperty('--c-accent-fg', accent.fg)
  root.style.setProperty('--font-scale', String(settings.fontScale ?? 1))
}
