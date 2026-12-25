import { beforeEach, describe, expect, it, vi } from "vitest";
import { useProjectStore } from "@/store/project";
import { useUiStore } from "@/store/ui";
import { createBackHandler, EXIT_CONFIRM_MS } from "./androidBack";

describe("Android Back", () => {
  beforeEach(() => {
    useUiStore.setState({ textEditing: false, sheetOpen: false, previewFull: false });
    useProjectStore.getState().newProject();
  });

  it("closes the editor and the panel before it leaves", () => {
    const leave = vi.fn();
    const back = createBackHandler(leave);
    useUiStore.setState({ textEditing: true, sheetOpen: true });
    back();
    expect(useUiStore.getState().textEditing).toBe(false);
    back();
    expect(useUiStore.getState().sheetOpen).toBe(false);
    expect(leave).not.toHaveBeenCalled();
    back();
    expect(leave).toHaveBeenCalledOnce();
  });

  it("asks twice when there are unsaved changes, and again after a while", () => {
    const leave = vi.fn();
    let time = 0;
    const back = createBackHandler(leave, () => time);
    useProjectStore.setState((s) => ({ project: { ...s.project, name: "changed" } }));
    back();
    expect(leave).not.toHaveBeenCalled();
    time += EXIT_CONFIRM_MS + 1;
    back();
    expect(leave).not.toHaveBeenCalled();
    time += 500;
    back();
    expect(leave).toHaveBeenCalledOnce();
  });
});
