import { create } from 'zustand'
import { api } from '../lib/api'
import { applyTheme } from '../lib/theme'
import { DEFAULT_SETTINGS } from '@shared/constants'
import type { AppSettings } from '@shared/types'

interface SettingsState {
  settings: AppSettings
  loaded: boolean
  load: () => Promise<void>
  update: (patch: Partial<AppSettings>) => Promise<void>
  setLocal: (settings: AppSettings) => void
}

export const useSettings = create<SettingsState>()((set) => ({
  settings: DEFAULT_SETTINGS,
  loaded: false,
  load: async () => {
    const settings = await api.settings.get()
    applyTheme(settings)
    set({ settings, loaded: true })
  },
  update: async (patch) => {
    const next = await api.settings.set(patch)
    applyTheme(next)
    set({ settings: next })
  },
  setLocal: (settings) => {
    applyTheme(settings)
    set({ settings })
  }
}))
