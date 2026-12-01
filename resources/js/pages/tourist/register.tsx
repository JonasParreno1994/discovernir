import { Form, Head } from '@inertiajs/react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import TextLink from '@/components/text-link';
import TouristOriginFields from '@/components/tourist-origin-fields';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import PublicLayout from '@/layouts/public-layout';
import { login } from '@/routes/tourist';
import { store } from '@/routes/tourist/register';
import CompanionFields, { BirthdateAndContactFields } from './companion-fields';

export default function RegisterTourist({
    documentTypes,
    passwordRules,
    today,
    maxCompanions,
}: {
    documentTypes: Record<string, string>;
    passwordRules: string;
    today: string;
    maxCompanions: number;
}) {
    return (
        <PublicLayout
            navigation={<TextLink href={login()}>Tourist Sign In</TextLink>}
        >
            <Head title="Tourist Registration" />

            <section className="mx-auto max-w-2xl py-10 sm:py-14">
                <h1 className="font-heading text-3xl font-bold tracking-tight text-brand-950">
                    Create a Tourist Account
                </h1>
                <p className="mt-2 text-sm text-stone-700">
                    Upload two different identity documents to create and
                    activate your account.
                </p>

                <Form
                    {...store.form()}
                    className="mt-6 rounded-2xl border border-stone-200 bg-white p-5 sm:p-8"
                    resetOnError={['password', 'password_confirmation']}
                >
                    {({ errors, processing }) => (
                        <div className="grid gap-5">
                            <div className="grid gap-2">
                                <Label htmlFor="name">Full Name</Label>
                                <Input
                                    id="name"
                                    name="name"
                                    autoComplete="name"
                                    maxLength={255}
                                    required
                                    aria-invalid={!!errors.name}
                                />
                                <InputError message={errors.name} />
                            </div>
                            <BirthdateAndContactFields
                                today={today}
                                errors={errors}
                            />
                            <div className="grid gap-2">
                                <Label htmlFor="email">Email Address</Label>
                                <Input
                                    id="email"
                                    name="email"
                                    type="email"
                                    autoComplete="email"
                                    maxLength={255}
                                    required
                                    aria-invalid={!!errors.email}
                                />
                                <InputError message={errors.email} />
                            </div>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="grid content-start gap-2">
                                    <Label htmlFor="password">Password</Label>
                                    <PasswordInput
                                        id="password"
                                        name="password"
                                        autoComplete="new-password"
                                        passwordrules={passwordRules}
                                        required
                                        aria-invalid={!!errors.password}
                                    />
                                    <InputError message={errors.password} />
                                </div>
                                <div className="grid content-start gap-2">
                                    <Label htmlFor="password_confirmation">
                                        Confirm Password
                                    </Label>
                                    <PasswordInput
                                        id="password_confirmation"
                                        name="password_confirmation"
                                        autoComplete="new-password"
                                        required
                                        aria-invalid={
                                            !!errors.password_confirmation
                                        }
                                    />
                                    <InputError
                                        message={errors.password_confirmation}
                                    />
                                </div>
                            </div>

                            <TouristOriginFields errors={errors} />
                            <CompanionFields
                                today={today}
                                maxCompanions={maxCompanions}
                                errors={errors}
                            />
                            <div className="grid gap-3 border-t border-stone-200 pt-5">
                                <p
                                    id="document-help"
                                    className="text-sm text-stone-700"
                                >
                                    Use PDF, JPEG or PNG files up to 3 MB each.
                                    Uploaded files are discarded after
                                    validation.
                                </p>
                                <InputError message={errors.documents} />
                                {[0, 1].map((index) => {
                                    const typeError =
                                        errors[`documents.${index}.type`];
                                    const fileError =
                                        errors[`documents.${index}.file`];

                                    return (
                                        <fieldset
                                            key={index}
                                            className="grid gap-4 rounded-lg border border-stone-200 p-3 sm:grid-cols-2"
                                            aria-describedby="document-help"
                                        >
                                            <legend className="px-1 text-sm font-medium">
                                                {index === 0
                                                    ? 'First Document'
                                                    : 'Second Document'}
                                            </legend>
                                            <div className="grid content-start gap-2">
                                                <Label
                                                    htmlFor={`document-type-${index}`}
                                                >
                                                    Document Type
                                                </Label>
                                                <select
                                                    id={`document-type-${index}`}
                                                    name={`documents[${index}][type]`}
                                                    defaultValue=""
                                                    required
                                                    aria-invalid={!!typeError}
                                                    className="h-9 rounded-md border border-input bg-white px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring"
                                                >
                                                    <option value="" disabled>
                                                        Select a document type
                                                    </option>
                                                    {Object.entries(
                                                        documentTypes,
                                                    ).map(([value, label]) => (
                                                        <option
                                                            key={value}
                                                            value={value}
                                                        >
                                                            {label}
                                                        </option>
                                                    ))}
                                                </select>
                                                <InputError
                                                    message={typeError}
                                                />
                                            </div>
                                            <div className="grid content-start gap-2">
                                                <Label
                                                    htmlFor={`document-file-${index}`}
                                                >
                                                    Document File
                                                </Label>
                                                <Input
                                                    id={`document-file-${index}`}
                                                    name={`documents[${index}][file]`}
                                                    type="file"
                                                    accept=".pdf,.jpg,.jpeg,.png"
                                                    required
                                                    aria-invalid={!!fileError}
                                                />
                                                <InputError
                                                    message={fileError}
                                                />
                                            </div>
                                        </fieldset>
                                    );
                                })}
                            </div>

                            <Button
                                type="submit"
                                disabled={processing}
                                className="justify-self-start"
                            >
                                {processing
                                    ? 'Creating Account…'
                                    : 'Create Tourist Account'}
                            </Button>
                        </div>
                    )}
                </Form>
            </section>
        </PublicLayout>
    );
}
