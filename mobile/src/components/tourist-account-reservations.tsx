import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, Text, View } from 'react-native';

import { AccountFeedback, AccountText, useAccountAction } from '@/components/tourist-account-ui';
import { TouristButton, TouristSection } from '@/components/tourist-form';
import { usePalette } from '@/lib/theme';
import { cancelTouristReservation, getTouristReservations, TouristApiError, type TouristReservation } from '@/lib/tourist-api';
import { useTouristSession } from '@/lib/tourist-session';

const pesos = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });

const statuses: Record<string, string> = {
    pending: 'Pending',
    confirmed: 'Confirmed',
    declined: 'Declined',
    cancelled: 'Cancelled',
};

export function TouristReservationsPanel({ token }: { token: string }) {
    const palette = usePalette();
    const { expireSession } = useTouristSession();
    const [page, setPage] = useState(1);
    const [data, setData] = useState<Awaited<ReturnType<typeof getTouristReservations>> | null>(null);
    const [loading, setLoading] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [confirming, setConfirming] = useState<string | null>(null);
    const requestId = useRef(0);
    const { pending, run, error, success } = useAccountAction(token);

    const refresh = useCallback(async (quiet = false) => {
        const id = ++requestId.current;
        if (!quiet) {
            setLoading(true);
        }

        try {
            const result = await getTouristReservations(token, page);
            if (id === requestId.current) {
                setData(result);
                setLoadError(null);
            }
        } catch (reason) {
            if (id !== requestId.current) {
                return;
            }
            if (reason instanceof TouristApiError && reason.status === 401) {
                await expireSession(token);
            } else {
                setLoadError(reason instanceof Error ? reason.message : 'Could not load reservations.');
            }
        } finally {
            if (id === requestId.current) {
                setLoading(false);
            }
        }
    }, [expireSession, page, token]);

    useFocusEffect(useCallback(() => {
        void refresh();
        const timer = setInterval(() => {
            if (AppState.currentState === 'active') {
                void refresh(true);
            }
        }, 45_000);
        const subscription = AppState.addEventListener('change', (state) => {
            if (state === 'active') {
                void refresh(true);
            }
        });
        return () => {
            requestId.current++;
            clearInterval(timer);
            subscription.remove();
        };
    }, [refresh]));

    async function cancel(reservation: TouristReservation) {
        const cancelled = await run(() => cancelTouristReservation(token, reservation.reference), 'Reservation cancelled.');
        if (cancelled) {
            setConfirming(null);
            await refresh();
        }
    }

    const reservations = data?.reservations;

    return (
        <TouristSection title="Reservation History">
            <TouristButton label="Refresh Reservations" secondary disabled={loading || pending} onPress={() => void refresh()} />
            {loading && <ActivityIndicator color={palette.brand} />}
            <AccountFeedback error={loadError || error} success={success} />
            {!!reservations && !reservations.data.length && <AccountText>You have no reservations yet.</AccountText>}
            {reservations?.data.map((reservation) => (
                <View key={reservation.reference} style={[styles.reservation, { borderColor: palette.border }]}>
                    <View style={styles.heading}>
                        <Text style={[styles.offer, { color: palette.text }]}>{reservation.offer_name}</Text>
                        <Text style={[styles.badge, { backgroundColor: palette.chip, color: palette.brand }]}>
                            {statuses[reservation.status] ?? reservation.status}
                        </Text>
                    </View>
                    <AccountText>{reservation.business}</AccountText>
                    <AccountText>
                        {reservation.starts_on}
                        {reservation.offer_kind === 'nightly' ? ` to ${reservation.ends_on}` : ''}
                    </AccountText>
                    <AccountText>
                        {reservation.guests} guests · {reservation.units} units · {pesos.format(Number(reservation.total))}
                    </AccountText>
                    <Text selectable style={[styles.reference, { color: palette.textMuted }]}>{reservation.reference}</Text>
                    {reservation.can_cancel && (confirming === reservation.reference ? (
                        <>
                            <AccountText>Cancel this reservation?</AccountText>
                            <TouristButton label="Confirm Cancellation" disabled={loading || pending} onPress={() => void cancel(reservation)} />
                            <TouristButton label="Keep Reservation" secondary disabled={pending} onPress={() => setConfirming(null)} />
                        </>
                    ) : (
                        <TouristButton label="Cancel Reservation" secondary disabled={loading || pending} onPress={() => setConfirming(reservation.reference)} />
                    ))}
                </View>
            ))}
            {!!reservations && reservations.last_page > 1 && (
                <View style={styles.pagination}>
                    <AccountText>Page {reservations.current_page} of {reservations.last_page}</AccountText>
                    <View style={styles.pageButtons}>
                        <TouristButton label="Previous" secondary disabled={loading || pending || page <= 1} onPress={() => setPage(page - 1)} />
                        <TouristButton label="Next" secondary disabled={loading || pending || page >= reservations.last_page} onPress={() => setPage(page + 1)} />
                    </View>
                </View>
            )}
        </TouristSection>
    );
}

const styles = StyleSheet.create({
    reservation: { gap: 7, borderWidth: 1, borderRadius: 13, padding: 13 },
    heading: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
    offer: { fontSize: 15, lineHeight: 21, fontWeight: '700' },
    badge: { borderRadius: 20, paddingHorizontal: 9, paddingVertical: 4, fontSize: 12, fontWeight: '700' },
    reference: { fontSize: 12 },
    pagination: { alignItems: 'center', gap: 8 },
    pageButtons: { flexDirection: 'row', gap: 8 },
});
