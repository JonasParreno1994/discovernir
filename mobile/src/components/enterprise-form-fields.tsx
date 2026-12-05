import Ionicons from '@expo/vector-icons/Ionicons';
import { getDocumentAsync, type DocumentPickerAsset } from 'expo-document-picker';
import { useState } from 'react';
import { FlatList, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { PlaceRow, SearchField } from '@/components/place-sheet';
import { TouristButton, TouristError, TouristInput } from '@/components/tourist-form';
import { Sheet } from '@/components/ui';
import { usePalette } from '@/lib/theme';

export type EnterpriseChoice = { id: number; name: string };
const documentMimeTypes: Record<string, string> = {
    pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
};

export const documentLimit = 7 * 1024 * 1024;

function documentType(filename: string) {
    return documentMimeTypes[filename.toLowerCase().split('.').at(-1) ?? ''];
}

export function appendEnterpriseDocument(form: FormData, field: string, asset: DocumentPickerAsset) {
    if (Platform.OS === 'web' && asset.file) {
        form.append(field, asset.file, asset.name);
        return;
    }

    form.append(field, { uri: asset.uri, name: asset.name, type: documentType(asset.name) } as unknown as Blob);
}

export function EnterprisePicker({ label, choices, value, onChange, error, disabled = false }: {
    label: string;
    choices: readonly EnterpriseChoice[];
    value: string;
    onChange: (id: string) => void;
    error?: string;
    disabled?: boolean;
}) {
    const palette = usePalette();
    const [visible, setVisible] = useState(false);
    const [query, setQuery] = useState('');
    const name = choices.find((choice) => String(choice.id) === value)?.name;
    const term = query.trim().toLocaleLowerCase();
    const shownChoices = choices.filter((choice) => choice.name.toLocaleLowerCase().includes(term));
    const inactive = disabled || choices.length === 0;

    return (
        <View style={styles.field}>
            <Text style={[styles.label, { color: palette.text }]}>{label}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${name ?? 'Select'}`}
                accessibilityState={{ disabled: inactive, expanded: visible }} disabled={inactive}
                onPress={() => { setQuery(''); setVisible(true); }}
                style={[styles.picker, { borderColor: error ? palette.danger : palette.border, backgroundColor: palette.surface }] }>
                <Text style={[styles.pickerName, { color: name ? palette.text : palette.textMuted }]}>{name ?? `Select ${label.toLowerCase()}`}</Text>
                <Ionicons name="chevron-down" size={18} color={palette.textMuted} />
            </Pressable>
            <TouristError message={error} />
            <Sheet visible={visible} onClose={() => setVisible(false)} title={label} tall>
                <View style={styles.search}>
                    <SearchField value={query} onChangeText={setQuery} placeholder={`Search ${label.toLowerCase()}`} />
                </View>
                <FlatList data={shownChoices} style={styles.choices} keyExtractor={(choice) => String(choice.id)} keyboardShouldPersistTaps="handled"
                    renderItem={({ item }) => (
                        <PlaceRow label={item.name} selected={String(item.id) === value} onPress={() => {
                            onChange(String(item.id));
                            setVisible(false);
                        }} />
                    )}
                    ListEmptyComponent={<Text style={[styles.empty, { color: palette.textMuted }]}>No matching results.</Text>} />
            </Sheet>
        </View>
    );
}

export function EnterpriseDateInput({ label, value, onChange, error, editable }: {
    label: string; value: string; onChange: (text: string) => void; error?: string; editable: boolean;
}) {
    return (
        <TouristInput label={label} value={value} error={error} editable={editable}
            placeholder="YYYY-MM-DD" keyboardType="number-pad" maxLength={10}
            onChangeText={(text) => {
                const digits = text.replace(/\D/g, '').slice(0, 8);
                onChange([digits.slice(0, 4), digits.slice(4, 6), digits.slice(6, 8)].filter(Boolean).join('-'));
            }} />
    );
}

export function EnterpriseDocumentField({ label, asset, saved, error, disabled, onChange }: {
    label: string;
    asset?: DocumentPickerAsset;
    saved?: boolean;
    error?: string;
    disabled: boolean;
    onChange: (asset?: DocumentPickerAsset) => void;
}) {
    const palette = usePalette();
    const [message, setMessage] = useState('');
    const [picking, setPicking] = useState(false);

    async function pick() {
        if (picking || disabled) return;
        setPicking(true);
        try {
            const result = await getDocumentAsync({ type: Object.values(documentMimeTypes), copyToCacheDirectory: false, base64: false });
            if (result.canceled) return;
            const selected = result.assets[0];
            if (Platform.OS === 'web' && selected.file) URL.revokeObjectURL(selected.uri);
            if (!documentType(selected.name) || (selected.size ?? 0) > 5 * 1024 * 1024) {
                setMessage('Choose a PDF, JPG, or PNG file up to 5 MB.');
                return;
            }
            setMessage('');
            onChange(selected);
        } catch {
            setMessage('Could not open the document picker. Try again.');
        } finally {
            setPicking(false);
        }
    }

    return (
        <View style={styles.field}>
            <Text style={[styles.label, { color: palette.text }]}>{label}</Text>
            {(asset || saved) && (
                <Text style={{ color: palette.textMuted }}>{asset?.name ?? 'Current file will be kept.'}</Text>
            )}
            <TouristButton label={asset || saved ? 'Choose Replacement File' : 'Choose File'} accessibilityLabel={`Choose file for ${label.toLowerCase()}`}
                secondary onPress={() => void pick()} disabled={disabled || picking} />
            {asset && <TouristButton label="Remove Selected File" accessibilityLabel={`Remove selected file for ${label.toLowerCase()}`}
                secondary onPress={() => { onChange(undefined); setMessage(''); }} disabled={disabled || picking} />}
            <TouristError message={message || error} />
        </View>
    );
}

export function EnterpriseCheckbox({ label, checked, disabled, onChange, error }: {
    label: string; checked: boolean; disabled: boolean; onChange: (next: boolean) => void; error?: string;
}) {
    const palette = usePalette();
    return (
        <View style={styles.field}>
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked, disabled }} disabled={disabled}
                style={[styles.picker, { borderColor: error ? palette.danger : palette.border }]}
                onPress={() => onChange(!checked)}>
                <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={23} color={palette.brand} />
                <Text style={[styles.pickerName, { color: palette.text }]}>{label}</Text>
            </Pressable>
            <TouristError message={error} />
        </View>
    );
}

const styles = StyleSheet.create({
    field: { gap: 7 },
    label: { fontSize: 14, fontWeight: '700' },
    picker: { minHeight: 48, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 9 },
    pickerName: { flex: 1, fontSize: 15 },
    search: { paddingHorizontal: 16, paddingBottom: 8 },
    choices: { flex: 1 },
    empty: { padding: 16 },
});
