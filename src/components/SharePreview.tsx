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
/** Apps that take a message through their address, so it arrives ready to send. The picture is pasted in after. */
function sendTargets(message: string, subject: string, emailLabel: string): { name: string; href: string }[] {
  const text = encodeURIComponent(message);
  return [
    { name: "WhatsApp", href: `https://wa.me/?text=${text}` },
    { name: "Telegram", href: `https://t.me/share/url?text=${text}` },
    { name: emailLabel, href: `mailto:?subject=${encodeURIComponent(subject)}&body=${text}` },
  ];
}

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

  const button = "inline-flex h-11 items-center big:h-auto big:min-h-11 big:py-2 justify-center gap-2 rounded-full px-5 text-sm font-medium transition-colors [transition-duration:var(--dur-fast)] disabled:opacity-50";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] max-w-[26rem] overflow-y-auto rounded-[1.75rem] p-5 md:max-w-[44rem] md:grid-cols-[15rem_minmax(0,1fr)] md:gap-x-6 md:p-6 md:[&>*]:col-start-2">
        <DialogTitle className="pr-8 text-xl font-medium tracking-[-0.01em]">{t.sharePreviewTitle}</DialogTitle>
        <DialogDescription>{t.sharePreviewHint}</DialogDescription>

        {/* On a laptop the picture stands on the left, beside the message and the buttons. */}
        <div className="mt-1 aspect-[4/5] w-full overflow-hidden rounded-[1.25rem] bg-tint md:!col-start-1 md:row-span-5 md:row-start-1 md:mt-0">
          {cardUrl ? (
            <img src={cardUrl} alt="" className="h-full w-full object-contain" />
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
            <button type="button" disabled={!card} onClick={() => void copyPicture()} className={cn(button, "bg-tint hover:bg-hover")}>
              {done === "picture" ? <Check className="h-4 w-4" aria-hidden="true" /> : <ImageIcon className="h-4 w-4" aria-hidden="true" />}
              <span aria-live="polite">{done === "picture" ? t.shareCopiedPicture : t.shareCopyPicture}</span>
            </button>
          ) : null}
          <a
            ref={saveLink}
            href={cardUrl ?? undefined}
            download="mensamatch.png"
            aria-disabled={!cardUrl}
            className={cn(button, "bg-tint hover:bg-hover", !cardUrl && "pointer-events-none opacity-50")}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{t.shareSavePicture}</span>
          </a>
        </div>

        <div className="border-t border-border pt-4">
          <p className="mb-2 text-sm text-muted-foreground">{t.shareSendWith}</p>
          <div className="flex flex-wrap gap-2">
            {sendTargets(message, t.shareTitle, t.shareEmail).map((target) => (
              <a key={target.name} href={target.href} target="_blank" rel="noopener noreferrer" className={cn(button, "bg-tint hover:bg-hover")}>
                {target.name}
              </a>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
