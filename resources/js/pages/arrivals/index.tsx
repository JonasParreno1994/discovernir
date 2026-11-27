import { Link } from '@inertiajs/react';
import { RegistryPage } from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import { create } from '@/routes/arrivals';
import { ArrivalNav, ObservationTable } from './partials';
import type { Observation } from '@/types/arrivals';
import type { Paginated } from '@/types/tenancy';
export default function ArrivalIndex({
    observations,
}: {
    observations: Paginated<Observation>;
}) {
    return (
        <RegistryPage
            title="Tourism observations"
            description="Counts belong to your selected organization. Only independently approved current revisions enter reports."
        >
            <ArrivalNav />
            <Button asChild className="self-start">
                <Link href={create()}>Record an observation</Link>
            </Button>
            <ObservationTable data={observations} />
        </RegistryPage>
    );
}
