import { formatUiLabel } from '@/lib/utils';
import {
    Pager,
    Panel,
    RegistryPage,
    StatusBadge,
} from '@/components/registry-ui';
import type { LguApplication } from '@/types/lgu-applications';
import type { Paginated } from '@/types/tenancy';

export default function Applications({
    applications,
}: {
    applications: Paginated<LguApplication>;
}) {
    return (
        <RegistryPage
            title="My LGU Applications"
            description="Application decisions from NIR Tourism."
        >
            <Panel title="Application History">
                {applications.data.length === 0 && (
                    <p>You have no LGU applications.</p>
                )}
                <div className="divide-y">
                    {applications.data.map((application) => (
                        <article
                            key={application.id}
                            className="space-y-2 py-4"
                        >
                            <h2 className="font-medium">
                                {application.lgu} · {application.province}
                            </h2>
                            <StatusBadge status={application.status}>
                                {formatUiLabel(application.status)}
                            </StatusBadge>
                            <p className="text-sm text-muted-foreground">
                                Submitted{' '}
                                {new Date(
                                    application.submitted_at,
                                ).toLocaleDateString()}
                            </p>
                            {application.review_reason && (
                                <p className="text-sm whitespace-pre-wrap">
                                    {application.review_reason}
                                </p>
                            )}
                        </article>
                    ))}
                </div>
                <Pager data={applications} />
            </Panel>
        </RegistryPage>
    );
}
