import { formatUiLabel } from '@/lib/utils';
import { Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    Building2,
    ClipboardCheck,
    FileCheck2,
    Landmark,
    Map,
    MapPinned,
    Store,
    UsersRound,
    type LucideIcon,
} from 'lucide-react';
import EnterpriseDashboard, {
    type EnterpriseActivity,
} from '@/components/enterprise-dashboard';
import LguDashboard, { type LguOverview } from '@/components/lgu-dashboard';
import ProvincialDashboard, {
    type ProvincialOverview,
} from '@/components/provincial-dashboard';
import { EmptyState, Panel, RegistryPage } from '@/components/registry-ui';
import WebsiteTraffic, {
    type WebsiteTrafficData,
} from '@/components/website-traffic';
import { dashboard } from '@/routes';
import { index as workspace } from '@/routes/workspace';
import { index as applications } from '@/routes/lgu-applications';
import { index as catalogIndex } from '@/routes/catalog';
import { index as moderationIndex } from '@/routes/moderation';
import { index as lguApplications } from '@/routes/government/lgu-applications';
import { index as lguMemberships } from '@/routes/government/lgu-memberships';
import { index as provincialOffices } from '@/routes/government/provincial-offices';
import { index as organizations } from '@/routes/admin/organizations';
import { index as geography } from '@/routes/admin/geography';
import { queue as enterpriseQueue } from '@/routes/enterprise-reviews';
import { index as enterpriseApplications } from '@/routes/enterprise';

function workspaceTitle(type: string, role: string) {
    if (type === 'region')
        return role === 'regional_admin'
            ? 'NIR Tourism Dashboard'
            : 'Regional Reporting Dashboard';
    if (type === 'province')
        return role === 'provincial_admin'
            ? 'Provincial Tourism Dashboard'
            : 'Provincial Reporting Dashboard';
    if (type === 'lgu') return 'LGU Tourism Dashboard';
    if (type === 'platform') return 'Platform Administration Dashboard';
    return 'Organization Dashboard';
}

export default function Dashboard({
    enterpriseActivity,
    lguOverview,
    provincialOverview,
    websiteTraffic,
}: {
    enterpriseActivity: EnterpriseActivity | null;
    lguOverview: LguOverview | null;
    provincialOverview: ProvincialOverview | null;
    websiteTraffic: WebsiteTrafficData | null;
}) {
    const { tenancy } = usePage().props;
    if (provincialOverview) {
        return <ProvincialDashboard overview={provincialOverview} />;
    }
    if (tenancy.active?.type === 'lgu' && lguOverview) {
        return <LguDashboard overview={lguOverview} tenancy={tenancy} />;
    }
    if (tenancy.active?.type === 'enterprise') {
        return (
            <EnterpriseDashboard
                activity={enterpriseActivity}
                enterprise={tenancy.active}
                tenancy={tenancy}
            />
        );
    }

    const links: {
        title: string;
        text: string;
        icon: LucideIcon;
        href: ReturnType<typeof dashboard>;
    }[] = [];
    if (tenancy.canManagePlatform)
        links.push(
            {
                title: 'Manage Organizations',
                text: 'Verify organizations and turn their access on or off.',
                icon: Building2,
                href: organizations(),
            },
            {
                title: 'Review Geographic Registry',
                text: 'Provinces, cities, and municipalities from the PSGC.',
                icon: Map,
                href: geography(),
            },
        );
    if (tenancy.canManageLguMemberships)
        links.push(
            {
                title: 'Review LGU Applications',
                text: 'Approve or reject tourism office registrations.',
                icon: ClipboardCheck,
                href: lguApplications(),
            },
            {
                title: 'LGU Tourism Account',
                text: 'Review who works in each LGU tourism office.',
                icon: UsersRound,
                href: lguMemberships(),
            },
        );
    if (tenancy.canProvisionProvincialOffices)
        links.push({
            title: 'Provincial Tourism Accounts',
            text: 'Invite and manage provincial tourism officers.',
            icon: Landmark,
            href: provincialOffices(),
        });
    if (tenancy.canReviewEnterpriseApplications)
        links.push({
            title: 'Review Tourism Enterprise Applications',
            text: 'Check permits and approve tourism businesses.',
            icon: Store,
            href: enterpriseQueue(),
        });
    if (tenancy.catalogKind)
        links.push({
            title:
                tenancy.catalogKind === 'attraction'
                    ? 'Manage Tourism Spots'
                    : 'Manage Enterprise Listing',
            text: 'Add, edit, and publish what visitors see.',
            icon: MapPinned,
            href: catalogIndex(tenancy.catalogKind),
        });
    if (tenancy.canReviewCatalog)
        links.push({
            title: tenancy.canReviewEnterpriseApplications
                ? 'Review Tourism Catalog Submissions'
                : 'Review Tourism Spot Submissions',
            text: 'Check submitted listings before they go public.',
            icon: FileCheck2,
            href: moderationIndex(),
        });
    return (
        <RegistryPage
            title={
                tenancy.active
                    ? 'Organization Dashboard'
                    : 'Welcome To Discover NIR'
            }
            description="Your current account and approved organization access."
        >
            {tenancy.active ? (
                <Panel
                    title={workspaceTitle(
                        tenancy.active.type,
                        tenancy.active.role,
                    )}
                >
                    <p className="text-sm text-muted-foreground">
                        {tenancy.active.name} ·{' '}
                        {formatUiLabel(tenancy.active.role)}
                    </p>
                    <div className="mt-5 grid gap-3 sm:grid-cols-2">
                        {links.map(({ title, text, icon: Icon, href }) => (
                            <Link
                                key={title}
                                className="group flex items-start gap-3.5 rounded-xl border bg-background p-4 transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                                href={href}
                            >
                                <span
                                    aria-hidden="true"
                                    className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700 transition-colors group-hover:bg-sun-50 group-hover:text-sun-700 dark:bg-brand-900 dark:text-brand-200"
                                >
                                    <Icon className="size-5" />
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="block font-semibold">
                                        {title}
                                    </span>
                                    <span className="mt-0.5 block text-sm text-muted-foreground">
                                        {text}
                                    </span>
                                </span>
                                <ArrowRight
                                    aria-hidden="true"
                                    className="mt-1 size-4 shrink-0 text-highlight transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none"
                                />
                            </Link>
                        ))}
                    </div>
                    {!links.length && (
                        <EmptyState className="mt-4">
                            This membership has no operational module assigned.
                        </EmptyState>
                    )}
                </Panel>
            ) : null}
            {tenancy.active && websiteTraffic && (
                <WebsiteTraffic traffic={websiteTraffic} />
            )}
            {tenancy.active ? null : tenancy.choices.length > 0 ? (
                <Panel title="Account Access">
                    <Link className="text-sm underline" href={workspace()}>
                        Choose An Organization In Settings
                    </Link>
                </Panel>
            ) : (
                <Panel title="Account Access">
                    <p className="text-sm text-muted-foreground">
                        {tenancy.enterprisePortal
                            ? 'Your enterprise workspace becomes available when the assigned LGU approves your registration.'
                            : 'Organization access becomes available after NIR Tourism approval.'}
                    </p>
                    <Link
                        className="mt-3 inline-block text-sm underline"
                        href={
                            tenancy.enterprisePortal
                                ? enterpriseApplications()
                                : applications()
                        }
                    >
                        View Application History
                    </Link>
                </Panel>
            )}
        </RegistryPage>
    );
}
Dashboard.layout = { breadcrumbs: [{ title: 'Dashboard', href: dashboard() }] };
