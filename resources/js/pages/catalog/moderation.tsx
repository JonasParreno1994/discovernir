import { formatUiLabel } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { Panel, Pager, RegistryPage } from '@/components/registry-ui';
import { show } from '@/routes/moderation';
import type { Paginated } from '@/types/tenancy';
type Row = {
    id: number;
    kind: string;
    organization: string;
    revision: { title: string; status: string; version: number };
};
export default function Moderation({ listings }: { listings: Paginated<Row> }) {
    return (
        <RegistryPage
            title="Catalog Moderation"
            description="Review submitted records in your LGU. Publication requires an administrator who did not author or submit the revision."
        >
            <Panel title="Submitted And Published Listings">
                <ul className="divide-y">
                    {listings.data.map((row) => (
                        <li
                            key={row.id}
                            className="flex flex-wrap justify-between gap-3 py-4"
                        >
                            <div>
                                <Link
                                    className="font-medium underline"
                                    href={show(row.id)}
                                >
                                    {row.revision.title}
                                </Link>
                                <p className="text-sm text-muted-foreground">
                                    {row.organization} ·{' '}
                                    {formatUiLabel(row.kind)}
                                </p>
                            </div>
                            <span className="text-sm">
                                {row.revision.status === 'submitted'
                                    ? 'Awaiting Review'
                                    : 'Published'}{' '}
                                · Revision {row.revision.version}
                            </span>
                        </li>
                    ))}
                </ul>
                {!listings.data.length && (
                    <p>No submitted or published listings in your LGU.</p>
                )}
                <Pager data={listings} />
            </Panel>
        </RegistryPage>
    );
}
