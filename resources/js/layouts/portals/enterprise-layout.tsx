import PortalFrame from '@/layouts/portals/portal-frame';
import type { AppLayoutProps } from '@/types';
export default function Layout(props: AppLayoutProps) {
    return (
        <PortalFrame
            title="Enterprise workspace"
            description="Management is limited to your verified enterprise"
            {...props}
        />
    );
}
