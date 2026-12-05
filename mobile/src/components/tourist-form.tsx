import { type ReactNode, useState } from 'react';
import {
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    type TextInputProps,
    View,
} from 'react-native';

import { usePalette } from '@/lib/theme';
import { TouristApiError } from '@/lib/tourist-api';

export type TouristFieldErrors = Record<string, string[]>;

export type TouristOriginDraft = {
    type: '' | 'domestic' | 'foreign';
    country?: string;
    province?: string;
    municipality?: string;
};

export type TouristCompanionDraft = {
    name: string;
    birthdate: string;
    contact_number: string;
};

export function getTouristErrors(error: unknown) {
    if (error instanceof TouristApiError) {
        return { message: error.message, errors: error.errors };
    }

    return {
        message: error instanceof Error ? error.message : 'Something went wrong. Try again.',
        errors: {} as TouristFieldErrors,
    };
}

export function TouristForm({ title, description, children }: {
    title: string;
    description?: string;
    children: ReactNode;
}) {
    const palette = usePalette();

    return (
        <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.form}>
                <Text accessibilityRole="header" style={[styles.heading, { color: palette.text }]}>
                    {title}
                </Text>
                {description && <Text style={[styles.note, { color: palette.textMuted }]}>{description}</Text>}
                {children}
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

export function TouristError({ message }: { message?: string }) {
    const palette = usePalette();

    return message ? (
        <Text accessibilityRole="alert" style={[styles.note, { color: palette.danger }]}>
            {message}
        </Text>
    ) : null;
}

export function TouristInput({ label, error, secureTextEntry, style, ...props }: TextInputProps & {
    label: string;
    error?: string;
}) {
    const palette = usePalette();
    const [showPassword, setShowPassword] = useState(false);

    return (
        <View style={styles.field}>
            <Text style={[styles.label, { color: palette.text }]}>{label}</Text>
            <View style={styles.inputRow}>
                <TextInput
                    accessibilityLabel={label}
                    placeholderTextColor={palette.textMuted}
                    autoCorrect={false}
                    secureTextEntry={secureTextEntry && !showPassword}
                    {...props}
                    style={[
                        styles.input,
                        {
                            backgroundColor: palette.surface,
                            borderColor: error ? palette.danger : palette.border,
                            color: palette.text,
                        },
                        style,
                    ]}
                />
                {secureTextEntry && (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`${showPassword ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
                        onPress={() => setShowPassword((show) => !show)}
                        style={styles.showPassword}
                    >
                        <Text style={[styles.label, { color: palette.brand }]}>
                            {showPassword ? 'Hide' : 'Show'}
                        </Text>
                    </Pressable>
                )}
            </View>
            <TouristError message={error} />
        </View>
    );
}

export function TouristButton({ label, onPress, disabled = false, secondary = false, accessibilityLabel }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
    secondary?: boolean;
    accessibilityLabel?: string;
}) {
    const palette = usePalette();

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            accessibilityState={{ disabled }}
            disabled={disabled}
            onPress={onPress}
            style={({ pressed }) => [
                styles.button,
                { backgroundColor: secondary ? palette.surface : palette.brand, borderColor: palette.brand },
                (disabled || pressed) && styles.dimmed,
            ]}
        >
            <Text style={[styles.buttonLabel, { color: secondary ? palette.brand : palette.onBrand }]}>{label}</Text>
        </Pressable>
    );
}

export function TouristSection({ title, children }: { title: string; children: ReactNode }) {
    const palette = usePalette();

    return (
        <View style={[styles.section, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text accessibilityRole="header" style={[styles.sectionTitle, { color: palette.text }]}>
                {title}
            </Text>
            {children}
        </View>
    );
}

export function TouristChoice<T extends string>({ label, options, value, onChange, error }: {
    label: string;
    options: readonly { value: T; label: string }[];
    value: T | '';
    onChange: (value: T) => void;
    error?: string;
}) {
    const palette = usePalette();

    return (
        <View style={styles.field}>
            <Text style={[styles.label, { color: palette.text }]}>{label}</Text>
            <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.choices}>
                {options.map((option) => {
                    const checked = option.value === value;

                    return (
                        <Pressable
                            key={option.value}
                            accessibilityRole="radio"
                            accessibilityState={{ checked }}
                            onPress={() => onChange(option.value)}
                            style={[
                                styles.choice,
                                { borderColor: checked ? palette.brand : palette.border,
                                    backgroundColor: checked ? palette.chip : palette.surface },
                            ]}
                        >
                            <Text style={[styles.label, { color: checked ? palette.brand : palette.text }]}>
                                {option.label}
                            </Text>
                        </Pressable>
                    );
                })}
            </View>
            <TouristError message={error} />
        </View>
    );
}

export function TouristOriginFields({ value, onChange, errors = {}, children }: {
    value: TouristOriginDraft;
    onChange: (value: TouristOriginDraft) => void;
    errors?: TouristFieldErrors;
    children?: ReactNode;
}) {
    return (
        <TouristSection title="Place of Origin">
            <TouristChoice
                label="Where are you visiting from?"
                value={value.type}
                options={[
                    { label: 'Philippines', value: 'domestic' },
                    { label: 'Outside the Philippines', value: 'foreign' },
                ]}
                onChange={(type) => { if (type !== value.type) onChange({ type }); }}
                error={errors['origin.type']?.[0] ?? errors.origin?.[0]}
            />
            {value.type === 'domestic' && (
                <>
                    <TouristInput
                        label="Province"
                        value={value.province ?? ''}
                        onChangeText={(province) => onChange({ ...value, province })}
                        placeholder="e.g. Negros Occidental or Metro Manila"
                        error={errors['origin.province']?.[0]}
                        maxLength={120}
                    />
                    <TouristInput
                        label="City or Municipality"
                        value={value.municipality ?? ''}
                        onChangeText={(municipality) => onChange({ ...value, municipality })}
                        placeholder="e.g. Bacolod City"
                        error={errors['origin.municipality']?.[0]}
                        maxLength={120}
                    />
                </>
            )}
            {value.type === 'foreign' && (
                <TouristInput
                    label="Country"
                    value={value.country ?? ''}
                    onChangeText={(country) => onChange({ ...value, country })}
                    placeholder="e.g. Japan"
                    error={errors['origin.country']?.[0]}
                    maxLength={120}
                />
            )}
            {children}
        </TouristSection>
    );
}

function todayInManila(): string {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(new Date());

    return ['year', 'month', 'day'].map((type) => parts.find((part) => part.type === type)?.value).join('-');
}

export function TouristBirthdateInput({ value, onChangeText, error, today = todayInManila() }: {
    value: string;
    onChangeText: (value: string) => void;
    error?: string;
    today?: string;
}) {
    const palette = usePalette();
    const date = new Date(value);
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(value)
        && !Number.isNaN(date.getTime())
        && date.toISOString().slice(0, 10) === value
        && value >= '1900-01-01' && value <= today;
    const age = validDate
        ? Number(today.slice(0, 4)) - Number(value.slice(0, 4)) - Number(today.slice(5) < value.slice(5))
        : null;

    function formatBirthdate(text: string) {
        const digits = text.replace(/\D/g, '').slice(0, 8);
        onChangeText([digits.slice(0, 4), digits.slice(4, 6), digits.slice(6)].filter(Boolean).join('-'));
    }

    return (
        <View style={styles.field}>
            <TouristInput
                label="Birthdate"
                placeholder="YYYY-MM-DD"
                value={value}
                onChangeText={formatBirthdate}
                error={error}
                inputMode="numeric"
                maxLength={10}
            />
            {age !== null && <Text style={[styles.note, { color: palette.textMuted }]}>Age {age}</Text>}
        </View>
    );
}

export function TouristCompanionFields({ value, onChange, errors = {}, forTrip = false, maxCompanions = 50, today }: {
    value: TouristCompanionDraft[];
    onChange: (value: TouristCompanionDraft[]) => void;
    errors?: TouristFieldErrors;
    forTrip?: boolean;
    maxCompanions?: number;
    today?: string;
}) {
    const palette = usePalette();

    function update(index: number, key: keyof TouristCompanionDraft, text: string) {
        onChange(value.map((companion, position) => position === index ? { ...companion, [key]: text } : companion));
    }

    return (
        <TouristSection title={forTrip ? 'Travel Companions' : 'Register Solo or With Companions'}>
            <Text style={[styles.note, { color: palette.textMuted }]}>
                Add the people traveling with you. Leave this section empty if you’re traveling alone.
            </Text>
            <TouristError message={errors.companions?.[0]} />
            {value.map((companion, index) => {
                const field = `companions.${index}`;

                return (
                    <View style={[styles.companion, { borderColor: palette.border }]} key={index}>
                        <Text style={[styles.label, { color: palette.text }]}>Companion {index + 1}</Text>
                        <TouristInput
                            label="Full Name"
                            value={companion.name}
                            onChangeText={(name) => update(index, 'name', name)}
                            error={errors[`${field}.name`]?.[0]}
                            maxLength={255}
                        />
                        <TouristBirthdateInput
                            value={companion.birthdate}
                            onChangeText={(birthdate) => update(index, 'birthdate', birthdate)}
                            error={errors[`${field}.birthdate`]?.[0]}
                            today={today}
                        />
                        <TouristInput
                            label="Contact Number"
                            value={companion.contact_number}
                            onChangeText={(contact) => update(index, 'contact_number', contact)}
                            error={errors[`${field}.contact_number`]?.[0]}
                            keyboardType="phone-pad"
                            maxLength={32}
                        />
                        <TouristError message={errors[field]?.[0]} />
                        <TouristButton
                            label="Remove Companion"
                            accessibilityLabel={`Remove companion ${index + 1}`}
                            secondary
                            onPress={() => onChange(value.filter((_, position) => position !== index))}
                        />
                    </View>
                );
            })}
            <TouristButton
                label="Add Companion"
                disabled={value.length >= maxCompanions}
                secondary
                onPress={() => onChange([...value, { name: '', birthdate: '', contact_number: '' }])}
            />
        </TouristSection>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1 },
    form: { padding: 16, paddingBottom: 40, gap: 16, width: '100%', maxWidth: 640, alignSelf: 'center' },
    heading: { fontSize: 27, fontWeight: '700' },
    section: { padding: 16, borderWidth: 1, borderRadius: 14, gap: 14 },
    sectionTitle: { fontSize: 17, fontWeight: '700' },
    field: { gap: 6 },
    label: { fontSize: 14, fontWeight: '600' },
    note: { fontSize: 14, lineHeight: 20 },
    inputRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    input: { minHeight: 46, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, fontSize: 16, flex: 1, minWidth: 0 },
    showPassword: { padding: 9, minHeight: 44, justifyContent: 'center' },
    button: { minHeight: 46, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 10, padding: 10 },
    dimmed: { opacity: 0.65 },
    buttonLabel: { fontSize: 15, fontWeight: '700', textAlign: 'center' },
    choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    choice: { minHeight: 44, borderWidth: 1, borderRadius: 10, padding: 9, justifyContent: 'center' },
    companion: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 12 },
});
