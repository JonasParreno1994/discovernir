import { usePage } from '@inertiajs/react';
import type { CSSProperties, ReactNode } from 'react';
import { SidebarProvider } from '@/components/ui/sidebar';
import type { AppVariant } from '@/types';

type Props = {
    children: ReactNode;
    variant?: AppVariant;
};

export function AppShell({ children, variant = 'sidebar' }: Props) {
    const { sidebarOpen, tenancy } = usePage().props;

    if (variant === 'header') {
        return (
            <div className="flex min-h-screen w-full flex-col">{children}</div>
        );
    }

    const style =
        tenancy.active?.type === 'lgu'
            ? ({ '--sidebar-width': '18rem' } as CSSProperties)
            : undefined;

    return (
        <SidebarProvider defaultOpen={sidebarOpen} style={style}>
            {children}
        </SidebarProvider>
    );
}
