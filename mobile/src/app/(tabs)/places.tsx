import { Image } from 'expo-image';
import { useRouter, useScrollToTop } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { PlaceRow, SearchField, sortTowns, townKind } from '@/components/place-sheet';
import { Button, IconButton, ScreenHeader, UnderlineTabs } from '@/components/ui';
import type { LandingMunicipality } from '@/lib/api';
import { openInteractiveMap, useLanding } from '@/lib/landing-data';
import { usePalette } from '@/lib/theme';

export default function PlacesScreen() {
    const palette = usePalette();
    const router = useRouter();
    const { landing, error, loading, refresh } = useLanding();
    const list = useRef<FlatList<LandingMunicipality>>(null);
    const [province, setProvince] = useState<number>();
    const [query, setQuery] = useState('');
    const [mapError, setMapError] = useState<string | null>(null);
    const provinces = landing?.provinces ?? [];
    const lgus = landing?.lgus ?? [];
    const selected = provinces.find((item) => item.id === province) ?? provinces[0];
    const term = query.trim().toLocaleLowerCase();
    const towns = sortTowns(lgus.filter((town) => town.province_id === selected?.id
        && town.name.toLocaleLowerCase().includes(term)));
    const cities = lgus.filter((town) => townKind(town.name) === 'City').length;

    useScrollToTop(list);

    async function openMap() {
        setMapError(await openInteractiveMap(landing));
    }

    function explore(params: Record<string, string>) {
        router.navigate({ pathname: '/explore', params: { kind: 'attraction', category: '', ...params } });
    }

    return (
        <View style={[styles.screen, { backgroundColor: palette.surface }]}>
            <ScreenHeader title="Places" actions={
                <IconButton icon="map-outline" label="Open the interactive map" onPress={() => void openMap()} />
            } />
            <FlatList
                ref={list}
                data={selected ? towns : []}
                keyExtractor={(town) => String(town.id)}
                keyboardDismissMode="on-drag"
                keyboardShouldPersistTaps="handled"
                refreshControl={<RefreshControl refreshing={loading && landing !== null} onRefresh={refresh}
                    colors={[palette.brand]} tintColor={palette.brand} />}
                ListHeaderComponent={
                    <View>
                        <Pressable accessibilityRole="button" accessibilityLabel="Open the interactive map of the region"
                            onPress={() => void openMap()} style={styles.atlas}>
                            <Image source={require('../../../assets/images/nir-atlas.svg')} contentFit="contain"
                                style={styles.atlasImage} accessibilityElementsHidden />
                            <View style={styles.atlasLabel}>
                                <Text style={styles.atlasTitle}>{landing?.display.content.region_title ?? 'Negros Island Region'}</Text>
                                <Text style={styles.atlasLink}>Tap to open the interactive map ›</Text>
                            </View>
                        </Pressable>
                        <Text style={[styles.credit, { color: palette.textMuted }]}>
                            Boundaries from NAMRIA and PSA via OCHA, CC BY-IGO 3.0
                        </Text>
                        {mapError && <Text accessibilityRole="alert" style={[styles.message, { color: palette.danger }]}>{mapError}</Text>}

                        {landing && (
                            <View style={styles.stats}>
                                <Stat value={provinces.length} label="Provinces" />
                                <Stat value={cities} label="Cities" />
                                <Stat value={lgus.length - cities} label="Municipalities" />
                            </View>
                        )}

                        {error && !landing && (
                            <View style={styles.notice}>
                                <Text accessibilityRole="alert" style={[styles.message, { color: palette.danger }]}>{error}</Text>
                                <Button label="Try again" variant="secondary" onPress={refresh} />
                            </View>
                        )}

                        {provinces.length > 0 && selected && (
                            <>
                                <UnderlineTabs tabs={provinces.map((item) => ({ id: String(item.id), label: item.name }))}
                                    value={String(selected.id)} onChange={(id) => setProvince(Number(id))} />
                                <View style={styles.search}>
                                    <SearchField value={query} onChangeText={setQuery} placeholder={`Search ${selected.name}`} />
                                </View>
                                {!term && (
                                    <PlaceRow icon="albums-outline" label={`Everything in ${selected.name}`}
                                        detail="Attractions across the province"
                                        onPress={() => explore({ province: String(selected.id), lgu: '', title: selected.name })} />
                                )}
                            </>
                        )}
                    </View>
                }
                renderItem={({ item }) => (
                    <PlaceRow label={item.name} detail={townKind(item.name)}
                        onPress={() => explore({ province: String(item.province_id), lgu: String(item.id), title: item.name })} />
                )}
                ListEmptyComponent={!landing && loading
                    ? <ActivityIndicator accessibilityLabel="Loading places" color={palette.brand} style={styles.loader} />
                    : landing ? <Text style={[styles.message, { color: palette.textMuted }]}>No matching places.</Text> : undefined}
                ListFooterComponent={<View style={styles.footer} />}
            />
        </View>
    );
}

function Stat({ value, label }: { value: number; label: string }) {
    const palette = usePalette();

    return (
        <View accessible accessibilityLabel={`${value} ${label}`} style={styles.stat}>
            <Text style={[styles.statValue, { color: palette.text }]}>{value}</Text>
            <Text style={[styles.statLabel, { color: palette.textMuted }]}>{label}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1 },
    atlas: { marginHorizontal: 14, marginTop: 6, borderRadius: 24, overflow: 'hidden', paddingTop: 14, backgroundColor: '#124026' },
    atlasImage: { width: '100%', height: 230 },
    atlasLabel: { padding: 16, paddingTop: 8, gap: 2 },
    atlasTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
    atlasLink: { color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: '600' },
    credit: { fontSize: 11, textAlign: 'center', paddingTop: 6 },
    message: { fontSize: 14.5, lineHeight: 21, textAlign: 'center', padding: 16 },
    stats: { flexDirection: 'row', paddingHorizontal: 14, paddingVertical: 14 },
    stat: { flex: 1, alignItems: 'center', gap: 1 },
    statValue: { fontSize: 20, fontWeight: '800' },
    statLabel: { fontSize: 13 },
    notice: { alignItems: 'center', paddingBottom: 12 },
    search: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 },
    loader: { paddingVertical: 32 },
    footer: { height: 24 },
});
