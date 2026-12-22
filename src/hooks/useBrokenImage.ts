import { useCallback, useState } from "react";

interface BrokenImage {
  isBroken: boolean;
  /** goes on the <img> */
  imageProps: { ref(image: HTMLImageElement | null): void; onError(): void };
}

/**
 * Whether a photo failed to load. In a page the server rendered, a photo can fail before the app is listening for
 * errors, so the image is also checked once when the app takes it over.
 */
export function useBrokenImage(): BrokenImage {
  const [isBroken, setIsBroken] = useState(false);
  const onError = useCallback(() => setIsBroken(true), []);
  const ref = useCallback((image: HTMLImageElement | null) => {
    // A lazy photo that has not started yet has no currentSrc, and is not broken.
    if (image?.complete && image.currentSrc && image.naturalWidth === 0) setIsBroken(true);
  }, []);
  return { isBroken, imageProps: { ref, onError } };
}
