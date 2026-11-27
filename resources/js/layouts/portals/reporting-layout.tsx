import { usePage } from '@inertiajs/react';
import PortalFrame from '@/layouts/portals/portal-frame';
import type { AppLayoutProps } from '@/types';
export default function Layout(props: AppLayoutProps) {
    const { tenancy } = usePage().props;
    if (tenancy.active?.role === 'regional_admin') {
        return (
            <PortalFrame
                title="NIR Tourism Super Admin"
                description="Review LGU applications and tourism spot submissions"
                {...props}
            />
        );
    }
    const reviewer = tenancy.canReviewCatalog || tenancy.canReviewArrivals;
    const office =
        tenancy.active?.type === 'region'
            ? 'NIR Tourism'
            : tenancy.active?.type === 'province'
              ? 'Provincial Tourism'
              : 'Reporting and research';
    return (
        <PortalFrame
            title={reviewer ? `${office} review and reporting` : office}
            description={
                reviewer
                    ? 'Review submissions and view reports within your assigned area'
                    : 'Aggregate and research access requires explicit approved data scope'
            }
            {...props}
        />
    );
}
