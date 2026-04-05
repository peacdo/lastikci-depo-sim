import { create } from 'zustand'

export type CameraMode = 'orbit' | 'topdown' | 'follow'
export type ActivePanel = 'inventory' | 'orders' | 'forklifts' | 'docks' | 'stats' | 'config'

interface UIState {
  cameraMode: CameraMode
  followTargetId: string | null
  activePanel: ActivePanel
  showLabels: boolean
  showZones: boolean
  showGrid: boolean

  setCameraMode: (mode: CameraMode) => void
  setFollowTarget: (id: string | null) => void
  setActivePanel: (panel: ActivePanel) => void
  toggleLabels: () => void
  toggleZones: () => void
  toggleGrid: () => void
}

export const useUIStore = create<UIState>((set) => ({
  cameraMode: 'orbit',
  followTargetId: null,
  activePanel: 'inventory',
  showLabels: false,
  showZones: true,
  showGrid: false,

  setCameraMode: (mode) => set({ cameraMode: mode }),
  setFollowTarget: (id) => set({ followTargetId: id, cameraMode: id ? 'follow' : 'orbit' }),
  setActivePanel: (panel) => set({ activePanel: panel }),
  toggleLabels: () => set(s => ({ showLabels: !s.showLabels })),
  toggleZones: () => set(s => ({ showZones: !s.showZones })),
  toggleGrid: () => set(s => ({ showGrid: !s.showGrid })),
}))
