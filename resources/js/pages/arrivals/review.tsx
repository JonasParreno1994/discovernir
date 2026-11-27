import { RegistryPage } from '@/components/registry-ui';
import { ArrivalNav, ObservationTable } from './partials';
import type { Observation } from '@/types/arrivals';
import type { Paginated } from '@/types/tenancy';
export default function ArrivalReview({
    observations,
}: {
    observations: Paginated<Observation>;
}) {
    return (
        <RegistryPage
            title="Arrival review queue"
            description="Review source documents, definitions, coverage and quality flags. Authors and submitters cannot approve their own observations."
        >
            <ArrivalNav />
            <ObservationTable data={observations} />
        </RegistryPage>
    );
}
