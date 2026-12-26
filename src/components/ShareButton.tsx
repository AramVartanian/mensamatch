import { siteOrigin } from "@/lib/site";
import { useEffect, useRef, useState } from "react";
import { Check, Share2 } from "lucide-react";
import { useI18n } from "@/hooks/useI18n";
import type { Meal, PriceRole } from "@/lib/menu";
import { pickShareText, type ShareKind } from "@/lib/share";
import { buildShareCard } from "@/lib/shareCard";
import { cn } from "@/lib/utils";
import { SharePreview } from "./SharePreview";

interface ShareButtonProps {
  meals: readonly Meal[];
  kind: ShareKind;
  /** "Monday, 21 December" */
  dateLabel: string;
  role: PriceRole;
  /** the page that opens the day (and the dish, for one dish) */
  url: string;
  /** "Share" or a longer label */
  label?: string;
  className?: string;
}

/** How long "copied" stays on the button. */
const COPIED_FOR_MS = 2000;

/**
 * Shares dishes as a picture with the message and the link underneath, for the group chat: through the share sheet
 * where it takes pictures (phones, Safari), otherwise through a preview with buttons to copy the picture and the message.
 * The picture is drawn as soon as the button appears, because the share sheet must open right on the tap.
 */
export function ShareButton({
  meals,
  kind,
  dateLabel,
  role,
  url,
  label,
  className,
}: ShareButtonProps) {
  const { t } = useI18n();
  const [hasCopied, setHasCopied] = useState(false);
  const [card, setCard] = useState<File | null>(null);
  const [isPreviewOpen, setPreviewOpen] = useState(false);
  // The card depends on which dishes are shared, not on the array's identity, so the effect keys on their codes.
  const codes = meals.map((meal) => meal.encoded_meal_code).join("|");
  const mealsRef = useRef(meals);
  mealsRef.current = meals;

  useEffect(() => {
    let isCurrent = true;
    setCard(null);
    buildShareCard({
      meals: mealsRef.current,
      kind,
      dateLabel,
      role,
      host: new URL(siteOrigin()).host,
      t,
    })
      .then((file) => isCurrent && setCard(file))
      .catch(() => undefined);
    return () => {
      isCurrent = false;
    };
  }, [codes, kind, dateLabel, role, t]);

  const input = { picks: meals, dateLabel, role, url, t, kind };
  const message = pickShareText(input);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setHasCopied(true);
      window.setTimeout(() => setHasCopied(false), COPIED_FOR_MS);
    } catch {
      window.location.href = `mailto:?subject=${encodeURIComponent(t.shareTitle)}&body=${encodeURIComponent(message)}`;
    }
  };

  const share = async () => {
    // On a laptop the system share menu sends the picture and the message as two separate items, so it opens the
    // preview instead. Phones get their own share sheet, which sends both together.
    const isPhone = window.matchMedia("(pointer: coarse)").matches;
    // One dish travels as the message alone: its link shows the dish's photo in the chat, so it arrives as one item.
    const sharesTextOnly = kind === "dish" && isPhone && typeof navigator.share === "function";
    const canShareCard =
      !sharesTextOnly &&
      isPhone &&
      card !== null &&
      typeof navigator.share === "function" &&
      navigator.canShare?.({ files: [card] }) === true;
    // Without a share sheet that takes the picture, the preview shows both and lets them be copied one by one.
    if (!sharesTextOnly && !canShareCard) return setPreviewOpen(true);
    try {
      await navigator.share(sharesTextOnly || card === null ? { text: message } : { files: [card], title: t.shareTitle, text: message });
    } catch (error) {
      // Closing the share sheet is not a failure; anything else falls back to copying.
      if (error instanceof DOMException && error.name === "AbortError") return;
      await copy();
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void share()}
        className={cn(
          "inline-flex h-10 items-center big:h-auto big:min-h-10 big:py-2 big:text-left justify-center gap-2 rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors [transition-duration:var(--dur-fast)] hover:bg-tint hover:text-foreground",
          className,
        )}
      >
        {hasCopied ? (
          <Check className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Share2 className="h-4 w-4" aria-hidden="true" />
        )}
        <span aria-live="polite">
          {hasCopied ? t.copied : (label ?? t.share)}
        </span>
      </button>
      <SharePreview
        open={isPreviewOpen}
        onOpenChange={setPreviewOpen}
        card={card}
        message={message}
      />
    </>
  );
}
