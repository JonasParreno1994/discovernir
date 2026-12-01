import { router } from '@inertiajs/react';
import { Search } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { explore } from '@/routes/tourism';
import type { ExplorerOptions } from '@/types/public-tourism';

type Geography = Pick<ExplorerOptions, 'provinces' | 'lgus'>;
type AddressSelection = {
    selectedProvince: number | null;
    selectedLgu: Geography['lgus'][number] | null;
};

const selectClass =
    'h-11 w-full rounded-lg border border-input bg-white px-3 text-sm font-normal text-stone-900 focus-visible:outline-2 focus-visible:outline-brand-700';

export default function ExploreAddressForm({
    provinces,
    lgus,
    selectedProvince = null,
    selectedLgu = null,
    showHeading = false,
    plain = false,
}: Geography &
    Partial<AddressSelection> & { showHeading?: boolean; plain?: boolean }) {
    const [province, setProvince] = useState(String(selectedProvince ?? ''));
    const [lgu, setLgu] = useState(String(selectedLgu?.id ?? ''));
    const cities = province
        ? lgus.filter((city) => String(city.province_id) === province)
        : lgus;

    return (
        <form
            aria-label="Filter by address"
            className={cn(
                'grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end',
                !plain &&
                    'rounded-2xl border border-border bg-white p-5 shadow-lift sm:p-6',
            )}
            onSubmit={(event) => {
                event.preventDefault();
                router.visit(
                    explore({ query: { province: province || null, lgu } }).url,
                );
            }}
        >
            {showHeading && (
                <h2 className="font-heading text-2xl font-bold tracking-tight text-brand-950 sm:col-span-full">
                    Explore by Address
                </h2>
            )}
            <label className="grid gap-2 text-sm font-semibold text-brand-950">
                Province
                <select
                    className={selectClass}
                    value={province}
                    onChange={(event) => {
                        const next = event.target.value;
                        setProvince(next);
                        if (
                            next &&
                            !lgus.some(
                                (city) =>
                                    String(city.id) === lgu &&
                                    String(city.province_id) === next,
                            )
                        )
                            setLgu('');
                    }}
                >
                    <option value="">All provinces</option>
                    {provinces.map((item) => (
                        <option key={item.id} value={item.id}>
                            {item.name}
                        </option>
                    ))}
                </select>
            </label>
            <label className="grid gap-2 text-sm font-semibold text-brand-950">
                City or municipality
                <select
                    className={selectClass}
                    value={lgu}
                    onChange={(event) => setLgu(event.target.value)}
                    required
                >
                    <option value="">Choose a city or municipality</option>
                    {cities.map((city) => (
                        <option key={city.id} value={city.id}>
                            {city.name}
                        </option>
                    ))}
                </select>
            </label>
            <Button
                type="submit"
                className="h-11 rounded-lg bg-highlight px-5 font-semibold text-highlight-foreground hover:bg-highlight-hover"
            >
                <Search aria-hidden="true" /> Show results
            </Button>
        </form>
    );
}
