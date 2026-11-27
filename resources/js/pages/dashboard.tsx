import { Link, usePage } from '@inertiajs/react';
import { Panel, RegistryPage } from '@/components/registry-ui';
import { dashboard } from '@/routes';
import { index as workspace } from '@/routes/workspace';
import { index as applications } from '@/routes/lgu-applications';
import { index as catalogIndex } from '@/routes/catalog';
import { index as moderationIndex } from '@/routes/moderation';
import { index as lguApplications } from '@/routes/government/lgu-applications';
import { index as lguMemberships } from '@/routes/government/lgu-memberships';
import { index as organizations } from '@/routes/admin/organizations';
import { index as geography } from '@/routes/admin/geography';

function workspaceTitle(type: string, role: string) {
    if (type === 'region')
        return role === 'regional_admin'
            ? 'NIR Tourism dashboard'
            : 'Regional reporting dashboard';
    if (type === 'province')
        return role === 'provincial_admin'
            ? 'Provincial Tourism dashboard'
            : 'Provincial reporting dashboard';
    if (type === 'lgu') return 'LGU Tourism dashboard';
    if (type === 'enterprise') return 'Tourism enterprise dashboard';
    if (type === 'platform') return 'Platform administration dashboard';
    return 'Organization dashboard';
}

export default function Dashboard() {
    const { tenancy } = usePage().props;
    const links: { title: string; href: ReturnType<typeof dashboard> }[] = [];
    if (tenancy.canManagePlatform)
        links.push(
            { title: 'Manage organizations', href: organizations() },
            { title: 'Review geographic registry', href: geography() },
        );
    if (tenancy.canManageLguMemberships)
        links.push(
            { title: 'Review LGU applications', href: lguApplications() },
            { title: 'LGU Tourism Account', href: lguMemberships() },
        );
    if (tenancy.catalogKind)
        links.push({
            title:
                tenancy.catalogKind === 'attraction'
                    ? 'Manage tourism spots'
                    : 'Manage enterprise listing',
            href: catalogIndex(tenancy.catalogKind),
        });
    if (tenancy.canReviewCatalog)
        links.push({
            title: 'Review tourism spot submissions',
            href: moderationIndex(),
        });
    return (
        <RegistryPage
            title={
                tenancy.active
                    ? 'Organization dashboard'
                    : 'Welcome to Discover NIR'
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
                    <p className="mb-3">
                        {tenancy.active.name} ·{' '}
                        {tenancy.active.role.replaceAll('_', ' ')}
                    </p>
                    <div className="mt-5 grid gap-3 sm:grid-cols-2">
                        {links.map((item) => (
                            <Link
                                key={item.title}
                                className="rounded-lg border p-3 text-sm font-medium hover:bg-muted"
                                href={item.href}
                            >
                                {item.title}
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
                <Panel title="Account access">
                    <Link className="text-sm underline" href={workspace()}>
                        Choose an organization in Settings
                    </Link>
                </Panel>
            ) : (
                <Panel title="Account access">
                    <p className="text-sm text-muted-foreground">
                        Organization access becomes available after NIR Tourism
                        approval.
                    </p>
                    <Link
                        className="mt-3 inline-block text-sm underline"
                        href={applications()}
                    >
                        View application history
                    </Link>
                </Panel>
            )}
        </RegistryPage>
    );
}
Dashboard.layout = { breadcrumbs: [{ title: 'Dashboard', href: dashboard() }] };
