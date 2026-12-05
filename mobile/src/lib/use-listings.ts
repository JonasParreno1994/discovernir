import { useCallback, useEffect, useRef, useState } from 'react';

import { type CatalogFilters, describeError, fetchListings, type Listing, type ListingKind } from './api';

type State = {
    listings: Listing[];
    nextPage: number | null;
    loading: boolean;
    refreshing: boolean;
    error: string | null;
};

const initial: State = {
    listings: [],
    nextPage: 1,
    loading: false,
    refreshing: false,
    error: null,
};

/** Paged public catalog listings, restarting whenever the kind or search changes. */
export function useListings(kind: ListingKind, search: string, filters: CatalogFilters = {}) {
    const { provinceId, lguId, regionId, category } = filters;
    const [state, setState] = useState<State>(initial);
    // Each new query bumps the generation so late answers from an old query are ignored.
    const generation = useRef(0);
    const busy = useRef(false);

    const load = useCallback(
        async (page: number, mode: 'replace' | 'append' | 'refresh') => {
            const current = generation.current;
            busy.current = true;
            setState((previous) => ({
                ...previous,
                loading: mode !== 'refresh',
                refreshing: mode === 'refresh',
                error: null,
            }));

            try {
                const result = await fetchListings(kind, { page, search, provinceId, lguId, regionId, category });
                if (current !== generation.current) {
                    return;
                }
                setState((previous) => ({
                    listings:
                        mode === 'append'
                            ? [...previous.listings, ...result.listings]
                            : result.listings,
                    nextPage: result.nextPage,
                    loading: false,
                    refreshing: false,
                    error: null,
                }));
            } catch (error) {
                if (current !== generation.current) {
                    return;
                }
                setState((previous) => ({
                    ...previous,
                    loading: false,
                    refreshing: false,
                    error: describeError(error),
                }));
            } finally {
                if (current === generation.current) {
                    busy.current = false;
                }
            }
        },
        [kind, search, provinceId, lguId, regionId, category],
    );

    useEffect(() => {
        generation.current += 1;
        busy.current = false;
        setState(initial);
        void load(1, 'replace');
    }, [load]);

    const loadMore = useCallback(() => {
        if (!busy.current && state.nextPage && !state.error) {
            void load(state.nextPage, 'append');
        }
    }, [load, state.nextPage, state.error]);

    const refresh = useCallback(() => {
        generation.current += 1;
        void load(1, 'refresh');
    }, [load]);

    const retry = useCallback(() => {
        if (state.listings.length === 0) {
            void load(1, 'replace');
        } else if (state.nextPage) {
            void load(state.nextPage, 'append');
        }
    }, [load, state.listings.length, state.nextPage]);

    return { ...state, loadMore, refresh, retry };
}
