import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "@/App";
import { PHONE_QUERY } from "@/lib/platform";
import { useProjectStore } from "@/store/project";
import { useSelectionStore } from "@/store/selection";
import { useUiStore } from "@/store/ui";

describe("phone layout", () => {
  beforeEach(() => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === PHONE_QUERY,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    useUiStore.setState({ sidePanel: "library", sheetOpen: false });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("opens a panel as a sheet and closes it again", () => {
    render(<App />);
    const sheet = screen.getByTestId("phone-sheet");
    const media = screen.getByRole("button", { name: "Media" });
    expect([...sheet.classList]).toContain("hidden");

    fireEvent.click(media);
    expect([...sheet.classList]).not.toContain("hidden");
    expect(media.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(media);
    expect([...sheet.classList]).toContain("hidden");

    // another tool choosing a panel (the timeline's AI button) opens the sheet too
    useUiStore.getState().setSidePanel("inspector");
    expect(useUiStore.getState().sheetOpen).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Close panel" }));
    expect(useUiStore.getState().sheetOpen).toBe(false);
  });

  it("gives a selected text its own short editor, one group of tools at a time", () => {
    const project = useProjectStore.getState().project;
    useUiStore.setState({ textEditing: false });
    useProjectStore.setState({
      project: {
        ...project,
        assets: [
          {
            id: "a1",
            path: "/text/a1.png",
            type: "image",
            width: 1920,
            height: 1080,
            text: { content: "Halo", fontSize: 72, color: "#FFFFFF", x: 0.5, y: 0.5 },
          },
        ],
        tracks: [
          {
            ...project.tracks[0],
            clips: [
              {
                id: "c1",
                assetId: "a1",
                trackId: project.tracks[0].id,
                timelineStart: 0,
                sourceIn: 0,
                sourceOut: 5,
                volume: 1,
                x: 0,
                y: 0,
                scale: 1,
                opacity: 1,
              },
            ],
          },
        ],
      },
    });
    useSelectionStore.getState().select("c1");
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /Edit text/ }));
    const editor = within(screen.getByRole("region", { name: "Edit text" }));
    expect(editor.getByRole("textbox")).toBeTruthy();
    expect(editor.queryByRole("slider", { name: "Text size" })).toBeNull();
    fireEvent.click(editor.getByRole("tab", { name: "Look" }));
    expect(editor.getByRole("slider", { name: "Text size" })).toBeTruthy();
    expect(editor.queryByRole("textbox", { name: "Text" })).toBeNull();
    fireEvent.click(editor.getByRole("button", { name: "Done" }));
    expect(screen.queryByRole("region", { name: "Edit text" })).toBeNull();
  });

  it("lets a finger scroll across a clip: a tap selects it, only then can it be dragged", () => {
    const project = useProjectStore.getState().project;
    useProjectStore.setState({
      project: {
        ...project,
        assets: [{ id: "a1", path: "/m/a.mp4", type: "video", duration: 5 }],
        tracks: [
          {
            ...project.tracks[0],
            clips: [
              {
                id: "c1",
                assetId: "a1",
                trackId: project.tracks[0].id,
                timelineStart: 0,
                sourceIn: 0,
                sourceOut: 5,
                volume: 1,
                x: 0,
                y: 0,
                scale: 1,
                opacity: 1,
              },
            ],
          },
        ],
      },
    });
    useSelectionStore.getState().clear();
    render(<App />);
    const clip = screen.getByRole("button", { name: "a.mp4 clip" });
    fireEvent.pointerDown(clip, { button: 0, pointerType: "touch" });
    expect(useSelectionStore.getState().selectedClipIds).toEqual([]);
    expect(clip.className).toContain("pointer-coarse:touch-auto");
    fireEvent.click(clip);
    expect(useSelectionStore.getState().selectedClipIds).toEqual(["c1"]);
    expect(clip.className).not.toContain("pointer-coarse:touch-auto");
  });
});
