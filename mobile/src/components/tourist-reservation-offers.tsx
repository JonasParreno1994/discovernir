import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { getTouristErrors, TouristButton, TouristError, TouristInput } from '@/components/tourist-form';
import { usePalette } from '@/lib/theme';
import {
    getReservationOffers,
    type ReservationOffer,
    requestTouristReservation,
    TouristApiError,
} from '@/lib/tourist-api';
import { useTouristSession } from '@/lib/tourist-session';

const pesos = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });

export function TouristReservationOffers({ slug, rooms, capacity }: {
    slug: string;
    rooms?: number | null;
    capacity?: number | null;
}) {
    const palette = usePalette();
    const router = useRouter();
    const { token, loading, expireSession } = useTouristSession();
    const [offers, setOffers] = useState<ReservationOffer[] | null>(null);
    const [today, setToday] = useState('');
    const [loadError, setLoadError] = useState(false);
    const [retry, setRetry] = useState(0);
    const [selected, setSelected] = useState<ReservationOffer | null>(null);
    const [start, setStart] = useState('');
    const [end, setEnd] = useState('');
    const [guests, setGuests] = useState('1');
    const [units, setUnits] = useState('1');
    const [pending, setPending] = useState(false);
    const [sent, setSent] = useState(false);
    const [verifyEmail, setVerifyEmail] = useState(false);
    const [formError, setFormError] = useState<{ message: string; errors: Record<string, string[]> } | null>(null);

    useEffect(() => {
        let current = true;
        getReservationOffers(slug).then((result) => {
            if (current) {
                setOffers(result.offers);
                setToday(result.today);
            }
        }).catch(() => {
            if (current) setLoadError(true);
        });
        return () => { current = false; };
    }, [slug, retry]);

    function choose(offer: ReservationOffer) {
        setSelected(offer);
        setSent(false);
        setStart(today);
        setEnd('');
        setFormError(null);
    }

    async function submit() {
        if (!token || !selected || pending) return;

        setFormError(null);
        setVerifyEmail(false);
        setPending(true);
        try {
            await requestTouristReservation(token, slug, {
                offer_id: selected.id,
                starts_on: start,
                ...(selected.kind === 'nightly' ? { ends_on: end } : {}),
                units,
                guests,
            });
            setSent(true);
            setSelected(null);
        } catch (error) {
            if (error instanceof TouristApiError && error.status === 401) {
                await expireSession(token);
            }
            if (error instanceof TouristApiError && error.status === 403) setVerifyEmail(true);
            setFormError(getTouristErrors(error));
        } finally {
            setPending(false);
        }
    }

    // Signing in returns here so the visitor can finish the reservation. The profile is a tab under this screen.
    const signIn = () => router.push('/tourist/login');
    const openAccount = () => router.dismissTo('/pass');

    return (
        <View style={styles.section}>
            <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>Rooms and rates</Text>
            {rooms != null && <Text style={{ color: palette.textMuted }}>Total rooms {rooms}</Text>}
            {capacity != null && <Text style={{ color: palette.textMuted }}>Guest capacity {capacity}</Text>}
            {loadError ? (
                <>
                    <TouristError message="Could not load reservation offers." />
                    <TouristButton label="Try again" secondary onPress={() => {
                        setLoadError(false);
                        setRetry((count) => count + 1);
                    }} />
                </>
            ) : offers?.length === 0 && rooms == null && capacity == null ? (
                <Text style={{ color: palette.textMuted }}>Room details are currently unavailable.</Text>
            ) : null}
            {offers?.map((offer) => (
                <View key={offer.id} style={[styles.offer, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                    {offer.photos.length > 0 && (
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photos}>
                            {offer.photos.map((url, index) => <Image
                                key={url} source={url} style={styles.photo} contentFit="cover"
                                accessibilityLabel={`${offer.name} photo ${index + 1}`}
                            />)}
                        </ScrollView>
                    )}
                    <Text style={[styles.offerTitle, { color: palette.text }]}>{offer.name}</Text>
                    <Text style={{ color: palette.text }}>
                        {pesos.format(Number(offer.price))} per unit per {offer.kind === 'nightly' ? 'night' : 'day'} · Up to {offer.capacity} guests per unit
                    </Text>
                    {offer.bed_setup ? <Text style={{ color: palette.textMuted }}>Beds {offer.bed_setup}</Text> : null}
                    {offer.area_sqm != null ? <Text style={{ color: palette.textMuted }}>{offer.area_sqm} m²</Text> : null}
                    {offer.amenities ? <Text style={{ color: palette.textMuted }}>{offer.amenities}</Text> : null}
                    {offer.description ? <Text style={{ color: palette.textMuted }}>{offer.description}</Text> : null}
                    {token && selected?.id !== offer.id && <TouristButton
                        label={`Reserve ${offer.name}`} secondary disabled={pending} onPress={() => choose(offer)}
                    />}
                    {token && selected?.id === offer.id && (
                        <View style={styles.fields}>
                            <TouristInput label={offer.kind === 'nightly' ? 'Check-in date' : 'Visit date'}
                                placeholder="YYYY-MM-DD" value={start} onChangeText={setStart} error={formError?.errors.starts_on?.[0]}
                                editable={!pending} />
                            {offer.kind === 'nightly' && <TouristInput label="Checkout date" placeholder="YYYY-MM-DD"
                                value={end} onChangeText={setEnd} error={formError?.errors.ends_on?.[0]} editable={!pending} />}
                            <TouristInput label="Units" keyboardType="number-pad" value={units} onChangeText={setUnits}
                                error={formError?.errors.units?.[0]} editable={!pending} />
                            <TouristInput label="Guests" keyboardType="number-pad" value={guests} onChangeText={setGuests}
                                error={formError?.errors.guests?.[0]} editable={!pending} />
                            <TouristError message={formError?.message} />
                            {verifyEmail && <TouristButton label="Verify Email in Tourist Account" secondary onPress={openAccount} />}
                            <TouristButton label={pending ? 'Requesting…' : 'Request Reservation'} disabled={pending}
                                onPress={() => void submit()} />
                        </View>
                    )}
                </View>
            ))}
            {Boolean(offers?.length) && !loading && !token && <TouristButton label="Sign In to Reserve" onPress={signIn} />}
            {sent && (
                <>
                    <Text accessibilityLiveRegion="polite" style={{ color: palette.text }}>
                        Reservation requested. The business will review it.
                    </Text>
                    <TouristButton label="View My Reservations" secondary onPress={() => router.dismissTo({
                        pathname: '/tourist', params: { tab: 'reservations' },
                    })} />
                </>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    section: { padding: 16, gap: 12 },
    title: { fontSize: 18, fontWeight: '700' },
    offer: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 8 },
    offerTitle: { fontSize: 16, fontWeight: '700' },
    photos: { gap: 8 },
    photo: { width: 190, height: 115, borderRadius: 8 },
    fields: { gap: 10, marginTop: 6 },
});
