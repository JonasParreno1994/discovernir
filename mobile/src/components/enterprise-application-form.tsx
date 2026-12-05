import type { DocumentPickerAsset } from 'expo-document-picker';
import { type ReactNode, useState } from 'react';
import { StyleSheet, Text, type TextInputProps, View } from 'react-native';

import {
    appendEnterpriseDocument, documentLimit, type EnterpriseChoice, EnterpriseCheckbox, EnterpriseDateInput,
    EnterpriseDocumentField, EnterprisePicker,
} from '@/components/enterprise-form-fields';
import { EnterpriseLocationPin } from '@/components/enterprise-location-pin';
import {
    getTouristErrors, TouristButton, TouristError, type TouristFieldErrors, TouristForm, TouristInput, TouristSection,
} from '@/components/tourist-form';
import { usePalette } from '@/lib/theme';

const businessFields = ['legal_name', 'trade_name', 'establishment_type', 'business_phone', 'business_email', 'category_id'] as const;
const locationFields = ['province_id', 'lgu_id', 'barangay_id', 'address', 'latitude', 'longitude'] as const;
const representativeFields = ['representative_name', 'representative_position', 'representative_phone', 'email', 'password', 'password_confirmation'] as const;
const permitFields = ['permit_number', 'permit_expires_on', 'accreditation_number', 'accreditation_expires_on'] as const;
type TextField = (typeof businessFields | typeof locationFields | typeof representativeFields | typeof permitFields)[number];
type Draft = Record<TextField, string>;
type ApplicationValue = Partial<Record<TextField, string | number | null>>;

export type EnterpriseApplication = ApplicationValue & {
    reference: string;
    version: number;
    status: string;
    trade_name: string;
    legal_name: string;
    establishment_type: string;
    category: string;
    lgu: string;
    province: string;
    lgu_id: number;
    barangay: string;
    address: string;
    has_permit: boolean;
    has_authorization: boolean;
    has_directory_link: boolean;
    is_example: boolean;
    organization_id?: number | null;
    created_at: string;
    submission_email: string;
};

export type EnterpriseApplicationOptions = {
    provinces: EnterpriseChoice[];
    lgus: (EnterpriseChoice & { province_id: number })[];
    barangays: (EnterpriseChoice & { lgu_id: number })[];
    categories: EnterpriseChoice[];
    passwordRules?: string;
    representativeEmail?: string;
    application?: EnterpriseApplication;
};

const sections = [
    { title: 'Establishment Details', fields: businessFields },
    { title: 'Business Location', fields: locationFields },
    { title: 'Authorized Representative', fields: [...representativeFields, 'authorized'] },
    { title: 'Business Permit and Documents', fields: [...permitFields, 'permit_document', 'authorization_document', 'version'] },
];
type DocumentField = 'permit_document' | 'authorization_document';

function initialDraft(application?: EnterpriseApplication): Draft {
    const keys = [...businessFields, ...locationFields, ...representativeFields, ...permitFields];
    return Object.fromEntries(keys.map((key) => [key, String(application?.[key] ?? '')])) as Draft;
}

export function EnterpriseApplicationForm({ options, mode, onSubmit, onCancel }: {
    options: EnterpriseApplicationOptions;
    mode: 'register' | 'apply' | 'resubmit';
    onSubmit: (form: FormData) => Promise<void>;
    onCancel: () => void;
}) {
    const palette = usePalette();
    const { application, categories, provinces, lgus, barangays, representativeEmail, passwordRules } = options;
    const registering = mode === 'register';
    const [draft, setDraft] = useState(() => initialDraft(application));
    const [authorized, setAuthorized] = useState(false);
    const [documents, setDocuments] = useState<Partial<Record<DocumentField, DocumentPickerAsset>>>({});
    const [step, setStep] = useState(0);
    const [submitting, setSubmitting] = useState(false);
    const [message, setMessage] = useState('');
    const [errors, setErrors] = useState<TouristFieldErrors>({});
    const lguId = application?.lgu_id ?? Number(draft.lgu_id);
    const stepIsLast = step === sections.length - 1;

    function change(key: TextField, value: string) {
        setDraft((previous) => ({ ...previous, [key]: value }));
        setErrors((previous) => ({ ...previous, [key]: [] }));
    }

    function changeDocument(key: DocumentField, asset?: DocumentPickerAsset) {
        setDocuments((previous) => ({ ...previous, [key]: asset }));
        setErrors((previous) => ({ ...previous, [key]: [] }));
    }

    function field(key: TextField, label: string, props?: TextInputProps) {
        return <TouristInput {...props} key={key} label={label} value={draft[key]} editable={!submitting}
            error={errors[key]?.[0]} onChangeText={(text) => change(key, text)} />;
    }

    function dateField(key: 'permit_expires_on' | 'accreditation_expires_on', label: string) {
        return <EnterpriseDateInput label={label} value={draft[key]} editable={!submitting}
            error={errors[key]?.[0]} onChange={(text) => change(key, text)} />;
    }

    async function submit() {
        if (submitting) return;
        setMessage('');
        setErrors({});
        if ((documents.permit_document?.size ?? 0) + (documents.authorization_document?.size ?? 0) > documentLimit) {
            setErrors({ authorization_document: ['The two files must total 7 MB or less.'] });
            return;
        }

        const form = new FormData();
        for (const key of [...businessFields, ...locationFields, ...representativeFields, ...permitFields]) {
            if (application && (key === 'province_id' || key === 'lgu_id')) continue;
            if (!registering && (key === 'email' || key === 'password' || key === 'password_confirmation')) continue;
            form.append(key, draft[key]);
        }
        form.append('authorized', authorized ? '1' : '0');
        if (application) form.append('version', String(application.version));
        if (documents.permit_document) appendEnterpriseDocument(form, 'permit_document', documents.permit_document);
        if (documents.authorization_document) appendEnterpriseDocument(form, 'authorization_document', documents.authorization_document);

        setSubmitting(true);
        try {
            await onSubmit(form);
        } catch (error) {
            const feedback = getTouristErrors(error);
            setErrors(feedback.errors);
            setMessage(feedback.message);
            const firstInvalidStep = sections.findIndex((section) => section.fields.some((key) => feedback.errors[key]?.length));
            if (firstInvalidStep >= 0) setStep(firstInvalidStep);
        } finally {
            setSubmitting(false);
        }
    }

    const pages: ReactNode[] = [
        <>
            <Text style={{ color: palette.textMuted }}>Provide at least one business contact.</Text>
            {field('legal_name', 'Registered Business Name', { maxLength: 180 })}
            {field('trade_name', 'Establishment or Trade Name', { maxLength: 180 })}
            {field('establishment_type', 'Establishment Type', { maxLength: 120, placeholder: 'For example, Resort' })}
            {field('business_phone', 'Business Phone', { keyboardType: 'phone-pad', maxLength: 50 })}
            {field('business_email', 'Business Email', { keyboardType: 'email-address', autoCapitalize: 'none', maxLength: 255 })}
            <EnterprisePicker label="Enterprise Category" choices={categories} value={draft.category_id}
                onChange={(value) => change('category_id', value)} error={errors.category_id?.[0]} disabled={submitting} />
        </>,
        <>
            {application ? <Text style={{ color: palette.textMuted }}>{application.lgu}, {application.province}</Text> : (
                <>
                    <Text style={{ color: palette.textMuted }}>The city or municipality you choose will review the application.</Text>
                    <EnterprisePicker label="Province" choices={provinces} value={draft.province_id}
                        onChange={(value) => {
                            change('province_id', value);
                            change('lgu_id', '');
                            change('barangay_id', '');
                            change('latitude', '');
                            change('longitude', '');
                        }} error={errors.province_id?.[0]} disabled={submitting} />
                    <EnterprisePicker label="City or Municipality" choices={lgus.filter((lgu) => String(lgu.province_id) === draft.province_id)}
                        value={draft.lgu_id} onChange={(value) => {
                            change('lgu_id', value);
                            change('barangay_id', '');
                            change('latitude', '');
                            change('longitude', '');
                        }} error={errors.lgu_id?.[0]} disabled={submitting} />
                </>
            )}
            <EnterprisePicker label="Barangay" choices={barangays.filter((barangay) => barangay.lgu_id === lguId)}
                value={draft.barangay_id} onChange={(value) => change('barangay_id', value)}
                error={errors.barangay_id?.[0]} disabled={submitting} />
            {field('address', 'Street Address or Sitio', { maxLength: 500 })}
            <EnterpriseLocationPin key={lguId} lguId={lguId} coordinates={{ latitude: draft.latitude, longitude: draft.longitude }}
                disabled={submitting} latitudeError={errors.latitude?.[0]} longitudeError={errors.longitude?.[0]}
                onChange={(point) => { change('latitude', point.latitude); change('longitude', point.longitude); }} />
        </>,
        <>
            {!registering && representativeEmail && <Text style={{ color: palette.textMuted }}>The LGU will contact you at {representativeEmail}.</Text>}
            {field('representative_name', 'Full Name', { autoComplete: 'name', maxLength: 180 })}
            {field('representative_position', 'Position or Role', { maxLength: 120 })}
            {field('representative_phone', 'Contact Number', { autoComplete: 'tel', keyboardType: 'phone-pad', maxLength: 50 })}
            {registering && (
                <>
                    {field('email', 'Email for Sign-In and LGU Contact', { keyboardType: 'email-address', autoComplete: 'username', autoCapitalize: 'none', maxLength: 255 })}
                    {field('password', 'Password', { autoComplete: 'new-password', secureTextEntry: true, passwordRules })}
                    {field('password_confirmation', 'Confirm Password', { autoComplete: 'new-password', secureTextEntry: true })}
                </>
            )}
            <EnterpriseCheckbox label="I am authorized to register this establishment." checked={authorized} onChange={(checked) => {
                setAuthorized(checked);
                setErrors((previous) => ({ ...previous, authorized: [] }));
            }} disabled={submitting} error={errors.authorized?.[0]} />
        </>,
        <>
            <Text style={{ color: palette.textMuted }}>Your local tourism office reviews these private documents. Use PDF, JPG, or PNG files up to 5 MB each and 7 MB total.</Text>
            {field('permit_number', 'Business Permit Number', { maxLength: 120 })}
            {dateField('permit_expires_on', 'Business Permit Expiry')}
            <EnterpriseDocumentField label="Business Permit Copy" asset={documents.permit_document} saved={application?.has_permit}
                error={errors.permit_document?.[0]} disabled={submitting} onChange={(asset) => changeDocument('permit_document', asset)} />
            <EnterpriseDocumentField label="Proof of Authorization (Optional)" asset={documents.authorization_document} saved={application?.has_authorization}
                error={errors.authorization_document?.[0]} disabled={submitting} onChange={(asset) => changeDocument('authorization_document', asset)} />
            {field('accreditation_number', 'DOT Accreditation Number (Optional)', { maxLength: 120 })}
            {dateField('accreditation_expires_on', 'DOT Accreditation Expiry (Optional)')}
            <TouristError message={errors.version?.[0]} />
        </>,
    ];

    return (
        <TouristForm key={step} title={registering ? 'Register a Tourism Enterprise' : application ? 'Correct Application' : 'Register an Establishment'}
            description={`Step ${step + 1} of ${sections.length}`}>
            <View style={styles.progress} aria-hidden>
                {sections.map((section, index) => <View key={section.title} style={[styles.progressBar, { backgroundColor: index <= step ? palette.brand : palette.border }]} />)}
            </View>
            <TouristError message={message} />
            <TouristSection title={sections[step].title}>{pages[step]}</TouristSection>
            <TouristButton label={submitting ? 'Submitting…' : stepIsLast ? application ? 'Resubmit Application' : 'Submit Application' : 'Continue'}
                onPress={() => { if (stepIsLast) void submit(); else setStep(step + 1); }} disabled={submitting} />
            <TouristButton label={step > 0 ? 'Back' : registering ? 'Already Have an Account? Sign In' : 'Cancel'}
                onPress={() => { if (step > 0) setStep(step - 1); else onCancel(); }} disabled={submitting} secondary />
        </TouristForm>
    );
}

const styles = StyleSheet.create({
    progress: { flexDirection: 'row', gap: 5 },
    progressBar: { flex: 1, height: 4, borderRadius: 2 },
});
