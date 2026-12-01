import { useRef, useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

function ageAt(birthdate: string, today: string) {
    if (!birthdate || birthdate < '1900-01-01' || birthdate > today)
        return null;

    return (
        Number(today.slice(0, 4)) -
        Number(birthdate.slice(0, 4)) -
        Number(today.slice(5) < birthdate.slice(5))
    );
}

export default function CompanionFields({
    today,
    maxCompanions,
    errors,
    forTrip = false,
}: {
    today: string;
    maxCompanions: number;
    errors: Partial<Record<string, string>>;
    forTrip?: boolean;
}) {
    const nextId = useRef(0);
    const [rows, setRows] = useState<number[]>([]);

    return (
        <section
            className="grid gap-3 border-t border-stone-200 pt-5"
            aria-labelledby="companion-heading"
        >
            <div className="rounded-lg border border-brand-200 bg-brand-50 p-4 text-brand-950">
                <h2 id="companion-heading" className="font-semibold">
                    {forTrip
                        ? 'Who Is Traveling With You?'
                        : 'Register Solo or With Companions'}
                </h2>
                <p className="mt-1 text-sm">
                    {forTrip
                        ? 'Add the companions joining you on this trip. For a solo trip, leave the list empty.'
                        : 'Traveling alone? Continue with your own details. Traveling with family or friends? One person creates the account. Add each companion’s full name, birthdate, and contact number. Their age appears automatically.'}
                </p>
            </div>
            <InputError message={errors.companions} />
            {rows.map((id, index) => {
                const field = `companions[${index}]`;
                const error = `companions.${index}`;

                return (
                    <fieldset
                        key={id}
                        className="grid gap-3 rounded-lg border border-stone-200 p-4"
                    >
                        <legend className="px-1 text-sm font-semibold">
                            Companion {index + 1}
                        </legend>
                        <div className="grid gap-2">
                            <Label htmlFor={`companion-${id}-name`}>
                                Full Name
                            </Label>
                            <Input
                                id={`companion-${id}-name`}
                                name={`${field}[name]`}
                                required
                                maxLength={255}
                                aria-invalid={!!errors[`${error}.name`]}
                            />
                            <InputError message={errors[`${error}.name`]} />
                        </div>
                        <BirthdateAndContactFields
                            today={today}
                            prefix={String(index)}
                            errors={errors}
                        />
                        <InputError message={errors[error]} />
                        <Button
                            type="button"
                            variant="outline"
                            className="justify-self-start"
                            aria-label={`Remove companion ${index + 1}`}
                            onClick={() =>
                                setRows((current) =>
                                    current.filter((row) => row !== id),
                                )
                            }
                        >
                            Remove Companion
                        </Button>
                    </fieldset>
                );
            })}
            <Button
                type="button"
                variant="outline"
                className="justify-self-start"
                disabled={rows.length >= maxCompanions}
                onClick={() => {
                    const id = nextId.current++;
                    setRows((current) => [...current, id]);
                }}
            >
                Add Companion
            </Button>
        </section>
    );
}

export function BirthdateAndContactFields({
    today,
    prefix = '',
    errors,
}: {
    today: string;
    prefix?: string;
    errors: Partial<Record<string, string>>;
}) {
    const [birthdate, setBirthdate] = useState('');
    const age = ageAt(birthdate, today);
    const birthdateId = prefix ? `companion-${prefix}-birthdate` : 'birthdate';
    const contactId = prefix ? `companion-${prefix}-contact` : 'contact_number';
    const birthdateName = prefix
        ? `companions[${prefix}][birthdate]`
        : 'birthdate';
    const contactName = prefix
        ? `companions[${prefix}][contact_number]`
        : 'contact_number';
    const birthdateError =
        errors[prefix ? `companions.${prefix}.birthdate` : 'birthdate'];
    const contactError =
        errors[
            prefix ? `companions.${prefix}.contact_number` : 'contact_number'
        ];

    return (
        <>
            <div className="grid items-start gap-3 sm:grid-cols-2">
                <div className="grid gap-2">
                    <Label htmlFor={birthdateId}>Birthdate</Label>
                    <Input
                        id={birthdateId}
                        name={birthdateName}
                        type="date"
                        min="1900-01-01"
                        max={today}
                        required
                        value={birthdate}
                        aria-invalid={!!birthdateError}
                        onChange={(event) => setBirthdate(event.target.value)}
                    />
                    <InputError message={birthdateError} />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor={`${birthdateId}-age`}>Age</Label>
                    <output
                        id={`${birthdateId}-age`}
                        htmlFor={birthdateId}
                        className="flex h-9 items-center rounded-md border bg-stone-50 px-3 text-sm"
                    >
                        {age === null
                            ? 'Enter a birthdate'
                            : `${age} ${age === 1 ? 'year' : 'years'}`}
                    </output>
                </div>
            </div>
            <div className="grid gap-2">
                <Label htmlFor={contactId}>Contact Number</Label>
                <Input
                    id={contactId}
                    name={contactName}
                    type="tel"
                    required
                    maxLength={32}
                    autoComplete={prefix ? undefined : 'tel'}
                    aria-invalid={!!contactError}
                />
                <InputError message={contactError} />
            </div>
        </>
    );
}
