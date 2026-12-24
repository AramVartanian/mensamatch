import { useSyncExternalStore } from "react";
import { readFavouriteList, readFavourites, subscribeToFavourites, type FavouriteDish } from "@/lib/favourites";

const NONE: ReadonlySet<string> = new Set();
const NO_DISHES: readonly FavouriteDish[] = [];

/** The saved favourite dishes. None on the server, so the page from the server and the first render agree. */
export const useFavourites = (): ReadonlySet<string> => useSyncExternalStore(subscribeToFavourites, () => readFavourites(), () => NONE);

/** The same favourites with their names, for listing them. */
export const useFavouriteList = (): readonly FavouriteDish[] => useSyncExternalStore(subscribeToFavourites, () => readFavouriteList(), () => NO_DISHES);
