import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AccountChoice, AccountFeedback, AccountText, useAccountAction } from '@/components/tourist-account-ui';
import { TouristButton, TouristInput, TouristSection } from '@/components/tourist-form';
import { usePalette } from '@/lib/theme';
import { updateTouristPreferences, type TouristAccount } from '@/lib/tourist-api';

type Choice = { id: number; name: string };

function DestinationPicker({ label, emptyLabel, choices, selected, onChange }: {
    label: string;
    emptyLabel: string;
    choices: Choice[];
    selected: number | null;
    onChange: (value: number | null) => void;
}) {
    const palette = usePalette();
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const selectedLabel = choices.find((choice) => choice.id === selected)?.name ?? emptyLabel;
    const matches = choices.filter((choice) => choice.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));

    function choose(id: number | null) {
        onChange(id);
        setOpen(false);
    }

    return (
        <View style={styles.control}>
            <Text style={[styles.label, { color: palette.text }]}>{label}</Text>
            <Pressable
                accessibilityLabel={`${label}, ${selectedLabel}`}
                accessibilityRole="button"
                onPress={() => {
                    setQuery('');
                    setOpen(true);
                }}
                style={[styles.picker, { borderColor: palette.border }]}
            >
                <Text style={{ color: palette.text }}>{selectedLabel}</Text>
                <Text accessibilityElementsHidden importantForAccessibility="no" style={{ color: palette.brand }}>▾</Text>
            </Pressable>
            <Modal animationType="slide" transparent visible={open} onRequestClose={() => setOpen(false)}>
                <View style={styles.modalBackdrop}>
                    <View accessibilityViewIsModal style={[styles.modalPanel, { backgroundColor: palette.surface }]}>
                        <Text accessibilityRole="header" style={[styles.modalTitle, { color: palette.text }]}>{label}</Text>
                        {choices.length > 12 && (
                            <TouristInput label="Filter destinations" value={query} onChangeText={setQuery} />
                        )}
                        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.options}>
                            <AccountChoice role="radio" label={emptyLabel} selected={selected === null} onPress={() => choose(null)} />
                            {matches.map(({ id, name }) => (
                                <AccountChoice key={id} role="radio" label={name} selected={id === selected} onPress={() => choose(id)} />
                            ))}
                            {!!query && !matches.length && <AccountText>No matching destinations.</AccountText>}
                        </ScrollView>
                        <TouristButton secondary label="Close" onPress={() => setOpen(false)} />
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const pesos = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });

function toggle<T>(list: T[], value: T): T[] {
    return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

function RecommendationCard({ title, place, detail, onPress }: {
    title: string;
    place: string;
    detail: string[];
    onPress: () => void;
}) {
    const palette = usePalette();
    return (
        <Pressable
            accessibilityRole="link"
            onPress={onPress}
            style={({ pressed }) => [styles.recommendation, { borderColor: palette.border }, pressed && { opacity: 0.8 }]}
        >
            <Text style={[styles.label, { color: palette.brand }]}>{title}</Text>
            <AccountText>{place}</AccountText>
            {detail.map((line) => <AccountText key={line}>{line}</AccountText>)}
        </Pressable>
    );
}

export function TouristPreferencesPanel({ account, token, refresh }: {
    account: TouristAccount;
    token: string;
    refresh: () => Promise<void>;
}) {
    const palette = usePalette();
    const router = useRouter();
    const { preferences, preferenceOptions: options, recommendations, enterpriseRecommendations } = account;
    const [budget, setBudget] = useState(preferences?.budget == null ? '' : String(preferences.budget));
    const [stayNights, setStayNights] = useState(preferences?.stay_nights == null ? '' : String(preferences.stay_nights));
    const [activities, setActivities] = useState(preferences?.activities ?? []);
    const [categories, setCategories] = useState((preferences?.categories ?? []).filter((id) => options.categories.some((item) => item.id === id)));
    const [provinceId, setProvinceId] = useState(preferences?.province_id ?? null);
    const [lguId, setLguId] = useState(preferences?.lgu_id ?? null);
    const { pending, error, success, errors, run } = useAccountAction(token);

    async function save() {
        const saved = await run(() => updateTouristPreferences(token, {
            budget: budget.trim() || null,
            stay_nights: stayNights.trim() || null,
            activities,
            categories,
            province_id: provinceId,
            lgu_id: lguId,
        }), 'Travel preferences saved.');
        if (saved) {
            await refresh();
        }
    }

    function openListing(kind: 'attraction' | 'enterprise', url: string) {
        const slug = url.split('/').filter(Boolean).pop();
        if (slug) {
            router.push({ pathname: '/listing/[kind]/[slug]', params: { kind, slug } });
        }
    }

    return (
        <>
            <TouristSection title="My Travel Preferences">
                <Text style={[styles.label, { color: palette.text }]}>What would you like to do?</Text>
                <View style={styles.chips}>
                    {Object.entries(options.activities).map(([key, name]) => (
                        <AccountChoice key={key} label={name} selected={activities.includes(key)}
                            onPress={() => setActivities((values) => toggle(values, key))} />
                    ))}
                </View>
                {options.categories.length > 0 && (
                    <>
                        <Text style={[styles.label, { color: palette.text }]}>What kinds of places interest you?</Text>
                        <View style={styles.chips}>
                            {options.categories.map(({ id, name }) => (
                                <AccountChoice key={id} label={name} selected={categories.includes(id)}
                                    onPress={() => setCategories((values) => toggle(values, id))} />
                            ))}
                        </View>
                    </>
                )}
                <DestinationPicker
                    label="Where would you like to explore?"
                    emptyLabel="Anywhere in NIR"
                    choices={options.provinces}
                    selected={provinceId}
                    onChange={(id) => {
                        setProvinceId(id);
                        setLguId(null);
                    }}
                />
                {provinceId !== null && (
                    <DestinationPicker
                        label="Destination City or Municipality"
                        emptyLabel="Anywhere in this province"
                        choices={options.lgus.filter((lgu) => lgu.province_id === provinceId)}
                        selected={lguId}
                        onChange={setLguId}
                    />
                )}
                <TouristInput
                    label="Length of Stay (Nights)"
                    value={stayNights}
                    onChangeText={setStayNights}
                    keyboardType="number-pad"
                    placeholder="Optional. Enter 0 for a day trip."
                    error={errors.stay_nights?.[0]}
                />
                <TouristInput
                    label="Maximum Enterprise Rate (PHP)"
                    value={budget}
                    onChangeText={setBudget}
                    keyboardType="decimal-pad"
                    placeholder="Optional"
                    error={errors.budget?.[0]}
                />
                <AccountText>Compare individual published rates, such as room or entrance fees.</AccountText>
                <AccountFeedback error={error} success={success} />
                <TouristButton label="Save Preferences" disabled={pending} onPress={() => void save()} />
            </TouristSection>

            <TouristSection title="Recommended for You">
                {recommendations.length ? recommendations.map((item) => (
                    <RecommendationCard
                        key={item.id}
                        title={item.title}
                        place={item.lgu}
                        detail={[
                            `Matches your interests in ${item.reasons.join(', ')}.`,
                            ...(item.activities.length ? [`Suggested activities: ${item.activities.join(', ')}.`] : []),
                        ]}
                        onPress={() => openListing('attraction', item.url)}
                    />
                )) : (
                    <AccountText>
                        {preferences?.activities.length || preferences?.categories.length
                            ? 'No published attractions match. Try a wider destination or adjust your interests.'
                            : 'Save some activities or attraction types to see your recommendations.'}
                    </AccountText>
                )}
                <TouristButton label="Browse All Destinations" secondary onPress={() => router.navigate({ pathname: '/explore', params: { kind: 'attraction', category: '' } })} />
            </TouristSection>

            <TouristSection title="Enterprise Rates Within Your Budget">
                {enterpriseRecommendations.length ? enterpriseRecommendations.map((item) => (
                    <RecommendationCard
                        key={item.id}
                        title={item.title}
                        place={item.lgu}
                        detail={[`${pesos.format(Number(item.rate.amount))} · ${item.rate.label}`]}
                        onPress={() => openListing('enterprise', item.url)}
                    />
                )) : (
                    <AccountText>
                        {preferences?.budget != null
                            ? 'No published rates match your budget and destination.'
                            : 'Save a maximum rate to see budget matches.'}
                    </AccountText>
                )}
            </TouristSection>
        </>
    );
}

const styles = StyleSheet.create({
    label: { fontSize: 14, fontWeight: '700', lineHeight: 20 },
    control: { gap: 6 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    picker: { minHeight: 46, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, gap: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    modalBackdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 18, backgroundColor: '#0008' },
    modalPanel: { width: '100%', maxWidth: 520, maxHeight: '86%', borderRadius: 18, padding: 18, gap: 12 },
    modalTitle: { fontSize: 18, fontWeight: '700' },
    options: { gap: 7, paddingVertical: 2 },
    recommendation: { borderWidth: 1, borderRadius: 13, padding: 13, gap: 4 },
});
