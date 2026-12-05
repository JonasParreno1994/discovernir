import type { DocumentPickerAsset } from 'expo-document-picker';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { appendEnterpriseImage, chooseEnterpriseImage, PrivateEnterpriseImage } from '@/components/enterprise-media';
import { EnterpriseCard, EnterpriseCopy, EnterpriseFeedback, EnterprisePager, type Page, statusLabel } from '@/components/enterprise-ui';
import { TouristChoice, TouristInput } from '@/components/tourist-form';
import { Button } from '@/components/ui';
import { useEnterpriseAction, useEnterpriseResource } from '@/lib/use-enterprise-workspace';

type OfferKind = 'nightly' | 'day_use';
type Offer = {
    id: number; name: string; kind: OfferKind; description: string | null;
    bed_setup: string | null; area_sqm: string | number | null; amenities: string | null;
    price: number | string; capacity: number; units: number; is_active: boolean;
    photos: { id: number; url: string }[];
};

export type EnterpriseService = { name: string; description: string | null; price: number | string | null };
type ReservationStatus = 'pending' | 'confirmed' | 'declined' | 'cancelled';
type Reservation = {
    reference: string; guest: string | null; offer_name: string; offer_kind: OfferKind;
    starts_on: string; ends_on: string; units: number; guests: number; total: string | number; status: ReservationStatus;
};

type OfferData = {
    offers: Page<Offer>; photoLimit: number; services: EnterpriseService[]; serviceVersion: number;
    reservations: Page<Reservation>; pendingReservations: number;
};

type PanelProps = { token: string; workspace: number };
const pesos = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });

function OfferEditor({ offer, token, workspace, photoLimit, onClose, onSaved }: PanelProps & {
    offer?: Offer; photoLimit: number; onClose: () => void; onSaved: () => void;
}) {
    const [draft, setDraft] = useState({
        name: offer?.name ?? '', kind: offer?.kind ?? 'nightly', description: offer?.description ?? '',
        bed_setup: offer?.bed_setup ?? '', area_sqm: String(offer?.area_sqm ?? ''), amenities: offer?.amenities ?? '',
        price: String(offer?.price ?? ''), capacity: String(offer?.capacity ?? '1'), units: String(offer?.units ?? '1'),
    });
    const [active, setActive] = useState(offer?.is_active ?? true);
    const [photos, setPhotos] = useState<DocumentPickerAsset[]>([]);
    const [removed, setRemoved] = useState<number[]>([]);
    const [picking, setPicking] = useState(false);
    const [photoError, setPhotoError] = useState<string>();
    const action = useEnterpriseAction(token, workspace);

    async function pick() {
        setPicking(true);
        setPhotoError(undefined);
        try {
            const photo = await chooseEnterpriseImage(1024 * 1024);
            if (photo) setPhotos((current) => [...current, photo]);
        } catch (reason) {
            setPhotoError(reason instanceof Error ? reason.message : 'Could not choose the photo.');
        } finally {
            setPicking(false);
        }
    }

    async function save() {
        const form = new FormData();
        if (offer) form.append('_method', 'PATCH');
        for (const [key, value] of Object.entries(draft)) form.append(key, value);
        form.append('is_active', active ? '1' : '0');
        photos.forEach((photo, index) => appendEnterpriseImage(form, `photos[${index}]`, photo));
        removed.forEach((id, index) => form.append(`remove_photos[${index}]`, String(id)));

        if (await action.run(offer ? `/offers/${offer.id}` : '/offers', { method: 'POST', body: form }, 'Offer saved.')) onSaved();
    }

    function field(name: Exclude<keyof typeof draft, 'kind'>, label: string, numeric = false, multiline = false) {
        return <TouristInput label={label} value={draft[name]} keyboardType={numeric ? (name === 'price' ? 'decimal-pad' : 'number-pad') : 'default'}
            multiline={multiline} onChangeText={(value) => setDraft((current) => ({ ...current, [name]: value }))} editable={!action.pending} />;
    }

    const photoCount = (offer?.photos.length ?? 0) + photos.length - removed.length;
    return (
        <EnterpriseCard title={offer ? 'Edit offer' : 'Add an offer'}>
            {field('name', 'Offer name')}
            <TouristChoice<OfferKind> label="Reservation type" value={draft.kind} options={[
                { label: 'Overnight', value: 'nightly' }, { label: 'Day use', value: 'day_use' },
            ]} onChange={(kind) => setDraft((current) => ({ ...current, kind }))} />
            {field('description', 'Description', false, true)}
            {field('bed_setup', 'Bed setup')}
            {field('area_sqm', 'Floor area (m²)', true)}
            {field('amenities', 'Amenities', false, true)}
            {field('price', 'Rate per unit (PHP)', true)}
            {field('capacity', 'Guests per unit', true)}
            {field('units', 'Available units', true)}
            <TouristChoice label="Booking availability" value={active ? 'active' : 'paused'} options={[
                { label: 'Active', value: 'active' }, { label: 'Paused', value: 'paused' },
            ]} onChange={(value) => setActive(value === 'active')} />
            {offer?.photos.map((photo) => (
                <View key={photo.id} style={styles.group}>
                    <PrivateEnterpriseImage path={photo.url} token={token} workspace={workspace} label="Offer photo" />
                    <Button label={removed.includes(photo.id) ? 'Keep photo' : 'Remove photo'} variant="secondary" disabled={action.pending}
                        onPress={() => setRemoved((current) => current.includes(photo.id) ? current.filter((id) => id !== photo.id) : [...current, photo.id])} />
                </View>
            ))}
            {photos.map((photo, index) => <Button key={`${photo.name}-${index}`} label={`Remove ${photo.name}`} variant="secondary"
                disabled={action.pending} onPress={() => setPhotos((current) => current.filter((_, i) => index !== i))} />)}
            <Button label={`Add photo (${Math.max(0, photoCount)}/${photoLimit})`} variant="secondary" disabled={picking || action.pending || photoCount >= photoLimit}
                onPress={() => void pick()} />
            <EnterpriseFeedback error={photoError ?? action.error} busy={action.pending} />
            <Button label="Save offer" disabled={action.pending || picking || !draft.name.trim()} onPress={() => void save()} />
            <Button label="Cancel" disabled={action.pending} variant="secondary" onPress={onClose} />
        </EnterpriseCard>
    );
}

function ServiceEditor({ services, version, token, workspace, onSaved }: PanelProps & {
    services: EnterpriseService[]; version: number; onSaved: () => void;
}) {
    const [draft, setDraft] = useState(() => services.map(({ name, description, price }) => ({
        name, description: description ?? '', price: String(price ?? ''),
    })));
    const action = useEnterpriseAction(token, workspace);

    function change(index: number, key: 'name' | 'description' | 'price', value: string) {
        setDraft((current) => current.map((entry, i) => i === index ? { ...entry, [key]: value } : entry));
    }

    async function save() {
        if (await action.run('/offers/services', { method: 'PATCH', body: { version, services: draft } }, 'Services saved.')) onSaved();
    }

    return (
        <EnterpriseCard title="Services">
            <EnterpriseCopy>List the services visitors can see on your public page.</EnterpriseCopy>
            {draft.map((entry, index) => (
                <View key={index} style={styles.group}>
                    <TouristInput label="Name" value={entry.name} onChangeText={(value) => change(index, 'name', value)} editable={!action.pending} />
                    <TouristInput label="Description" value={entry.description} multiline onChangeText={(value) => change(index, 'description', value)} editable={!action.pending} />
                    <TouristInput label="Rate (PHP)" value={entry.price} keyboardType="decimal-pad" onChangeText={(value) => change(index, 'price', value)} editable={!action.pending} />
                    <Button label="Remove service" variant="secondary" disabled={action.pending}
                        onPress={() => setDraft((current) => current.filter((_, i) => index !== i))} />
                </View>
            ))}
            <Button label="Add service" variant="secondary" disabled={action.pending || draft.length >= 20}
                onPress={() => setDraft((current) => [...current, { name: '', description: '', price: '' }])} />
            <EnterpriseFeedback error={action.error} busy={action.pending} />
            <Button label="Save services" disabled={action.pending} onPress={() => void save()} />
        </EnterpriseCard>
    );
}

export function EnterpriseOffers({ token, workspace, section }: PanelProps & { section: 'rooms' | 'services' | 'reservations' }) {
    const [page, setPage] = useState(1);
    const [edit, setEdit] = useState<Offer | 'new' | null>(null);
    const [confirmation, setConfirmation] = useState<string>();
    const result = useEnterpriseResource<OfferData>(`/offers?${section === 'rooms' ? 'offers_page' : 'page'}=${page}`, token, workspace,
        section === 'reservations' ? 45_000 : undefined);
    const action = useEnterpriseAction(token, workspace);
    const data = result.data;

    async function decide(reservation: Reservation, status: Exclude<ReservationStatus, 'pending'>) {
        if (await action.run(`/offers/reservations/${encodeURIComponent(reservation.reference)}`, {
            method: 'PATCH', body: { status },
        }, 'Reservation updated.')) result.refresh();
    }

    async function remove(offer: Offer) {
        if (await action.run(`/offers/${offer.id}`, { method: 'DELETE' }, 'Offer deleted.')) result.refresh();
    }

    return <>
        <EnterpriseFeedback busy={result.loading || action.pending} error={result.error ?? action.error} success={confirmation ?? action.success} />
        {result.error && <Button label="Try again" onPress={result.refresh} />}
        {data && section === 'services' && <ServiceEditor services={data.services} version={data.serviceVersion} token={token} workspace={workspace}
            onSaved={() => { setConfirmation('Services saved.'); result.refresh(); }} />}
        {data && section === 'rooms' && (edit ? (
            <OfferEditor offer={edit === 'new' ? undefined : edit} token={token} workspace={workspace} photoLimit={data.photoLimit}
                onClose={() => setEdit(null)} onSaved={() => { setEdit(null); setConfirmation('Offer saved.'); result.refresh(); }} />
        ) : <>
            <Button label="Add room or offer" icon="add-outline" onPress={() => setEdit('new')} />
            {!data.offers.data.length && <EnterpriseCopy>No rooms or offers yet.</EnterpriseCopy>}
            {data.offers.data.map((offer) => <EnterpriseCard key={offer.id} title={offer.name}>
                <EnterpriseCopy>{offer.kind === 'nightly' ? 'Overnight' : 'Day use'} · {pesos.format(Number(offer.price))} · {offer.units} units · {offer.is_active ? 'Active' : 'Paused'}</EnterpriseCopy>
                <EnterpriseCopy>{offer.capacity} guests per unit</EnterpriseCopy>
                {!!offer.photos[0] && <PrivateEnterpriseImage path={offer.photos[0].url} token={token} workspace={workspace} label={`${offer.name} photo`} />}
                <View style={styles.actions}>
                    <Button label="Edit" variant="secondary" disabled={action.pending} onPress={() => setEdit(offer)} />
                    <Button label="Delete offer" variant="secondary" disabled={action.pending} onPress={() => Alert.alert('Delete this offer?', offer.name, [
                        { text: 'Keep offer', style: 'cancel' },
                        { text: 'Delete', style: 'destructive', onPress: () => void remove(offer) },
                    ])} />
                </View>
            </EnterpriseCard>)}
            <EnterprisePager page={data.offers} onChange={setPage} />
        </>)}
        {data && section === 'reservations' && <>
            <Button label="Refresh reservations" icon="refresh-outline" variant="secondary" onPress={result.refresh} />
            {!data.reservations.data.length && <EnterpriseCopy>No reservations yet.</EnterpriseCopy>}
            {data.reservations.data.map((reservation) => <EnterpriseCard key={reservation.reference} title={reservation.offer_name}>
                <EnterpriseCopy>{statusLabel(reservation.status)} · {reservation.guest ?? 'Guest'}</EnterpriseCopy>
                <EnterpriseCopy>{reservation.starts_on}{reservation.offer_kind === 'nightly' ? ` to ${reservation.ends_on}` : ''} · {reservation.guests} guests · {reservation.units} units</EnterpriseCopy>
                <EnterpriseCopy>{pesos.format(Number(reservation.total))} · {reservation.reference}</EnterpriseCopy>
                {reservation.status === 'pending' && <View style={styles.actions}>
                    <Button label="Confirm" disabled={action.pending} onPress={() => void decide(reservation, 'confirmed')} />
                    <Button label="Decline" variant="secondary" disabled={action.pending} onPress={() => Alert.alert('Decline this reservation?', undefined, [
                        { text: 'Keep request', style: 'cancel' }, { text: 'Decline', onPress: () => void decide(reservation, 'declined') },
                    ])} />
                </View>}
                {reservation.status === 'confirmed' && <Button label="Cancel reservation" variant="secondary" disabled={action.pending}
                    onPress={() => Alert.alert('Cancel this reservation?', undefined, [
                        { text: 'Keep reservation', style: 'cancel' }, { text: 'Cancel reservation', style: 'destructive', onPress: () => void decide(reservation, 'cancelled') },
                    ])} />}
            </EnterpriseCard>)}
            <EnterprisePager page={data.reservations} onChange={setPage} />
        </>}
    </>;
}

const styles = StyleSheet.create({ group: { gap: 8 }, actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } });
