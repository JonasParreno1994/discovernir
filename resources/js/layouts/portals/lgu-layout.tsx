import PortalFrame from '@/layouts/portals/portal-frame';
import type { AppLayoutProps } from '@/types';
export default function Layout(props: AppLayoutProps) {
    return (
        <PortalFrame
            title="LGU tourism office"
            description="Manage tourism spots in your city or municipality"
            {...props}
        />
    );
}
