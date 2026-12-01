import { formatUiLabel } from '@/lib/utils';
import { Link, usePage } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import EnterpriseDashboard, {
    type EnterpriseActivity,
} from '@/components/enterprise-dashboard';
import LguDashboard, { type LguOverview } from '@/components/lgu-dashboard';
import ProvincialDashboard, {
    type ProvincialOverview,
} from '@/components/provincial-dashboard';
import { Panel, RegistryPage } from '@/components/registry-ui';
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
}: {
    enterpriseActivity: EnterpriseActivity | null;
    lguOverview: LguOverview | null;
    provincialOverview: ProvincialOverview | null;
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

    const links: { title: string; href: ReturnType<typeof dashboard> }[] = [];
    if (tenancy.canManagePlatform)
        links.push(
            { title: 'Manage Organizations', href: organizations() },
            { title: 'Review Geographic Registry', href: geography() },
        );
    if (tenancy.canManageLguMemberships)
        links.push(
            { title: 'Review LGU Applications', href: lguApplications() },
            { title: 'LGU Tourism Account', href: lguMemberships() },
        );
    if (tenancy.canProvisionProvincialOffices)
        links.push({
            title: 'Provincial Tourism Accounts',
            href: provincialOffices(),
        });
    if (tenancy.canReviewEnterpriseApplications)
        links.push({
            title: 'Review Tourism Enterprise Applications',
            href: enterpriseQueue(),
        });
    if (tenancy.catalogKind)
        links.push({
            title:
                tenancy.catalogKind === 'attraction'
                    ? 'Manage Tourism Spots'
                    : 'Manage Enterprise Listing',
            href: catalogIndex(tenancy.catalogKind),
        });
    if (tenancy.canReviewCatalog)
        links.push({
            title: tenancy.canReviewEnterpriseApplications
                ? 'Review Tourism Catalog Submissions'
                : 'Review Tourism Spot Submissions',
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
                        {links.map((item) => (
                            <Link
                                key={item.title}
                                className="group flex min-h-16 items-center justify-between gap-3 rounded-xl border p-4 font-semibold transition-colors hover:border-primary/50 hover:bg-accent"
                                href={item.href}
                            >
                                {item.title}
                                <ArrowRight
                                    aria-hidden="true"
                                    className="size-4 shrink-0 text-highlight transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none"
                                />
                            </Link>
                        ))}
                    </div>
                    {!links.length && (
                        <p className="mt-4 text-sm text-muted-foreground">
                            This membership has no operational module assigned.
                        </p>
                    )}
                </Panel>
            ) : tenancy.choices.length > 0 ? (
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
