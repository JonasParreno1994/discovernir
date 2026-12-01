import { Link } from '@inertiajs/react';
import { Panel, Pager, RegistryPage } from '@/components/registry-ui';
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
            <nav
                aria-label="Application Status"
                className="flex flex-wrap gap-4"
            >
                {statuses.map((item) => (
                    <Link
                        key={item}
                        href={index({ query: { status: item } })}
                        className="underline"
                        aria-current={status === item ? 'page' : undefined}
                    >
                        {formatUiLabel(item)}
                    </Link>
                ))}
            </nav>
            <Panel title={`${formatUiLabel(status)} Applications`}>
                {applications.data.length === 0 && (
                    <p>No applications in this status within your region.</p>
                )}
                <div className="divide-y">
                    {applications.data.map((application) => (
                        <article
                            key={application.id}
                            className="flex flex-wrap items-center justify-between gap-3 py-4"
                        >
                            <div>
                                <p className="font-medium">
                                    {application.lgu} · {application.province}
                                </p>
                                <p>
                                    {application.applicant} ·{' '}
                                    {application.submission_email}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                    Application #{application.id} · LGU ID{' '}
                                    {application.lgu_code}
                                </p>
                            </div>
                            <Link
                                className="underline"
                                href={show(application.id)}
                            >
                                Review Application
                            </Link>
                        </article>
                    ))}
                </div>
                <Pager data={applications} />
            </Panel>
        </RegistryPage>
    );
}
