import { Link } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import {
    EmptyState,
    Panel,
    Pager,
    RegistryPage,
    TabLink,
    TabNav,
} from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import { formatUiLabel } from '@/lib/utils';
import { index, show } from '@/routes/government/lgu-applications';
import type { LguApplication } from '@/types/lgu-applications';
import type { Paginated } from '@/types/tenancy';

export default function ApplicationQueue({
    applications,
    status,
    statuses,
}: {
    applications: Paginated<LguApplication & { applicant: string }>;
    status: string;
    statuses: string[];
}) {
    return (
        <RegistryPage
            title="LGU Office Applications"
            description="NIR Tourism review queue for your region. Confirm office authority independently before approval."
        >
            <TabNav label="Application Status">
                {statuses.map((item) => (
                    <TabLink
                        key={item}
                        href={index({ query: { status: item } })}
                        current={status === item}
                    >
                        {formatUiLabel(item)}
                    </TabLink>
                ))}
            </TabNav>
            <Panel title={`${formatUiLabel(status)} Applications`}>
                {applications.data.length === 0 && (
                    <EmptyState>
                        No applications in this status within your region.
                    </EmptyState>
                )}
                <div className="divide-y">
                    {applications.data.map((application) => (
                        <article
                            key={application.id}
                            className="flex flex-wrap items-center justify-between gap-3 py-4"
                        >
                            <div className="min-w-0">
                                <p className="font-semibold">
                                    {application.lgu} · {application.province}
                                </p>
                                <p className="text-sm break-words">
                                    {application.applicant} ·{' '}
                                    {application.submission_email}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                    Application #{application.id} · LGU ID{' '}
                                    {application.lgu_code}
                                </p>
                            </div>
                            <Button variant="outline" size="sm" asChild>
                                <Link href={show(application.id)}>
                                    Review Application{' '}
                                    <ArrowRight aria-hidden="true" />
                                </Link>
                            </Button>
                        </article>
                    ))}
                </div>
                <Pager data={applications} />
            </Panel>
        </RegistryPage>
    );
}
