import { RegistryPage, Panel } from '@/components/registry-ui';
import { ArrivalNav, ReportFilters, ReportDescription } from './partials';
import type { AggregateGroup } from '@/types/arrivals';
export default function AuthorizedAggregates({
    filters,
    groups,
    authorized_offices,
    truncated,
    caveat,
}: {
    filters: { start: string; end: string };
    groups: AggregateGroup[];
    authorized_offices: number;
    truncated: boolean;
    caveat: string;
}) {
    return (
        <RegistryPage
            title="Authorized arrival aggregates"
            description={caveat}
        >
            <ArrivalNav />
            <ReportFilters filters={filters} aggregate />
            <p className="text-sm">
                {authorized_offices} LGU offices are currently authorized.
                Counts cover only the LGUs shown in each compatible group.
            </p>
            {truncated && (
                <p role="alert" className="text-destructive">
                    Narrow the dates: more than 2,000 approved observations
                    match. Totals are withheld.
                </p>
            )}
            {groups.length === 0 && (
                <Panel title="No approved data in this scope">
                    <p>
                        Reports require approved observations within your
                        assigned government scope or a current LGU reporting
                        grant. Reporting-only analyst accounts need an explicit
                        grant.
                    </p>
                </Panel>
            )}
            {groups.map((g, i) => (
                <Panel
                    key={i}
                    title={g.metric + ' · ' + g.start + ' – ' + g.end}
                >
                    <ReportDescription group={g} />
                    <p className="mb-3 text-sm">
                        {g.included_lgus} LGUs included. Other periods,
                        definitions and collection protocols appear separately.
                    </p>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead>
                                <tr>
                                    <th className="p-2">LGU</th>
                                    <th className="p-2">Reported count</th>
                                    <th className="p-2">Quality flags</th>
                                </tr>
                            </thead>
                            <tbody>
                                {g.lgus.map((l, j) => (
                                    <tr key={j} className="border-t">
                                        <td className="p-2">{l.name}</td>
                                        <td className="p-2">
                                            {l.value.toLocaleString()} {g.unit}
                                        </td>
                                        <td className="p-2">
                                            {l.quality_flags.join(', ') ||
                                                'None'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Panel>
            ))}
        </RegistryPage>
    );
}
