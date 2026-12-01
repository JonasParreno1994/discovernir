import { usePage } from '@inertiajs/react';
import { Landmark } from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import { formatUiLabel } from '@/lib/utils';
import type { AppLayoutProps } from '@/types';

export default function LguLayout({ breadcrumbs, children }: AppLayoutProps) {
    const office = usePage().props.tenancy.active;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <div className="flex flex-1 flex-col bg-background text-foreground">
                <div className="border-b bg-card">
                    <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-8">
                        <div className="flex min-w-0 items-center gap-3">
                            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
                                <Landmark
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            </span>
                            <div className="min-w-0">
                                <p className="text-xs text-muted-foreground">
                                    LGU Tourism Office
                                </p>
                                <p className="text-sm font-semibold wrap-anywhere">
                                    {office?.name}
                                </p>
                            </div>
                        </div>
                        {office && (
                            <span className="text-sm text-muted-foreground">
                                {formatUiLabel(office.role)}
                            </span>
                        )}
                    </div>
                </div>
                {children}
            </div>
        </AppLayout>
    );
}
