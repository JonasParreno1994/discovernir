import { useForm, usePage } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import {
    ErrorList,
    Pager,
    Panel,
    RegistryPage,
    SelectField,
} from '@/components/registry-ui';
import { update } from '@/routes/admin/accounts';
import type { Paginated } from '@/types/tenancy';
type Account = { id: number; name: string; email: string; status: string };
function AccountRow({ account }: { account: Account }) {
    const { auth, options } = usePage().props;
    const form = useForm({
        status: account.status,
        reason: options.accountReasons[0] ?? '',
    });
    return (
        <form
            className="grid gap-3 border-b py-4 sm:grid-cols-4"
            onSubmit={(e) => {
                e.preventDefault();
                form.patch(update(account.id).url);
            }}
        >
            <p className="text-sm">
                {account.name}
                <br />
                {account.email}
            </p>
            <SelectField
                id={'account-status-' + account.id}
                label="Account status"
                value={form.data.status}
                onChange={(e) => form.setData('status', e.target.value)}
            >
                {options.accountStatuses.map((x) => (
                    <option key={x}>{x}</option>
                ))}
            </SelectField>
            <SelectField
                id={'account-reason-' + account.id}
                label="Reason"
                value={form.data.reason}
                onChange={(e) => form.setData('reason', e.target.value)}
            >
                {options.accountReasons.map((x) => (
                    <option key={x} value={x}>
                        {x.replaceAll('_', ' ')}
                    </option>
                ))}
            </SelectField>
            <Button
                className="self-end"
                disabled={form.processing || auth.user.id === account.id}
            >
                Update account
            </Button>
            <ErrorList errors={form.errors} />
        </form>
    );
}
export default function Accounts({
    accounts,
}: {
    accounts: Paginated<Account>;
}) {
    return (
        <RegistryPage
            title="Account administration"
            description="Suspension denies new sign-ins and revokes existing sessions. You cannot suspend your own administrator account."
        >
            <Panel title="Registered accounts">
                {accounts.data.map((a) => (
                    <AccountRow key={a.id} account={a} />
                ))}
                {!accounts.data.length && <p>No accounts.</p>}
                <Pager data={accounts} />
            </Panel>
        </RegistryPage>
    );
}
