import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Chip, Sheet } from '@/components/ui';
import type { LandingMunicipality, LandingPlace } from '@/lib/api';
import { initials, type IconName } from '@/lib/icons';
import { usePalette } from '@/lib/theme';

export type PlaceChoice = { province?: LandingPlace; lgu?: LandingMunicipality } | null;

const sortName = (name: string) => name.replace(/^City of /i, '');

export function sortTowns(towns: LandingMunicipality[]) {
    return [...towns].sort((a, b) => sortName(a.name).localeCompare(sortName(b.name)));
}

export function townKind(name: string) {
    return /^City of |\bCity$/i.test(name) ? 'City' : 'Municipality';
}

/** A list row with a round initials badge, like an account row in a social app. */
export function PlaceRow({ label, detail, icon, onPress, selected = false }: {
    label: string;
    detail?: string;
    icon?: IconName;
    onPress: () => void;
    selected?: boolean;
}) {
    const palette = usePalette();

    return (
        <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: palette.chip }]}>
            <View style={[styles.badge, { backgroundColor: palette.chip }]}>
                {icon ? <Ionicons name={icon} size={22} color={palette.brand} />
                    : <Text style={[styles.badgeText, { color: palette.brand }]}>{initials(label)}</Text>}
            </View>
            <View style={styles.rowText}>
                <Text numberOfLines={1} style={[styles.rowLabel, { color: palette.text }]}>{label}</Text>
                {detail && <Text numberOfLines={1} style={[styles.rowDetail, { color: palette.textMuted }]}>{detail}</Text>}
            </View>
            <Ionicons name={selected ? 'checkmark-circle' : 'chevron-forward'} size={selected ? 22 : 18}
                color={selected ? palette.brand : palette.textMuted} />
        </Pressable>
    );
}

export function SearchField({ value, onChangeText, placeholder, autoFocus = false }: {
    value: string;
    onChangeText: (value: string) => void;
    placeholder: string;
    autoFocus?: boolean;
}) {
    const palette = usePalette();

    return (
        <View style={[styles.search, { backgroundColor: palette.chip }]}>
            <Ionicons name="search" size={18} color={palette.textMuted} />
            <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} accessibilityLabel={placeholder}
                placeholderTextColor={palette.textMuted} autoFocus={autoFocus} autoCorrect={false} returnKeyType="search"
                maxLength={100} style={[styles.searchInput, { color: palette.text }]} />
            {value ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={10} onPress={() => onChangeText('')}>
                    <Ionicons name="close-circle" size={18} color={palette.textMuted} />
                </Pressable>
            ) : null}
        </View>
    );
}

/** A bottom sheet for narrowing results to a province, city, or municipality. */
export function PlaceSheet({ visible, provinces, lgus, selectedLgu, onClose, onSelect }: {
    visible: boolean;
    provinces: LandingPlace[];
    lgus: LandingMunicipality[];
    selectedLgu?: number;
    onClose: () => void;
    onSelect: (choice: PlaceChoice) => void;
}) {
    const palette = usePalette();
    const [province, setProvince] = useState<number>();
    const [query, setQuery] = useState('');
    const term = query.trim().toLocaleLowerCase();
    const selectedProvince = provinces.find((item) => item.id === province);
    const provinceNames = new Map(provinces.map((item) => [item.id, item.name]));
    const towns = sortTowns(lgus.filter((town) => (!province || town.province_id === province)
        && town.name.toLocaleLowerCase().includes(term)));

    return (
        <Sheet visible={visible} onClose={onClose} title="Choose a place" tall>
            <View style={styles.controls}>
                <SearchField value={query} onChangeText={setQuery} placeholder="Search cities and municipalities" />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                    <Chip label="All provinces" selected={!province} onPress={() => setProvince(undefined)} />
                    {provinces.map((item) => (
                        <Chip key={item.id} label={item.name} selected={item.id === province} onPress={() => setProvince(item.id)} />
                    ))}
                </ScrollView>
            </View>
            <FlatList
                data={towns}
                keyExtractor={(town) => String(town.id)}
                keyboardShouldPersistTaps="handled"
                style={styles.list}
                ListHeaderComponent={term ? undefined : (
                    <>
                        <PlaceRow icon="globe-outline" label="Anywhere in the region" onPress={() => onSelect(null)} />
                        {selectedProvince && (
                            <PlaceRow icon="location-outline" label={`All of ${selectedProvince.name}`}
                                onPress={() => onSelect({ province: selectedProvince })} />
                        )}
                    </>
                )}
                ListEmptyComponent={<Text style={[styles.empty, { color: palette.textMuted }]}>No matching places.</Text>}
                renderItem={({ item }) => (
                    <PlaceRow label={item.name} selected={item.id === selectedLgu}
                        detail={`${townKind(item.name)} · ${provinceNames.get(item.province_id) ?? ''}`}
                        onPress={() => onSelect({ lgu: item, province: provinces.find((entry) => entry.id === item.province_id) })} />
                )}
            />
        </Sheet>
    );
}

const styles = StyleSheet.create({
    controls: { paddingHorizontal: 16, gap: 10, paddingBottom: 6 },
    chips: { gap: 8 },
    list: { flex: 1 },
    row: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8 },
    badge: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
    badgeText: { fontSize: 15, fontWeight: '800' },
    rowText: { flex: 1, minWidth: 0 },
    rowLabel: { fontSize: 15.5, fontWeight: '600' },
    rowDetail: { fontSize: 13, marginTop: 1 },
    search: { minHeight: 42, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 },
    searchInput: { flex: 1, fontSize: 15.5, paddingVertical: 8 },
    empty: { padding: 24, textAlign: 'center', fontSize: 15 },
});
