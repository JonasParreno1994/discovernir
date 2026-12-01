import { formatUiLabel } from '@/lib/utils';
import { Link, useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import {
    ErrorList,
    Panel,
    RegistryPage,
    SelectField,
} from '@/components/registry-ui';
import {
    index,
    submit,
    review,
    withdraw,
    destroy,
    feature,
} from '@/routes/catalog';
import { index as moderationIndex } from '@/routes/moderation';
import type { CatalogDetailProps } from '@/types/catalog';
import ListingForm, { TextArea } from './listing-form';
import Photos from './photos';

function Actions({
    listing,
    revision,
    permissions,
    reviewMode,
}: CatalogDetailProps) {
    const token = {
        revision_id: revision.id,
        lock_version: revision.lock_version,
    };
    const submission = useForm({
        ...token,
        publication_consent: false,
        publish_now: permissions.publish,
    });
    const decision = useForm({
        ...token,
        decision: 'approve',
        reason: '',
        verification_confirmed: false,
    });
    const withdrawal = useForm({
        published_revision_id: listing.published_revision_id,
        reason: '',
    });
    const deletion = useForm({ ...token, reason: '' });
    const landing = useForm({ featured: !listing.featured });
    return (
        <div className="space-y-6">
            {permissions.feature && (
                <Panel title="Landing Page Feature">
                    <form
                        className="space-y-3"
                        onSubmit={(event) => {
                            event.preventDefault();
                            landing.put(feature(listing.id).url, {
                                preserveScroll: true,
                            });
                        }}
                    >
                        <p className="text-sm text-muted-foreground">
                            {listing.featured
                                ? 'This is the featured spot for your LGU.'
                                : 'Featuring this spot replaces your LGU’s current selection.'}
                        </p>
                        <ErrorList errors={landing.errors} />
                        <Button variant="outline" disabled={landing.processing}>
                            {listing.featured
                                ? 'Remove From Feature'
                                : 'Feature on Landing Page'}
                        </Button>
                    </form>
                </Panel>
            )}
            {(permissions.publish ||
                (permissions.edit && revision.status === 'draft')) && (
                <Panel
                    title={
                        permissions.publish
                            ? 'Publish Attraction'
                            : 'Submit For Review'
                    }
                >
                    <form
                        className="space-y-4"
                        onSubmit={(e) => {
                            e.preventDefault();
                            submission.post(submit(listing.id).url);
                        }}
                    >
                        <label className="flex items-start gap-2 text-sm">
                            <input
                                type="checkbox"
                                required
                                checked={submission.data.publication_consent}
                                onChange={(e) =>
                                    submission.setData(
                                        'publication_consent',
                                        e.target.checked,
                                    )
                                }
                            />
                            I confirm the listing’s information may be published
                            and our organization has permission to publish its
                            photos.
                        </label>
                        <p className="text-sm text-muted-foreground">
                            {permissions.publish
                                ? 'Publishing makes this saved revision visible in the public catalog.'
                                : 'Submission locks this revision for review by a separate administrator.'}
                        </p>
                        <ErrorList errors={submission.errors} />
                        <Button disabled={submission.processing}>
                            {permissions.publish
                                ? 'Publish Attraction'
                                : 'Submit For LGU Review'}
                        </Button>
                    </form>
                </Panel>
            )}
            {permissions.review && (
                <Panel title="LGU Verification Decision">
                    <form
                        className="space-y-4"
                        onSubmit={(e) => {
                            e.preventDefault();
                            decision.post(review(listing.id).url);
                        }}
                    >
                        <SelectField
                            id="review-decision"
                            label="Decision"
                            value={decision.data.decision}
                            onChange={(e) =>
                                decision.setData('decision', e.target.value)
                            }
                        >
                            <option value="approve">
                                Approve And Publish This Revision
                            </option>
                            <option value="reject">
                                Reject And Request Changes
                            </option>
                        </SelectField>
                        <TextArea
                            id="review-reason"
                            label="Evidence Checked / Reason For Decision"
                            required
                            value={decision.data.reason}
                            onChange={(value) =>
                                decision.setData('reason', value)
                            }
                            error={decision.errors.reason}
                        />
                        <label className="flex items-start gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={decision.data.verification_confirmed}
                                onChange={(e) =>
                                    decision.setData(
                                        'verification_confirmed',
                                        e.target.checked,
                                    )
                                }
                            />
                            I verified the source, location, fees, photo rights
                            and any enterprise registration reference before
                            approval.
                        </label>
                        <ErrorList errors={decision.errors} />
                        <Button disabled={decision.processing}>
                            Record Decision
                        </Button>
                    </form>
                </Panel>
            )}
            {reviewMode &&
                !permissions.review &&
                revision.status === 'submitted' && (
                    <p role="status" className="rounded-lg border p-4">
                        Another LGU administrator must review this revision
                        because you authored or submitted it.
                    </p>
                )}
            {permissions.withdraw && (
                <Panel title="Withdraw Public Listing">
                    <form
                        className="space-y-4"
                        onSubmit={(e) => {
                            e.preventDefault();
                            withdrawal.post(withdraw(listing.id).url);
                        }}
                    >
                        <p className="text-sm">
                            Withdrawal immediately removes public access to the
                            listing and its photos.
                        </p>
                        <TextArea
                            id="withdraw-reason"
                            label="Reason For Withdrawal"
                            required
                            value={withdrawal.data.reason}
                            onChange={(value) =>
                                withdrawal.setData('reason', value)
                            }
                            error={withdrawal.errors.reason}
                        />
                        <ErrorList errors={withdrawal.errors} />
                        <Button
                            variant="outline"
                            disabled={withdrawal.processing}
                        >
                            Withdraw Publication
                        </Button>
                    </form>
                </Panel>
            )}
            {permissions.delete && (
                <div id="delete-listing" className="scroll-mt-6">
                    <Panel title="Archive Listing">
                        <form
                            className="space-y-4"
                            onSubmit={(e) => {
                                e.preventDefault();
                                deletion.delete(destroy(listing.id).url);
                            }}
                        >
                            <p className="text-sm">
                                Archiving removes the listing from the catalog
                                and public access, deletes its photo files, and
                                retains its revision and audit history.
                            </p>
                            <TextArea
                                id="archive-reason"
                                label="Reason For Archiving"
                                required
                                value={deletion.data.reason}
                                onChange={(value) =>
                                    deletion.setData('reason', value)
                                }
                                error={deletion.errors.reason}
                            />
                            <ErrorList errors={deletion.errors} />
                            <Button
                                variant="destructive"
                                disabled={deletion.processing}
                            >
                                Archive Listing And Remove Photos
                            </Button>
                        </form>
                    </Panel>
                </div>
            )}
        </div>
    );
}
export default function ShowListing(props: CatalogDetailProps) {
    const { listing, revision, permissions, history, events, reviewMode } =
        props;
    const data = revision.data;
    const status =
        listing.published_revision_id === revision.id
            ? 'published'
            : revision.status;
    return (
        <RegistryPage
            title={revision.title}
            description={listing.organization.name + ' · ' + listing.lgu.name}
        >
            <Link
                className="text-sm underline"
                href={reviewMode ? moderationIndex() : index(listing.kind)}
            >
                Back To {reviewMode ? 'Moderation' : 'Catalog'}
            </Link>
            <Panel
                title={`Revision ${revision.version} · ${formatUiLabel(status)}`}
            >
                <p className="text-sm">
                    {listing.published_revision_id
                        ? 'A version of this listing is currently public. A draft replaces it once published.'
                        : 'This listing is not currently published.'}
                </p>
                {revision.review_notes && (
                    <p className="mt-3 rounded-lg bg-muted p-3 text-sm">
                        Reviewer: {revision.review_notes}
                    </p>
                )}
            </Panel>
            {permissions.edit ? (
                <div id="edit-listing" className="scroll-mt-6">
                    <Panel
                        title={
                            revision.status === 'draft'
                                ? 'Edit Draft'
                                : 'Prepare A New Draft'
                        }
                    >
                        <ListingForm
                            key={revision.id + ':' + revision.lock_version}
                            kind={listing.kind}
                            listingId={listing.id}
                            categories={props.categories}
                            activityOptions={props.activityOptions}
                            barangays={props.barangays}
                            locationLgu={props.locationLgu}
                            initial={revision}
                        />
                    </Panel>
                </div>
            ) : (
                <Panel title="Submitted / Approved Information">
                    <div className="space-y-4 text-sm">
                        <p className="whitespace-pre-wrap">
                            {data.description}
                        </p>
                        <dl className="grid gap-3 sm:grid-cols-2">
                            {Object.entries({
                                Address: data.address,
                                'Operating status': data.operating_status,
                                'Closure reason': data.closure_reason,
                                Latitude: data.latitude,
                                Longitude: data.longitude,
                                'Location accuracy': data.location_accuracy,
                                Accessibility: data.accessibility,
                                'Contact email': data.contact_email,
                                'Contact phone': data.contact_phone,
                                Website: data.website,
                                'Room count': data.room_count,
                                'Guest capacity': data.guest_capacity,
                                Source: data.source_name,
                                'Source link': data.source_url,
                                'Source date': data.source_date,
                                'Private registration reference':
                                    revision.registration_reference,
                            }).map(([label, value]) => (
                                <div key={label}>
                                    <dt className="font-medium">{label}</dt>
                                    <dd className="break-words whitespace-pre-wrap">
                                        {value || 'Not Provided'}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                        <p>
                            Facilities:{' '}
                            {data.facilities?.join(', ') || 'Not Provided'}
                        </p>
                        <p>
                            Services:{' '}
                            {data.services?.join(', ') || 'Not Provided'}
                        </p>
                        <div>
                            <p className="font-medium">
                                Hours (Philippine time)
                            </p>
                            {data.hours?.length ? (
                                data.hours.map((row) => (
                                    <p key={row.day}>
                                        {
                                            [
                                                'Sunday',
                                                'Monday',
                                                'Tuesday',
                                                'Wednesday',
                                                'Thursday',
                                                'Friday',
                                                'Saturday',
                                            ][row.day]
                                        }
                                        : {row.opens}–{row.closes}
                                    </p>
                                ))
                            ) : (
                                <p>No schedule provided.</p>
                            )}
                        </div>
                        <div>
                            <p className="font-medium">Fees</p>
                            {data.rates?.length ? (
                                data.rates.map((row, i) => (
                                    <p key={i}>
                                        {row.label}: {row.currency} {row.amount}{' '}
                                        · from {row.effective_from}
                                        {row.effective_until
                                            ? ' until ' + row.effective_until
                                            : ''}
                                    </p>
                                ))
                            ) : (
                                <p>No fees provided.</p>
                            )}
                        </div>
                    </div>
                </Panel>
            )}
            <Photos
                key={'photos:' + revision.id + ':' + revision.lock_version}
                listingId={listing.id}
                revision={revision}
                media={props.media}
                kind={listing.kind}
                title={
                    listing.kind === 'attraction'
                        ? 'Photo And Gallery'
                        : 'Photos And Rights'
                }
                editable={permissions.edit && revision.status === 'draft'}
            />
            <Actions
                key={
                    'actions:' +
                    revision.id +
                    ':' +
                    revision.lock_version +
                    ':' +
                    listing.published_revision_id +
                    ':' +
                    listing.featured
                }
                {...props}
            />
            <Panel title="Revision History">
                <ol className="divide-y">
                    {history.map((row) => (
                        <li key={row.id} className="py-3 text-sm">
                            Revision {row.version} · {formatUiLabel(row.status)}
                            {row.review_notes && (
                                <p className="mt-1 text-muted-foreground">
                                    {row.review_notes}
                                </p>
                            )}
                        </li>
                    ))}
                </ol>
            </Panel>
            <Panel title="Activity History">
                <ol className="space-y-2 text-sm">
                    {events.map((row) => (
                        <li key={row.id}>
                            {row.action
                                .replaceAll('catalog.', '')
                                .replaceAll('_', ' ')}{' '}
                            · {row.created_at.replace('T', ' ').slice(0, 19)}{' '}
                            UTC
                        </li>
                    ))}
                </ol>
            </Panel>
        </RegistryPage>
    );
}
