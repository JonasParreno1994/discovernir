import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter, useScrollToTop } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PlaceSheet, SearchField } from '@/components/place-sheet';
import { Button, Chip, UnderlineTabs } from '@/components/ui';
import type { Listing, ListingKind } from '@/lib/api';
import { categoryIcon } from '@/lib/icons';
import { useLanding } from '@/lib/landing-data';
import { photoScrim, usePalette } from '@/lib/theme';
import { useListings } from '@/lib/use-listings';

type Row = { key: string; items: Listing[]; layout: 'three' | 'big-left' | 'big-right' };

const gap = 2;
const kinds: { id: ListingKind; label: string }[] = [
    { id: 'attraction', label: 'Attractions' },
    { id: 'enterprise', label: 'Stays & services' },
];

/** Groups results into rows of three, with a large tile every other row like a photo explore grid. */
function toRows(listings: Listing[]): Row[] {
    const rows: Row[] = [];
    for (let start = 0; start < listings.length; start += 3) {
        const items = listings.slice(start, start + 3);
        const position = rows.length % 4;
        const layout = items.length < 3 ? 'three' : position === 1 ? 'big-left' : position === 3 ? 'big-right' : 'three';
        rows.push({ key: items.map((item) => item.id).join('-'), items, layout });
    }
    return rows;
}

function positiveId(value?: string) {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : undefined;
}

export default function ExploreScreen() {
    const palette = usePalette();
    const router = useRouter();
    const { landing } = useLanding();
    const params = useLocalSearchParams<{ kind?: string; category?: string; province?: string; lgu?: string; title?: string }>();
    const kind: ListingKind = params.kind === 'enterprise' ? 'enterprise' : 'attraction';
    const category = kind === 'attraction' ? params.category ?? '' : '';
    const provinceId = positiveId(params.province);
    const lguId = positiveId(params.lgu);
    const placeTitle = provinceId || lguId ? params.title || 'Selected place' : '';
    const { width: windowWidth } = useWindowDimensions();
    const width = Math.min(windowWidth, 900);
    const tile = (width - gap * 2) / 3;
    const list = useRef<FlatList<Row>>(null);
    const [input, setInput] = useState('');
    const [search, setSearch] = useState('');
    const [placesOpen, setPlacesOpen] = useState(false);

    useScrollToTop(list);

    useEffect(() => {
        const timer = setTimeout(() => setSearch(input), 400);
        return () => clearTimeout(timer);
    }, [input]);

    const { listings, nextPage, loading, refreshing, error, loadMore, refresh, retry } = useListings(kind, search, {
        provinceId, lguId, regionId: landing?.regionId ?? undefined, category: category || undefined,
    });
    const rows = toRows(listings);
    const filtered = Boolean(category || placeTitle || search);

    function clearFilters() {
        setInput('');
        setSearch('');
        router.setParams({ category: '', province: '', lgu: '', title: '' });
    }

    return (
        <View style={[styles.screen, { backgroundColor: palette.surface }]}>
            <SafeAreaView edges={['top', 'left', 'right']} style={{ backgroundColor: palette.surface }}>
                <View style={styles.searchBar}>
                    <SearchField value={input} onChangeText={setInput}
                        placeholder={kind === 'enterprise' ? 'Search stays and services' : 'Search destinations'} />
                </View>
                <UnderlineTabs tabs={kinds} value={kind} onChange={(next) => router.setParams({ kind: next, category: '' })} />
            </SafeAreaView>

            <FlatList
                ref={list}
                data={rows}
                keyExtractor={(row) => row.key}
                keyboardDismissMode="on-drag"
                keyboardShouldPersistTaps="handled"
                onEndReached={loadMore}
                onEndReachedThreshold={0.8}
                contentContainerStyle={styles.content}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[palette.brand]} tintColor={palette.brand} />}
                ListHeaderComponent={
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
                        contentContainerStyle={styles.chips}>
                        <Chip label={placeTitle || 'Anywhere'} icon="location-outline" trailingIcon="chevron-down"
                            selected={Boolean(placeTitle)} onPress={() => setPlacesOpen(true)} />
                        {kind === 'attraction' && (
                            <>
                                <View style={[styles.chipDivider, { backgroundColor: palette.border }]} />
                                <Chip label="All" selected={!category} onPress={() => router.setParams({ category: '' })} />
                                {(landing?.categories ?? []).map((item) => (
                                    <Chip key={item.slug} label={item.name} icon={categoryIcon(item)} selected={item.slug === category}
                                        onPress={() => router.setParams({ category: item.slug === category ? '' : item.slug })} />
                                ))}
                            </>
                        )}
                    </ScrollView>
                }
                renderItem={({ item }) => <MosaicRow row={item} tile={tile} width={width} />}
                ListEmptyComponent={loading || error ? undefined : (
                    <View style={styles.empty}>
                        <View style={[styles.emptyIcon, { borderColor: palette.text }]}>
                            <Ionicons name="search" size={34} color={palette.text} />
                        </View>
                        <Text style={[styles.emptyTitle, { color: palette.text }]}>
                            {search ? 'No results' : 'Nothing here yet'}
                        </Text>
                        <Text style={[styles.emptyText, { color: palette.textMuted }]}>
                            {search ? `Nothing matches â€œ${search}â€.` : 'No approved listings match these filters yet.'}
                        </Text>
                        {filtered && <Button label="Clear filters" variant="secondary" onPress={clearFilters} />}
                    </View>
                )}
                ListFooterComponent={error ? (
                    <View style={styles.empty}>
                        <Text accessibilityRole="alert" style={[styles.emptyText, { color: palette.danger }]}>{error}</Text>
                        <Button label="Try again" variant="secondary" onPress={retry} />
                    </View>
                ) : loading || (nextPage && listings.length > 0) ? (
                    <ActivityIndicator accessibilityLabel="Loading results" color={palette.brand} style={styles.loader} />
                ) : undefined}
            />

            {placesOpen && (
                <PlaceSheet visible provinces={landing?.provinces ?? []} lgus={landing?.lgus ?? []} selectedLgu={lguId}
                    onClose={() => setPlacesOpen(false)}
                    onSelect={(choice) => {
                        setPlacesOpen(false);
                        router.setParams(choice?.lgu
                            ? { province: String(choice.lgu.province_id), lgu: String(choice.lgu.id), title: choice.lgu.name }
                            : choice?.province
                                ? { province: String(choice.province.id), lgu: '', title: choice.province.name }
                                : { province: '', lgu: '', title: '' });
                    }} />
            )}
        </View>
    );
}

function MosaicRow({ row, tile, width }: { row: Row; tile: number; width: number }) {
    const big = tile * 2 + gap;

    if (row.layout === 'three') {
        return (
            <View style={[styles.row, { width }]}>
                {row.items.map((listing) => <Tile key={listing.id} listing={listing} size={tile} />)}
            </View>
        );
    }

    const [first, second, third] = row.items;
    const large = <Tile listing={first} size={big} large />;
    const stacked = (
        <View style={styles.stack}>
            <Tile listing={second} size={tile} />
            <Tile listing={third} size={tile} />
        </View>
    );

    return (
        <View style={[styles.row, { width }]}>
            {row.layout === 'big-left' ? <>{large}{stacked}</> : <>{stacked}{large}</>}
        </View>
    );
}

function Tile({ listing, size, large = false }: { listing: Listing; size: number; large?: boolean }) {
    const palette = usePalette();
    const router = useRouter();
    const photo = listing.photos[0];

    return (
        <Pressable accessibilityRole="link" accessibilityLabel={`${listing.title}, ${listing.lgu.name}`}
            onPress={() => router.push({ pathname: '/listing/[kind]/[slug]', params: { kind: listing.kind, slug: listing.slug } })}
            style={({ pressed }) => [{ width: size, height: size, backgroundColor: palette.skeleton }, pressed && styles.pressed]}>
            {photo ? (
                <Image source={photo.url} recyclingKey={photo.url} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
            ) : (
                <View style={[StyleSheet.absoluteFill, styles.noPhoto, { backgroundColor: palette.chip }]}>
                    <Ionicons name={listing.kind === 'enterprise' ? 'bed' : categoryIcon(listing.category)} size={large ? 52 : 30}
                        color={palette.brand} />
                </View>
            )}
            {listing.photos.length > 1 && (
                <Ionicons name="copy" size={large ? 20 : 16} color="#FFFFFF" style={styles.multiple} accessibilityElementsHidden />
            )}
            <View pointerEvents="none" style={[styles.caption, large && styles.captionLarge, { backgroundImage: photoScrim }]}>
                <Text numberOfLines={large ? 2 : 1} style={[styles.captionTitle, large && styles.captionTitleLarge]}>{listing.title}</Text>
                {large && <Text numberOfLines={1} style={styles.captionPlace}>{listing.lgu.name}</Text>}
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1 },
    searchBar: { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 4 },
    content: { paddingBottom: 24 },
    chips: { paddingHorizontal: 14, paddingVertical: 12, gap: 8, alignItems: 'center' },
    chipDivider: { width: StyleSheet.hairlineWidth, height: 24, marginHorizontal: 2 },
    row: { alignSelf: 'center', flexDirection: 'row', gap, marginBottom: gap },
    stack: { gap },
    pressed: { opacity: 0.75 },
    noPhoto: { alignItems: 'center', justifyContent: 'center' },
    multiple: { position: 'absolute', top: 7, right: 7, transform: [{ scaleX: -1 }] },
    caption: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 7, paddingTop: 22, paddingBottom: 6 },
    captionLarge: { paddingHorizontal: 12, paddingBottom: 11, paddingTop: 40 },
    captionTitle: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '700' },
    captionTitleLarge: { fontSize: 17, lineHeight: 21, fontWeight: '800' },
    captionPlace: { color: 'rgba(255,255,255,0.85)', fontSize: 12.5, marginTop: 2 },
    empty: { alignItems: 'center', paddingHorizontal: 32, paddingVertical: 40, gap: 10 },
    emptyIcon: { width: 76, height: 76, borderRadius: 38, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
    emptyTitle: { fontSize: 20, fontWeight: '800' },
    emptyText: { fontSize: 14.5, lineHeight: 21, textAlign: 'center' },
    loader: { paddingVertical: 28 },
});
