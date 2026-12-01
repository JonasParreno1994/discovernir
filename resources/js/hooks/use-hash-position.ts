import { useEffect } from 'react';

let lastHistoryMove = -Infinity;

if (typeof window !== 'undefined')
    window.addEventListener('popstate', () => {
        lastHistoryMove = performance.now();
    });

/** Back, Forward, and Reload restore the earlier scroll position instead. */
function restoresScroll() {
    if (performance.now() - lastHistoryMove < 1500) return true;
    const [load] = performance.getEntriesByType(
        'navigation',
    ) as PerformanceNavigationTiming[];

    return (
        performance.now() < 5000 &&
        (load?.type === 'reload' || load?.type === 'back_forward')
    );
}

/**
 * Keeps the section named in the address in place while content above it is
 * still loading, until the visitor scrolls, taps, or types.
 */
export function useHashPosition() {
    useEffect(() => {
        const id = window.location.hash.slice(1);
        const target = id ? document.getElementById(id) : null;
        const main = document.getElementById('main');
        if (!target || !main || restoresScroll()) return;

        const observer = new ResizeObserver(() =>
            target.scrollIntoView({ behavior: 'instant' }),
        );
        const events = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
        const stop = () => {
            observer.disconnect();
            window.clearTimeout(timer);
            for (const event of events) window.removeEventListener(event, stop);
        };
        const timer = window.setTimeout(stop, 5000);
        for (const event of events)
            window.addEventListener(event, stop, { passive: true });
        observer.observe(main);

        return stop;
    }, []);
}
