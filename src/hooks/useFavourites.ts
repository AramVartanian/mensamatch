import { useSyncExternalStore } from "react";
import { readFavourites, subscribeToFavourites } from "@/lib/favourites";

const NONE: ReadonlySet<string> = new Set();

/** The saved favourite dishes. None on the server, so the page from the server and the first render agree. */
export const useFavourites = (): ReadonlySet<string> => useSyncExternalStore(subscribeToFavourites, () => readFavourites(), () => NONE);
