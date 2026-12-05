import { useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { usePalette } from '@/lib/theme';
import { TouristApiError } from '@/lib/tourist-api';
import { useTouristSession } from '@/lib/tourist-session';

export function AccountText({ children }: { children: ReactNode }) {
    const palette = usePalette();
    return <Text style={[styles.body, { color: palette.textMuted }]}>{children}</Text>;
}

export function AccountFeedback({ error, success }: { error?: string | null; success?: string | null }) {
    const palette = usePalette();
    const message = error || success;

    if (!message) {
        return null;
    }

    return (
        <Text
            accessibilityRole={error ? 'alert' : undefined}
            accessibilityLiveRegion="polite"
            style={[styles.feedback, { color: error ? palette.danger : palette.brand }]}
        >
            {message}
        </Text>
    );
}

export function AccountChoice({
    label,
    selected,
    onPress,
    role = 'checkbox',
}: {
    label: string;
    selected: boolean;
    onPress: () => void;
    role?: 'checkbox' | 'radio';
}) {
    const palette = usePalette();
    return (
        <Pressable
            accessibilityRole={role}
            accessibilityState={{ checked: selected }}
            onPress={onPress}
            style={({ pressed }) => [
                styles.choice,
                { borderColor: selected ? palette.brand : palette.border },
                selected && { backgroundColor: palette.chip },
                pressed && { opacity: 0.8 },
            ]}
        >
            <Text style={[styles.choiceLabel, { color: selected ? palette.brand : palette.text }]}>
                {label}
            </Text>
        </Pressable>
    );
}

export function useAccountAction(token: string) {
    const { expireSession } = useTouristSession();
    const active = useRef(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);
    const [errors, setErrors] = useState<Record<string, string[]>>({});

    async function run(action: () => Promise<void>, message?: string): Promise<boolean> {
        if (active.current) {
            return false;
        }

        active.current = true;
        setPending(true);
        setError(null);
        setSuccess(null);
        setErrors({});
        try {
            await action();
            setSuccess(message ?? null);
            return true;
        } catch (reason) {
            if (reason instanceof TouristApiError) {
                if (reason.status === 401) {
                    await expireSession(token);
                }
                setErrors(reason.errors);
                setError(Object.values(reason.errors).flat()[0] ?? reason.message);
            } else {
                setError(reason instanceof Error ? reason.message : 'Something went wrong. Try again.');
            }
            return false;
        } finally {
            active.current = false;
            setPending(false);
        }
    }

    return { pending, error, success, errors, run };
}

const styles = StyleSheet.create({
    body: { fontSize: 14, lineHeight: 21 },
    feedback: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
    choice: {
        minHeight: 44,
        justifyContent: 'center',
        borderWidth: 1,
        borderRadius: 12,
        paddingHorizontal: 12,
        paddingVertical: 8,
    },
    choiceLabel: { fontSize: 14, fontWeight: '600', lineHeight: 19 },
});
