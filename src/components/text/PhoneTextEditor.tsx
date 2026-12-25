import { useState } from "react";
import { Check, Pencil, Trash2 } from "lucide-react";
import { StyleGallery } from "@/components/inspector/StyleGallery";
import { TextPanel, type TextGroup } from "@/components/inspector/TextPanel";
import { cn } from "@/lib/utils";
import { useProjectStore } from "@/store/project";
import { useSelectionStore } from "@/store/selection";
import { useUiStore } from "@/store/ui";
import { deleteSelected, report } from "@/timeline/editor";

const GROUPS: { id: TextGroup; label: string }[] = [
  { id: "words", label: "Words" },
  { id: "style", label: "Style" },
  { id: "font", label: "Font" },
  { id: "look", label: "Look" },
  { id: "place", label: "Place" },
];

/** The one selected clip, when it is a text. */
function useSelectedText() {
  const selected = useSelectionStore((s) => s.selectedClipIds);
  const project = useProjectStore((s) => s.project);
  if (selected.length !== 1) return null;
  const clip = project.tracks.flatMap((t) => t.clips).find((c) => c.id === selected[0]);
  const spec = clip && project.assets.find((a) => a.id === clip.assetId)?.text;
  return clip && spec ? { clip, spec } : null;
}

/**
 * Phones: a selected text gets "Edit text" above the bottom bar. It opens a short panel, so the preview
 * stays in view while the words and their look are changed.
 */
export function PhoneTextEditor() {
  const text = useSelectedText();
  const editing = useUiStore((s) => s.textEditing);
  const sheetOpen = useUiStore((s) => s.sheetOpen);
  const setTextEditing = useUiStore((s) => s.setTextEditing);
  const [group, setGroup] = useState<TextGroup>("words");
  if (!text || sheetOpen) return null;
  const { clip, spec } = text;
  const fade = Math.max(clip.fadeIn ?? 0, clip.fadeOut ?? 0);

  if (!editing) {
    return (
      <div className="absolute inset-x-0 bottom-2 z-20 flex justify-center gap-2">
        <button
          type="button"
          onClick={() => setTextEditing(true)}
          className="flex h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-medium text-bg shadow-lg"
        >
          <Pencil className="size-4" /> Edit text
        </button>
        <button
          type="button"
          aria-label="Delete text"
          onClick={() => report(deleteSelected())}
          className="flex size-11 items-center justify-center rounded-full border bg-surface-2 text-danger shadow-lg"
        >
          <Trash2 className="size-4" />
        </button>
      </div>
    );
  }
  return (
    <section
      aria-label="Edit text"
      className="absolute inset-x-0 bottom-0 z-30 flex h-[55%] flex-col rounded-t-xl border-t bg-surface-1 shadow-2xl [@media(max-height:560px)]:h-[85%] landscape:left-auto landscape:h-full landscape:w-[55%] landscape:border-l"
    >
      <div className="flex shrink-0 items-center gap-1 border-b pr-1 pl-2">
        <div role="tablist" aria-label="Text tools" className="flex min-w-0 flex-1 overflow-x-auto">
          {GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              role="tab"
              aria-selected={group === g.id}
              onClick={() => setGroup(g.id)}
              className={cn(
                "h-11 flex-1 shrink-0 border-b-2 px-2 text-sm",
                group === g.id ? "border-accent text-text" : "border-transparent text-text-muted",
              )}
            >
              {g.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-label="Done"
          onClick={() => setTextEditing(false)}
          className="flex size-11 shrink-0 items-center justify-center text-accent"
        >
          <Check className="size-5" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        <TextPanel
          key={clip.id}
          only={group}
          clipId={clip.id}
          spec={spec}
          fade={fade}
          styles={<StyleGallery clipId={clip.id} spec={spec} fade={fade} />}
        />
      </div>
    </section>
  );
}
