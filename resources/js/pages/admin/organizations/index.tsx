import { formatUiLabel } from '@/lib/utils';
import { Link, useForm, usePage } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import {
    EmptyState,
    ErrorList,
    Field,
    Pager,
    Panel,
    RegistryPage,
    SelectField,
    StatusBadge,
} from '@/components/registry-ui';
import { show, store } from '@/routes/admin/organizations';
import type { Organization, Paginated } from '@/types/tenancy';
type Choice = { id: number; name: string };
export default function Organizations({
    organizations,
    types,
    regions,
    provinces,
    lgus,
}: {
    organizations: Paginated<Organization>;
    types: string[];
    regions: Choice[];
    provinces: Choice[];
    lgus: Choice[];
}) {
    const { options } = usePage().props;
    const form = useForm({
        name: '',
        type: 'lgu',
        region_id: '',
        province_id: '',
        lgu_id: '',
        verification_status: 'pending',
        is_active: false,
    });
    const scope =
        form.data.type === 'region'
            ? 'region_id'
            : form.data.type === 'province'
              ? 'province_id'
              : ['lgu', 'enterprise'].includes(form.data.type)
                ? 'lgu_id'
                : null;
    const geography =
        scope === 'region_id'
            ? regions
            : scope === 'province_id'
              ? provinces
              : lgus;
    return (
        <RegistryPage
            title="Organizations"
            description="Verify each organization and activate participation only after authorization."
        >
            <Panel title="Registered Organizations">
                <ul className="divide-y">
                    {organizations.data.map((org) => (
                        <li
                            key={org.id}
                            className="flex flex-wrap items-center justify-between gap-2 py-3"
                        >
                            <Link
                                className="font-medium underline"
                                href={show(org.id)}
                            >
                                {org.name}
                            </Link>
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm text-muted-foreground">
                                    {formatUiLabel(org.type)}
                                </span>
                                <StatusBadge status={org.verification_status}>
                                    {formatUiLabel(org.verification_status)}
                                </StatusBadge>
                                <StatusBadge
                                    status={
                                        org.is_active ? 'active' : 'inactive'
                                    }
                                >
                                    {org.is_active ? 'Active' : 'Inactive'}
                                </StatusBadge>
                            </div>
                        </li>
                    ))}
                </ul>
                {!organizations.data.length && (
                    <EmptyState>
                        No organizations have been onboarded.
                    </EmptyState>
                )}
                <Pager data={organizations} />
            </Panel>
            <Panel title="Onboard An Organization">
                <form
                    className="grid gap-4 sm:grid-cols-2"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.transform((data) => ({
                            ...data,
                            region_id: data.region_id || null,
                            province_id: data.province_id || null,
                            lgu_id: data.lgu_id || null,
                        }));
                        form.post(store().url);
                    }}
                >
                    <Field
                        id="organization-name"
                        label="Official Organization Name"
                        required
                        value={form.data.name}
                        onChange={(e) => form.setData('name', e.target.value)}
                        error={form.errors.name}
                    />
                    <SelectField
                        id="organization-type"
                        label="Organization Type"
                        value={form.data.type}
                        onChange={(e) =>
                            form.setData({
                                ...form.data,
                                type: e.target.value,
                                region_id: '',
                                province_id: '',
                                lgu_id: '',
                            })
                        }
                        error={form.errors.type}
                    >
                        {types.map((t) => (
                            <option key={t} value={t}>
                                {formatUiLabel(t)}
                            </option>
                        ))}
                    </SelectField>
                    {scope && (
                        <SelectField
                            id="geographic-scope"
                            label="Geographic Assignment (Immutable After Creation)"
                            value={form.data[scope]}
                            onChange={(e) =>
                                form.setData(scope, e.target.value)
                            }
                            error={form.errors[scope]}
                            required
                        >
                            <option value="">Select Geography</option>
                            {geography.map((g) => (
                                <option key={g.id} value={g.id}>
                                    {g.name}
                                </option>
                            ))}
                        </SelectField>
                    )}
                    <SelectField
                        id="verification-status"
                        label="Verification"
                        value={form.data.verification_status}
                        onChange={(e) =>
                            form.setData('verification_status', e.target.value)
                        }
                    >
                        {options.verificationStatuses.map((s) => (
                            <option key={s} value={s}>
                                {formatUiLabel(s)}
                            </option>
                        ))}
                    </SelectField>
                    <label className="flex items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            checked={form.data.is_active}
                            onChange={(e) =>
                                form.setData('is_active', e.target.checked)
                            }
                        />
                        Activate Participation
                    </label>
                    <ErrorList errors={form.errors} />
                    <div>
                        <Button disabled={form.processing}>
                            Create Organization
                        </Button>
                    </div>
                </form>
            </Panel>
        </RegistryPage>
    );
}
