import { Link, usePage } from '@inertiajs/react';
import {
    Building2,
    LayoutGrid,
    MapPinned,
    ScrollText,
    Users,
} from 'lucide-react';
import AppLogo from '@/components/app-logo';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { index as catalogIndex } from '@/routes/catalog';
import { index as moderationIndex } from '@/routes/moderation';
import { index as categoryIndex } from '@/routes/catalog-categories';
import { dashboard } from '@/routes';
import { index as members } from '@/routes/members';
import { index as geography } from '@/routes/admin/geography';
import { index as organizations } from '@/routes/admin/organizations';
import { index as accounts } from '@/routes/admin/accounts';
import { index as audit } from '@/routes/admin/audit';
import { index as lguMemberships } from '@/routes/government/lgu-memberships';
import { index as lguApplications } from '@/routes/government/lgu-applications';
import { index as myApplications } from '@/routes/lgu-applications';
import type { NavItem } from '@/types';
export function AppSidebar() {
    const { tenancy } = usePage().props;
    const items: NavItem[] = [
        { title: 'Dashboard', href: dashboard(), icon: LayoutGrid },
    ];
    if (tenancy.active?.type !== 'lgu') {
        if (!tenancy.active)
            items.push({
                title: 'My LGU applications',
                href: myApplications(),
                icon: ScrollText,
            });
        if (tenancy.active && tenancy.canManageMembers)
            items.push({
                title: 'Members and invitations',
                href: members(tenancy.active.organization_id),
                icon: Users,
            });
    }
    if (tenancy.canManageLguMemberships)
        items.push({
            title: 'LGU office applications',
            href: lguApplications(),
            icon: ScrollText,
        });
    if (tenancy.canManageLguMemberships)
        items.push({
            title: 'LGU Tourism Account',
            href: lguMemberships(),
            icon: Users,
        });
    if (tenancy.catalogKind)
        items.push({
            title:
                tenancy.catalogKind === 'attraction'
                    ? 'Tourism spots'
                    : 'Enterprise catalog',
            href: catalogIndex(tenancy.catalogKind),
            icon: MapPinned,
        });
    if (tenancy.canReviewCatalog)
        items.push({
            title: 'Tourism spot review',
            href: moderationIndex(),
            icon: ScrollText,
        });
    if (tenancy.canManagePlatform)
        items.push({
            title: 'Catalog categories',
            href: categoryIndex(),
            icon: MapPinned,
        });
    if (tenancy.canManagePlatform)
        items.push(
            {
                title: 'Geographic registry',
                href: geography(),
                icon: MapPinned,
            },
            { title: 'Organizations', href: organizations(), icon: Building2 },
            { title: 'Accounts', href: accounts(), icon: Users },
            { title: 'Audit history', href: audit(), icon: ScrollText },
        );
    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href={dashboard()} prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>
            <SidebarContent>
                <NavMain items={items} />
            </SidebarContent>
            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
