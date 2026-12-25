import { exit, onBackButtonPress } from "@tauri-apps/api/app";
import { useProjectStore } from "@/store/project";
import { useUiStore } from "@/store/ui";
import { IS_ANDROID } from "./platform";

/** How long the "press Back again" warning stays valid. */
export const EXIT_CONFIRM_MS = 3000;

/**
 * What Android's Back does: close what is on top, and only then leave. With unsaved changes it has to be
 * pressed twice, because leaving loses them.
 */
export function createBackHandler(leave: () => void, now: () => number = Date.now) {
  let warnedAt = -Infinity;
  return () => {
    const dialog = document.querySelector('[role="dialog"], [role="menu"]');
    if (dialog) {
      dialog.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      return;
    }
    const ui = useUiStore.getState();
    if (ui.textEditing) return ui.setTextEditing(false);
    if (ui.sheetOpen) return ui.setSheetOpen(false);
    if (ui.previewFull) return ui.setPreviewFull(false);
    const { project, saved } = useProjectStore.getState();
    if (project !== saved && now() - warnedAt > EXIT_CONFIRM_MS) {
      warnedAt = now();
      ui.setNotice("Unsaved changes. Press Back again to leave without saving.");
      return;
    }
    leave();
  };
}

/** Takes over Back on Android; does nothing elsewhere. Returns the way to give it back. */
export function watchAndroidBack(): () => void {
  if (!IS_ANDROID) return () => {};
  const listener = onBackButtonPress(createBackHandler(() => void exit(0)));
  return () => void listener.then((l) => l.unregister());
}
