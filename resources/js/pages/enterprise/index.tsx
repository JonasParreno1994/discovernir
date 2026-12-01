import { Link, router, usePage } from '@inertiajs/react';
import {
    Panel,
    Pager,
    RegistryPage,
    SelectField,
} from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import { create, show } from '@/routes/enterprise';
import { queue, show as review } from '@/routes/enterprise-reviews';
import { notice as verifyEmail } from '@/routes/verification';
import type { ApplicationSummary } from '@/types/enterprise';
import { statusLabel } from '@/types/enterprise';
import type { Paginated } from '@/types/tenancy';

export default function EnterpriseIndex({
    applications,
    reviewMode,
    canRegister = false,
    status,
    statuses,
}: {
    applications: Paginated<ApplicationSummary>;
    reviewMode: boolean;
    canRegister?: boolean;
    status?: string | null;
    statuses: string[];
}) {
    const { auth } = usePage().props;

    return (
        <RegistryPage
            title={
                reviewMode
                    ? 'Tourism Enterprise Applications'
                    : 'My Enterprise Applications'
            }
            description={
                reviewMode
                    ? 'Review registrations for establishments in your LGU.'
                    : 'Track your registrations and open an approved enterprise workspace.'
            }
        >
            {!reviewMode && !auth.user.email_verified_at && (
                <Button asChild variant="outline">
                    <Link href={verifyEmail()}>Verify Your Email</Link>
                </Button>
            )}
            <Panel title={reviewMode ? 'LGU Review Queue' : 'Registrations'}>
                {reviewMode ? (
                    <div className="mb-4 max-w-xs">
                        <SelectField
                            id="application-status"
                            label="Status"
                            value={status ?? ''}
                            onChange={(event) =>
                                router.visit(
                                    queue({
                                        query: event.target.value
                                            ? { status: event.target.value }
                                            : {},
                                    }),
                                    { preserveScroll: true },
                                )
                            }
                        >
                            <option value="">All Statuses</option>
                            {statuses.map((value) => (
                                <option key={value} value={value}>
                                    {statusLabel(value)}
                                </option>
                            ))}
                        </SelectField>
                    </div>
                ) : canRegister ? (
                    <Button asChild>
                        <Link href={create()}>Register An Establishment</Link>
                    </Button>
                ) : null}
                <ul className="mt-4 divide-y">
                    {applications.data.map((application) => (
                        <li
                            key={application.reference}
                            className="flex flex-wrap items-start justify-between gap-3 py-4"
                        >
                            <div>
                                <Link
                                    className="font-medium underline underline-offset-4"
                                    href={(reviewMode ? review : show)(
                                        application.reference,
                                    )}
                                >
                                    {application.trade_name}
                                </Link>
                                <p className="text-sm text-muted-foreground">
                                    {application.establishment_type} ·{' '}
                                    {application.lgu}, {application.province}
                                </p>
                                {application.is_example && (
                                    <p className="mt-1 text-sm text-muted-foreground">
                                        Fictional Example
                                    </p>
                                )}
                            </div>
                            <span className="rounded-full border px-3 py-1 text-sm">
                                {statusLabel(application.status)}
                            </span>
                        </li>
                    ))}
                </ul>
                {!applications.data.length && (
                    <p className="py-3 text-sm text-muted-foreground">
                        No applications found.
                    </p>
                )}
                {applications.last_page > 1 && <Pager data={applications} />}
            </Panel>
        </RegistryPage>
    );
}
