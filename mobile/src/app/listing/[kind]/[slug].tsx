import { Image } from 'expo-image';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Linking,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
    useWindowDimensions,
} from 'react-native';

import { TouristReservationOffers } from '@/components/tourist-reservation-offers';
import {
    describeError,
    fetchListing,
    type Listing,
    type ListingKind,
} from '@/lib/api';
import { type Palette, usePalette } from '@/lib/theme';

const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const statusLabels: Record<string, string> = {
    open: 'Open',
    seasonal: 'Seasonal',
    temporarily_closed: 'Temporarily closed',
    permanently_closed: 'Permanently closed',
};

const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });

export default function ListingScreen() {
    const palette = usePalette();
    const { width } = useWindowDimensions();
    const params = useLocalSearchParams<{ kind: string; slug: string }>();
    const kind: ListingKind = params.kind === 'enterprise' ? 'enterprise' : 'attraction';
    const [listing, setListing] = useState<Listing | null>(null);
    const [error, setError] = useState<string | null>(null);

    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let active = true;
        fetchListing(kind, params.slug)
            .then((result) => active && setListing(result))
            .catch((reason: unknown) => active && setError(describeError(reason)));
        return () => {
            active = false;
        };
    }, [kind, params.slug, attempt]);

    const retry = () => {
        setError(null);
        setAttempt((count) => count + 1);
    };

    if (!listing) {
        return (
            <View style={styles.centered}>
                {error ? (
                    <>
                        <Text style={[styles.body, { color: palette.danger, textAlign: 'center' }]}>
                            {error}
                        </Text>
                        <Pressable onPress={retry} accessibilityRole="button">
                            <Text style={{ color: palette.brand, fontWeight: '600' }}>
                                Try again
                            </Text>
                        </Pressable>
                    </>
                ) : (
                    <ActivityIndicator color={palette.brand} />
                )}
            </View>
        );
    }

    const hours = [...(listing.hours ?? [])].sort((a, b) => a.day - b.day);
    const place = [listing.address, listing.barangay_name, listing.lgu.name]
        .filter(Boolean)
        .join(', ');
    const status = listing.operating_status
        ? (statusLabels[listing.operating_status] ?? listing.operating_status)
        : null;

    return (
        <ScrollView contentContainerStyle={styles.content}>
            <Stack.Screen options={{ title: listing.title }} />

            {listing.photos.length > 0 ? (
                <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
                    {listing.photos.map((photo) => (
                        <View key={photo.url} style={{ width }}>
                            <Image
                                source={photo.url}
                                accessibilityLabel={photo.alt_text ?? listing.title}
                                style={[styles.photo, { width }]}
                                contentFit="cover"
                                transition={150}
                            />
                            {photo.credit ? (
                                <Text style={[styles.credit, { color: palette.textMuted }]}>
                                    Photo: {photo.credit}
                                    {photo.license ? ` (${photo.license})` : ''}
                                </Text>
                            ) : null}
                        </View>
                    ))}
                </ScrollView>
            ) : null}

            <View style={styles.section}>
                <Text style={[styles.title, { color: palette.text }]}>{listing.title}</Text>
                <Text style={[styles.meta, { color: palette.textMuted }]}>
                    {[listing.category?.name, listing.lgu.name].filter(Boolean).join(' · ')}
                </Text>
                {status ? (
                    <Text style={[styles.status, { color: palette.brand }]}>{status}</Text>
                ) : null}
                {listing.closure_reason ? (
                    <Text style={[styles.body, { color: palette.danger }]}>
                        {listing.closure_reason}
                    </Text>
                ) : null}
                {listing.description ? (
                    <Text style={[styles.body, { color: palette.text }]}>
                        {listing.description}
                    </Text>
                ) : null}
            </View>

            {place ? (
                <Section title="Location" palette={palette}>
                    <Text style={[styles.body, { color: palette.text }]}>{place}</Text>
                </Section>
            ) : null}

            {hours.length > 0 ? (
                <Section title="Opening hours" palette={palette}>
                    {hours.map((entry) => (
                        <View key={entry.day} style={styles.row}>
                            <Text style={[styles.body, { color: palette.text }]}>
                                {days[entry.day]}
                            </Text>
                            <Text style={[styles.body, { color: palette.text }]}>
                                {entry.opens}–{entry.closes}
                            </Text>
                        </View>
                    ))}
                </Section>
            ) : null}

            {listing.rates && listing.rates.length > 0 ? (
                <Section title="Fees" palette={palette}>
                    {listing.rates.map((rate) => (
                        <View key={`${rate.label}-${rate.effective_from}`} style={styles.row}>
                            <Text style={[styles.body, { color: palette.text, flex: 1 }]}>
                                {rate.label}
                            </Text>
                            <Text style={[styles.body, { color: palette.text }]}>
                                {peso.format(Number(rate.amount))}
                            </Text>
                        </View>
                    ))}
                </Section>
            ) : null}

            <ChipSection title="Facilities" items={listing.facilities} palette={palette} />
            <ChipSection title="Services" items={listing.services} palette={palette} />

            {listing.kind === 'enterprise' && (
                <TouristReservationOffers key={listing.slug} slug={listing.slug}
                    rooms={listing.room_count} capacity={listing.guest_capacity} />
            )}

            {listing.accessibility ? (
                <Section title="Accessibility" palette={palette}>
                    <Text style={[styles.body, { color: palette.text }]}>
                        {listing.accessibility}
                    </Text>
                </Section>
            ) : null}

            <Contacts listing={listing} palette={palette} />
        </ScrollView>
    );
}

function Section({
    title,
    palette,
    children,
}: {
    title: string;
    palette: Palette;
    children: React.ReactNode;
}) {
    return (
        <View style={[styles.section, styles.divided, { borderColor: palette.border }]}>
            <Text style={[styles.heading, { color: palette.text }]}>{title}</Text>
            {children}
        </View>
    );
}

function ChipSection({
    title,
    items,
    palette,
}: {
    title: string;
    items?: string[];
    palette: Palette;
}) {
    if (!items || items.length === 0) {
        return null;
    }

    return (
        <Section title={title} palette={palette}>
            <View style={styles.chips}>
                {items.map((item) => (
                    <Text
                        key={item}
                        style={[styles.chip, { backgroundColor: palette.chip, color: palette.text }]}
                    >
                        {item}
                    </Text>
                ))}
            </View>
        </Section>
    );
}

function Contacts({ listing, palette }: { listing: Listing; palette: Palette }) {
    const actions = [
        listing.contact_phone && {
            label: `Call ${listing.contact_phone}`,
            url: `tel:${listing.contact_phone.replace(/[^\d+]/g, '')}`,
        },
        listing.contact_email && {
            label: `Email ${listing.contact_email}`,
            url: `mailto:${listing.contact_email}`,
        },
        listing.website &&
            /^https?:\/\//i.test(listing.website) && {
                label: 'Visit website',
                url: listing.website,
            },
    ].filter((action): action is { label: string; url: string } => Boolean(action));

    if (actions.length === 0) {
        return null;
    }

    return (
        <Section title="Contact" palette={palette}>
            {actions.map((action) => (
                <Pressable
                    key={action.url}
                    accessibilityRole="link"
                    onPress={() => void Linking.openURL(action.url).catch(() => undefined)}
                    style={[styles.contact, { borderColor: palette.brand }]}
                >
                    <Text style={{ color: palette.brand, fontWeight: '600' }}>
                        {action.label}
                    </Text>
                </Pressable>
            ))}
        </Section>
    );
}

const styles = StyleSheet.create({
    centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 },
    content: { paddingBottom: 40 },
    photo: { aspectRatio: 4 / 3 },
    credit: { fontSize: 11, paddingHorizontal: 16, paddingTop: 4 },
    section: { paddingHorizontal: 16, paddingVertical: 14, gap: 8 },
    divided: { borderTopWidth: StyleSheet.hairlineWidth },
    title: { fontSize: 24, fontWeight: '800' },
    meta: { fontSize: 14 },
    status: { fontSize: 14, fontWeight: '700' },
    heading: { fontSize: 16, fontWeight: '700' },
    body: { fontSize: 15, lineHeight: 22 },
    row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
        borderRadius: 999,
        paddingHorizontal: 12,
        paddingVertical: 6,
        fontSize: 13,
        overflow: 'hidden',
    },
    contact: {
        borderWidth: 1,
        borderRadius: 10,
        paddingVertical: 10,
        alignItems: 'center',
    },
});
