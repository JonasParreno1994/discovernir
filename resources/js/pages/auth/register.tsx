import { Form, Head, usePage } from '@inertiajs/react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import PasskeyVerify from '@/components/passkey-verify';
import PasswordInput from '@/components/password-input';
import TourismLoginForm from '@/components/tourism-login-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import PublicLayout from '@/layouts/public-layout';
import { store as signIn } from '@/routes/login';
import { store as register } from '@/routes/register';
import { login as passkeyLogin, loginOptions } from '@/routes/passkey';
import type { ApplicationGeography } from '@/types/lgu-applications';

const selectClass =
    'h-10 w-full rounded-lg border border-input bg-background px-3 text-sm';

export default function Register({
    provinces,
    lgus,
    passwordRules,
}: ApplicationGeography & { passwordRules: string }) {
    const [province, setProvince] = useState('');
    const [lguId, setLguId] = useState('');
    const { flash } = usePage().props;
    const lgu = lgus.find((item) => String(item.id) === lguId);

    return (
        <PublicLayout>
            <Head title="LGU Tourism Registration" />
            <div className="py-10 sm:py-14">
                <h1 className="text-4xl font-bold tracking-tight text-brand-950 sm:text-5xl">
                    LGU Tourism Registration
                </h1>
                <p className="mt-3 max-w-2xl text-stone-600">
                    Submit your office details and identification for NIR
                    Tourism review. Sign in once your account is approved.
                </p>
                {flash.success && (
                    <p
                        role="status"
                        className="mt-5 rounded-lg border border-brand-200 bg-brand-50 p-4 text-brand-950"
                    >
                        {flash.success}
                    </p>
                )}
                <div className="mt-8 grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
                    <section className="rounded-3xl border bg-card p-6 text-card-foreground shadow-card sm:p-8">
                        <h2 className="mb-5 text-2xl font-bold tracking-tight">
                            LGU Application
                        </h2>
                        {provinces.length === 0 ? (
                            <p className="text-sm text-muted-foreground">
                                The LGU registry is currently unavailable.
                            </p>
                        ) : (
                            <Form
                                action={register()}
                                errorBag="registration"
                                resetOnSuccess
                                resetOnError={[
                                    'password',
                                    'password_confirmation',
                                ]}
                                onSuccess={() => {
                                    setProvince('');
                                    setLguId('');
                                }}
                                className="grid gap-4"
                            >
                                {({ errors, processing }) => (
                                    <>
                                        <div className="grid gap-2">
                                            <Label htmlFor="province">
                                                Province
                                            </Label>
                                            <select
                                                id="province"
                                                name="province_id"
                                                value={province}
                                                onChange={(event) => {
                                                    setProvince(
                                                        event.target.value,
                                                    );
                                                    setLguId('');
                                                }}
                                                className={selectClass}
                                                required
                                                aria-invalid={
                                                    !!errors.province_id
                                                }
                                            >
                                                <option value="">
                                                    Select A Province
                                                </option>
                                                {provinces.map((item) => (
                                                    <option
                                                        key={item.id}
                                                        value={item.id}
                                                    >
                                                        {item.name}
                                                    </option>
                                                ))}
                                            </select>
                                            <InputError
                                                message={errors.province_id}
                                            />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="lgu">
                                                LGU Name
                                            </Label>
                                            <select
                                                id="lgu"
                                                name="lgu_id"
                                                value={lguId}
                                                onChange={(event) =>
                                                    setLguId(event.target.value)
                                                }
                                                className={selectClass}
                                                required
                                                disabled={!province}
                                                aria-invalid={!!errors.lgu_id}
                                            >
                                                <option value="">
                                                    Select A City Or
                                                    Municipality
                                                </option>
                                                {lgus
                                                    .filter(
                                                        (item) =>
                                                            String(
                                                                item.province_id,
                                                            ) === province,
                                                    )
                                                    .map((item) => (
                                                        <option
                                                            key={item.id}
                                                            value={item.id}
                                                        >
                                                            {item.name}
                                                        </option>
                                                    ))}
                                            </select>
                                            <InputError
                                                message={errors.lgu_id}
                                            />
                                        </div>
                                        <div className="grid gap-4 sm:grid-cols-2">
                                            <div className="grid gap-2">
                                                <Label htmlFor="lgu-code">
                                                    LGU ID (PSGC Code)
                                                </Label>
                                                <Input
                                                    id="lgu-code"
                                                    value={lgu?.psgc_code ?? ''}
                                                    placeholder="Select An LGU"
                                                    readOnly
                                                />
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="zip-code">
                                                    ZIP Code
                                                </Label>
                                                <Input
                                                    id="zip-code"
                                                    name="zip_code"
                                                    inputMode="numeric"
                                                    autoComplete="postal-code"
                                                    pattern="[0-9]{4}"
                                                    maxLength={4}
                                                    required
                                                    aria-invalid={
                                                        !!errors.zip_code
                                                    }
                                                />
                                                <InputError
                                                    message={errors.zip_code}
                                                />
                                            </div>
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="personnel">
                                                Authorized Tourism Personnel
                                            </Label>
                                            <Input
                                                id="personnel"
                                                name="name"
                                                autoComplete="name"
                                                maxLength={255}
                                                required
                                                aria-invalid={!!errors.name}
                                            />
                                            <InputError message={errors.name} />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="verification-id">
                                                Upload ID For Verification
                                            </Label>
                                            <Input
                                                id="verification-id"
                                                name="verification_id"
                                                type="file"
                                                accept=".jpg,.jpeg,.png,.pdf"
                                                required
                                                aria-describedby="id-formats"
                                                aria-invalid={
                                                    !!errors.verification_id
                                                }
                                            />
                                            <p
                                                id="id-formats"
                                                className="text-xs text-muted-foreground"
                                            >
                                                JPG, PNG, or PDF up to 5 MB.
                                            </p>
                                            <InputError
                                                message={errors.verification_id}
                                            />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="registration-email">
                                                Email Account
                                            </Label>
                                            <Input
                                                id="registration-email"
                                                name="email"
                                                type="email"
                                                autoComplete="email"
                                                maxLength={255}
                                                required
                                                aria-invalid={!!errors.email}
                                            />
                                            <InputError
                                                message={errors.email}
                                            />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="registration-password">
                                                Password
                                            </Label>
                                            <PasswordInput
                                                id="registration-password"
                                                name="password"
                                                autoComplete="new-password"
                                                passwordrules={passwordRules}
                                                required
                                                aria-invalid={!!errors.password}
                                            />
                                            <InputError
                                                message={errors.password}
                                            />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="password-confirmation">
                                                Confirm Password
                                            </Label>
                                            <PasswordInput
                                                id="password-confirmation"
                                                name="password_confirmation"
                                                autoComplete="new-password"
                                                required
                                            />
                                        </div>
                                        <Button
                                            type="submit"
                                            disabled={processing}
                                            className="mt-2 bg-highlight text-highlight-foreground hover:bg-highlight-hover"
                                        >
                                            {processing
                                                ? 'Submitting…'
                                                : 'Submit LGU Application'}
                                        </Button>
                                    </>
                                )}
                            </Form>
                        )}
                    </section>
                    <section
                        id="sign-in"
                        className="rounded-3xl border bg-card p-6 text-card-foreground shadow-card sm:p-8 lg:sticky lg:top-24"
                    >
                        <h2 className="text-2xl font-bold tracking-tight">
                            LGU Sign In
                        </h2>
                        <p className="mt-2 mb-5 text-sm text-muted-foreground">
                            For approved LGU Tourism accounts.
                        </p>
                        <PasskeyVerify
                            routes={{
                                options: loginOptions(),
                                submit: passkeyLogin(),
                            }}
                        />
                        <TourismLoginForm action={signIn()} />
                    </section>
                </div>
            </div>
        </PublicLayout>
    );
}
