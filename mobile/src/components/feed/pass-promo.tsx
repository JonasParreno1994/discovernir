import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui';
import type { IconName } from '@/lib/icons';
import { deepGradient } from '@/lib/theme';

const features: [IconName, string][] = [
    ['qr-code-outline', 'Check in with one QR code when you arrive.'],
    ['sparkles-outline', 'Get attraction and stay suggestions that fit your interests and budget.'],
    ['calendar-outline', 'Request rooms and services, then follow each request.'],
];

/** Invites signed-out visitors to create a tourist account. */
export function PassPromo({ onRegister, onSignIn, style }: {
    onRegister: () => void;
    onSignIn: () => void;
    style?: object;
}) {
    return (
        <View style={[styles.card, { backgroundImage: deepGradient }, style]}>
            <View style={styles.badge}>
                <Ionicons name="qr-code" size={26} color="#20663F" />
            </View>
            <Text accessibilityRole="header" style={styles.title}>Carry your trip in one travel pass</Text>
            {features.map(([icon, text]) => (
                <View key={text} style={styles.feature}>
                    <Ionicons name={icon} size={19} color="#FFFFFF" />
                    <Text style={styles.featureText}>{text}</Text>
                </View>
            ))}
            <View style={styles.buttons}>
                <Button label="Create account" variant="light" onPress={onRegister} style={styles.button} />
                <Button label="Sign in" variant="ghost" onPress={onSignIn} style={styles.button} />
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    card: { borderRadius: 24, padding: 20, gap: 12 },
    badge: { width: 50, height: 50, borderRadius: 15, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
    title: { color: '#FFFFFF', fontSize: 23, lineHeight: 28, fontWeight: '800', letterSpacing: -0.5 },
    feature: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    featureText: { flex: 1, color: 'rgba(255,255,255,0.92)', fontSize: 14.5, lineHeight: 20 },
    buttons: { flexDirection: 'row', gap: 10, marginTop: 6 },
    button: { flex: 1 },
});
