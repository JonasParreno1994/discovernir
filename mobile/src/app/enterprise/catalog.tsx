import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { EnterpriseCheckbox } from '@/components/enterprise-form-fields';
import { EnterpriseListingForm, type EnterpriseListingOptions, type EnterpriseListingRevision } from '@/components/enterprise-listing-form';
import { EnterpriseListingPhotos, type EnterpriseListingPhoto } from '@/components/enterprise-listing-photos';
import {
    EnterpriseCard, EnterpriseCopy, EnterpriseFeedback, EnterprisePager, EnterpriseScreen, type Page, statusLabel,
} from '@/components/enterprise-ui';
import { TouristInput } from '@/components/tourist-form';
import { Button } from '@/components/ui';
import { enterpriseRequest } from '@/lib/enterprise-api';
import { useEnterpriseSession } from '@/lib/enterprise-session';
import { TouristApiError } from '@/lib/tourist-api';
import { useEnterpriseAction, useEnterpriseResource } from '@/lib/use-enterprise-workspace';

type CatalogProps = { token: string; workspace: number };
type ListingRow = {
    id: number;
    slug: string;
    published_revision_id: number | null;
    latest_revision: { id: number; title: string; version: number; status: string; lock_version: number } | null;
};
type CatalogDetail = EnterpriseListingOptions & {
    listing: Omit<ListingRow, 'latest_revision'> & { lgu?: { name: string } };
    revision: EnterpriseListingRevision;
    permissions: { edit: boolean; delete: boolean; withdraw: boolean };
    media: EnterpriseListingPhoto[];
    history: { id: number; version: number; status: string; created_at: string; review_notes: string | null }[];
    events: { id: number; action: string; created_at: string }[];
};

function formattedDate(value: string) {
    return new Date(value).toLocaleDateString('en-PH', { dateStyle: 'medium', timeZone: 'Asia/Manila' });
}

function ListingInformation({ revision }: { revision: EnterpriseListingRevision }) {
    const { data } = revision;
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const attributes = [
        ['Address', data.address], ['Operating status', data.operating_status ? statusLabel(String(data.operating_status)) : undefined],
        ['Closure reason', data.closure_reason], ['Latitude', revision.latitude], ['Longitude', revision.longitude],
        ['Location accuracy', data.location_accuracy], ['Accessibility', data.accessibility], ['Contact email', data.contact_email],
        ['Contact phone', data.contact_phone], ['Website', data.website], ['Room count', data.room_count],
        ['Guest capacity', data.guest_capacity], ['Source', data.source_name], ['Source link', data.source_url],
        ['Source date', data.source_date], ['Private registration reference', revision.registration_reference],
        ['Facilities', data.facilities?.join(', ')], ['Services', data.services?.join(', ')],
    ];
    return <EnterpriseCard title="Listing Information">
        {data.description ? <EnterpriseCopy>{data.description}</EnterpriseCopy> : null}
        {attributes.filter(([, value]) => value != null && value !== '').map(([label, value]) => (
            <EnterpriseCopy key={label}>{label}: {value}</EnterpriseCopy>
        ))}
        {data.hours?.length ? <EnterpriseCard title="Opening Hours (Philippine Time)">
            {data.hours.map((row) => <EnterpriseCopy key={row.day}>{days[Number(row.day)]}: {row.opens}–{row.closes}</EnterpriseCopy>)}
        </EnterpriseCard> : null}
        {data.rates?.length ? <EnterpriseCard title="Fees and Rates">
            {data.rates.map((row, index) => <EnterpriseCopy key={index}>
                {row.label}: {row.currency} {row.amount} · {row.effective_from}{row.effective_until ? ` to ${row.effective_until}` : ''}
            </EnterpriseCopy>)}
        </EnterpriseCard> : null}
    </EnterpriseCard>;
}

function CatalogList({ token, workspace, onCreate, onSelect }: CatalogProps & { onCreate: () => void; onSelect: (id: number) => void }) {
    const [page, setPage] = useState(1);
    const [input, setInput] = useState('');
    const [search, setSearch] = useState('');
    const path = `/catalog?${new URLSearchParams({ page: String(page), search }).toString()}`;
    const { data, error, loading, refresh } = useEnterpriseResource<{ listings: Page<ListingRow> }>(path, token, workspace);

    function applySearch() {
        const query = input.trim();
        if (page === 1 && query === search) refresh();
        setPage(1);
        setSearch(query);
    }

    return (
        <>
            <EnterpriseCard title="Property Listings">
                <TouristInput label="Search Listings" value={input} onChangeText={setInput} maxLength={100}
                    returnKeyType="search" onSubmitEditing={applySearch} />
                <Button label="Search" variant="secondary" onPress={applySearch} />
                {data && <Button label="Create Listing" onPress={onCreate} />}
            </EnterpriseCard>
            <EnterpriseFeedback error={error} busy={loading} />
            {error && <Button label="Try Again" variant="secondary" onPress={refresh} />}
            {data && data.listings.data.length === 0 && <EnterpriseCopy>No listings found.</EnterpriseCopy>}
            {data?.listings.data.map((row) => (
                <EnterpriseCard key={row.id} title={row.latest_revision?.title ?? 'Property listing'}>
                    <EnterpriseCopy>{row.latest_revision ? `${statusLabel(row.latest_revision.status)} · Revision ${row.latest_revision.version}` : 'No revision'}</EnterpriseCopy>
                    {row.published_revision_id != null && <EnterpriseCopy>Published</EnterpriseCopy>}
                    <Button label="Open Listing" variant="secondary" onPress={() => onSelect(row.id)} />
                </EnterpriseCard>
            ))}
            <EnterprisePager page={data?.listings} onChange={setPage} />
        </>
    );
}

function CatalogCreate({ token, workspace, onCancel, onCreated }: CatalogProps & { onCancel: () => void; onCreated: (id: number) => void }) {
    const { data, error, loading, refresh } = useEnterpriseResource<EnterpriseListingOptions>('/catalog/options', token, workspace);
    const { expireSession } = useEnterpriseSession();
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState<string>();

    async function save(body: Record<string, unknown>) {
        if (saving) return;
        setSaving(true);
        setSaveError(undefined);
        try {
            const result = await enterpriseRequest<{ id: number }>('/catalog', { token, workspace, method: 'POST', body });
            onCreated(result.id);
        } catch (reason) {
            if (reason instanceof TouristApiError && reason.status === 401) void expireSession(token);
            const fields = reason instanceof TouristApiError ? Object.values(reason.errors).flat() : [];
            setSaveError(fields.length ? [...new Set(fields)].join('\n') : reason instanceof Error ? reason.message : 'Could not save the listing.');
        } finally {
            setSaving(false);
        }
    }

    return data ? <EnterpriseListingForm options={data} onSave={(body) => void save(body)} onCancel={onCancel} busy={saving} error={saveError} /> : (
        <>
            <EnterpriseFeedback busy={loading} error={error} />
            {error && <Button label="Try Again" onPress={refresh} />}
            <Button label="Back to Listings" variant="secondary" onPress={onCancel} />
        </>
    );
}

function CatalogListing({ id, token, workspace, onBack }: CatalogProps & { id: number; onBack: () => void }) {
    const path = `/catalog/${id}`;
    const { data, error, loading, refresh } = useEnterpriseResource<CatalogDetail>(path, token, workspace);
    const action = useEnterpriseAction(token, workspace);
    const [mode, setMode] = useState<'view' | 'edit' | 'photos'>('view');
    const [consent, setConsent] = useState(false);
    const [decision, setDecision] = useState<'withdraw' | 'archive'>();
    const [reason, setReason] = useState('');

    if (!data) return <>
        <EnterpriseFeedback busy={loading} error={error || action.error} success={action.success} />
        {error && <Button label="Try Again" onPress={refresh} />}
        <Button label="Back to Listings" variant="secondary" onPress={onBack} />
    </>;

    const { listing, revision, permissions } = data;
    const revisionToken = { revision_id: revision.id, lock_version: revision.lock_version };
    const canSubmit = permissions.edit && revision.status === 'draft';
    const displayedStatus = listing.published_revision_id === revision.id ? 'Published' : statusLabel(revision.status);

    async function save(body: Record<string, unknown>) {
        if (await action.run(path, { method: 'PATCH', body }, 'Draft saved.')) {
            setMode('view');
            refresh();
        }
    }

    async function submit() {
        if (await action.run(`${path}/submit`, {
            method: 'POST', body: { ...revisionToken, publication_consent: true },
        }, 'Listing submitted for LGU review.')) {
            setConsent(false);
            refresh();
        }
    }

    function chooseDecision(next?: typeof decision) {
        setDecision(next);
        setReason('');
    }

    async function completeDecision() {
        if (decision === 'withdraw' && listing.published_revision_id != null) {
            if (await action.run(`${path}/withdraw`, {
                method: 'POST', body: { published_revision_id: listing.published_revision_id, reason: reason.trim() },
            }, 'Listing withdrawn.')) {
                chooseDecision();
                refresh();
            }
        } else if (decision === 'archive' && await action.run(path, {
            method: 'DELETE', body: { ...revisionToken, reason: reason.trim() },
        }, 'Listing archived.')) {
            onBack();
        }
    }

    if (mode === 'edit' && permissions.edit) return <EnterpriseListingForm options={data} initial={revision}
        busy={action.pending} error={action.error} onSave={(body) => void save(body)} onCancel={() => setMode('view')} />;

    if (mode === 'photos') return <>
        <EnterpriseListingPhotos token={token} workspace={workspace} path={path} media={data.media}
            revision={revision} editable={canSubmit} onChange={refresh} />
        <Button label="Back to Listing" variant="secondary" onPress={() => setMode('view')} />
    </>;

    return (
        <>
            <EnterpriseCard title={revision.title}>
                <EnterpriseCopy>{displayedStatus} · Revision {revision.version}</EnterpriseCopy>
                {listing.lgu && <EnterpriseCopy>{listing.lgu.name}</EnterpriseCopy>}
                {listing.published_revision_id != null && <Button label="View Public Listing" variant="secondary" onPress={() => router.push({
                    pathname: '/listing/[kind]/[slug]', params: { kind: 'enterprise', slug: listing.slug },
                })} />}
                {permissions.edit && <Button label={canSubmit ? 'Edit Draft' : 'Prepare a New Draft'} disabled={action.pending} onPress={() => setMode('edit')} />}
                <Button label={canSubmit ? 'Manage Listing Photos' : 'View Listing Photos'} variant="secondary"
                    disabled={action.pending} onPress={() => setMode('photos')} />
            </EnterpriseCard>
            <ListingInformation revision={revision} />
            {canSubmit && <EnterpriseCard title="Submit for LGU Review">
                <EnterpriseCheckbox label="I consent to publishing this listing and its photos after approval." checked={consent}
                    disabled={action.pending} onChange={setConsent} />
                <Button label="Submit for Review" disabled={!consent || action.pending} onPress={() => void submit()} />
            </EnterpriseCard>}
            {(permissions.withdraw || permissions.delete) && <EnterpriseCard title="Publication Controls">
                {decision ? <>
                    <EnterpriseCopy>{decision === 'withdraw'
                        ? 'Withdrawal immediately removes public access to this listing and its photos.'
                        : 'Archiving removes public and workspace access and deletes the listing’s photo files.'}</EnterpriseCopy>
                    <TouristInput label={decision === 'withdraw' ? 'Reason for Withdrawal' : 'Reason for Archiving'} value={reason}
                        editable={!action.pending} maxLength={2000} multiline onChangeText={setReason} />
                    <Button label={decision === 'withdraw' ? 'Confirm Withdrawal' : 'Confirm Archive'} disabled={reason.trim().length < 10 || action.pending}
                        onPress={() => void completeDecision()} />
                    <Button label="Cancel" variant="secondary" disabled={action.pending} onPress={() => chooseDecision()} />
                </> : <>
                    {permissions.withdraw && <Button label="Withdraw Publication" variant="secondary" disabled={action.pending} onPress={() => chooseDecision('withdraw')} />}
                    {permissions.delete && <Button label="Archive Listing" variant="secondary" disabled={action.pending} onPress={() => chooseDecision('archive')} />}
                </>}
            </EnterpriseCard>}
            <EnterpriseCard title="Revision History">
                {data.history.map((item) => (
                    <EnterpriseCard key={item.id} title={`Revision ${item.version} · ${statusLabel(item.status)}`}>
                        <EnterpriseCopy>{formattedDate(item.created_at)}</EnterpriseCopy>
                        {item.review_notes && <EnterpriseCopy>{item.review_notes}</EnterpriseCopy>}
                    </EnterpriseCard>
                ))}
            </EnterpriseCard>
            {data.events.length > 0 && <EnterpriseCard title="Activity">
                {data.events.map((event) => <EnterpriseCopy key={event.id}>{statusLabel(event.action.replace(/^catalog\./, ''))} · {formattedDate(event.created_at)}</EnterpriseCopy>)}
            </EnterpriseCard>}
            <EnterpriseFeedback busy={action.pending} error={action.error} success={action.success} />
            <Button label="Refresh Listing" variant="secondary" disabled={action.pending} onPress={refresh} />
            <Button label="Back to Listings" variant="secondary" disabled={action.pending} onPress={onBack} />
        </>
    );
}

function CatalogWorkspace({ token, workspace }: CatalogProps) {
    const [view, setView] = useState<'list' | 'create' | number>('list');
    const onBack = () => setView('list');
    return <EnterpriseScreen>
        {view === 'list' ? <CatalogList token={token} workspace={workspace} onCreate={() => setView('create')} onSelect={setView} />
            : view === 'create' ? <CatalogCreate token={token} workspace={workspace} onCancel={onBack} onCreated={setView} />
                : <CatalogListing key={view} id={view} token={token} workspace={workspace} onBack={onBack} />}
    </EnterpriseScreen>;
}

export default function EnterpriseCatalogScreen() {
    const { token, loading } = useEnterpriseSession();
    const { organization } = useLocalSearchParams<{ organization?: string }>();
    const workspace = Number(organization);
    if (loading) return <EnterpriseScreen><EnterpriseFeedback busy /></EnterpriseScreen>;
    if (!token) return <Redirect href="/enterprise/login" />;
    if (!Number.isSafeInteger(workspace) || workspace < 1) return <Redirect href="/enterprise" />;
    return <CatalogWorkspace key={workspace} token={token} workspace={workspace} />;
}
