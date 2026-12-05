import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { type EnterpriseChoice, EnterpriseDateInput, EnterprisePicker } from '@/components/enterprise-form-fields';
import { EnterpriseCard, EnterpriseCopy, EnterpriseFeedback } from '@/components/enterprise-ui';
import { TouristChoice, TouristInput } from '@/components/tourist-form';
import { Button } from '@/components/ui';

const textFields = [
    'title', 'category_id', 'description', 'barangay_id', 'address', 'latitude', 'longitude', 'location_accuracy',
    'operating_status', 'closure_reason', 'accessibility', 'contact_email', 'contact_phone', 'website', 'source_name',
    'source_url', 'source_date', 'registration_reference', 'room_count', 'guest_capacity',
] as const;

type TextField = typeof textFields[number];
type Hours = { day: string | number; opens: string; closes: string };
type Rate = { label: string; amount: string | number; currency: 'PHP'; effective_from: string; effective_until: string | null };
type Details = {
    facilities?: string[];
    services?: string[];
    hours?: Hours[];
    rates?: Rate[];
} & Partial<Record<TextField, string | number | null>>;

export type EnterpriseListingRevision = {
    id: number;
    title: string;
    version: number;
    lock_version: number;
    status: string;
    category_id: number;
    latitude: string | null;
    longitude: string | null;
    registration_reference: string | null;
    data: Details;
};

export type EnterpriseListingOptions = {
    categories: EnterpriseChoice[];
    barangays: EnterpriseChoice[];
};

const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const accuracy = [{ value: 'approximate', label: 'Approximate' }, { value: 'gps', label: 'GPS' }, { value: 'surveyed', label: 'Surveyed' }];
const operatingStatuses = [
    { value: 'open', label: 'Open' }, { value: 'seasonal', label: 'Seasonal' },
    { value: 'temporarily_closed', label: 'Temporarily Closed' }, { value: 'permanently_closed', label: 'Permanently Closed' },
];

function toLines(value: string) {
    return value.split('\n').map((line) => line.trim()).filter(Boolean);
}

function putAt<T>(items: T[], index: number, patch: Partial<T>) {
    return items.map((item, position) => position === index ? { ...item, ...patch } : item);
}

export function EnterpriseListingForm({ options, initial, onSave, onCancel, busy, error }: {
    options: EnterpriseListingOptions;
    initial?: EnterpriseListingRevision;
    onSave: (body: Record<string, unknown>) => void;
    onCancel: () => void;
    busy: boolean;
    error?: string;
}) {
    const [draft, setDraft] = useState(() => {
        const defaults = {
            ...initial?.data,
            title: initial?.title,
            category_id: initial?.category_id,
            latitude: initial?.latitude,
            longitude: initial?.longitude,
            registration_reference: initial?.registration_reference,
            operating_status: initial?.data.operating_status ?? 'open',
        };
        return Object.fromEntries(textFields.map((key) => [key, String(defaults[key] ?? '')])) as Record<TextField, string>;
    });
    const [facilities, setFacilities] = useState(initial?.data.facilities?.join('\n') ?? '');
    const [services, setServices] = useState(initial?.data.services?.join('\n') ?? '');
    const [hours, setHours] = useState(initial?.data.hours ?? []);
    const [rates, setRates] = useState(initial?.data.rates ?? []);

    function change(key: TextField, value: string) {
        setDraft((previous) => ({ ...previous, [key]: value }));
    }

    function field(key: TextField, label: string, maxLength: number, options: { multiline?: boolean; numeric?: boolean } = {}) {
        return <TouristInput label={label} value={draft[key]} maxLength={maxLength} editable={!busy}
            multiline={options.multiline} keyboardType={options.numeric ? 'numbers-and-punctuation' : 'default'}
            onChangeText={(text) => change(key, text)} />;
    }

    function save() {
        onSave({
            ...draft, facilities: toLines(facilities), services: toLines(services), hours, rates,
            ...(initial ? { revision_id: initial.id, lock_version: initial.lock_version } : {}),
        });
    }

    return (
        <>
            <EnterpriseCard title={initial ? 'Edit Listing' : 'New Listing'}>
                {!options.categories.length && <EnterpriseFeedback error="An administrator must activate a category before you can save a listing." />}
                {field('title', 'Listing Name', 180)}
                <EnterprisePicker label="Category" choices={options.categories} value={draft.category_id}
                    disabled={busy} onChange={(value) => change('category_id', value)} />
                {field('description', 'Description', 10000, { multiline: true })}
                {field('registration_reference', 'Registration Reference', 1000)}
                {field('room_count', 'Room Count (Optional)', 7, { numeric: true })}
                {field('guest_capacity', 'Guest Capacity (Optional)', 7, { numeric: true })}
            </EnterpriseCard>
            <EnterpriseCard title="Location and Accessibility">
                <EnterprisePicker label="Barangay (Optional)" choices={options.barangays} value={draft.barangay_id}
                    disabled={busy} onChange={(value) => change('barangay_id', value)} />
                {draft.barangay_id !== '' && <Button label="Clear Barangay" variant="secondary" disabled={busy} onPress={() => change('barangay_id', '')} />}
                {field('address', 'Street Address or Sitio', 500)}
                {field('latitude', 'Latitude (Optional)', 12, { numeric: true })}
                {field('longitude', 'Longitude (Optional)', 13, { numeric: true })}
                {(draft.latitude || draft.longitude) ? <TouristChoice label="Location Accuracy" options={accuracy}
                    value={draft.location_accuracy} onChange={(value) => change('location_accuracy', value)} /> : null}
                {field('accessibility', 'Accessibility Notes (Optional)', 2000, { multiline: true })}
            </EnterpriseCard>
            <EnterpriseCard title="Operations and Services">
                <TouristChoice label="Operating Status" options={operatingStatuses}
                    value={draft.operating_status} onChange={(value) => change('operating_status', value)} />
                {draft.operating_status.endsWith('_closed') && field('closure_reason', 'Closure Reason', 1000, { multiline: true })}
                <EnterpriseCopy>Enter one facility or service per line.</EnterpriseCopy>
                <TouristInput label="Facilities (Optional)" value={facilities} editable={!busy} multiline onChangeText={setFacilities} />
                <TouristInput label="Services (Optional)" value={services} editable={!busy} multiline onChangeText={setServices} />
            </EnterpriseCard>
            <EnterpriseCard title="Opening Hours">
                {hours.map((row, index) => (
                    <View key={index} style={styles.row}>
                        <EnterprisePicker label="Day" choices={days.map((name, id) => ({ name, id }))}
                            value={String(row.day)} disabled={busy} onChange={(id) => setHours((items) => putAt(items, index, { day: Number(id) }))} />
                        <TouristInput label="Opens" placeholder="HH:MM" value={row.opens} editable={!busy} maxLength={5}
                            onChangeText={(opens) => setHours((items) => putAt(items, index, { opens }))} />
                        <TouristInput label="Closes" placeholder="HH:MM" value={row.closes} editable={!busy} maxLength={5}
                            onChangeText={(closes) => setHours((items) => putAt(items, index, { closes }))} />
                        <Button label="Remove Hours" variant="secondary" disabled={busy} onPress={() => setHours((items) => items.filter((_, position) => index !== position))} />
                    </View>
                ))}
                <Button label="Add Opening Hours" variant="secondary" disabled={busy || hours.length >= 7}
                    onPress={() => setHours((items) => [...items, { day: '', opens: '', closes: '' }])} />
            </EnterpriseCard>
            <EnterpriseCard title="Fees and Rates (PHP)">
                {rates.map((row, index) => (
                    <View key={index} style={styles.row}>
                        <TouristInput label="Rate Label" value={row.label} editable={!busy} maxLength={120}
                            onChangeText={(label) => setRates((items) => putAt(items, index, { label }))} />
                        <TouristInput label="Amount in PHP" value={String(row.amount)} editable={!busy} keyboardType="decimal-pad" maxLength={11}
                            onChangeText={(amount) => setRates((items) => putAt(items, index, { amount }))} />
                        <EnterpriseDateInput label="Effective From" value={row.effective_from} editable={!busy}
                            onChange={(effective_from) => setRates((items) => putAt(items, index, { effective_from }))} />
                        <EnterpriseDateInput label="Effective Until (Optional)" value={row.effective_until ?? ''} editable={!busy}
                            onChange={(date) => setRates((items) => putAt(items, index, { effective_until: date || null }))} />
                        <Button label="Remove Rate" variant="secondary" disabled={busy} onPress={() => setRates((items) => items.filter((_, position) => index !== position))} />
                    </View>
                ))}
                <Button label="Add Rate" variant="secondary" disabled={busy || rates.length >= 20}
                    onPress={() => setRates((items) => [...items, { label: '', amount: '', currency: 'PHP', effective_from: '', effective_until: null }])} />
            </EnterpriseCard>
            <EnterpriseCard title="Public Contact and Source">
                {field('contact_email', 'Public Email (Optional)', 255)}
                {field('contact_phone', 'Public Phone (Optional)', 50)}
                {field('website', 'Website (Optional)', 2048)}
                {field('source_name', 'Source Name', 240)}
                {field('source_url', 'Source URL (Optional)', 2048)}
                <EnterpriseDateInput label="Source Date" value={draft.source_date} editable={!busy}
                    onChange={(text) => change('source_date', text)} />
            </EnterpriseCard>
            <EnterpriseFeedback error={error} busy={busy} />
            <Button label="Save Draft" disabled={busy || !options.categories.length} onPress={save} />
            <Button label="Cancel" variant="secondary" disabled={busy} onPress={onCancel} />
        </>
    );
}

const styles = StyleSheet.create({ row: { gap: 8, paddingVertical: 7 } });
