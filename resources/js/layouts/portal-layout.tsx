import { usePage } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import type { AppLayoutProps } from '@/types';
import PlatformLayout from '@/layouts/portals/platform-layout';
import LguLayout from '@/layouts/portals/lgu-layout';
import EnterpriseLayout from '@/layouts/portals/enterprise-layout';
import ReportingLayout from '@/layouts/portals/reporting-layout';
export default function PortalLayout(props: AppLayoutProps) {
    const { tenancy } = usePage().props;
    switch (tenancy.active?.type) {
        case 'platform':
            return <PlatformLayout {...props} />;
        case 'lgu':
            return <LguLayout {...props} />;
        case 'enterprise':
            return <EnterpriseLayout {...props} />;
        case 'region':
        case 'province':
        case 'research':
            return <ReportingLayout {...props} />;
        default:
            return <AppLayout {...props} />;
    }
}
