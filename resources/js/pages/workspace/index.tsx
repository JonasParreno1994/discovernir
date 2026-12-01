import { Head } from '@inertiajs/react';
import Heading from '@/components/heading';
import { OrganizationSwitcher } from '@/components/organization-switcher';
export default function Workspace() {
    return (
        <div className="space-y-6">
            <Head title="Your Organizations" />
            <Heading
                variant="small"
                title="Your Organizations"
                description="Select the organization you want to work in."
            />
            <OrganizationSwitcher />
        </div>
    );
}
