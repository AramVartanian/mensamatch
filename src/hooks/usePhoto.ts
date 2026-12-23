import { IS_APP, SITE_URL } from "@/lib/site";
import { useCallback, useState } from "react";
import { photoSources, type PhotoSize } from "@/lib/photo";

interface Photo {
  /** goes on the <img>; null when there is no photo or none of its addresses load */
  imageProps: { src: string; ref(image: HTMLImageElement | null): void; onError(): void } | null;
}

/**
 * A dish photo in the size it is shown at, falling back to ETH's original. In a page the server rendered, a photo can
 * fail before the app is listening for errors, so the image is also checked once when the app takes it over.
 */
export function usePhoto(url: string | undefined, size: PhotoSize): Photo {
  // Remembered by address, so another photo in the same place starts afresh.
  const [failed, setFailed] = useState<readonly string[]>([]);
  const src = photoSources(url, size, import.meta.env.PROD, IS_APP ? SITE_URL : "").find((source) => !failed.includes(source));

  const onError = useCallback(() => {
    if (src) setFailed((known) => (known.includes(src) ? known : [...known, src]));
  }, [src]);
  const ref = useCallback(
    (image: HTMLImageElement | null) => {
      // A lazy photo that has not started yet has no currentSrc, and is not broken. After a switch to the original,
      // the image can still hold the failed address for a moment.
      if (image?.complete && image.currentSrc === image.src && image.naturalWidth === 0) onError();
    },
    [onError],
  );
  return { imageProps: src ? { src, ref, onError } : null };
}
