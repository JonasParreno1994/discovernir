import { ScrollView, Text, View } from 'react-native';

import { TouristPreferenceForm } from '@/components/tourist-account-preferences';
import { usePalette } from '@/lib/theme';
import type { TouristAccount } from '@/lib/tourist-api';

export function TouristPreferenceSetup({ account, token, refresh, onComplete }: {
    account: TouristAccount;
    token: string;
    refresh: () => Promise<void>;
    onComplete: () => void;
}) {
    const palette = usePalette();
    return (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}>
            <View style={{ backgroundColor: palette.chip, borderRadius: 16, padding: 16, gap: 6 }}>
                <Text accessibilityRole="header" style={{ color: palette.text, fontSize: 22, fontWeight: '800' }}>
                    Set up your travel preferences
                </Text>
                <Text style={{ color: palette.textMuted, fontSize: 15, lineHeight: 22 }}>
                    Choose at least one activity or attraction type to finish setting up your account and get recommendations.
                </Text>
            </View>
            <TouristPreferenceForm account={account} token={token} refresh={refresh} required onComplete={onComplete} />
        </ScrollView>
    );
}
