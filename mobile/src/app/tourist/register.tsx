import { getDocumentAsync, type DocumentPickerAsset } from 'expo-document-picker';
import { File } from 'expo-file-system';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Text } from 'react-native';

import { TouristIdCamera } from '@/components/tourist-id-camera';
import {
    getTouristErrors,
    TouristBirthdateInput,
    TouristButton,
    TouristChoice,
    TouristCompanionFields,
    type TouristCompanionDraft,
    TouristError,
    type TouristFieldErrors,
    TouristForm,
    TouristInput,
    type TouristOriginDraft,
    TouristOriginFields,
    TouristSection,
} from '@/components/tourist-form';
import { usePalette } from '@/lib/theme';
import { touristRequest } from '@/lib/tourist-api';
import { useTouristSession } from '@/lib/tourist-session';

type RegistrationOptions = {
    documentTypes: Record<string, string>;
    maxCompanions: number;
    passwordRules: string;
    today: string;
};

type DocumentDraft = { type: string; asset?: DocumentPickerAsset };

const MAX_DOCUMENT_BYTES = 3 * 1024 * 1024;
const mimeTypes: Record<string, string> = {
    pdf: 'application/pdf',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
};

function documentMimeType(name: string): string | undefined {
    const extension = name.toLowerCase().split('.').at(-1);
    return extension ? mimeTypes[extension] : undefined;
}

function appendDocument(form: FormData, field: string, asset: DocumentPickerAsset) {
    if (Platform.OS === 'web' && asset.file) {
        form.append(field, asset.file, asset.name);
        return;
    }

    // Expo fetch reads the File's bytes when it builds the multipart body.
    form.append(field, new File(asset.uri));
}

function removeCachedDocument(uri: string) {
    try {
        const file = new File(uri);
        if (file.exists) file.delete();
    } catch {
        // The device can reclaim its document cache if the file is busy.
    }
}

export default function RegisterTouristScreen() {
    const palette = usePalette();
    const { token, loading, register } = useTouristSession();
    const [name, setName] = useState('');
    const [birthdate, setBirthdate] = useState('');
    const [contactNumber, setContactNumber] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [passwordConfirmation, setPasswordConfirmation] = useState('');
    const [origin, setOrigin] = useState<TouristOriginDraft>({ type: '' });
    const [companions, setCompanions] = useState<TouristCompanionDraft[]>([]);
    const [documents, setDocuments] = useState<DocumentDraft[]>([{ type: '' }, { type: '' }]);
    const [options, setOptions] = useState<RegistrationOptions | null>(null);
    const [retryOptions, setRetryOptions] = useState(0);
    const [optionsError, setOptionsError] = useState('');
    const [errors, setErrors] = useState<TouristFieldErrors>({});
    const [message, setMessage] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [pickingDocument, setPickingDocument] = useState(false);
    const [cameraDocument, setCameraDocument] = useState<number | null>(null);
    const cachedDocuments = useRef(new Set<string>());

    useEffect(() => {
        const files = cachedDocuments.current;
        return () => {
            files.forEach(removeCachedDocument);
            files.clear();
        };
    }, []);

    // A new account lands on the profile tab, where the travel pass explains email verification.
    useEffect(() => {
        if (token) router.dismissTo('/tourist');
    }, [token]);

    useEffect(() => {
        if (loading || token) return;

        let active = true;
        touristRequest<RegistrationOptions>('/registration')
            .then((data) => { if (active) setOptions(data); })
            .catch((error: unknown) => { if (active) setOptionsError(getTouristErrors(error).message); });

        return () => { active = false; };
    }, [loading, retryOptions, token]);

    function updateDocument(index: number, patch: Partial<DocumentDraft>) {
        setDocuments((current) => current.map((document, position) => position === index ? { ...document, ...patch } : document));
    }

    function selectDocument(index: number, asset: DocumentPickerAsset) {
        const field = `documents.${index}.file`;
        if (Platform.OS === 'web' && asset.file) URL.revokeObjectURL(asset.uri);
        if (Platform.OS !== 'web') cachedDocuments.current.add(asset.uri);
        if (!documentMimeType(asset.name) || (asset.size ?? 0) > MAX_DOCUMENT_BYTES) {
            if (cachedDocuments.current.delete(asset.uri)) removeCachedDocument(asset.uri);
            setErrors((current) => ({ ...current, [field]: ['Choose a PDF, JPEG, or PNG file up to 3 MB.'] }));
            return;
        }

        const previous = documents[index].asset?.uri;
        if (previous && previous !== asset.uri && cachedDocuments.current.delete(previous)) removeCachedDocument(previous);
        updateDocument(index, { asset });
        setErrors((current) => ({ ...current, [field]: [] }));
    }

    async function chooseDocument(index: number) {
        const field = `documents.${index}.file`;
        setPickingDocument(true);
        try {
            const result = await getDocumentAsync({
                type: ['application/pdf', 'image/jpeg', 'image/png'],
                // Keep both files readable while the user selects documents and completes the form.
                copyToCacheDirectory: Platform.OS !== 'web',
                base64: false,
            });
            if (result.canceled) return;

            selectDocument(index, result.assets[0]);
        } catch {
            setErrors((current) => ({ ...current, [field]: ['Could not open the file picker. Try again.'] }));
        } finally {
            setPickingDocument(false);
        }
    }

    async function submit() {
        const documentErrors: TouristFieldErrors = {};
        documents.forEach(({ type, asset }, index) => {
            if (!type) documentErrors[`documents.${index}.type`] = ['Select a document type.'];
            if (!asset) documentErrors[`documents.${index}.file`] = ['Choose an identity document.'];
            else if (Platform.OS !== 'web' && !new File(asset.uri).exists) {
                documentErrors[`documents.${index}.file`] = ['This file is no longer readable. Choose it again.'];
            }
        });
        if (Object.keys(documentErrors).length > 0) {
            setErrors(documentErrors);
            setMessage('Choose both identity documents to continue.');
            return;
        }

        const form = new FormData();
        Object.entries({
            name, birthdate, contact_number: contactNumber, email, password, password_confirmation: passwordConfirmation,
        }).forEach(([field, value]) => form.append(field, value));
        Object.entries(origin).forEach(([field, value]) => {
            if (value !== undefined) form.append(`origin[${field}]`, value);
        });
        companions.forEach((companion, index) => {
            Object.entries(companion).forEach(([field, value]) => form.append(`companions[${index}][${field}]`, value));
        });
        documents.forEach(({ type, asset }, index) => {
            form.append(`documents[${index}][type]`, type);
            if (asset) appendDocument(form, `documents[${index}][file]`, asset);
        });

        setSubmitting(true);
        setMessage('');
        setErrors({});
        try {
            await register(form);
        } catch (error) {
            const feedback = getTouristErrors(error);
            setErrors(feedback.errors);
            setMessage(feedback.message);
            if (!Object.keys(feedback.errors).some((field) => field.startsWith('documents.'))) {
                setPassword('');
                setPasswordConfirmation('');
            }
        } finally {
            setSubmitting(false);
        }
    }

    if (token) return null;

    const documentChoices = Object.entries(options?.documentTypes ?? {}).map(([value, label]) => ({ value, label }));

    return (
        <TouristForm title="Create a Tourist Account" description="Upload two different identity documents to create your account.">
            {options ? (
                <>
                    <TouristSection title="Personal Details">
                        <TouristInput label="Full Name" value={name} onChangeText={setName} error={errors.name?.[0]} autoComplete="name" maxLength={255} />
                        <TouristBirthdateInput value={birthdate} onChangeText={setBirthdate} error={errors.birthdate?.[0]} today={options.today} />
                        <TouristInput label="Contact Number" value={contactNumber} onChangeText={setContactNumber} error={errors.contact_number?.[0]} autoComplete="tel" keyboardType="phone-pad" maxLength={32} />
                        <TouristInput label="Email Address" value={email} onChangeText={setEmail} error={errors.email?.[0]} autoComplete="email" autoCapitalize="none" keyboardType="email-address" maxLength={255} />
                        <TouristInput label="Password" value={password} onChangeText={setPassword} error={errors.password?.[0]} autoComplete="new-password" passwordRules={options.passwordRules} secureTextEntry />
                        <TouristInput label="Confirm Password" value={passwordConfirmation} onChangeText={setPasswordConfirmation} error={errors.password_confirmation?.[0]} autoComplete="new-password" secureTextEntry />
                    </TouristSection>
                    <TouristOriginFields value={origin} onChange={setOrigin} errors={errors} />
                    <TouristCompanionFields value={companions} onChange={setCompanions} errors={errors} today={options.today} maxCompanions={options.maxCompanions} />
                    <TouristSection title="Identity Documents">
                        <Text style={{ color: palette.textMuted }}>Use PDF, JPEG, or PNG files up to 3 MB each. The server discards the files after validation.</Text>
                        <TouristError message={errors.documents?.[0]} />
                        {documents.map((document, index) => (
                            <TouristSection title={index === 0 ? 'First Document' : 'Second Document'} key={index}>
                                <TouristChoice
                                    label="Document Type"
                                    options={documentChoices}
                                    value={document.type}
                                    onChange={(type) => updateDocument(index, { type })}
                                    error={errors[`documents.${index}.type`]?.[0]}
                                />
                                {document.asset && <Text style={{ color: palette.text }}>{document.asset.name}</Text>}
                                <TouristButton
                                    label={document.asset ? 'Replace File' : 'Choose File'}
                                    accessibilityLabel={index === 0 ? 'Choose first document file' : 'Choose second document file'}
                                    onPress={() => { void chooseDocument(index); }}
                                    disabled={pickingDocument || submitting}
                                    secondary
                                />
                                {Platform.OS !== 'web' && <TouristButton label="Take ID Photo" secondary
                                    accessibilityLabel={`Take a photo of the ${index === 0 ? 'first' : 'second'} ID`}
                                    onPress={() => setCameraDocument(index)} disabled={pickingDocument || submitting} />}
                                <TouristError message={errors[`documents.${index}.file`]?.[0]} />
                            </TouristSection>
                        ))}
                    </TouristSection>
                    <TouristError message={message} />
                    <TouristButton label={submitting ? 'Creating Account…' : 'Create Tourist Account'} onPress={() => { void submit(); }} disabled={submitting || pickingDocument} />
                </>
            ) : optionsError ? (
                <>
                    <TouristError message={optionsError} />
                    <TouristButton label="Try Again" onPress={() => { setOptionsError(''); setRetryOptions((count) => count + 1); }} />
                </>
            ) : (
                <ActivityIndicator accessibilityLabel="Loading registration form" color={palette.brand} />
            )}
            <TouristButton label="Already Have an Account? Sign In" onPress={() => router.replace('/tourist/login')} secondary disabled={submitting} />
            {cameraDocument !== null && <TouristIdCamera label={cameraDocument === 0 ? 'first-id' : 'second-id'}
                onClose={() => setCameraDocument(null)} onCapture={(asset) => {
                    selectDocument(cameraDocument, asset);
                    setCameraDocument(null);
                }} />}
        </TouristForm>
    );
}
