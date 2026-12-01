import { usePage } from '@inertiajs/react';
import { Building2 } from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import type { AppLayoutProps } from '@/types';
export default function Layout({ breadcrumbs, children }: AppLayoutProps) {
    const {
        component,
        props: { tenancy },
    } = usePage();
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <div className="flex min-w-0 flex-1 flex-col bg-teal-50/30 dark:bg-teal-950/10">
                {component !== 'dashboard' && (
                    <div className="border-b bg-background">
                        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
                            <Building2
                                aria-hidden="true"
                                className="size-4 shrink-0 text-teal-700 dark:text-teal-300"
                            />
                            <p className="text-sm font-medium wrap-anywhere">
                                {tenancy.active?.name}
                            </p>
                        </div>
                    </div>
                )}
                {children}
            </div>
        </AppLayout>
    );
}
