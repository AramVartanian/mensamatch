import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, ImageIcon } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useI18n } from "@/hooks/useI18n";
import { cn } from "@/lib/utils";

interface SharePreviewProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** the picture, or null while it is still being drawn or when the browser cannot draw it */
  card: File | null;
  message: string;
}

type Done = "message" | "picture" | null;

const DONE_FOR_MS = 2000;
const canCopyPicture = (): boolean => typeof ClipboardItem !== "undefined" && typeof navigator.clipboard?.write === "function";

/**
 * Where there is no share sheet that takes pictures (most laptop browsers), sharing opens this instead: the picture
 * and the message as they will arrive, with one button each to copy them into the group chat.
 */
export function SharePreview({ open, onOpenChange, card, message }: SharePreviewProps) {
  const { t } = useI18n();
  const [done, setDone] = useState<Done>(null);
  const [cardUrl, setCardUrl] = useState<string | null>(null);
  const saveLink = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (!card) return setCardUrl(null);
    const url = URL.createObjectURL(card);
    setCardUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [card]);

  const flash = (what: Done) => {
    setDone(what);
    window.setTimeout(() => setDone(null), DONE_FOR_MS);
  };

  const copyMessage = async () => {
    try {
      await navigator.clipboard.writeText(message);
      flash("message");
    } catch {
      window.location.href = `mailto:?subject=${encodeURIComponent(t.shareTitle)}&body=${encodeURIComponent(message)}`;
    }
  };

  const copyPicture = async () => {
    if (!card) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ [card.type]: card })]);
      flash("picture");
    } catch {
      // Some browsers refuse images on the clipboard; saving the file still works there.
      saveLink.current?.click();
    }
  };

  const button = "inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-medium transition-colors [transition-duration:var(--dur-fast)] disabled:opacity-50";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] max-w-[26rem] overflow-y-auto rounded-[1.75rem] p-5 sm:p-6">
        <DialogTitle className="pr-8 text-xl font-medium tracking-[-0.01em]">{t.sharePreviewTitle}</DialogTitle>
        <DialogDescription>{t.sharePreviewHint}</DialogDescription>

        <div className="mt-1 aspect-[4/5] w-full overflow-hidden rounded-[1.25rem] bg-tint">
          {cardUrl ? (
            <img src={cardUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="grid h-full place-items-center text-muted-foreground">
              <ImageIcon className="h-6 w-6 animate-pulse" aria-hidden="true" />
            </div>
          )}
        </div>
        <p className="whitespace-pre-wrap rounded-[1.25rem] bg-tint px-4 py-3 text-sm leading-relaxed">{message}</p>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void copyMessage()} className={cn(button, "bg-foreground text-background hover:bg-foreground/90")}>
            {done === "message" ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
            <span aria-live="polite">{done === "message" ? t.shareCopiedMessage : t.shareCopyMessage}</span>
          </button>
          {canCopyPicture() ? (
            <button type="button" disabled={!card} onClick={() => void copyPicture()} className={cn(button, "bg-tint hover:bg-tint/70")}>
              {done === "picture" ? <Check className="h-4 w-4" aria-hidden="true" /> : <ImageIcon className="h-4 w-4" aria-hidden="true" />}
              <span aria-live="polite">{done === "picture" ? t.shareCopiedPicture : t.shareCopyPicture}</span>
            </button>
          ) : null}
          <a
            ref={saveLink}
            href={cardUrl ?? undefined}
            download="mensamatch.png"
            aria-disabled={!cardUrl}
            className={cn(button, "bg-tint hover:bg-tint/70", !cardUrl && "pointer-events-none opacity-50")}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{t.shareSavePicture}</span>
          </a>
        </div>
      </DialogContent>
    </Dialog>
  );
}
