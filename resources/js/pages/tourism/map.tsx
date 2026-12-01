import { Head, Link, useRemember } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import DestinationExplorer from '@/components/destination-explorer';
import PublicLayout from '@/layouts/public-layout';
import { home } from '@/routes';
import {
    initialDestinationFilters,
    type ExplorerOptions,
} from '@/types/public-tourism';

const mapTitle = 'Interactive Map';

export default function InteractiveMap(options: ExplorerOptions) {
    const [filters, setFilters] = useRemember(
        initialDestinationFilters,
        'interactive-map-filters',
    );

    return (
        <PublicLayout
            pageTitle={mapTitle}
            wide
            fitViewport
            navigation={
                <Link
                    href={home()}
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-medium text-brand-950 hover:bg-brand-50 sm:justify-self-end"
                >
                    <ArrowLeft aria-hidden="true" className="size-4" /> Back to
                    Homepage
                </Link>
            }
        >
            <Head title={mapTitle} />
            <DestinationExplorer
                heading={mapTitle}
                options={options}
                filters={filters}
                onFilter={setFilters}
                mapPage
            />
        </PublicLayout>
    );
}
