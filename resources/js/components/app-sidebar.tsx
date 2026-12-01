import { Link, usePage } from '@inertiajs/react';
import {
    BedDouble,
    Building2,
    CalendarDays,
    ChevronRight,
    LayoutGrid,
    Globe2,
    MapPinned,
    Monitor,
    ScanLine,
    ScrollText,
    Settings2,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import AppLogo from '@/components/app-logo';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarMenuSub,
    SidebarMenuSubButton,
    SidebarMenuSubItem,
    useSidebar,
} from '@/components/ui/sidebar';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { lguNavigation } from '@/lib/lgu-navigation';
import { index as catalogIndex } from '@/routes/catalog';
import { index as moderationIndex } from '@/routes/moderation';
import { index as categoryIndex } from '@/routes/catalog-categories';
import { edit as editDisplay } from '@/routes/display-settings';
import { dashboard } from '@/routes';
import { index as members } from '@/routes/members';
import { index as geography } from '@/routes/admin/geography';
import { index as organizations } from '@/routes/admin/organizations';
import { index as accounts } from '@/routes/admin/accounts';
import { index as touristArrivals } from '@/routes/admin/tourist-arrivals';
import { index as audit } from '@/routes/admin/audit';
import { users as usersLog } from '@/routes/admin/activity';
import { index as lguMemberships } from '@/routes/government/lgu-memberships';
import { index as lguApplications } from '@/routes/government/lgu-applications';
import { index as myApplications } from '@/routes/lgu-applications';
import { index as enterpriseApplications } from '@/routes/enterprise';
import { index as guestVisits } from '@/routes/enterprise/guest-visits';
import { index as enterpriseOffers } from '@/routes/enterprise/offers';
import { edit as editEnterprisePage } from '@/routes/enterprise/page';
import { queue as enterpriseQueue } from '@/routes/enterprise-reviews';
import type { NavItem } from '@/types';

const categoryLinks = [
    { kind: 'attraction', title: 'Tourist Attraction Category' },
    { kind: 'enterprise', title: 'Enterprise Category' },
] as const;

function FunctionSettings() {
    const { isCurrentUrl } = useCurrentUrl();
    const { state, isMobile, setOpen, setOpenMobile } = useSidebar();
    const active = isCurrentUrl(categoryIndex());
    const { kind: currentKind } = usePage().props;
    const [expanded, setExpanded] = useState(active);

    return (
        <SidebarGroup className="px-2 py-0">
            <SidebarMenu>
                <Collapsible asChild open={expanded} onOpenChange={setExpanded}>
                    <SidebarMenuItem className="group/function-settings">
                        <CollapsibleTrigger asChild>
                            <SidebarMenuButton
                                isActive={active}
                                tooltip="Function Setting"
                                onClick={(event) => {
                                    if (state === 'collapsed' && !isMobile) {
                                        event.preventDefault();
                                        setOpen(true);
                                        setExpanded(true);
                                    }
                                }}
                            >
                                <Settings2 />
                                <span>Function Setting</span>
                                <ChevronRight className="ml-auto transition-transform group-data-[state=open]/function-settings:rotate-90" />
                            </SidebarMenuButton>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                            <SidebarMenuSub>
                                {categoryLinks.map(({ kind, title }) => {
                                    const current =
                                        active && currentKind === kind;
                                    return (
                                        <SidebarMenuSubItem key={kind}>
                                            <SidebarMenuSubButton
                                                asChild
                                                isActive={current}
                                                className="h-auto min-h-7 py-1"
                                            >
                                                <Link
                                                    href={categoryIndex({
                                                        query: { kind },
                                                    })}
                                                    aria-current={
                                                        current
                                                            ? 'page'
                                                            : undefined
                                                    }
                                                    onClick={() =>
                                                        setOpenMobile(false)
                                                    }
                                                >
                                                    {title}
                                                </Link>
                                            </SidebarMenuSubButton>
                                        </SidebarMenuSubItem>
                                    );
                                })}
                            </SidebarMenuSub>
                        </CollapsibleContent>
                    </SidebarMenuItem>
                </Collapsible>
            </SidebarMenu>
        </SidebarGroup>
    );
}

export function AppSidebar() {
    const { tenancy } = usePage().props;
    const { setOpenMobile } = useSidebar();
    const lgu = tenancy.active?.type === 'lgu';
    const enterprise =
        tenancy.active?.type === 'enterprise' ? tenancy.active : null;
    const items: NavItem[] = [
        { title: 'Dashboard', href: dashboard(), icon: LayoutGrid },
    ];
    if (tenancy.active?.type !== 'lgu') {
        if (!tenancy.active && !tenancy.enterprisePortal)
            items.push({
                title: 'My LGU Applications',
                href: myApplications(),
                icon: ScrollText,
            });
        if (tenancy.active && tenancy.canManageMembers && !enterprise)
            items.push({
                title: 'Members And Invitations',
                href: members(tenancy.active.organization_id),
                icon: Users,
            });
    }
    if (tenancy.canReviewEnterpriseApplications)
        items.push({
            title: 'Tourism Enterprise Applications',
            href: enterpriseQueue(),
            icon: Building2,
        });
    if (tenancy.enterprisePortal && !enterprise)
        items.push({
            title: 'My Enterprise Applications',
            href: enterpriseApplications(),
            icon: ScrollText,
        });
    if (tenancy.canManageLguMemberships)
        items.push({
            title: 'LGU Office Applications',
            href: lguApplications(),
            icon: ScrollText,
        });
    if (tenancy.canManageLguMemberships)
        items.push({
            title: 'LGU Tourism Account',
            href: lguMemberships(),
            icon: Users,
        });
    if (tenancy.catalogKind && !enterprise)
        items.push({
            title:
                tenancy.catalogKind === 'attraction'
                    ? 'Tourism Spots'
                    : 'Enterprise Catalog',
            href: catalogIndex(tenancy.catalogKind),
            icon: MapPinned,
        });
    if (tenancy.canReviewCatalog)
        items.push({
            title: tenancy.canReviewEnterpriseApplications
                ? 'Tourism Listing Review'
                : 'Tourism Spot Review',
            href: moderationIndex(),
            icon: ScrollText,
        });
    if (tenancy.canManageDisplaySettings)
        items.push({
            title: 'Display Setting',
            href: editDisplay(),
            icon: Monitor,
        });
    if (tenancy.canManageAccounts)
        items.push(
            { title: 'User Accounts', href: accounts(), icon: Users },
            { title: 'Users Log', href: usersLog(), icon: ScrollText },
        );
    if (tenancy.canViewLguTouristArrivals)
        items.push({
            title: 'Tourist Arrivals',
            href: touristArrivals(),
            icon: CalendarDays,
        });
    if (tenancy.canManagePlatform)
        items.push(
            {
                title: 'Geographic Registry',
                href: geography(),
                icon: MapPinned,
            },
            { title: 'Organizations', href: organizations(), icon: Building2 },
            { title: 'Audit History', href: audit(), icon: ScrollText },
        );
    const operations: NavItem[] = [];
    const administration: NavItem[] = [];
    if (enterprise) {
        if (tenancy.canRecordGuestVisits)
            operations.push({
                title: 'Guest Register',
                href: guestVisits(),
                icon: ScanLine,
            });
        if (tenancy.canManageEnterpriseOffers)
            operations.push(
                {
                    title: 'Rooms, Services & Reservations',
                    href: enterpriseOffers(),
                    icon: BedDouble,
                },
                {
                    title: 'Public Profile',
                    href: editEnterprisePage(),
                    icon: Globe2,
                },
            );
        if (
            tenancy.catalogKind === 'enterprise' &&
            !tenancy.canManageEnterpriseOffers
        )
            operations.push({
                title: 'Enterprise Catalog',
                href: catalogIndex('enterprise'),
                icon: MapPinned,
            });
        administration.push({
            title: 'Enterprise Applications',
            href: enterpriseApplications(),
            icon: ScrollText,
        });
        if (tenancy.canManageMembers)
            administration.push({
                title: 'Members & Invitations',
                href: members(enterprise.organization_id),
                icon: Users,
            });
    }

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader className={lgu ? 'lgu-sidebar-brand' : undefined}>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link
                                href={dashboard()}
                                prefetch
                                onSuccess={
                                    lgu ? () => setOpenMobile(false) : undefined
                                }
                            >
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>
            <SidebarContent className={lgu ? 'lgu-sidebar-content' : undefined}>
                {lgu ? (
                    <>
                        <NavMain items={items.slice(0, 1)} closeOnNavigate />
                        {lguNavigation(tenancy).map(({ label, items }) => (
                            <NavMain
                                key={label}
                                items={items}
                                label={label}
                                closeOnNavigate
                            />
                        ))}
                    </>
                ) : (
                    <NavMain items={items} />
                )}
                {operations.length > 0 && (
                    <NavMain items={operations} label="Operations" />
                )}
                {administration.length > 0 && (
                    <NavMain items={administration} label="Administration" />
                )}
                {tenancy.canManageCatalogCategories && <FunctionSettings />}
            </SidebarContent>
            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
