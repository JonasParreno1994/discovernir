import { Link } from '@inertiajs/react';
import {
    ArrowRight,
    ChartColumn,
    ClipboardCheck,
    MapPinned,
} from 'lucide-react';
import { Panel, RegistryPage } from '@/components/registry-ui';
import { formatUiLabel } from '@/lib/utils';
import { aggregate as arrivalReports } from '@/routes/arrival-reports';
import { queue as arrivalReview } from '@/routes/arrivals';
import { index as moderation } from '@/routes/moderation';

export type ProvincialOverview = {
    province: string;
    lgus: {
        id: number;
        name: string;
        classification: string;
        hasVerifiedOffice: boolean;
    }[];
};

const actions = [
    { title: 'Review Tourism Listings', href: moderation(), icon: MapPinned },
    {
        title: 'Review Arrival Submissions',
        href: arrivalReview(),
        icon: ClipboardCheck,
    },
    {
        title: 'View Arrival Reports',
        href: arrivalReports(),
        icon: ChartColumn,
    },
];

export default function ProvincialDashboard({
    overview,
}: {
    overview: ProvincialOverview;
}) {
    const verifiedOfficeCount = overview.lgus.filter(
        (lgu) => lgu.hasVerifiedOffice,
    ).length;

    return (
        <RegistryPage
            title="Provincial Tourism Dashboard"
            description={overview.province}
        >
            <nav
                aria-label="Provincial tourism tasks"
                className="grid gap-3 sm:grid-cols-3"
            >
                {actions.map(({ title, href, icon: Icon }) => (
                    <Link
                        key={title}
                        href={href}
                        className="flex min-h-16 items-center gap-3 rounded-xl border bg-card p-4 text-sm font-semibold transition-colors hover:border-primary/50 hover:bg-accent"
                    >
                        <Icon
                            aria-hidden="true"
                            className="size-5 shrink-0 text-highlight"
                        />
                        {title}
                        <ArrowRight
                            aria-hidden="true"
                            className="ml-auto size-4 shrink-0"
                        />
                    </Link>
                ))}
            </nav>

            <Panel title="LGUs Under Provincial Jurisdiction">
                <p className="mb-4 text-sm text-muted-foreground">
                    {verifiedOfficeCount} of {overview.lgus.length} LGUs have an
                    active, verified tourism office.
                </p>
                {overview.lgus.length > 0 ? (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead>
                                <tr>
                                    <th scope="col" className="p-2">
                                        LGU
                                    </th>
                                    <th scope="col" className="p-2">
                                        Classification
                                    </th>
                                    <th scope="col" className="p-2">
                                        Tourism Office
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {overview.lgus.map((lgu) => (
                                    <tr key={lgu.id} className="border-t">
                                        <th
                                            scope="row"
                                            className="p-2 font-medium"
                                        >
                                            {lgu.name}
                                        </th>
                                        <td className="p-2">
                                            {formatUiLabel(lgu.classification)}
                                        </td>
                                        <td className="p-2">
                                            {lgu.hasVerifiedOffice
                                                ? 'Active and verified'
                                                : 'No active verified office'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <p className="text-sm text-muted-foreground">
                        The geographic registry has no LGUs under this
                        province's jurisdiction.
                    </p>
                )}
            </Panel>
        </RegistryPage>
    );
}
