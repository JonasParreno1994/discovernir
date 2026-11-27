import { Link } from '@inertiajs/react';
import { Panel, Pager, RegistryPage } from '@/components/registry-ui';
import { index as members } from '@/routes/members';
import type { Paginated } from '@/types/tenancy';

type Office = {
    id: number;
    name: string;
    lgu: string;
    province: string;
    pending_memberships_count: number;
};

export default function LguMemberships({
    offices,
}: {
    offices: Paginated<Office>;
}) {
    return (
        <RegistryPage
            title="LGU Tourism Account"
            description="Review assignments to verified LGU offices within your regional scope."
        >
            <Panel title="LGU offices">
                <div className="divide-y">
                    {offices.data.map((office) => (
                        <div
                            key={office.id}
                            className="flex flex-wrap items-center justify-between gap-3 py-4"
                        >
                            <div>
                                <p className="font-medium">{office.name}</p>
                                <p className="text-sm text-muted-foreground">
                                    {office.lgu} · {office.province}
                                </p>
                                <p className="text-sm">
                                    {office.pending_memberships_count} pending
                                    memberships
                                </p>
                            </div>
                            <Link
                                className="text-sm underline"
                                href={members(office.id)}
                            >
                                Review memberships
                            </Link>
                        </div>
                    ))}
                </div>
                {offices.data.length === 0 && (
                    <p>No verified LGU offices in your regional scope.</p>
                )}
                <Pager data={offices} />
            </Panel>
        </RegistryPage>
    );
}
