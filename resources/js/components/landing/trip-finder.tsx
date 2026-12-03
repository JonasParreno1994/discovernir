import ExploreAddressForm from '@/components/explore-address-form';
import type { ExplorerOptions } from '@/types/public-tourism';

export default function TripFinder({
    provinces,
    lgus,
}: Pick<ExplorerOptions, 'provinces' | 'lgus'>) {
    return (
        <div
            id="explore-by-address"
            className="relative z-10 mx-auto -mt-12 w-full max-w-7xl px-4 sm:-mt-20 sm:px-6"
        >
            <div className="rounded-3xl border border-border bg-white p-5 shadow-lift sm:p-7">
                <ExploreAddressForm
                    provinces={provinces}
                    lgus={lgus}
                    showHeading
                    plain
                />
            </div>
        </div>
    );
}
