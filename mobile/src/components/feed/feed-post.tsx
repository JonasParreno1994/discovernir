import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
    Linking, type NativeScrollEvent, type NativeSyntheticEvent, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View,
} from 'react-native';

import { IconButton, RingAvatar } from '@/components/ui';
import { type Listing, webListingUrl } from '@/lib/api';
import { categoryIcon } from '@/lib/icons';
import { deepGradient, usePalette } from '@/lib/theme';

const statusLabels: Record<string, string> = {
    seasonal: 'Seasonal',
    temporarily_closed: 'Temporarily closed',
    permanently_closed: 'Permanently closed',
};

function coordinates(listing: Listing) {
    const latitude = Number(listing.latitude);
    const longitude = Number(listing.longitude);
    return listing.latitude && listing.longitude && Number.isFinite(latitude) && Number.isFinite(longitude)
        ? { latitude, longitude }
        : null;
}

export async function openDirections(listing: Listing) {
    const point = coordinates(listing);
    if (!point) return;

    const { latitude, longitude } = point;
    const label = encodeURIComponent(listing.title);
    const web = `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
    const native = Platform.select({
        ios: `https://maps.apple.com/?ll=${latitude},${longitude}&q=${label}`,
        android: `geo:${latitude},${longitude}?q=${latitude},${longitude}(${label})`,
        default: web,
    });

    try {
        await Linking.openURL(native);
    } catch {
        await Linking.openURL(web).catch(() => undefined);
    }
}

export async function shareListing(listing: Listing) {
    const url = webListingUrl(listing);
    const summary = `${listing.title} · ${listing.lgu.name}`;

    try {
        await Share.share(Platform.OS === 'ios' && url
            ? { message: summary, url }
            : { message: url ? `${summary}\n${url}` : summary, title: listing.title });
    } catch {
        // The person closed the share sheet or sharing is unavailable.
    }
}

/** A destination shown like a social media post: header, swipeable photos, actions, and caption. */
export function FeedPost({ listing, width }: { listing: Listing; width: number }) {
    const palette = usePalette();
    const router = useRouter();
    const [page, setPage] = useState(0);
    const [expanded, setExpanded] = useState(false);
    const photos = listing.photos;
    const status = listing.operating_status ? statusLabels[listing.operating_status] : undefined;
    const longCaption = (listing.description?.length ?? 0) > 110;
    const place = [listing.category?.name, listing.lgu.name].filter(Boolean).join(' · ');

    function open() {
        router.push({ pathname: '/listing/[kind]/[slug]', params: { kind: listing.kind, slug: listing.slug } });
    }

    function onSwipe(event: NativeSyntheticEvent<NativeScrollEvent>) {
        setPage(Math.round(event.nativeEvent.contentOffset.x / width));
    }

    return (
        <View style={styles.post}>
            <Pressable accessibilityRole="link" accessibilityLabel={`${listing.title}, ${place}`} onPress={open}
                style={({ pressed }) => [styles.header, pressed && styles.pressed]}>
                <RingAvatar size={38} icon={categoryIcon(listing.category)} />
                <View style={styles.headerText}>
                    <Text numberOfLines={1} style={[styles.title, { color: palette.text }]}>{listing.title}</Text>
                    <Text numberOfLines={1} style={[styles.place, { color: palette.textMuted }]}>{place}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
            </Pressable>

            <View style={{ width, height: width, backgroundColor: palette.skeleton }}>
                {photos.length ? (
                    <ScrollView horizontal pagingEnabled scrollEnabled={photos.length > 1} showsHorizontalScrollIndicator={false}
                        onMomentumScrollEnd={onSwipe}>
                        {photos.map((photo, index) => (
                            <Pressable key={`${photo.url}-${index}`} accessibilityRole="imagebutton"
                                accessibilityLabel={photo.alt_text ?? `${listing.title}, photo ${index + 1} of ${photos.length}`}
                                onPress={open}>
                                <Image source={photo.url} recyclingKey={photo.url} contentFit="cover" transition={200}
                                    style={{ width, height: width }} />
                            </Pressable>
                        ))}
                    </ScrollView>
                ) : (
                    <Pressable accessibilityRole="imagebutton" accessibilityLabel={listing.title} onPress={open}
                        style={[styles.noPhoto, { backgroundImage: deepGradient }]}>
                        <Ionicons name={categoryIcon(listing.category)} size={68} color="rgba(255,255,255,0.92)" />
                        <Text style={styles.noPhotoTitle}>{listing.title}</Text>
                    </Pressable>
                )}
                {photos.length > 1 && (
                    <Text accessibilityElementsHidden style={styles.counter}>{page + 1}/{photos.length}</Text>
                )}
                {status && <Text style={styles.status}>{status}</Text>}
            </View>

            <View style={styles.actions}>
                {photos.length > 1 && photos.length <= 10 && (
                    <View pointerEvents="none" style={styles.dots}>
                        {photos.map((photo, index) => (
                            <View key={`${photo.url}-${index}`} style={[
                                styles.dot, { backgroundColor: index === page ? palette.brand : palette.border },
                            ]} />
                        ))}
                    </View>
                )}
                {coordinates(listing) && (
                    <IconButton icon="navigate-outline" label={`Directions to ${listing.title}`}
                        onPress={() => void openDirections(listing)} />
                )}
                <IconButton icon="paper-plane-outline" label={`Share ${listing.title}`} onPress={() => void shareListing(listing)} />
                <View style={styles.spacer} />
                <IconButton icon={listing.kind === 'enterprise' ? 'bed-outline' : 'information-circle-outline'}
                    label={`Details for ${listing.title}`} onPress={open} />
            </View>

            {listing.description ? (
                <Pressable accessibilityRole={longCaption ? 'button' : undefined}
                    accessibilityHint={longCaption ? (expanded ? 'Shows less' : 'Shows the full description') : undefined}
                    disabled={!longCaption} onPress={() => setExpanded((value) => !value)} style={styles.caption}>
                    <Text numberOfLines={expanded ? undefined : 2} style={[styles.captionText, { color: palette.text }]}>
                        <Text style={styles.captionTitle}>{listing.title}</Text>
                        {'  '}{listing.description}
                    </Text>
                    {longCaption && !expanded && <Text style={[styles.more, { color: palette.textMuted }]}>more</Text>}
                </Pressable>
            ) : null}
            <Pressable accessibilityRole="link" onPress={open} style={styles.detailsLink}>
                <Text style={[styles.detailsText, { color: palette.textMuted }]}>
                    {listing.kind === 'enterprise' ? 'View rooms, rates, and contacts' : 'View hours, fees, and directions'}
                </Text>
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    post: { paddingBottom: 18 },
    pressed: { opacity: 0.6 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 9 },
    headerText: { flex: 1, minWidth: 0 },
    title: { fontSize: 14.5, fontWeight: '700' },
    place: { fontSize: 12.5, marginTop: 1 },
    noPhoto: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
    noPhotoTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: '800', textAlign: 'center' },
    counter: { position: 'absolute', top: 12, right: 12, color: '#FFFFFF', fontSize: 12, fontWeight: '700', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 12, overflow: 'hidden', backgroundColor: 'rgba(0,0,0,0.55)' },
    status: { position: 'absolute', top: 12, left: 12, color: '#FFFFFF', fontSize: 12, fontWeight: '700', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 12, overflow: 'hidden', backgroundColor: 'rgba(201,79,7,0.92)' },
    actions: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, minHeight: 46 },
    dots: { ...StyleSheet.absoluteFill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
    dot: { width: 6, height: 6, borderRadius: 3 },
    spacer: { flex: 1 },
    caption: { paddingHorizontal: 14, gap: 1 },
    captionText: { fontSize: 14, lineHeight: 20 },
    captionTitle: { fontWeight: '700' },
    more: { fontSize: 14 },
    detailsLink: { paddingHorizontal: 14, paddingTop: 5, minHeight: 28, justifyContent: 'center' },
    detailsText: { fontSize: 13.5 },
});
