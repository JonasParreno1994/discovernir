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
            title="Members and invitations"
            description={
                organization.name +
                ' · New invitations require email verification and separate membership approval.'
            }
        >
            <Panel title="Membership approvals">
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
            <Panel title="Invite a member">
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
                        label="Email address"
                        type="email"
                        required
                        value={form.data.email}
                        onChange={(e) => form.setData('email', e.target.value)}
                        error={form.errors.email}
                    />
                    <SelectField
                        id="invite-role"
                        label="Assigned role"
                        value={form.data.role}
                        onChange={(e) => form.setData('role', e.target.value)}
                        error={form.errors.role}
                    >
                        {roles.map((role) => (
                            <option key={role} value={role}>
                                {role.replaceAll('_', ' ')}
                            </option>
                        ))}
                    </SelectField>
                    <Button className="self-end" disabled={form.processing}>
                        Send invitation
                    </Button>
                    <ErrorList errors={form.errors} />
                </form>
            </Panel>
            <Panel title="Outstanding invitations">
                <ul className="divide-y">
                    {invitations.map((i) => (
                        <li
                            key={i.id}
                            className="flex flex-wrap items-center justify-between gap-3 py-3"
                        >
                            <p className="text-sm">
                                {i.email} · {i.role.replaceAll('_', ' ')}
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
                                Revoke invitation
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
