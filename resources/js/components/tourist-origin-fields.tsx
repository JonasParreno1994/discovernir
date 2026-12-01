import { useState } from 'react';
import InputError from '@/components/input-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export type TouristOrigin = {
    type: 'domestic' | 'foreign';
    country?: string;
    province?: string;
    municipality?: string;
};

export function originDescription(origin: TouristOrigin) {
    return origin.type === 'foreign'
        ? origin.country
        : [origin.municipality, origin.province, 'Philippines'].join(', ');
}

export default function TouristOriginFields({
    origin,
    errors,
}: {
    origin?: TouristOrigin | null;
    errors: Partial<Record<string, string>>;
}) {
    const [type, setType] = useState(origin?.type ?? '');
    const fields =
        type === 'foreign'
            ? ([
                  {
                      name: 'country',
                      label: 'Country',
                      placeholder: 'e.g. Japan',
                  },
              ] as const)
            : type === 'domestic'
              ? ([
                    {
                        name: 'province',
                        label: 'Province',
                        placeholder: 'e.g. Negros Occidental or Metro Manila',
                    },
                    {
                        name: 'municipality',
                        label: 'City or Municipality',
                        placeholder: 'e.g. Bacolod City',
                    },
                ] as const)
              : [];

    return (
        <fieldset className="grid gap-3">
            <legend className="mb-2 text-base font-semibold">
                Place of Origin
            </legend>
            <div className="grid gap-2">
                <Label htmlFor="origin-type">
                    Where are you visiting from?
                </Label>
                <select
                    id="origin-type"
                    name="origin[type]"
                    required
                    value={type}
                    onChange={(event) =>
                        setType(event.target.value as typeof type)
                    }
                    className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                >
                    <option value="" disabled>
                        Select where you live
                    </option>
                    <option value="domestic">Philippines</option>
                    <option value="foreign">Outside the Philippines</option>
                </select>
                <InputError message={errors['origin.type'] ?? errors.origin} />
            </div>
            {fields.map(({ name, label, placeholder }) => (
                <div key={name} className="grid gap-2">
                    <Label htmlFor={`origin-${name}`}>{label}</Label>
                    <Input
                        id={`origin-${name}`}
                        name={`origin[${name}]`}
                        defaultValue={origin?.[name]}
                        placeholder={placeholder}
                        aria-invalid={!!errors[`origin.${name}`]}
                        required
                        maxLength={120}
                    />
                    <InputError message={errors[`origin.${name}`]} />
                </div>
            ))}
        </fieldset>
    );
}
