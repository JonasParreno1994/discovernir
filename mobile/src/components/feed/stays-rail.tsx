import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { Skeleton } from '@/components/ui';
import { fetchListings, type Listing } from '@/lib/api';
import { usePalette } from '@/lib/theme';

/** A "suggested for you" style row of stays and tourism services. Hidden when there are none. */
export function StaysRail({ regionId, reloadKey, onSeeAll }: { regionId?: number; reloadKey: number; onSeeAll: () => void }) {
    const palette = usePalette();
    const router = useRouter();
    const key = `${regionId ?? ''}/${reloadKey}`;
    const [result, setResult] = useState<{ key: string; listings: Listing[] }>();
    const listings = result?.key === key ? result.listings : undefined;

    useEffect(() => {
        let active = true;
        fetchListings('enterprise', { regionId, perPage: 10 })
            .then((page) => { if (active) setResult({ key, listings: page.listings }); })
            .catch(() => { if (active) setResult({ key, listings: [] }); });
        return () => { active = false; };
    }, [key, regionId]);

    if (listings?.length === 0) return null;

    return (
        <View style={[styles.section, { backgroundColor: palette.background }]}>
            <View style={styles.heading}>
                <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>Stays & services</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="See all stays and services" hitSlop={8} onPress={onSeeAll}>
                    <Text style={[styles.seeAll, { color: palette.brand }]}>See all</Text>
                </Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
                {listings ? listings.map((listing) => (
                    <Pressable key={listing.id} accessibilityRole="link" accessibilityLabel={`${listing.title}, ${listing.lgu.name}`}
                        onPress={() => router.push({ pathname: '/listing/[kind]/[slug]', params: { kind: listing.kind, slug: listing.slug } })}
                        style={({ pressed }) => [styles.card, { backgroundColor: palette.surface, borderColor: palette.border }, pressed && styles.pressed]}>
                        <View style={[styles.photo, { backgroundColor: palette.chip }]}>
                            {listing.photos[0] ? (
                                <Image source={listing.photos[0].url} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
                            ) : <Ionicons name="bed" size={34} color={palette.brand} />}
                        </View>
                        <View style={styles.body}>
                            <Text numberOfLines={1} style={[styles.name, { color: palette.text }]}>{listing.title}</Text>
                            <Text numberOfLines={1} style={[styles.place, { color: palette.textMuted }]}>{listing.lgu.name}</Text>
                        </View>
                    </Pressable>
                )) : [0, 1, 2].map((item) => <Skeleton key={item} style={styles.loading} />)}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    section: { paddingVertical: 16, marginBottom: 18, gap: 12 },
    heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14 },
    title: { fontSize: 16, fontWeight: '800' },
    seeAll: { fontSize: 14, fontWeight: '700' },
    rail: { paddingHorizontal: 14, gap: 10 },
    card: { width: 150, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
    pressed: { opacity: 0.7 },
    photo: { width: '100%', height: 170, alignItems: 'center', justifyContent: 'center' },
    body: { padding: 10, gap: 2 },
    name: { fontSize: 13.5, fontWeight: '700' },
    place: { fontSize: 12 },
    loading: { width: 150, height: 222, borderRadius: 16 },
});
