import { RegistryPage, Panel } from '@/components/registry-ui';
import ListingForm from './listing-form';
import type { Choice } from '@/types/catalog';
export default function CreateListing(props: {
    kind: string;
    categories: Choice[];
    barangays: Choice[];
}) {
    return (
        <RegistryPage
            title={'Create ' + props.kind}
            description="The listing belongs to your selected organization and its LGU. Saving creates an unpublished draft."
        >
            <Panel title="Listing details">
                <ListingForm {...props} />
            </Panel>
        </RegistryPage>
    );
}
