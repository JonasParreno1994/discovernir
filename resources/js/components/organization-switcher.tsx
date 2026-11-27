import { useForm, usePage } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/registry-ui';
import { store } from '@/routes/workspace/context';
export function OrganizationSwitcher() {
    const { tenancy } = usePage().props;
    const form = useForm({
        membership_id: tenancy.active?.id.toString() ?? '',
    });
    if (!tenancy.choices.length)
        return (
            <p className="text-sm text-muted-foreground">
                No approved membership is available. Ask your organization
                administrator for an invitation.
            </p>
        );
    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                form.post(store().url);
            }}
            className="flex flex-wrap items-end gap-3"
        >
            <div className="min-w-48 flex-1">
                <SelectField
                    id="active-membership"
                    label="Active organization"
                    value={form.data.membership_id}
                    onChange={(e) =>
                        form.setData('membership_id', e.target.value)
                    }
                    error={form.errors.membership_id}
                    required
                >
                    <option value="">Select an organization</option>
                    {tenancy.choices.map((m) => (
                        <option key={m.id} value={m.id}>
                            {m.name} · {m.role.replaceAll('_', ' ')}
                        </option>
                    ))}
                </SelectField>
            </div>
            <Button disabled={form.processing || !form.data.membership_id}>
                Switch organization
            </Button>
        </form>
    );
}
