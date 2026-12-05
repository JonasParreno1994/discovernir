import { File, Paths } from 'expo-file-system';
import { Image } from 'expo-image';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { AccountFeedback, AccountText, useAccountAction } from '@/components/tourist-account-ui';
import {
    TouristButton,
    TouristCompanionFields,
    TouristInput,
    TouristOriginFields,
    TouristSection,
    type TouristCompanionDraft,
    type TouristOriginDraft,
} from '@/components/tourist-form';
import { usePalette } from '@/lib/theme';
import {
    resendTouristVerification,
    startTouristTrip,
    touristQrUrl,
    updateTouristOrigin,
    type TouristAccount,
    type TouristOrigin as TouristOriginValue,
} from '@/lib/tourist-api';

type AccountPanelProps = {
    account: TouristAccount;
    token: string;
    refresh: () => Promise<void>;
};

const qrFilename = 'discover-nir-tourist-qr.png';

export async function saveTravelPass(token: string): Promise<void> {
    const headers = { Authorization: `Bearer ${token}` };

    if (Platform.OS === 'web') {
        const response = await fetch(touristQrUrl(), { headers });
        if (!response.ok) {
            throw new Error('Could not download your travel pass. Try again.');
        }

        const url = URL.createObjectURL(await response.blob());
        const link = document.createElement('a');
        link.href = url;
        link.download = qrFilename;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return;
    }

    if (!(await isAvailableAsync())) {
        throw new Error('Saving the travel pass is unavailable on this device.');
    }

    const destination = new File(Paths.cache, qrFilename);
    const file = await File.downloadFileAsync(touristQrUrl(), destination, { headers, idempotent: true });
    await shareAsync(file.uri, { mimeType: 'image/png', dialogTitle: 'Save or share your travel pass' });
}

export function TouristTravelPass({ account, token, refresh }: AccountPanelProps) {
    const palette = usePalette();
    const { pending, error, success, run } = useAccountAction(token);
    const [showCode, setShowCode] = useState(false);

    return (
        <TouristSection title="NIR Tourist Travel Pass">
            {!account.user.email_verified ? (
                <>
                    <AccountText>Verify your email to get your QR code and request reservations.</AccountText>
                    <TouristButton
                        label="Send Verification Email"
                        disabled={pending}
                        onPress={() => void run(
                            () => resendTouristVerification(token),
                            'Verification email sent. Open the link, then return here.',
                        )}
                    />
                    <TouristButton label="Refresh Verification Status" secondary onPress={() => void refresh()} />
                </>
            ) : account.visitQr ? (
                <>
                    <AccountText>
                        Show this code to enterprise staff when you arrive. They record your name, place of origin,
                        and travel companions at check-in.
                    </AccountText>
                    <View style={[styles.qrFrame, { backgroundColor: palette.chip }]}>
                        <Image
                            source={account.visitQr}
                            accessibilityLabel="Your tourist check-in QR code"
                            cachePolicy="none"
                            contentFit="contain"
                            style={styles.qr}
                        />
                    </View>
                    <TouristButton
                        label={Platform.OS === 'web' ? 'Download QR Code' : 'Save or Share QR Code'}
                        disabled={pending}
                        onPress={() => void run(() => saveTravelPass(token))}
                    />
                    <TouristButton
                        label={showCode ? 'Hide Manual Check-In Code' : 'Show Manual Check-In Code'}
                        secondary
                        onPress={() => setShowCode((previous) => !previous)}
                    />
                    {showCode && (
                        <Text selectable style={[styles.code, { color: palette.text, backgroundColor: palette.chip }]}>
                            {account.visitCode}
                        </Text>
                    )}
                </>
            ) : (
                <AccountText>Save your place of origin to get your QR code.</AccountText>
            )}
            <AccountFeedback error={error} success={success} />
        </TouristSection>
    );
}

export function TouristOrigin({ account, token, refresh }: AccountPanelProps) {
    const [origin, setOrigin] = useState<TouristOriginDraft>(account.origin ?? { type: '' });
    const [missingOrigin, setMissingOrigin] = useState(false);
    const { pending, errors, error, success, run } = useAccountAction(token);

    async function saveOrigin() {
        if (origin.type === '') {
            setMissingOrigin(true);
            return;
        }

        const details: TouristOriginValue = origin.type === 'foreign'
            ? { type: origin.type, country: origin.country ?? '' }
            : { type: origin.type, province: origin.province ?? '', municipality: origin.municipality ?? '' };

        if (await run(() => updateTouristOrigin(token, details), 'Place of origin saved.')) {
            await refresh();
        }
    }

    return (
        <TouristOriginFields
            value={origin}
            onChange={(value) => {
                setOrigin(value);
                setMissingOrigin(false);
            }}
            errors={missingOrigin ? { 'origin.type': ['Select where you are from.'] } : errors}
        >
            <AccountFeedback error={error} success={success} />
            <TouristButton label="Save Origin" disabled={pending} onPress={() => void saveOrigin()} />
        </TouristOriginFields>
    );
}

function CompanionNames({ names }: { names: string[] }) {
    const palette = usePalette();

    if (!names.length) {
        return <AccountText>No companions registered.</AccountText>;
    }

    return (
        <View style={styles.chips}>
            {names.map((name, index) => (
                <Text key={`${name}-${index}`} style={[styles.chip, { backgroundColor: palette.chip, color: palette.text }]}>
                    {name}
                </Text>
            ))}
        </View>
    );
}

export function TouristTrips({ account, token, refresh }: AccountPanelProps) {
    const palette = usePalette();
    const [showTripForm, setShowTripForm] = useState(false);
    const [startsOn, setStartsOn] = useState('');
    const [endsOn, setEndsOn] = useState('');
    const [companions, setCompanions] = useState<TouristCompanionDraft[]>([]);
    const { pending, error, success, errors, run } = useAccountAction(token);

    async function saveTrip() {
        const saved = await run(() => startTouristTrip(token, {
            travel_start_date: startsOn,
            travel_end_date: endsOn,
            companions,
        }), 'New trip saved.');

        if (saved) {
            setShowTripForm(false);
            setStartsOn('');
            setEndsOn('');
            setCompanions([]);
            await refresh();
        }
    }

    return (
        <>
            <TouristSection title="Current Travel Companions">
                <CompanionNames names={account.companionNames} />
                <TouristButton
                    label={showTripForm ? 'Close Trip Form' : 'Start a New Trip'}
                    secondary
                    disabled={pending}
                    onPress={() => setShowTripForm((previous) => !previous)}
                />
                {showTripForm && (
                    <>
                        <TouristInput
                            label="Travel Start Date"
                            value={startsOn}
                            onChangeText={setStartsOn}
                            placeholder="YYYY-MM-DD"
                            autoCapitalize="none"
                            maxLength={10}
                            error={errors.travel_start_date?.[0]}
                        />
                        <TouristInput
                            label="Travel End Date"
                            value={endsOn}
                            onChangeText={setEndsOn}
                            placeholder="YYYY-MM-DD"
                            autoCapitalize="none"
                            maxLength={10}
                            error={errors.travel_end_date?.[0]}
                        />
                        <TouristCompanionFields
                            value={companions}
                            onChange={setCompanions}
                            errors={errors}
                            maxCompanions={account.maxCompanions}
                            today={account.today}
                            forTrip
                        />
                        <TouristButton label="Save New Trip" disabled={pending} onPress={() => void saveTrip()} />
                    </>
                )}
                <AccountFeedback error={showTripForm ? error : null} success={success} />
            </TouristSection>

            <TouristSection title="Trip History">
                {account.trips.map((trip) => (
                    <View key={trip.id} style={[styles.trip, { borderColor: palette.border }]}>
                        <Text style={[styles.tripTitle, { color: palette.text }]}>
                            {trip.travelStartDate && trip.travelEndDate
                                ? `${trip.travelStartDate} to ${trip.travelEndDate}`
                                : `Saved ${trip.startedOn} · Travel dates unavailable`}
                            {trip.id === account.currentTripId ? ' · Current trip' : ''}
                        </Text>
                        <CompanionNames names={trip.companionNames} />
                    </View>
                ))}
                {account.registrationTrip && (
                    <View style={[styles.trip, { borderColor: palette.border }]}>
                        <Text style={[styles.tripTitle, { color: palette.text }]}>
                            At registration · {account.registrationTrip.startedOn}
                        </Text>
                        <CompanionNames names={account.registrationTrip.companionNames} />
                    </View>
                )}
                {!account.registrationTrip && !account.trips.length && <AccountText>No trips recorded yet.</AccountText>}
            </TouristSection>
        </>
    );
}

const styles = StyleSheet.create({
    qrFrame: { alignItems: 'center', borderRadius: 16, padding: 12 },
    qr: { width: '100%', maxWidth: 256, aspectRatio: 1, borderRadius: 10, backgroundColor: 'white' },
    code: { fontSize: 14, padding: 12, borderRadius: 10 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, fontSize: 13 },
    trip: { gap: 8, borderLeftWidth: 2, paddingLeft: 12, paddingVertical: 4 },
    tripTitle: { fontSize: 14, fontWeight: '700', lineHeight: 20 },
});
