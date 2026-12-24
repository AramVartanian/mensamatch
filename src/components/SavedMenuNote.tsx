import { WifiOff } from "lucide-react";
import { useI18n } from "@/hooks/useI18n";
import { useZurichNow } from "@/hooks/useZurichNow";
import { savedMenuTime } from "@/lib/savedMenus";

/** Shown over a menu the app saved earlier, when loading a fresh one failed: no connection, so this is the last one. */
export function SavedMenuNote({ updatedAt }: { updatedAt: number }) {
  const { t } = useI18n();
  const { date: today } = useZurichNow();
  return (
    <p role="status" className="mb-3 flex items-center gap-2 rounded-2xl bg-tint px-4 py-3 text-sm text-muted-foreground">
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
      {t.savedMenuNote(savedMenuTime(updatedAt, today, t.locale))}
    </p>
  );
}
