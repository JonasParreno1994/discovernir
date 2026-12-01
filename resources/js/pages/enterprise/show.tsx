import { Link, useForm } from '@inertiajs/react';
import {
    ErrorList,
    Panel,
    RegistryPage,
    SelectField,
} from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import {
    document as applicantDocument,
    edit,
    index,
    workspace,
} from '@/routes/enterprise';
import {
    decide,
    document as reviewDocument,
    queue,
    show,
} from '@/routes/enterprise-reviews';
import type { Application, ApplicationSummary } from '@/types/enterprise';
import { statusLabel } from '@/types/enterprise';

const actionLabels: Record<string, string> = {
    submitted: 'Submitted',
    resubmitted: 'Resubmitted',
    request_corrections: 'Request Corrections',
    verify: 'Verify',
    approve: 'Approve Registration',
    reject: 'Reject Application',
    suspend: 'Suspend Registration',
    reinstate: 'Reinstate Registration',
    cancel: 'Cancel Registration',
};

type History = {
    id: number;
    action: string;
    actor: string | null;
    reason: string | null;
    checks: string[];
    date: string;
};
type DirectoryMatch = {
    id: number;
    title: string | null;
    address: string | null;
};

function Details({ values }: { values: [string, string | null][] }) {
    return (
        <dl className="grid gap-x-6 gap-y-3 break-words sm:grid-cols-2">
            {values
                .filter(([, value]) => value)
                .map(([label, value]) => (
                    <div key={label}>
                        <dt className="text-sm text-muted-foreground">
                            {label}
                        </dt>
                        <dd>{value}</dd>
                    </div>
                ))}
        </dl>
    );
}

function ReviewForm({
    application,
    decisions,
    directoryMatches,
}: {
    application: Application;
    decisions: string[];
    directoryMatches: DirectoryMatch[];
}) {
    const form = useForm({
        version: application.version,
        decision: '',
        reason: '',
        location_checked: false,
        permit_checked: false,
        representative_checked: false,
        directory_listing_id: '',
        directory_checked: false,
    });
    const { data, setData, errors } = form;
    return (
        <Panel title="Record LGU Decision">
            <form
                className="space-y-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.post(decide(application.reference).url);
                }}
            >
                <SelectField
                    id="decision"
                    label="Decision"
                    required
                    value={data.decision}
                    error={errors.decision}
                    onChange={(event) =>
                        setData({
                            ...data,
                            decision: event.target.value,
                            directory_listing_id: '',
                            directory_checked: false,
                            location_checked: false,
                            permit_checked: false,
                            representative_checked: false,
                        })
                    }
                >
                    <option value="">Choose A Decision</option>
                    {decisions.map((decision) => (
                        <option value={decision} key={decision}>
                            {actionLabels[decision]}
                        </option>
                    ))}
                </SelectField>
                {data.decision === 'verify' && (
                    <fieldset className="space-y-2">
                        <legend className="mb-2 text-sm font-medium">
                            Confirm Each Check
                        </legend>
                        {(
                            [
                                [
                                    'location_checked',
                                    'The establishment is located in this LGU.',
                                ],
                                [
                                    'permit_checked',
                                    'The business permit is current and matches this establishment.',
                                ],
                                [
                                    'representative_checked',
                                    'I confirmed the representative’s authority and contact details with the establishment.',
                                ],
                            ] as const
                        ).map(([key, label]) => (
                            <label
                                key={key}
                                className="flex items-start gap-2 text-sm"
                            >
                                <input
                                    className="mt-1"
                                    type="checkbox"
                                    required
                                    checked={data[key]}
                                    onChange={(event) =>
                                        setData(key, event.target.checked)
                                    }
                                />
                                {label}
                            </label>
                        ))}
                    </fieldset>
                )}
                {data.decision === 'approve' && directoryMatches.length > 0 && (
                    <>
                        <SelectField
                            id="directory_listing_id"
                            label="Link Confirmed LGU Directory Record"
                            value={data.directory_listing_id}
                            error={errors.directory_listing_id}
                            onChange={(event) =>
                                setData(
                                    'directory_listing_id',
                                    event.target.value,
                                )
                            }
                        >
                            <option value="">No Link</option>
                            {directoryMatches.map((match) => (
                                <option key={match.id} value={match.id}>
                                    {match.title}
                                    {match.address ? ' · ' + match.address : ''}
                                </option>
                            ))}
                        </SelectField>
                        {!data.directory_listing_id && (
                            <label className="flex items-start gap-2 text-sm">
                                <input
                                    className="mt-1"
                                    type="checkbox"
                                    required
                                    checked={data.directory_checked}
                                    onChange={(event) =>
                                        setData(
                                            'directory_checked',
                                            event.target.checked,
                                        )
                                    }
                                />
                                I checked the matching directory records and
                                confirmed this is a different establishment.
                            </label>
                        )}
                    </>
                )}
                {data.decision === 'suspend' && (
                    <p className="text-sm text-muted-foreground">
                        This disables the enterprise workspace and hides its
                        public listings until reinstated.
                    </p>
                )}
                {data.decision === 'cancel' && (
                    <p className="text-sm text-muted-foreground">
                        This closes the registration and preserves its decision
                        history.
                    </p>
                )}
                <div className="space-y-2">
                    <label
                        className="text-sm font-medium"
                        htmlFor="decision-reason"
                    >
                        Reason Shared With The Applicant
                    </label>
                    <textarea
                        className="block min-h-24 w-full rounded-md border bg-background p-3 text-sm"
                        id="decision-reason"
                        required
                        minLength={5}
                        maxLength={2000}
                        value={data.reason}
                        onChange={(event) =>
                            setData('reason', event.target.value)
                        }
                    />
                </div>
                <ErrorList errors={errors} />
                <Button
                    type="submit"
                    disabled={form.processing || !data.decision}
                    variant={
                        data.decision === 'cancel' ? 'destructive' : 'default'
                    }
                >
                    Record Decision
                </Button>
            </form>
        </Panel>
    );
}

export default function EnterpriseShow({
    application,
    reviewMode,
    history,
    decisions,
    directoryMatches,
    applicationMatches,
    canOpenWorkspace,
}: {
    application: Application;
    reviewMode: boolean;
    history: History[];
    decisions: string[];
    directoryMatches: DirectoryMatch[];
    applicationMatches: ApplicationSummary[];
    canOpenWorkspace: boolean;
}) {
    const documentRoute = reviewMode ? reviewDocument : applicantDocument;
    return (
        <RegistryPage
            title={application.trade_name}
            description={application.lgu + ', ' + application.province}
        >
            <div className="flex flex-wrap items-center gap-3">
                <Button variant="outline" asChild>
                    <Link href={reviewMode ? queue() : index()}>
                        {reviewMode ? 'Back To LGU Queue' : 'My Applications'}
                    </Link>
                </Button>
                {!reviewMode &&
                    application.status === 'corrections_requested' && (
                        <Button asChild>
                            <Link href={edit(application.reference)}>
                                Edit And Resubmit
                            </Link>
                        </Button>
                    )}
                {canOpenWorkspace && (
                    <Button asChild>
                        <Link
                            href={workspace(application.reference)}
                            as="button"
                        >
                            Open Enterprise Workspace
                        </Link>
                    </Button>
                )}
            </div>
            <Panel title={statusLabel(application.status)}>
                <Details
                    values={[
                        ['Reference', application.reference],
                        ['Registered business name', application.legal_name],
                        ['Category', application.category],
                        ['Establishment type', application.establishment_type],
                        ['Barangay', application.barangay],
                        ['Address', application.address],
                        ['Business email', application.business_email],
                        ['Business phone', application.business_phone],
                    ]}
                />
                {application.latitude && application.longitude && (
                    <a
                        className="mt-4 inline-block text-sm underline underline-offset-4"
                        href={`https://www.openstreetmap.org/?mlat=${application.latitude}&mlon=${application.longitude}#map=17/${application.latitude}/${application.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                    >
                        View Establishment Pin On OpenStreetMap
                    </a>
                )}
                {application.is_example && (
                    <p className="mt-4 rounded-md border p-3 text-sm">
                        Fictional example for testing the Hinoba-an workflow.
                    </p>
                )}
                {application.has_directory_link && (
                    <p className="mt-4 text-sm text-muted-foreground">
                        Linked to an existing listing maintained by the LGU.
                    </p>
                )}
            </Panel>
            <Panel title="Representative And Verification Documents">
                <Details
                    values={[
                        ['Representative', application.representative_name],
                        ['Position', application.representative_position],
                        ['Contact number', application.representative_phone],
                        ['Email at submission', application.submission_email],
                        ['Business permit number', application.permit_number],
                        [
                            'Issuing LGU',
                            application.permit_number ? application.lgu : null,
                        ],
                        ['Permit expiry', application.permit_expires_on],
                        [
                            'DOT accreditation number',
                            application.accreditation_number,
                        ],
                        [
                            'Accreditation expiry',
                            application.accreditation_expires_on,
                        ],
                    ]}
                />
                <div className="mt-4 flex flex-wrap gap-3">
                    {application.has_permit && (
                        <Button asChild variant="outline">
                            <a
                                href={
                                    documentRoute([
                                        application.reference,
                                        'permit',
                                    ]).url
                                }
                            >
                                Download Permit Copy
                            </a>
                        </Button>
                    )}
                    {application.has_authorization && (
                        <Button asChild variant="outline">
                            <a
                                href={
                                    documentRoute([
                                        application.reference,
                                        'authorization',
                                    ]).url
                                }
                            >
                                Download Proof Of Authorization
                            </a>
                        </Button>
                    )}
                    {!application.has_permit && (
                        <p className="text-sm text-muted-foreground">
                            No permit copy has been provided.
                        </p>
                    )}
                </div>
            </Panel>
            {applicationMatches.length > 0 && (
                <Panel title="Potential Duplicate Applications">
                    <ul className="space-y-2">
                        {applicationMatches.map((match) => (
                            <li key={match.reference}>
                                <Link
                                    className="underline underline-offset-4"
                                    href={show(match.reference)}
                                >
                                    {match.trade_name}
                                </Link>{' '}
                                · {statusLabel(match.status)}
                            </li>
                        ))}
                    </ul>
                </Panel>
            )}
            {decisions.length > 0 && (
                <ReviewForm
                    key={application.version}
                    application={application}
                    decisions={decisions}
                    directoryMatches={directoryMatches}
                />
            )}
            <Panel title="Application History">
                <ol className="divide-y">
                    {history.map((entry) => (
                        <li
                            className="space-y-1 py-3 first:pt-0"
                            key={entry.id}
                        >
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                                <span className="font-medium">
                                    {actionLabels[entry.action] ?? entry.action}
                                </span>
                                <time
                                    dateTime={entry.date}
                                    className="text-sm text-muted-foreground"
                                >
                                    {new Date(entry.date).toLocaleDateString(
                                        'en-PH',
                                        {
                                            dateStyle: 'medium',
                                            timeZone: 'Asia/Manila',
                                        },
                                    )}
                                </time>
                            </div>
                            {entry.actor && (
                                <p className="text-sm text-muted-foreground">
                                    {entry.actor}
                                </p>
                            )}
                            {entry.reason && (
                                <p className="text-sm whitespace-pre-wrap">
                                    {entry.reason}
                                </p>
                            )}
                            {entry.checks.length > 0 && (
                                <p className="text-sm text-muted-foreground">
                                    Confirmed Checks: {entry.checks.join(', ')}
                                </p>
                            )}
                        </li>
                    ))}
                </ol>
            </Panel>
        </RegistryPage>
    );
}
