import { Link } from '@inertiajs/react';
import { Pager, Panel, RegistryPage } from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import { edit } from '@/routes/display-settings';
import type { Paginated } from '@/types/tenancy';

export default function EnterprisePages({
    enterprises,
}: {
    enterprises: Paginated<{
        id: number;
        name: string;
        lgu: string | null;
        url: string;
    }>;
}) {
    return (
        <RegistryPage title="Enterprise Page Settings">
            <Link href={edit()} className="text-sm underline">
                Back to Display Settings
            </Link>
            <Panel title="Approved Enterprises">
                {enterprises.data.length ? (
                    <ul className="divide-y">
                        {enterprises.data.map((enterprise) => (
                            <li
                                key={enterprise.id}
                                className="flex flex-wrap items-center justify-between gap-3 py-3"
                            >
                                <div>
                                    <p className="font-medium">
                                        {enterprise.name}
                                    </p>
                                    {enterprise.lgu && (
                                        <p className="text-sm text-muted-foreground">
                                            {enterprise.lgu}
                                        </p>
                                    )}
                                </div>
                                <Button variant="outline" asChild>
                                    <Link
                                        href={enterprise.url}
                                        aria-label={`Edit page for ${enterprise.name}`}
                                    >
                                        Edit Page
                                    </Link>
                                </Button>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="text-sm text-muted-foreground">
                        No approved enterprises yet.
                    </p>
                )}
                <Pager data={enterprises} />
            </Panel>
        </RegistryPage>
    );
}
