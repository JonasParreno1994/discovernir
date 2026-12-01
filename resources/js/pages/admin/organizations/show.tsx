import { formatUiLabel } from '@/lib/utils';
import { Link, useForm, usePage } from '@inertiajs/react';
import { MembershipEditor } from '@/components/membership-editor';
import { index as membersIndex } from '@/routes/members';
import { Button } from '@/components/ui/button';
import {
    ErrorList,
    Field,
    Pager,
    Panel,
    RegistryPage,
    SelectField,
} from '@/components/registry-ui';
import { update } from '@/routes/admin/organizations';
import { store as storeMembership } from '@/routes/memberships';
import type { Organization, Membership, Paginated } from '@/types/tenancy';
export default function OrganizationDetails({
    organization,
    memberships,
    roles,
}: {
    organization: Organization;
    memberships: Paginated<Membership>;
    roles: string[];
}) {
    const { options } = usePage().props;
    const org = useForm({
        name: organization.name,
        verification_status: organization.verification_status,
        is_active: organization.is_active,
    });
    const member = useForm({
        email: '',
        role: roles[0] ?? '',
        status: 'pending',
    });
    return (
        <RegistryPage
            title={organization.name}
            description={
                'Organization type: ' +
                organization.type +
                ' · Geographic assignments cannot be changed here.'
            }
        >
            {organization.type !== 'platform' && (
                <Panel title="Verification And Participation">
                    <form
                        className="grid gap-4 sm:grid-cols-2"
                        onSubmit={(e) => {
                            e.preventDefault();
                            org.patch(update(organization.id).url);
                        }}
                    >
                        <Field
                            id="name"
                            label="Organization Name"
                            value={org.data.name}
                            onChange={(e) =>
                                org.setData('name', e.target.value)
                            }
                        />
                        <SelectField
                            id="verification"
                            label="Verification"
                            value={org.data.verification_status}
                            onChange={(e) =>
                                org.setData(
                                    'verification_status',
                                    e.target.value,
                                )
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
                                checked={org.data.is_active}
                                onChange={(e) =>
                                    org.setData('is_active', e.target.checked)
                                }
                            />
                            Active Participation
                        </label>
                        <ErrorList errors={org.errors} />
                        <div>
                            <Button disabled={org.processing}>
                                Save Organization
                            </Button>
                        </div>
                    </form>
                </Panel>
            )}
            <Panel title="Memberships">
                <Link
                    className="mb-4 block text-sm underline"
                    href={membersIndex(organization.id)}
                >
                    Manage Invitations And Approvals
                </Link>
                {memberships.data.map((m) => (
                    <MembershipEditor
                        key={m.id}
                        member={m}
                        organization={organization}
                        roles={roles}
                    />
                ))}
                {!memberships.data.length && <p>No assigned memberships.</p>}
                <Pager data={memberships} />
            </Panel>
            <Panel title="Assign An Existing Account">
                <form
                    className="grid gap-4 sm:grid-cols-3"
                    onSubmit={(e) => {
                        e.preventDefault();
                        member.post(storeMembership(organization.id).url, {
                            onSuccess: () => member.reset('email'),
                        });
                    }}
                >
                    <Field
                        id="member-email"
                        type="email"
                        label="Account Email"
                        required
                        value={member.data.email}
                        onChange={(e) =>
                            member.setData('email', e.target.value)
                        }
                    />
                    <SelectField
                        id="member-role"
                        label="Role"
                        value={member.data.role}
                        onChange={(e) => member.setData('role', e.target.value)}
                    >
                        {roles.map((r) => (
                            <option key={r} value={r}>
                                {formatUiLabel(r)}
                            </option>
                        ))}
                    </SelectField>
                    <SelectField
                        id="member-status"
                        label="Approval"
                        value={member.data.status}
                        onChange={(e) =>
                            member.setData('status', e.target.value)
                        }
                    >
                        {options.membershipStatuses.map((s) => (
                            <option key={s} value={s}>
                                {formatUiLabel(s)}
                            </option>
                        ))}
                    </SelectField>
                    <ErrorList errors={member.errors} />
                    <div>
                        <Button disabled={member.processing}>
                            Assign Membership
                        </Button>
                    </div>
                </form>
            </Panel>
        </RegistryPage>
    );
}
