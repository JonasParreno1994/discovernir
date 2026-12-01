import { useEffect, useState } from 'react';
import type { Destination } from '@/types/public-tourism';

export type DestinationPage = {
    data: Destination[];
    meta: { total: number; last_page: number };
};

type Result = {
    key: string;
    page: DestinationPage | null;
    usedFallback: boolean;
};

/**
 * Loads a page of public destinations. When the first address has no results
 * at all, the fallback address is loaded instead.
 */
export function useDestinations(
    url: string,
    { delay = 0, fallbackUrl }: { delay?: number; fallbackUrl?: string } = {},
) {
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState<Result>();
    const key = `${attempt}:${url}`;

    useEffect(() => {
        const controller = new AbortController();
        const load = (address: string) =>
            fetch(address, {
                signal: controller.signal,
                headers: { Accept: 'application/json' },
            }).then((response) => {
                if (!response.ok) throw new Error('Destination request failed');
                return response.json() as Promise<DestinationPage>;
            });
        const finish = (page: DestinationPage | null, usedFallback = false) => {
            if (!controller.signal.aborted)
                setResult({ key, page, usedFallback });
        };
        const timer = window.setTimeout(() => {
            void load(url)
                .then((page) =>
                    fallbackUrl && page.meta.total === 0
                        ? load(fallbackUrl).then((all) => finish(all, true))
                        : finish(page),
                )
                .catch(() => finish(null));
        }, delay);
        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [key, url, fallbackUrl, delay]);

    return {
        result: result?.key === key ? result : undefined,
        retry: () => setAttempt((current) => current + 1),
    };
}
