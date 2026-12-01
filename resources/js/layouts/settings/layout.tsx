import { Link, usePage } from '@inertiajs/react';
import type { PropsWithChildren } from 'react';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { cn, toUrl } from '@/lib/utils';
import { edit as editAppearance } from '@/routes/appearance';
import { edit } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';
import { index as organizations } from '@/routes/workspace';
import { show as organizationProfile } from '@/routes/workspace/organizations';
import type { NavItem } from '@/types';

const sidebarNavItems: NavItem[] = [
    {
        title: 'Profile',
        href: edit(),
        icon: null,
    },
    {
        title: 'Security',
        href: editSecurity(),
        icon: null,
    },
    {
        title: 'Appearance',
        href: editAppearance(),
        icon: null,
    },
    {
        title: 'Your Organizations',
        href: organizations(),
        icon: null,
    },
];

export default function SettingsLayout({ children }: PropsWithChildren) {
    const { isCurrentUrl } = useCurrentUrl();
    const { tenancy, flash } = usePage().props;
    const items = [...sidebarNavItems];
    if (tenancy.active) {
        items.push({
            title: 'Organization Profile',
            href: organizationProfile(tenancy.active.organization_id),
            icon: null,
        });
    }

    return (
        <div className="mx-auto w-full max-w-6xl px-4 py-6 md:px-8 md:py-8">
            <Heading
                title="Settings"
                description="Manage your account and organization settings"
            />

            <div className="flex flex-col lg:flex-row lg:space-x-12">
                <aside className="w-full max-w-xl lg:w-48">
                    <nav
                        className="flex flex-col space-y-1 space-x-0"
                        aria-label="Settings"
                    >
                        {items.map((item) => (
                            <Button
                                key={toUrl(item.href)}
                                size="sm"
                                variant="ghost"
                                asChild
                                className={cn('w-full justify-start', {
                                    'bg-secondary text-secondary-foreground':
                                        isCurrentUrl(item.href),
                                })}
                            >
                                <Link
                                    href={item.href}
                                    aria-current={
                                        isCurrentUrl(item.href)
                                            ? 'page'
                                            : undefined
                                    }
                                >
                                    {item.icon && (
                                        <item.icon className="h-4 w-4" />
                                    )}
                                    {item.title}
                                </Link>
                            </Button>
                        ))}
                    </nav>
                </aside>

                <Separator className="my-6 lg:hidden" />

                <div className="min-w-0 flex-1 rounded-2xl border bg-card p-5 shadow-card sm:p-8 md:max-w-2xl">
                    <section className="max-w-xl space-y-12">
                        {flash.success && (
                            <p
                                role="status"
                                className="rounded-lg border border-primary/30 bg-accent p-3 text-sm font-medium text-accent-foreground"
                            >
                                {flash.success}
                            </p>
                        )}
                        {flash.error && (
                            <p
                                role="alert"
                                className="text-sm text-destructive"
                            >
                                {flash.error}
                            </p>
                        )}
                        {children}
                    </section>
                </div>
            </div>
        </div>
    );
}
