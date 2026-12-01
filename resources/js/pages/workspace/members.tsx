import { formatUiLabel } from '@/lib/utils';
import { router, useForm } from '@inertiajs/react';
import { MembershipEditor } from '@/components/membership-editor';
import { Button } from '@/components/ui/button';
import {
    ErrorList,
    Field,
    Pager,
    Panel,
    RegistryPage,
    SelectField,
} from '@/components/registry-ui';
import { store, revoke } from '@/routes/invitations';
import type { Membership, Organization, Paginated } from '@/types/tenancy';
type Invitation = {
    id: number;
    email: string;
    role: string;
    expires_at: string;
};
export default function Members({
    organization,
    memberships,
    invitations,
    roles,
}: {
    organization: Organization;
    memberships: Paginated<Membership>;
    invitations: Invitation[];
    roles: string[];
}) {
    const form = useForm({ email: '', role: roles[0] ?? '' });
    return (
        <RegistryPage
            title="Members And Invitations"
            description={
                organization.name +
                ' · New invitations require email verification and separate membership approval.'
            }
        >
            <Panel title="Membership Approvals">
                {memberships.data.map((m) => (
                    <MembershipEditor
                        key={m.id}
                        member={m}
                        organization={organization}
                        roles={roles}
                    />
                ))}
                {!memberships.data.length && (
                    <p className="text-sm text-muted-foreground">
                        No assigned memberships.
                    </p>
                )}
                <Pager data={memberships} />
            </Panel>
            <Panel title="Invite A Member">
                <form
                    className="grid gap-4 sm:grid-cols-3"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post(store(organization.id).url, {
                            onSuccess: () => form.reset('email'),
                        });
                    }}
                >
                    <Field
                        id="invite-email"
                        label="Email Address"
                        type="email"
                        required
                        value={form.data.email}
                        onChange={(e) => form.setData('email', e.target.value)}
                        error={form.errors.email}
                    />
                    <SelectField
                        id="invite-role"
                        label="Assigned Role"
                        value={form.data.role}
                        onChange={(e) => form.setData('role', e.target.value)}
                        error={form.errors.role}
                    >
                        {roles.map((role) => (
                            <option key={role} value={role}>
                                {formatUiLabel(role)}
                            </option>
                        ))}
                    </SelectField>
                    <Button className="self-end" disabled={form.processing}>
                        Send Invitation
                    </Button>
                    <ErrorList errors={form.errors} />
                </form>
            </Panel>
            <Panel title="Outstanding Invitations">
                <ul className="divide-y">
                    {invitations.map((i) => (
                        <li
                            key={i.id}
                            className="flex flex-wrap items-center justify-between gap-3 py-3"
                        >
                            <p className="text-sm">
                                {i.email} · {formatUiLabel(i.role)}
                                <br />
                                <span className="text-muted-foreground">
                                    Expires {i.expires_at.slice(0, 10)}
                                </span>
                            </p>
                            <Button
                                variant="outline"
                                onClick={() =>
                                    router.delete(
                                        revoke({
                                            organization: organization.id,
                                            invitation: i.id,
                                        }).url,
                                    )
                                }
                            >
                                Revoke Invitation
                            </Button>
                        </li>
                    ))}
                </ul>
                {!invitations.length && (
                    <p className="text-sm text-muted-foreground">
                        No outstanding invitations.
                    </p>
                )}
            </Panel>
        </RegistryPage>
    );
}
