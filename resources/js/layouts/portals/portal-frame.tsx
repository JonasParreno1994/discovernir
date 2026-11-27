import { usePage } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import type { AppLayoutProps } from '@/types';
export default function PortalFrame({
    title,
    description,
    ...props
}: AppLayoutProps & { title: string; description: string }) {
    const { tenancy } = usePage().props;
    return (
        <AppLayout breadcrumbs={props.breadcrumbs}>
            <div className="border-b bg-muted/30 px-4 py-4 md:px-8">
                <p className="text-xs font-semibold tracking-wide uppercase">
                    {title}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                    {tenancy.active?.name} · {description}
                </p>
            </div>
            {props.children}
        </AppLayout>
    );
}
