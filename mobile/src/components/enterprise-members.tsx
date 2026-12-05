import { useState } from 'react';

import { EnterpriseCard, EnterpriseCopy, EnterpriseFeedback, EnterprisePager, type Page, statusLabel } from '@/components/enterprise-ui';
import { TouristChoice } from '@/components/tourist-form';
import { Button } from '@/components/ui';
import { useEnterpriseAction, useEnterpriseResource } from '@/lib/use-enterprise-workspace';

type Member = { id: number; role: string; status: string; user: { name: string; email: string }; canEdit: boolean };
type Invitation = { id: number; email: string; role: string; expires_at: string };
const statuses = ['pending', 'suspended', 'rejected'] as const;
type Status = (typeof statuses)[number];
type Props = { token: string; workspace: number };

function MemberCard({ member, editable, token, workspace, onSaved }: Props & {
    member: Member; editable: boolean; onSaved: () => void;
}) {
    const [status, setStatus] = useState<Status | ''>('');
    const action = useEnterpriseAction(token, workspace);

    async function save() {
        if (await action.run(`/memberships/${member.id}`, { method: 'PATCH', body: {
            role: member.role, status,
        } }, 'Membership updated.')) onSaved();
    }

    return <EnterpriseCard title={member.user.name}>
        <EnterpriseCopy>{member.user.email}</EnterpriseCopy>
        <EnterpriseCopy>{statusLabel(member.role)} · {statusLabel(member.status)}</EnterpriseCopy>
        {editable && <>
            <TouristChoice<Status> label="Change membership status" value={status}
                options={statuses.map((value) => ({ value, label: statusLabel(value) }))} onChange={setStatus} />
            <EnterpriseFeedback error={action.error} busy={action.pending} />
            <Button label="Update membership" disabled={!status || status === member.status || action.pending} onPress={() => void save()} />
        </>}
    </EnterpriseCard>;
}

export function EnterpriseMembers({ token, workspace }: Props) {
    const [page, setPage] = useState(1);
    const [confirm, setConfirm] = useState<number>();
    const [saved, setSaved] = useState(false);
    const result = useEnterpriseResource<{ memberships: Page<Member>; invitations: Invitation[] }>(`/members?page=${page}`, token, workspace);
    const action = useEnterpriseAction(token, workspace);

    async function revoke(id: number) {
        if (await action.run(`/invitations/${id}`, { method: 'DELETE' }, 'Invitation revoked.')) {
            setConfirm(undefined);
            result.refresh();
        }
    }

    return <>
        <EnterpriseFeedback error={result.error ?? action.error} success={action.success ?? (saved ? 'Membership updated.' : undefined)} busy={result.loading} />
        {result.error && <Button label="Try again" onPress={result.refresh} />}
        {result.data && <>
            <EnterpriseCopy>Existing enterprise memberships can be managed here. New enterprise invitations are disabled.</EnterpriseCopy>
            {result.data.memberships.data.map((member) => <MemberCard key={member.id} member={member}
                editable={member.canEdit} token={token} workspace={workspace}
                onSaved={() => { setSaved(true); result.refresh(); }} />)}
            <EnterprisePager page={result.data.memberships} onChange={setPage} />
            <EnterpriseCard title="Outstanding invitations">
                {!result.data.invitations.length && <EnterpriseCopy>No outstanding invitations.</EnterpriseCopy>}
                {result.data.invitations.map((invite) => <EnterpriseCard key={invite.id} title={invite.email}>
                    <EnterpriseCopy>{statusLabel(invite.role)} · Expires {invite.expires_at.slice(0, 10)}</EnterpriseCopy>
                    {confirm === invite.id ? <>
                        <Button label="Confirm revocation" disabled={action.pending} onPress={() => void revoke(invite.id)} />
                        <Button label="Keep invitation" variant="secondary" disabled={action.pending} onPress={() => setConfirm(undefined)} />
                    </> : <Button label="Revoke invitation" variant="secondary" disabled={action.pending} onPress={() => setConfirm(invite.id)} />}
                </EnterpriseCard>)}
            </EnterpriseCard>
        </>}
    </>;
}
