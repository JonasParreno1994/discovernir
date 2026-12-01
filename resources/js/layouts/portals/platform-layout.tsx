import PortalFrame from '@/layouts/portals/portal-frame';
import type { AppLayoutProps } from '@/types';
export default function Layout(props: AppLayoutProps) {
    return (
        <PortalFrame
            title="Platform Administration"
            description="Technical organization provisioning and access oversight"
            {...props}
        />
    );
}
