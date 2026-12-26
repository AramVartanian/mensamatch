import { useI18n } from "@/hooks/useI18n";
import { usePhoto } from "@/hooks/usePhoto";

export interface Plate {
  code: string;
  name: string;
  url: string;
}

/** How many plates fit the strip; phones show fewer through CSS. */
export const MAX_PLATES = 7;

function PlateButton({ plate, onPlate }: { plate: Plate; onPlate(code: string): void }) {
  const { t } = useI18n();
  const { imageProps } = usePhoto(plate.url, "small");
  if (!imageProps) return null;
  return (
    <li className="[&:nth-child(n+5)]:hidden sm:[&:nth-child(n+5)]:block">
      <button
        type="button"
        onClick={() => onPlate(plate.code)}
        title={plate.name}
        aria-label={t.showDish(plate.name)}
        className="group block rounded-full transition-transform [transition-duration:var(--dur-slide)] [transition-timing-function:var(--ease-glide)] hover:-translate-y-1.5 active:scale-95"
      >
        <span className="block h-16 w-16 overflow-hidden rounded-full bg-white shadow-[0_10px_24px_-8px_rgb(0_0_0/0.45)] ring-1 ring-white/30 sm:h-20 sm:w-20 big:h-[64px] big:w-[64px]">
          <img
            {...imageProps}
            alt=""
            loading="lazy"
            decoding="async"
            width={80}
            height={80}
            className="h-full w-full object-cover transition-transform [transition-duration:var(--dur-slide)] [transition-timing-function:var(--ease-glide)] group-hover:scale-110 group-hover:rotate-6"
          />
        </span>
      </button>
    </li>
  );
}

/** Today's dishes as plates along the bottom of the hero. Each one opens its dish in the list. */
export function PlateStrip({ plates, label, isLoading, onPlate }: { plates: readonly Plate[]; label: string; isLoading: boolean; onPlate(code: string): void }) {
  const { t } = useI18n();
  if (isLoading) {
    return (
      <div className="mt-8 sm:mt-12" aria-hidden="true">
        <div className="mx-auto h-4 w-24 animate-pulse rounded-full bg-white/15" />
        <ul className="mt-3 flex justify-center gap-3 sm:gap-4 big:gap-[12px]">
          {Array.from({ length: MAX_PLATES }, (_, index) => (
            <li key={index} className="h-16 w-16 animate-pulse rounded-full bg-white/15 [&:nth-child(n+5)]:hidden sm:h-20 sm:w-20 sm:[&:nth-child(n+5)]:block big:h-[64px] big:w-[64px]" />
          ))}
        </ul>
      </div>
    );
  }
  if (plates.length === 0) return null;
  return (
    <div className="mt-8 sm:mt-12">
      <p className="text-sm text-white/70">{label}</p>
      <ul className="mt-3 flex justify-center gap-3 sm:gap-4 big:gap-[12px]">
        {plates.slice(0, MAX_PLATES).map((plate) => (
          <PlateButton key={plate.code} plate={plate} onPlate={onPlate} />
        ))}
      </ul>
    </div>
  );
}
