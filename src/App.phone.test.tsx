import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "@/App";
import { useUiStore } from "@/store/ui";

describe("phone layout", () => {
  beforeEach(() => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === "(max-width: 639px)",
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
});
