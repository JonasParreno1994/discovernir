import type { InertiaLinkProps } from '@inertiajs/react';
import { clsx } from 'clsx';
import type { ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

export function toUrl(url: NonNullable<InertiaLinkProps['href']>): string {
    return typeof url === 'string' ? url : url.url;
}

const labelInitialisms = new Set([
    'api',
    'csv',
    'dot',
    'gps',
    'id',
    'lgu',
    'nir',
    'php',
    'psgc',
    'url',
    'zip',
]);

export function formatUiLabel(
    value: string | number | null | undefined,
): string {
    return String(value ?? '')
        .replaceAll('_', ' ')
        .replace(/[a-z]+(?:['’][a-z]+)*/gi, (word) => {
            const lower = word.toLowerCase();
            if (lower === 'lgus') return 'LGUs';

            return labelInitialisms.has(lower)
                ? word.toUpperCase()
                : word.charAt(0).toUpperCase() + word.slice(1);
        });
}

/** "Natural Attractions" reads as "Natural" where space is tight. */
export function shortCategoryName(name: string): string {
    return name.replace(/\s+attractions?$/i, '').trim() || name;
}
