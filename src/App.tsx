import { useEffect } from "react";
import { ChevronDown, Film, SlidersHorizontal, Type } from "lucide-react";
import { AboutDialog } from "@/components/AboutDialog";
import { SettingsDialog } from "@/components/SettingsDialog";
import { SupportDialog } from "@/components/SupportDialog";
import { UpdateDialog } from "@/components/UpdateDialog";
import { startUpdateWatcher } from "@/updates/updates";
import { AppDialog } from "@/components/AppDialog";
import { AutoClipsWizard } from "@/components/autoclips/AutoClipsWizard";
import { KaraokeDialog } from "@/components/karaoke/KaraokeDialog";
import { AutoMatchDialog } from "@/components/AutoMatchDialog";
import { SrtImportDialog } from "@/components/SrtImportDialog";
import { VoiceoverDialog } from "@/components/voiceover/VoiceoverDialog";
import { StylePacksDialog } from "@/components/packs/StylePacksDialog";
import { CanvasDialog } from "@/components/canvas/CanvasDialog";
import { CanvasNotice } from "@/components/canvas/CanvasNotice";
import { NewProjectDialog } from "@/components/canvas/NewProjectDialog";
import { NoticeToast } from "@/components/NoticeToast";
import { ExportDialog } from "@/components/ExportDialog";
import { DragChip } from "@/components/DragChip";
import { Inspector } from "@/components/layout/Inspector";
import { MediaLibrary } from "@/components/layout/MediaLibrary";
import { Preview } from "@/components/layout/Preview";
import { Timeline } from "@/components/layout/Timeline";
import { StyleEditorSheet } from "@/components/text/StyleEditor";
import { TextStylesPanel } from "@/components/text/TextStylesPanel";
import { PhoneTextEditor } from "@/components/text/PhoneTextEditor";
import { TopBar } from "@/components/layout/TopBar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useUiStore, type SidePanel } from "@/store/ui";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { PHONE_QUERY } from "@/lib/platform";
import { watchAndroidBack } from "@/lib/androidBack";
import { cn } from "@/lib/utils";
import { installCloseGuard } from "@/lib/closeGuard";
import { onMenuAction } from "@/lib/menuEvents";
import { useFileDrop } from "@/hooks/useFileDrop";
import { watchLongClips } from "@/timeline/ai";
import { watchTextPictures } from "@/timeline/text";
import { useEditorShortcuts } from "@/timeline/useEditorShortcuts";

const TABS: { id: SidePanel; label: string }[] = [
  { id: "library", label: "Media" },
  { id: "text", label: "Text" },
  { id: "inspector", label: "Inspector" },
];

/** Tab switcher for the side panels; only shown on narrow screens. */
function SidePanelTabs() {
  const sidePanel = useUiStore((s) => s.sidePanel);
  const setSidePanel = useUiStore((s) => s.setSidePanel);
  return (
    <div role="tablist" aria-label="Side panels" className="flex shrink-0 border-y bg-surface-1 lg:hidden">
      {TABS.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={sidePanel === t.id}
          onClick={() => setSidePanel(t.id)}
          className={cn(
            "h-11 flex-1 text-sm",
            sidePanel === t.id ? "border-b-2 border-accent text-text" : "text-text-muted",
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

const PHONE_ICONS = { library: Film, text: Type, inspector: SlidersHorizontal };

/**
 * Phones: preview and timeline use the whole screen; a bar at the bottom opens one side panel as a sheet
 * over the timeline, so its list has room to scroll. Pressing the open tab again closes it.
 */
function PhoneWorkspace() {
  const sidePanel = useUiStore((s) => s.sidePanel);
  const open = useUiStore((s) => s.sheetOpen);
  const { setSidePanel, setSheetOpen } = useUiStore.getState();
  return (
    <div className="flex min-h-0 flex-1 flex-col landscape:flex-row">
      <main className="relative flex min-h-0 min-w-0 flex-1 flex-col landscape:flex-row">
        <div className="grid min-h-0 min-w-0 flex-[5] grid-rows-[minmax(0,1fr)]">
          <Preview />
        </div>
        <div className="grid min-h-0 min-w-0 flex-[6] grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] border-t landscape:border-t-0 landscape:border-l">
          <Timeline />
        </div>
        <PhoneTextEditor />
        {/* kept mounted while closed, so a search or an open section is not lost */}
        <div
          data-testid="phone-sheet"
          className={cn(
            "absolute inset-x-0 bottom-0 z-30 h-[72%] flex-col overflow-hidden rounded-t-xl border-t bg-surface-1 shadow-2xl",
            // the keyboard leaves little room: the sheet takes all of it
            "[@media(max-height:560px)]:h-full landscape:left-auto landscape:h-full landscape:w-[55%] landscape:border-l",
            open ? "flex" : "hidden",
          )}
        >
          <button
            type="button"
            aria-label="Close panel"
            onClick={() => setSheetOpen(false)}
            className="flex h-11 shrink-0 items-center justify-center text-text-muted"
          >
            <ChevronDown className="size-5" />
          </button>
          {/* the bottom bar already names the Inspector: its title row would only take room */}
          <div className="flex min-h-0 flex-1 flex-col [&>section]:flex-1 [&>section[aria-label=Inspector]>header]:hidden">
            <MediaLibrary />
            <TextStylesPanel />
            <Inspector />
          </div>
        </div>
      </main>
      <nav
        aria-label="Panels"
        className="flex shrink-0 border-t bg-surface-1 landscape:w-16 landscape:flex-col landscape:border-t-0 landscape:border-l [@media(max-height:560px)_and_(orientation:portrait)]:hidden"
      >
        {TABS.map((t) => {
          const Icon = PHONE_ICONS[t.id];
          const active = open && sidePanel === t.id;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={active}
              onClick={() => (active ? setSheetOpen(false) : setSidePanel(t.id))}
              className={cn(
                "flex h-14 flex-1 flex-col items-center justify-center gap-1 text-xs landscape:h-auto",
                active ? "text-accent" : "text-text-muted",
              )}
            >
              <Icon className="size-5" />
              {t.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default function App() {
  const phone = useMediaQuery(PHONE_QUERY, false);
  useEffect(() => watchAndroidBack(), []);
  useEditorShortcuts();
  useFileDrop();
  useEffect(() => watchTextPictures(), []);
  useEffect(() => watchLongClips(), []);
  useEffect(() => startUpdateWatcher(), []);
  useEffect(() => {
    const guard = installCloseGuard();
    const menu = onMenuAction();
    return () => {
      void guard.then((off) => off());
      void menu.then((off) => off()).catch(() => {});
    };
  }, []);
  return (
    <TooltipProvider>
      <div className="flex h-full flex-col bg-bg">
        <TopBar />
        <CanvasNotice />
        {phone ? (
          <PhoneWorkspace />
        ) : (
          <main className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)] lg:grid-cols-[18rem_minmax(0,1fr)_20rem] lg:grid-rows-[minmax(0,1fr)_16rem]">
            <Preview />
            {/* narrow: tabs + the active panel; wide: wrapper disappears and panels become grid items */}
            <div className="flex min-h-0 flex-col lg:contents">
              <SidePanelTabs />
              <MediaLibrary />
              <TextStylesPanel />
              <Inspector />
            </div>
            <Timeline />
          </main>
        )}
      </div>
      <DragChip />
      <ExportDialog />
      <AutoClipsWizard />
      <KaraokeDialog />
      <SrtImportDialog />
      <AutoMatchDialog />
      <VoiceoverDialog />
      <StylePacksDialog />
      <NewProjectDialog />
      <CanvasDialog />
      <AppDialog />
      <AboutDialog />
      <SupportDialog />
      <SettingsDialog />
      <UpdateDialog />
      <StyleEditorSheet />
      <NoticeToast />
    </TooltipProvider>
  );
}
