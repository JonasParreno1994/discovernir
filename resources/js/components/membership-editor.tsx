import { formatUiLabel } from '@/lib/utils';
import { useForm, usePage } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { ErrorList, SelectField } from '@/components/registry-ui';
import { update } from '@/routes/memberships';
import type { Organization, Membership } from '@/types/tenancy';
export function MembershipEditor({
    member,
    organization,
    roles,
}: {
    member: Membership;
    organization: Organization;
    roles: string[];
}) {
    const { options, auth } = usePage().props;
    const form = useForm({ role: member.role, status: member.status });
    const editable =
        roles.includes(member.role) && member.user_id !== auth.user.id;
    return (
        <form
            className="grid gap-3 border-b py-4 sm:grid-cols-4"
            onSubmit={(e) => {
                e.preventDefault();
                form.patch(
                    update({
                        organization: organization.id,
                        membership: member.id,
                    }).url,
                );
            }}
        >
            <p className="text-sm">
                {member.user.name}
                <br />
                <span className="text-muted-foreground">
                    {member.user.email}
                </span>
            </p>
            <SelectField
                id={'role-' + member.id}
                label="Role"
                value={form.data.role}
                disabled={!editable}
                onChange={(e) => form.setData('role', e.target.value)}
            >
                {!roles.includes(member.role) && (
                    <option value={member.role}>
                        {formatUiLabel(member.role)}
                    </option>
                )}
                {roles.map((role) => (
                    <option key={role} value={role}>
                        {formatUiLabel(role)}
                    </option>
                ))}
            </SelectField>
            <SelectField
                id={'status-' + member.id}
                label="Membership Status"
                value={form.data.status}
                disabled={!editable}
                onChange={(e) => form.setData('status', e.target.value)}
            >
                {options.membershipStatuses.map((s) => (
                    <option key={s} value={s}>
                        {formatUiLabel(s)}
                    </option>
                ))}
            </SelectField>
            <Button
                className="self-end"
                disabled={form.processing || !editable}
            >
                Update Membership
            </Button>
            <ErrorList errors={form.errors} />
        </form>
    );
}
