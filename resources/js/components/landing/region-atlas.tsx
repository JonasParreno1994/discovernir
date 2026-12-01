import { Link, router } from '@inertiajs/react';
import { ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import { nirMapPaths, nirMapViewBox } from '@/lib/nir-map';
import { cn } from '@/lib/utils';
import { explore } from '@/routes/tourism';
import type { ExplorerOptions } from '@/types/public-tourism';

type Lgu = ExplorerOptions['lgus'][number];

// Sort “City of Bacolod” under B, where visitors look for it.
const sortName = (lgu: Lgu) => lgu.name.replace(/^City of /i, '');

const lguUrl = (lgu: Lgu) =>
    explore.url({ query: { province: lgu.province_id, lgu: lgu.id } });

export default function RegionAtlas({
    provinces,
    lgus,
}: Pick<ExplorerOptions, 'provinces' | 'lgus'>) {
    const [selected, setSelected] = useState(provinces[0]?.id ?? null);
    const [hovered, setHovered] = useState<Lgu | null>(null);
    const shapes = lgus.filter((lgu) => nirMapPaths[lgu.psgc_code]);
    const towns = lgus
        .filter((lgu) => lgu.province_id === selected)
        .sort((first, second) =>
            sortName(first).localeCompare(sortName(second)),
        );
    const provinceName = (id: number | null) =>
        provinces.find((province) => province.id === id)?.name;

    if (!provinces.length || !lgus.length) return null;

    return (
        <section
            id="places"
            aria-labelledby="places-heading"
            className="mt-16 bg-brand-900 text-white sm:mt-24"
        >
            <div className="mx-auto grid max-w-7xl gap-x-16 px-6 py-16 sm:py-24 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-[auto_1fr]">
                <div className="lg:col-start-2">
                    <h2
                        id="places-heading"
                        tabIndex={-1}
                        className="font-heading text-4xl font-bold tracking-tight sm:text-5xl"
                    >
                        Pick a place to start
                    </h2>
                    <p className="mt-4 max-w-prose text-lg leading-relaxed text-brand-100">
                        {provinces.length} provinces and {lgus.length} cities
                        and municipalities. Choose one to see its attractions,
                        places to stay, events, and local products.
                    </p>

                    <div
                        role="group"
                        aria-label="Provinces"
                        className="mt-8 flex flex-wrap gap-2"
                    >
                        {provinces.map((province) => (
                            <button
                                key={province.id}
                                type="button"
                                aria-pressed={province.id === selected}
                                onClick={() => setSelected(province.id)}
                                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-brand-600 px-5 text-sm font-semibold transition-colors hover:border-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white aria-pressed:border-sun-500 aria-pressed:bg-sun-500 aria-pressed:text-sun-950"
                            >
                                {province.name}
                                <span className="tabular-nums opacity-80">
                                    {
                                        lgus.filter(
                                            (lgu) =>
                                                lgu.province_id === province.id,
                                        ).length
                                    }
                                </span>
                            </button>
                        ))}
                    </div>
                </div>

                {shapes.length > 0 && (
                    <div className="mt-10 lg:sticky lg:top-24 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:self-start">
                        {/* The list beside the map offers the same links. */}
                        <svg
                            aria-hidden="true"
                            viewBox={nirMapViewBox}
                            className="mx-auto h-auto max-h-[min(26rem,70svh)] w-full lg:max-h-[min(44rem,72svh)]"
                            onMouseLeave={() => setHovered(null)}
                        >
                            {shapes.map((lgu) => (
                                <path
                                    key={lgu.id}
                                    d={nirMapPaths[lgu.psgc_code]}
                                    onMouseEnter={() => setHovered(lgu)}
                                    onClick={() => {
                                        if (lgu.province_id === selected)
                                            router.visit(lguUrl(lgu));
                                        else setSelected(lgu.province_id);
                                    }}
                                    className={cn(
                                        'cursor-pointer stroke-brand-900 stroke-[1.5] transition-[fill] duration-200',
                                        lgu.province_id === selected
                                            ? 'fill-sun-500'
                                            : 'fill-brand-700',
                                    )}
                                />
                            ))}
                            {hovered && nirMapPaths[hovered.psgc_code] && (
                                <path
                                    d={nirMapPaths[hovered.psgc_code]}
                                    className="pointer-events-none fill-white stroke-brand-900 stroke-2"
                                />
                            )}
                        </svg>
                        <p
                            aria-hidden="true"
                            className="mt-4 min-h-12 text-center"
                        >
                            <span className="block font-heading text-xl font-bold tracking-tight">
                                {hovered?.name ?? provinceName(selected)}
                            </span>
                            <span className="text-sm text-brand-200">
                                {hovered
                                    ? provinceName(hovered.province_id)
                                    : `${towns.length} cities and municipalities`}
                            </span>
                        </p>
                        <p className="mt-3 text-center text-xs text-brand-200">
                            Simplified outlines from{' '}
                            <a
                                href="https://data.humdata.org/dataset/cod-ab-phl"
                                target="_blank"
                                rel="noreferrer"
                                className="underline underline-offset-2 hover:text-white"
                            >
                                NAMRIA and PSA via OCHA
                            </a>
                            ,{' '}
                            <a
                                href="https://creativecommons.org/licenses/by/3.0/igo/"
                                target="_blank"
                                rel="noreferrer"
                                className="whitespace-nowrap underline underline-offset-2 hover:text-white"
                            >
                                CC BY-IGO
                            </a>
                        </p>
                    </div>
                )}

                <div className="mt-8 lg:col-start-2 lg:row-start-2 lg:mt-6">
                    <ul
                        aria-label={`Cities and municipalities in ${provinceName(selected)}`}
                        className="columns-2 gap-x-6 sm:columns-3"
                    >
                        {towns.map((lgu) => (
                            <li key={lgu.id} className="break-inside-avoid">
                                <Link
                                    href={lguUrl(lgu)}
                                    onMouseEnter={() => setHovered(lgu)}
                                    onMouseLeave={() => setHovered(null)}
                                    onFocus={() => setHovered(lgu)}
                                    onBlur={() => setHovered(null)}
                                    className={cn(
                                        'group flex min-h-11 items-center justify-between gap-2 border-b border-brand-800 py-2 text-sm leading-snug transition-colors hover:border-sun-400 hover:text-sun-300 focus-visible:outline-2 focus-visible:outline-white',
                                        hovered?.id === lgu.id &&
                                            'border-sun-400 text-sun-300',
                                    )}
                                >
                                    <span className="min-w-0 wrap-anywhere">
                                        {lgu.name}
                                    </span>
                                    <ArrowUpRight
                                        aria-hidden="true"
                                        className={cn(
                                            'size-4 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100',
                                            hovered?.id === lgu.id &&
                                                'opacity-100',
                                        )}
                                    />
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </section>
    );
}
