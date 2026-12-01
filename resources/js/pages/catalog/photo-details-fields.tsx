import { Field, SelectField } from '@/components/registry-ui';

export const emptyPhotoDetails = {
    alt_text: '',
    credit: '',
    license: '',
    source_url: '',
};

export type PhotoDetails = typeof emptyPhotoDetails & {
    rights_confirmed?: boolean;
};

export default function PhotoDetailsFields({
    id,
    value,
    errors,
    errorPrefix = '',
    optional = false,
    onChange,
}: {
    id: string;
    value: PhotoDetails;
    errors: Record<string, string | undefined>;
    errorPrefix?: string;
    optional?: boolean;
    onChange: (detail: Partial<PhotoDetails>) => void;
}) {
    const needsSource = ['CC-BY-4.0', 'CC-BY-SA-4.0'].includes(value.license);

    return (
        <fieldset className="space-y-3">
            {optional && (
                <legend className="mb-2 text-sm font-medium">
                    Photo Details (Optional)
                </legend>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
                <Field
                    id={`${id}-alt`}
                    label="Image Description (Alt Text)"
                    required={!optional}
                    maxLength={240}
                    value={value.alt_text}
                    error={errors[`${errorPrefix}alt_text`]}
                    onChange={(event) =>
                        onChange({ alt_text: event.target.value })
                    }
                />
                <Field
                    id={`${id}-credit`}
                    label="Photographer Or Rights Holder"
                    required={!optional || needsSource}
                    maxLength={240}
                    value={value.credit}
                    error={errors[`${errorPrefix}credit`]}
                    onChange={(event) =>
                        onChange({ credit: event.target.value })
                    }
                />
                <SelectField
                    id={`${id}-license`}
                    label="Rights Or License"
                    value={value.license}
                    error={errors[`${errorPrefix}license`]}
                    onChange={(event) =>
                        onChange({ license: event.target.value })
                    }
                >
                    {optional && <option value="">Not Specified</option>}
                    <option value="owned">Owned By Our Organization</option>
                    <option value="permission">Permission Obtained</option>
                    <option value="CC0">CC0</option>
                    <option value="CC-BY-4.0">CC BY 4.0</option>
                    <option value="CC-BY-SA-4.0">CC BY-SA 4.0</option>
                </SelectField>
                <Field
                    id={`${id}-source`}
                    label="Source Or License Link"
                    type="url"
                    required={needsSource}
                    maxLength={2048}
                    value={value.source_url}
                    error={errors[`${errorPrefix}source_url`]}
                    onChange={(event) =>
                        onChange({ source_url: event.target.value })
                    }
                />
            </div>
            {optional && needsSource && (
                <p className="text-sm text-muted-foreground">
                    Add a credit and source link for this license.
                </p>
            )}
            {!optional && (
                <label className="flex items-start gap-2 text-sm">
                    <input
                        type="checkbox"
                        required
                        checked={value.rights_confirmed ?? false}
                        onChange={(event) =>
                            onChange({ rights_confirmed: event.target.checked })
                        }
                    />
                    I confirm our organization has permission to publish this
                    photo under the stated rights.
                </label>
            )}
        </fieldset>
    );
}
