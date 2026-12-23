/** ETH's photos are up to 1640 px wide. Vercel resizes these, and only these: vercel.json allows the same addresses. */
const ETH_PHOTO = /^https:\/\/idapps\.ethz\.ch\/cookpit-pub-services\/v1\/images\/\d+\?client-id=ethz-wcms$/;

/** The widths in use, in pixels. vercel.json lists the same ones; any other width is refused. */
export const PHOTO_WIDTHS = { small: 384, large: 828 } as const;
export const PHOTO_QUALITY = 75;

/** True for a photo from ETH's own photo service, the only photos the site resizes or points other sites to. */
export const isEthPhoto = (url: string | undefined): url is string => url !== undefined && ETH_PHOTO.test(url);

export type PhotoSize = keyof typeof PHOTO_WIDTHS;

/**
 * The addresses to try for a photo, best first: the resized one, then the original.
 * The original covers local development, where nothing resizes, and the day Vercel's free monthly amount is used up.
 */
export function photoSources(url: string | undefined, size: PhotoSize, canResize: boolean, origin = ""): string[] {
  if (!url) return [];
  if (!canResize || !isEthPhoto(url)) return [url];
  return [`${origin}/_vercel/image?url=${encodeURIComponent(url)}&w=${PHOTO_WIDTHS[size]}&q=${PHOTO_QUALITY}`, url];
}
