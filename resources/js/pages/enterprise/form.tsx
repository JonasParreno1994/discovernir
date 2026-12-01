import { Link, useForm } from '@inertiajs/react';
import {
    ArrowRight,
    Building2,
    FileCheck2,
    KeyRound,
    MapPin,
    UserRound,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import {
    ErrorList,
    Field,
    RegistryPage,
    SelectField,
} from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import { index, register, show, store, update } from '@/routes/enterprise';
import type { Choice } from '@/types/catalog';
import type { Application } from '@/types/enterprise';
import EnterpriseLocationPicker from './location-picker';

const businessFields = [
    ['legal_name', 'Registered Business Name', true],
    ['trade_name', 'Establishment Or Trade Name', true],
    ['establishment_type', 'Establishment Type (e.g. Resort)', true],
    ['business_phone', 'Business Phone', false, 'tel'],
    ['business_email', 'Business Email', false, 'email'],
] as const;

const representativeFields = [
    ['representative_name', 'Full Name', true],
    ['representative_position', 'Position Or Role', true],
    ['representative_phone', 'Contact Number', true, 'tel'],
] as const;

function RegistrationSection({
    icon: Icon,
    title,
    children,
}: {
    icon: LucideIcon;
    title: string;
    children: ReactNode;
}) {
    return (
        <section className="rounded-2xl border bg-card p-5 sm:p-7">
            <h2 className="mb-4 flex items-center gap-3 text-lg font-semibold text-card-foreground">
                <Icon
                    aria-hidden="true"
                    className="size-9 shrink-0 rounded-lg bg-brand-50 p-2 text-brand-800"
                />
                {title}
            </h2>
            {children}
        </section>
    );
}

export type EnterpriseFormProps = {
    application?: Application;
    provinces: Choice[];
    lgus: (Choice & { province_id: number })[];
    barangays: (Choice & { lgu_id: number })[];
    categories: Choice[];
    representativeEmail?: string;
    passwordRules?: string;
};

export default function EnterpriseForm({
    application,
    provinces,
    lgus,
    barangays,
    categories,
    representativeEmail,
    passwordRules,
}: EnterpriseFormProps) {
    const registration = passwordRules !== undefined;
    const form = useForm({
        email: '',
        password: '',
        password_confirmation: '',
        province_id: '',
        lgu_id: '',
        barangay_id: String(application?.barangay_id ?? ''),
        category_id: String(application?.category_id ?? ''),
        legal_name: application?.legal_name ?? '',
        trade_name: application?.trade_name ?? '',
        establishment_type: application?.establishment_type ?? '',
        address: application?.address ?? '',
        latitude: application?.latitude ?? '',
        longitude: application?.longitude ?? '',
        business_email: application?.business_email ?? '',
        business_phone: application?.business_phone ?? '',
        representative_name: application?.representative_name ?? '',
        representative_position: application?.representative_position ?? '',
        representative_phone: application?.representative_phone ?? '',
        authorized: false,
        permit_number: application?.permit_number ?? '',
        permit_expires_on: application?.permit_expires_on ?? '',
        accreditation_number: application?.accreditation_number ?? '',
        accreditation_expires_on: application?.accreditation_expires_on ?? '',
        permit_document: null as File | null,
        authorization_document: null as File | null,
        version: application?.version ?? null,
    });
    const { data, errors, setData } = form;
    const filteredLgus = lgus.filter(
        (row) => String(row.province_id) === data.province_id,
    );
    const lguId = application?.lgu_id ?? Number(data.lgu_id);
    const filteredBarangays = barangays.filter((row) => row.lgu_id === lguId);

    const registrationForm = (
        <form
            className="space-y-5"
            onSubmit={(event) => {
                event.preventDefault();
                const totalSize =
                    (data.permit_document?.size ?? 0) +
                    (data.authorization_document?.size ?? 0);
                if (totalSize > 7 * 1024 * 1024) {
                    form.setError(
                        'authorization_document',
                        'The two files must total 7 MB or less.',
                    );
                    return;
                }
                const action = application
                    ? update(application.reference)
                    : registration
                      ? register()
                      : store();
                form.post(action.url, {
                    onError: () =>
                        form.reset('password', 'password_confirmation'),
                });
            }}
        >
            <RegistrationSection icon={Building2} title="Establishment details">
                <p className="mb-4 text-sm text-muted-foreground">
                    Provide at least one business contact.
                </p>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {businessFields.map(([key, label, required, type]) => (
                        <Field
                            key={key}
                            id={key}
                            label={label}
                            required={required}
                            type={type}
                            value={data[key]}
                            error={errors[key]}
                            onChange={(event) =>
                                setData(key, event.target.value)
                            }
                        />
                    ))}
                    <SelectField
                        id="category_id"
                        label="Enterprise Category"
                        required
                        value={data.category_id}
                        error={errors.category_id}
                        onChange={(event) =>
                            setData('category_id', event.target.value)
                        }
                    >
                        <option value="">Select A Category</option>
                        {categories.map((row) => (
                            <option key={row.id} value={row.id}>
                                {row.name}
                            </option>
                        ))}
                    </SelectField>
                </div>
            </RegistrationSection>
            <RegistrationSection icon={MapPin} title="Business location">
                {application ? (
                    <p className="mb-4 text-sm text-muted-foreground">
                        {application.lgu}, {application.province}
                    </p>
                ) : (
                    <p className="mb-4 text-sm text-muted-foreground">
                        Choose where the establishment operates. This determines
                        which Tourism Office reviews your registration.
                    </p>
                )}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {!application && (
                        <>
                            <SelectField
                                id="province_id"
                                label="Province"
                                required
                                value={data.province_id}
                                error={errors.province_id}
                                onChange={(event) =>
                                    setData({
                                        ...data,
                                        province_id: event.target.value,
                                        lgu_id: '',
                                        barangay_id: '',
                                        latitude: '',
                                        longitude: '',
                                    })
                                }
                            >
                                <option value="">Select A Province</option>
                                {provinces.map((row) => (
                                    <option key={row.id} value={row.id}>
                                        {row.name}
                                    </option>
                                ))}
                            </SelectField>
                            <SelectField
                                id="lgu_id"
                                label="City Or Municipality"
                                required
                                disabled={!data.province_id}
                                value={data.lgu_id}
                                error={errors.lgu_id}
                                onChange={(event) =>
                                    setData({
                                        ...data,
                                        lgu_id: event.target.value,
                                        barangay_id: '',
                                        latitude: '',
                                        longitude: '',
                                    })
                                }
                            >
                                <option value="">
                                    Select A City Or Municipality
                                </option>
                                {filteredLgus.map((row) => (
                                    <option key={row.id} value={row.id}>
                                        {row.name}
                                    </option>
                                ))}
                            </SelectField>
                        </>
                    )}
                    <SelectField
                        id="barangay_id"
                        label="Barangay"
                        required
                        disabled={!lguId}
                        value={data.barangay_id}
                        error={errors.barangay_id}
                        onChange={(event) =>
                            setData('barangay_id', event.target.value)
                        }
                    >
                        <option value="">Select A Barangay</option>
                        {filteredBarangays.map((row) => (
                            <option key={row.id} value={row.id}>
                                {row.name}
                            </option>
                        ))}
                    </SelectField>
                    <Field
                        id="address"
                        label="Street Address Or Sitio"
                        required
                        value={data.address}
                        error={errors.address}
                        onChange={(event) =>
                            setData('address', event.target.value)
                        }
                    />
                </div>
                <div className="mt-4">
                    {lguId ? (
                        <EnterpriseLocationPicker
                            key={lguId}
                            lguId={lguId}
                            latitude={data.latitude}
                            longitude={data.longitude}
                            errors={errors}
                            onChange={(coordinates) =>
                                setData((previous) => ({
                                    ...previous,
                                    ...coordinates,
                                }))
                            }
                        />
                    ) : (
                        <p className="text-sm text-muted-foreground">
                            Select a city or municipality to open the map.
                        </p>
                    )}
                </div>
            </RegistrationSection>
            <RegistrationSection
                icon={UserRound}
                title="Authorized representative"
            >
                {!registration && (
                    <p className="mb-4 text-sm text-muted-foreground">
                        The LGU will contact you at {representativeEmail}.
                    </p>
                )}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {representativeFields.map(
                        ([key, label, required, type]) => (
                            <Field
                                key={key}
                                id={key}
                                label={label}
                                required={required}
                                type={type}
                                value={data[key]}
                                error={errors[key]}
                                onChange={(event) =>
                                    setData(key, event.target.value)
                                }
                            />
                        ),
                    )}
                    {registration && (
                        <Field
                            id="representative-email"
                            label="Email For Sign-In And LGU Contact"
                            type="email"
                            autoComplete="username"
                            required
                            value={data.email}
                            error={errors.email}
                            onChange={(event) =>
                                setData('email', event.target.value)
                            }
                        />
                    )}
                </div>
                <label className="mt-5 flex items-start gap-3 rounded-lg border p-3 text-sm">
                    <input
                        className="mt-0.5 size-4 shrink-0 accent-brand-800"
                        type="checkbox"
                        required
                        checked={data.authorized}
                        onChange={(event) =>
                            setData('authorized', event.target.checked)
                        }
                    />
                    I am authorized to register this establishment.
                </label>
            </RegistrationSection>
            <RegistrationSection
                icon={FileCheck2}
                title="Business permit and supporting documents"
            >
                <p className="mb-4 text-sm text-muted-foreground">
                    The selected LGU reviews your business permit and supporting
                    documents. Files are private and must be PDF, JPG, or PNG,
                    up to 5 MB each and 7 MB total.
                </p>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field
                        id="permit_number"
                        label="Business Permit Number"
                        required
                        value={data.permit_number}
                        error={errors.permit_number}
                        onChange={(event) =>
                            setData('permit_number', event.target.value)
                        }
                    />
                    <Field
                        id="permit_expires_on"
                        label="Business Permit Expiry"
                        type="date"
                        required
                        value={data.permit_expires_on}
                        error={errors.permit_expires_on}
                        onChange={(event) =>
                            setData('permit_expires_on', event.target.value)
                        }
                    />
                    <Field
                        id="permit_document"
                        label={
                            application?.has_permit
                                ? 'Replace Permit Copy'
                                : 'Business Permit Copy'
                        }
                        type="file"
                        required={!application?.has_permit}
                        accept=".pdf,.jpg,.jpeg,.png"
                        error={errors.permit_document}
                        onChange={(event) =>
                            setData(
                                'permit_document',
                                event.target.files?.[0] ?? null,
                            )
                        }
                    />
                    <Field
                        id="authorization_document"
                        label={
                            application?.has_authorization
                                ? 'Replace Proof Of Authorization'
                                : 'Proof Of Authorization, If Applicable'
                        }
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        error={errors.authorization_document}
                        onChange={(event) =>
                            setData(
                                'authorization_document',
                                event.target.files?.[0] ?? null,
                            )
                        }
                    />
                    <Field
                        id="accreditation_number"
                        label="DOT Accreditation Number, If Applicable"
                        value={data.accreditation_number}
                        error={errors.accreditation_number}
                        onChange={(event) =>
                            setData('accreditation_number', event.target.value)
                        }
                    />
                    <Field
                        id="accreditation_expires_on"
                        label="DOT Accreditation Expiry"
                        type="date"
                        value={data.accreditation_expires_on}
                        error={errors.accreditation_expires_on}
                        onChange={(event) =>
                            setData(
                                'accreditation_expires_on',
                                event.target.value,
                            )
                        }
                    />
                </div>
            </RegistrationSection>
            {registration && (
                <RegistrationSection icon={KeyRound} title="Create a password">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field
                            id="registration-password"
                            label="Password"
                            type="password"
                            autoComplete="new-password"
                            {...{ passwordrules: passwordRules }}
                            required
                            value={data.password}
                            error={errors.password}
                            onChange={(event) =>
                                setData('password', event.target.value)
                            }
                        />
                        <Field
                            id="registration-password-confirmation"
                            label="Confirm Password"
                            type="password"
                            autoComplete="new-password"
                            required
                            value={data.password_confirmation}
                            error={errors.password_confirmation}
                            onChange={(event) =>
                                setData(
                                    'password_confirmation',
                                    event.target.value,
                                )
                            }
                        />
                    </div>
                </RegistrationSection>
            )}
            <ErrorList errors={errors} />
            <div className="flex flex-wrap items-center gap-3">
                <Button
                    type="submit"
                    className="min-h-11 bg-highlight px-5 text-highlight-foreground hover:bg-highlight-hover"
                    disabled={form.processing || !categories.length}
                >
                    {form.processing
                        ? 'Submitting…'
                        : application
                          ? 'Resubmit To LGU'
                          : 'Submit To LGU'}
                    <ArrowRight aria-hidden="true" />
                </Button>
                {!registration && (
                    <Button variant="outline" asChild>
                        <Link
                            href={
                                application
                                    ? show(application.reference)
                                    : index()
                            }
                        >
                            Back
                        </Link>
                    </Button>
                )}
            </div>
        </form>
    );

    if (registration) {
        return registrationForm;
    }

    return (
        <RegistryPage
            title={
                application
                    ? 'Correct Enterprise Application'
                    : 'Register A Tourism Enterprise'
            }
        >
            {registrationForm}
        </RegistryPage>
    );
}
