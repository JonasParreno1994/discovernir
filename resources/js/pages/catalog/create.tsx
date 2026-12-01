import { RegistryPage, Panel } from '@/components/registry-ui';
import ListingForm from './listing-form';
import type { Choice, LguMapLocation } from '@/types/catalog';
export default function CreateListing(props: {
    kind: string;
    categories: Choice[];
    activityOptions: Record<string, string>;
    barangays: Choice[];
    locationLgu: LguMapLocation | null;
    canPublish: boolean;
}) {
    return (
        <RegistryPage
            title={
                props.kind === 'attraction'
                    ? 'Add Tourism Spot'
                    : 'Create Enterprise'
            }
            description={
                props.canPublish
                    ? 'Add the attraction details and photos. Publish when ready or save a draft to finish later.'
                    : 'Save the listing for your office and submit it for LGU review when ready.'
            }
        >
            <Panel title="Listing Details">
                <ListingForm {...props} />
            </Panel>
        </RegistryPage>
    );
}
