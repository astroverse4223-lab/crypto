import { create } from 'zustand'

export interface Toast {
  id: number
  title: string
  message?: string
  kind: 'info' | 'success' | 'error' | 'alert'
}

interface UiState {
  toasts: Toast[]
  locked: boolean
  hasPassword: boolean
  pushToast: (t: Omit<Toast, 'id'>) => void
  dismissToast: (id: number) => void
  setLocked: (locked: boolean) => void
  setHasPassword: (has: boolean) => void
}

let counter = 1

export const useUi = create<UiState>()((set) => ({
  toasts: [],
  locked: false,
  hasPassword: false,
  pushToast: (t) => {
    const id = counter++
    set((s) => ({ toasts: [...s.toasts, { ...t, id }] }))
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })), 6000)
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
  setLocked: (locked) => set({ locked }),
  setHasPassword: (hasPassword) => set({ hasPassword })
}))
