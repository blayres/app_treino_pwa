import { create } from 'zustand';

/** Where the guide was opened from (also sent with guia_instalacao_exibido). */
export type InstallGuideSource = 'workout' | 'settings' | 'tour' | 'invite';

type InstallState = {
  /** A beforeinstallprompt is waiting to be used. */
  promptAvailable: boolean;
  /** Installed during this visit (appinstalled). */
  installedNow: boolean;
  /** Guide on screen, and why. */
  guideSource: InstallGuideSource | null;
};

/** Install guide state (services/installPrompt changes it). */
export const useInstallStore = create<InstallState>(() => ({
  promptAvailable: false,
  installedNow: false,
  guideSource: null,
}));
