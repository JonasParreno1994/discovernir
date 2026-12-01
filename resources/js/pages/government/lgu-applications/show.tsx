import { formatUiLabel } from '@/lib/utils';
import { Form, Link } from '@inertiajs/react';
import { ErrorList, Panel, RegistryPage } from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { document, index, review } from '@/routes/government/lgu-applications';
import type { LguApplication } from '@/types/lgu-applications';

type ReviewApplication = LguApplication & {
    applicant: string;
    current_email: string;
    has_verification_id: boolean;
    account_status: string;
    existing_office: {
        name: string;
        active: boolean;
        verification_status: string;
    } | null;
    approval_role: string;
    other_pending_count: number;
};
export default function ApplicationReview({
    application,
}: {
    application: ReviewApplication;
}) {
    return (
        <RegistryPage
            title={`LGU Application #${application.id}`}
            description={`${application.lgu} · ${application.province}`}
        >
            <Link className="text-sm underline" href={index()}>
                Back To Application Queue
            </Link>
            <Panel title="Applicant And Office Authority">
                <dl className="grid gap-2 text-sm break-words">
                    <dt className="font-medium">
                        Authorized Tourism Personnel
                    </dt>
                    <dd>{application.applicant}</dd>
                    <dt className="font-medium">LGU ID (PSGC Code)</dt>
                    <dd>{application.lgu_code}</dd>
                    {application.zip_code && (
                        <>
                            <dt className="font-medium">ZIP Code</dt>
                            <dd>{application.zip_code}</dd>
                        </>
                    )}
                    <dt className="font-medium">Application Email</dt>
                    <dd>{application.submission_email}</dd>
                    <dt className="font-medium">Current Account</dt>
                    <dd>
                        {application.current_email} ·{' '}
                        {formatUiLabel(application.account_status)}
                    </dd>
                    <dt className="font-medium">Verification ID</dt>
                    <dd>
                        {application.has_verification_id ? (
                            <a
                                className="underline"
                                href={document(application.id).url}
                            >
                                Download Verification ID
                            </a>
                        ) : (
                            'No ID was uploaded with this application.'
                        )}
                    </dd>
                    {application.office_phone && (
                        <>
                            <dt className="font-medium">Office Contact</dt>
                            <dd>{application.office_phone}</dd>
                        </>
                    )}
                    {application.statement && (
                        <>
                            <dt className="font-medium">Office Statement</dt>
                            <dd className="whitespace-pre-wrap">
                                {application.statement}
                            </dd>
                        </>
                    )}
                    <dt className="font-medium">Office</dt>
                    <dd>
                        {application.existing_office
                            ? `${application.existing_office.name} · ${application.existing_office.active ? 'Active' : 'Inactive'} · ${formatUiLabel(application.existing_office.verification_status)}`
                            : application.status === 'pending'
                              ? 'No office exists yet. Approval creates one verified LGU office.'
                              : 'No LGU office currently exists.'}
                    </dd>
                </dl>
                {application.independent && (
                    <p className="mt-4 text-sm">
                        This is an independent city. Its geographic province
                        does not receive administrative review authority.
                    </p>
                )}
                {application.status === 'pending' && (
                    <p className="mt-4 text-sm">
                        {application.other_pending_count} other pending
                        applications for this LGU. Approval grants{' '}
                        {formatUiLabel(application.approval_role)}.
                    </p>
                )}
            </Panel>
            {application.status === 'pending' ? (
                <Panel title="NIR Tourism Decision">
                    <p className="mb-4 text-sm text-muted-foreground">
                        Review the submitted ID and confirm the applicant’s
                        authority through official LGU contacts.
                    </p>
                    <Form
                        {...review.form(application.id)}
                        disableWhileProcessing
                        className="space-y-4"
                    >
                        {({ processing, errors }) => (
                            <>
                                <ErrorList errors={errors} />
                                <div className="space-y-2">
                                    <Label htmlFor="reason">
                                        Review Reason / Official Verification
                                        Performed
                                    </Label>
                                    <Textarea
                                        id="reason"
                                        name="reason"
                                        required
                                        minLength={10}
                                        maxLength={2000}
                                        aria-invalid={!!errors.reason}
                                    />
                                </div>
                                <label className="flex items-start gap-2 text-sm">
                                    <input
                                        className="mt-1"
                                        type="checkbox"
                                        name="verification_confirmed"
                                        value="1"
                                    />
                                    <span>
                                        I independently confirmed this person’s
                                        authority to represent this LGU office.
                                    </span>
                                </label>
                                <div className="flex flex-wrap gap-3">
                                    <Button
                                        name="decision"
                                        value="approve"
                                        disabled={processing}
                                    >
                                        Approve Application
                                    </Button>
                                    <Button
                                        name="decision"
                                        value="reject"
                                        variant="outline"
                                        disabled={processing}
                                    >
                                        Reject Application
                                    </Button>
                                </div>
                            </>
                        )}
                    </Form>
                </Panel>
            ) : (
                <Panel
                    title={`Application ${formatUiLabel(application.status)}`}
                >
                    <p className="whitespace-pre-wrap">
                        {application.review_reason}
                    </p>
                    <p className="mt-3 text-sm">
                        Reviewed by {application.reviewer ?? 'NIR Tourism'} on{' '}
                        {application.reviewed_at
                            ? new Date(application.reviewed_at).toLocaleString()
                            : '—'}
                        .
                    </p>
                </Panel>
            )}
        </RegistryPage>
    );
}
