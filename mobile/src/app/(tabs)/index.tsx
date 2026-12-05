import { Image } from 'expo-image';
import { useRouter, useScrollToTop } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';

import { FeedPost } from '@/components/feed/feed-post';
import { PassPromo } from '@/components/feed/pass-promo';
import { StaysRail } from '@/components/feed/stays-rail';
import { type StoryItem, StoryRail, StoryViewer } from '@/components/feed/stories';
import { Brand, Button, IconButton, ScreenHeader, Skeleton } from '@/components/ui';
import { assetUrl, type Listing } from '@/lib/api';
import { categoryIcon } from '@/lib/icons';
import { openInteractiveMap, useLanding } from '@/lib/landing-data';
import { photoScrim, usePalette } from '@/lib/theme';
import { useTouristSession } from '@/lib/tourist-session';
import { useListings } from '@/lib/use-listings';

// The fallback was rasterized from the website's Mount Kanlaon illustration.
const sunrise: number = require('../../../assets/images/kanlaon-sunrise.webp');

export default function HomeScreen() {
    const palette = usePalette();
    const router = useRouter();
    const { landing, error } = useLanding();
    const [mapError, setMapError] = useState<string | null>(null);

    async function openMap() {
        setMapError(await openInteractiveMap(landing));
    }

    return (
        <View style={[styles.screen, { backgroundColor: palette.surface }]}>
            <ScreenHeader
                left={<Brand display={landing?.display} />}
                actions={<>
                    <IconButton icon="map-outline" label="Open the interactive map" onPress={() => void openMap()} />
                    <IconButton icon="bed-outline" label="Stays and services"
                        onPress={() => router.navigate({ pathname: '/explore', params: { kind: 'enterprise', category: '' } })} />
                </>}
            />
            {mapError && (
                <Pressable accessibilityRole="alert" accessibilityHint="Dismisses this message" onPress={() => setMapError(null)}
                    style={[styles.banner, { backgroundColor: palette.chip }]}>
                    <Text style={[styles.bannerText, { color: palette.text }]}>{mapError}</Text>
                </Pressable>
            )}
            {landing || error ? <HomeFeed onMap={() => void openMap()} /> : <FeedSkeleton />}
        </View>
    );
}

function HomeFeed({ onMap }: { onMap: () => void }) {
    const palette = usePalette();
    const router = useRouter();
    const { width: windowWidth } = useWindowDimensions();
    const width = Math.min(windowWidth, 640);
    const { token } = useTouristSession();
    const { landing, error: landingError, refresh: refreshLanding } = useLanding();
    const list = useRef<FlatList<Listing>>(null);
    const wasSignedIn = useRef(Boolean(token));
    const [category, setCategory] = useState('');
    const [storyOpen, setStoryOpen] = useState(false);
    const [storySeen, setStorySeen] = useState(false);
    const [staysKey, setStaysKey] = useState(0);
    const regionId = landing?.regionId ?? undefined;
    const content = landing?.display.content;
    const { listings, nextPage, loading, refreshing, error, loadMore, refresh, retry } =
        useListings('attraction', '', { regionId, category });
    const photos = (landing?.display.hero_urls ?? []).flatMap((path) => {
        const url = assetUrl(path);
        return url ? [url] : [];
    });
    const categoryName = landing?.categories.find((item) => item.slug === category)?.name;
    const title = content?.hero_title ?? 'Discover NIR Tourism';
    const description = content?.hero_description ?? 'Find beaches, waterfalls, heritage sites, and more across the Negros Island Region.';

    useScrollToTop(list);

    // Signing out returns to the top of the home feed.
    useEffect(() => {
        if (wasSignedIn.current && !token) list.current?.scrollToOffset({ offset: 0, animated: false });
        wasSignedIn.current = Boolean(token);
    }, [token]);

    function onRefresh() {
        refreshLanding();
        refresh();
        setStaysKey((value) => value + 1);
    }

    function explore(params: Record<string, string>) {
        router.navigate({ pathname: '/explore', params });
    }

    function openStories() {
        setStoryOpen(true);
        setStorySeen(true);
    }

    const stories: StoryItem[] = [
        ...(photos.length ? [{
            key: 'highlights', label: 'Highlights', image: photos[0], ring: storySeen ? 'muted' : 'gradient',
            hint: 'Opens photo stories of the region', onPress: openStories,
        } satisfies StoryItem] : []),
        {
            key: 'all', label: 'All places', icon: 'apps', ring: category === '' ? 'gradient' : 'muted',
            selected: category === '', onPress: () => setCategory(''),
        },
        ...(landing?.categories ?? []).map((item): StoryItem => ({
            key: item.slug, label: item.name, icon: categoryIcon(item), ring: item.slug === category ? 'gradient' : 'muted',
            selected: item.slug === category, onPress: () => setCategory(item.slug === category ? '' : item.slug),
        })),
    ];

    const stays = <StaysRail regionId={regionId} reloadKey={staysKey}
        onSeeAll={() => explore({ kind: 'enterprise', category: '' })} />;
    const promo = !token && <PassPromo style={styles.promo} onRegister={() => router.push('/tourist/register')}
        onSignIn={() => router.push('/tourist/login')} />;

    return (
        <>
            <FlatList
                ref={list}
                data={listings}
                keyExtractor={(listing) => String(listing.id)}
                onEndReached={loadMore}
                onEndReachedThreshold={0.6}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[palette.brand]} tintColor={palette.brand} />}
                renderItem={({ item, index }) => (
                    <View style={[styles.item, { width }]}>
                        <FeedPost listing={item} width={width} />
                        {index === 2 && stays}
                        {index === 5 && promo}
                    </View>
                )}
                ListHeaderComponent={
                    <View style={[styles.item, { width }]}>
                        <StoryRail items={stories} />
                        <View style={[styles.divider, { backgroundColor: palette.border }]} />
                        {landingError && !landing && (
                            <View style={[styles.notice, { backgroundColor: palette.chip }]}>
                                <Text accessibilityRole="alert" style={[styles.noticeText, { color: palette.text }]}>{landingError}</Text>
                                <Button label="Try again" variant="secondary" onPress={refreshLanding} />
                            </View>
                        )}
                        <View style={[styles.hero, { height: Math.min(width * 1.05, 470) }]}>
                            <Image source={photos[0] ?? sunrise} style={StyleSheet.absoluteFill} contentFit="cover" transition={250}
                                accessibilityElementsHidden />
                            <View style={[StyleSheet.absoluteFill, { backgroundImage: photoScrim, pointerEvents: 'none' }]} />
                            {photos.length > 0 && <Pressable accessibilityRole="button" accessibilityLabel={`${title}. Opens photo stories.`}
                                onPress={openStories} style={StyleSheet.absoluteFill} />}
                            <View style={[styles.heroBody, { pointerEvents: 'box-none' }]}>
                                <Text style={[styles.kicker, { pointerEvents: 'none' }]}>{content?.region_title ?? 'Negros Island Region'}</Text>
                                <Text accessibilityRole="header" style={[styles.heroTitle, { pointerEvents: 'none' }]}>{title}</Text>
                                <Text numberOfLines={3} style={[styles.heroText, { pointerEvents: 'none' }]}>{description}</Text>
                                <View style={styles.heroButtons}>
                                    <Button label="Plan your visit" icon="location-outline" variant="light"
                                        onPress={() => router.navigate('/places')} style={styles.flex} />
                                    <Button label="Map" icon="map-outline" variant="ghost" onPress={onMap} />
                                </View>
                            </View>
                        </View>
                        <View style={styles.feedHeading}>
                            <Text accessibilityRole="header" style={[styles.feedTitle, { color: palette.text }]}>
                                {categoryName ?? 'For you'}
                            </Text>
                            <Pressable accessibilityRole="button" accessibilityLabel={`See all ${categoryName ?? 'attractions'}`} hitSlop={8}
                                onPress={() => explore({ kind: 'attraction', category })}>
                                <Text style={[styles.seeAll, { color: palette.brand }]}>See all</Text>
                            </Pressable>
                        </View>
                    </View>
                }
                ListEmptyComponent={loading || error ? undefined : (
                    <View style={styles.empty}>
                        <Text style={[styles.emptyText, { color: palette.textMuted }]}>
                            {category ? 'No published destinations in this category yet.' : 'No destinations have been published yet.'}
                        </Text>
                        {category ? <Button label="Show all places" variant="secondary" onPress={() => setCategory('')} /> : null}
                    </View>
                )}
                ListFooterComponent={
                    <View style={[styles.item, { width }]}>
                        {error ? (
                            <View style={styles.empty}>
                                <Text accessibilityRole="alert" style={[styles.emptyText, { color: palette.danger }]}>{error}</Text>
                                <Button label="Try again" variant="secondary" onPress={retry} />
                            </View>
                        ) : loading || (nextPage && listings.length > 0) ? (
                            <ActivityIndicator accessibilityLabel="Loading destinations" color={palette.brand} style={styles.loader} />
                        ) : (
                            <>
                                {listings.length < 3 && stays}
                                {listings.length < 6 && promo}
                                <View style={styles.footer}>
                                    <Text style={[styles.footerName, { color: palette.text }]}>
                                        {content?.footer_name ?? content?.site_name ?? 'Discover NIR'}
                                    </Text>
                                    <Text style={[styles.footerText, { color: palette.textMuted }]}>
                                        {content?.footer_text ?? 'Connecting tourism across the Negros Island Region.'}
                                    </Text>
                                </View>
                            </>
                        )}
                    </View>
                }
            />
            {storyOpen && (
                <StoryViewer
                    photos={photos}
                    author={content?.site_name || 'Discover NIR'}
                    logo={assetUrl(landing?.display.logo_url)}
                    title={title}
                    description={description}
                    onClose={() => setStoryOpen(false)}
                    onExplore={() => {
                        setStoryOpen(false);
                        explore({ kind: 'attraction', category: '' });
                    }}
                    onMap={() => {
                        setStoryOpen(false);
                        onMap();
                    }}
                />
            )}
        </>
    );
}

function FeedSkeleton() {
    const { width } = useWindowDimensions();

    return (
        <View accessibilityLabel="Loading" style={styles.skeleton}>
            <View style={styles.skeletonStories}>
                {[0, 1, 2, 3, 4].map((item) => <Skeleton key={item} style={styles.skeletonStory} />)}
            </View>
            <Skeleton style={[styles.skeletonHero, { height: Math.min(width, 470) }]} />
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1 },
    flex: { flex: 1 },
    item: { alignSelf: 'center' },
    banner: { paddingHorizontal: 16, paddingVertical: 10 },
    bannerText: { fontSize: 14, lineHeight: 20 },
    divider: { height: StyleSheet.hairlineWidth },
    notice: { margin: 14, marginBottom: 0, padding: 14, borderRadius: 16, gap: 10 },
    noticeText: { fontSize: 14, lineHeight: 20 },
    hero: { marginHorizontal: 14, marginTop: 14, borderRadius: 24, overflow: 'hidden', justifyContent: 'flex-end' },
    heroBody: { padding: 18, gap: 6 },
    kicker: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase' },
    heroTitle: { color: '#FFFFFF', fontSize: 30, lineHeight: 33, fontWeight: '800', letterSpacing: -1 },
    heroText: { color: 'rgba(255,255,255,0.9)', fontSize: 14.5, lineHeight: 21 },
    heroButtons: { flexDirection: 'row', gap: 10, marginTop: 8 },
    feedHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingTop: 22, paddingBottom: 4 },
    feedTitle: { fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
    seeAll: { fontSize: 14, fontWeight: '700' },
    promo: { marginHorizontal: 14, marginBottom: 22 },
    empty: { padding: 24, gap: 12, alignItems: 'center' },
    emptyText: { fontSize: 15, lineHeight: 22, textAlign: 'center' },
    loader: { paddingVertical: 28 },
    footer: { paddingHorizontal: 24, paddingTop: 10, paddingBottom: 34, alignItems: 'center', gap: 4 },
    footerName: { fontSize: 15, fontWeight: '800' },
    footerText: { fontSize: 13, lineHeight: 19, textAlign: 'center' },
    skeleton: { flex: 1 },
    skeletonStories: { flexDirection: 'row', gap: 14, padding: 14, overflow: 'hidden' },
    skeletonStory: { width: 68, height: 68, borderRadius: 34 },
    skeletonHero: { marginHorizontal: 14, borderRadius: 24 },
});
