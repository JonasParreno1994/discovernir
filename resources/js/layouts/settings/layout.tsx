import { Link, usePage } from '@inertiajs/react';
import {
    Building2,
    Landmark,
    Palette,
    ShieldCheck,
    UserRound,
} from 'lucide-react';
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
        icon: UserRound,
    },
    {
        title: 'Security',
        href: editSecurity(),
        icon: ShieldCheck,
    },
    {
        title: 'Appearance',
        href: editAppearance(),
        icon: Palette,
    },
    {
        title: 'Your Organizations',
        href: organizations(),
        icon: Building2,
    },
];

export default function SettingsLayout({ children }: PropsWithChildren) {
    const { isCurrentUrl } = useCurrentUrl();
    const { tenancy } = usePage().props;
    const items = [...sidebarNavItems];
    if (tenancy.active) {
        items.push({
            title: 'Organization Profile',
            href: organizationProfile(tenancy.active.organization_id),
            icon: Landmark,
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
                                className={cn(
                                    'h-10 w-full justify-start gap-2.5 text-muted-foreground hover:text-foreground [&_svg]:size-4',
                                    isCurrentUrl(item.href) &&
                                        'bg-secondary font-semibold text-secondary-foreground hover:bg-secondary [&_svg]:text-sun-600',
                                )}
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
                                        <item.icon aria-hidden="true" />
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
                        {children}
                    </section>
                </div>
            </div>
        </div>
    );
}
