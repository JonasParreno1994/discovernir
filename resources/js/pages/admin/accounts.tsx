import { Form, Link, usePage } from '@inertiajs/react';
import {
    ErrorList,
    Field,
    Pager,
    Panel,
    RegistryPage,
    SelectField,
} from '@/components/registry-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { formatUiLabel } from '@/lib/utils';
import { destroy, index, update } from '@/routes/admin/accounts';
import type { Paginated } from '@/types/tenancy';

const accountTypeLabels = {
    lgu: 'LGU Tourism',
    enterprise: 'Tourism Enterprise',
    tourist: 'Tourist',
    administrator: 'Administrator',
};

type Account = {
    id: number;
    name: string;
    email: string;
    status: 'active' | 'suspended';
    types: (keyof typeof accountTypeLabels)[];
    can_update_status: boolean;
    can_delete: boolean;
};

function AccountRow({ account }: { account: Account }) {
    const { options } = usePage().props;
    const suspended = account.status === 'suspended';

    return (
        <li className="grid gap-4 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end">
            <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium break-words">{account.name}</p>
                    <Badge variant={suspended ? 'destructive' : 'secondary'}>
                        {formatUiLabel(account.status)}
                    </Badge>
                </div>
                <p className="text-sm break-all text-muted-foreground">
                    {account.email}
                </p>
                <div className="flex flex-wrap gap-1">
                    {account.types.map((type) => (
                        <Badge key={type} variant="outline">
                            {accountTypeLabels[type]}
                        </Badge>
                    ))}
                    {account.types.length === 0 && (
                        <Badge variant="outline">Other</Badge>
                    )}
                </div>
            </div>

            {account.can_update_status && (
                <Form
                    action={update(account.id)}
                    options={{ preserveScroll: true }}
                    className="flex flex-wrap items-end gap-2"
                >
                    {({ errors, processing }) => (
                        <>
                            <input
                                type="hidden"
                                name="status"
                                value={suspended ? 'active' : 'suspended'}
                            />
                            <div className="min-w-40 flex-1">
                                <SelectField
                                    id={`account-reason-${account.id}`}
                                    label="Status Change Reason"
                                    name="reason"
                                >
                                    {options.accountReasons.map((reason) => (
                                        <option key={reason} value={reason}>
                                            {formatUiLabel(reason)}
                                        </option>
                                    ))}
                                </SelectField>
                            </div>
                            <Button variant="outline" disabled={processing}>
                                {suspended
                                    ? 'Restore Access'
                                    : 'Suspend Account'}
                            </Button>
                            <ErrorList errors={errors} />
                        </>
                    )}
                </Form>
            )}

            {account.can_delete && (
                <Dialog>
                    <DialogTrigger asChild>
                        <Button
                            variant="destructive"
                            className="justify-self-start lg:col-start-3 lg:justify-self-end"
                            aria-label={`Delete account for ${account.name}`}
                        >
                            Delete Account
                        </Button>
                    </DialogTrigger>
                    <DialogContent>
                        <DialogTitle>Delete this account?</DialogTitle>
                        <DialogDescription>
                            This permanently removes the account for{' '}
                            <strong>{account.email}</strong> and ends its
                            sessions.
                        </DialogDescription>
                        <Form
                            action={destroy(account.id)}
                            options={{ preserveScroll: true }}
                        >
                            {({ errors, processing }) => (
                                <>
                                    <ErrorList errors={errors} />
                                    <DialogFooter>
                                        <DialogClose asChild>
                                            <Button
                                                type="button"
                                                variant="outline"
                                            >
                                                Cancel
                                            </Button>
                                        </DialogClose>
                                        <Button
                                            variant="destructive"
                                            disabled={processing}
                                        >
                                            Delete Account
                                        </Button>
                                    </DialogFooter>
                                </>
                            )}
                        </Form>
                    </DialogContent>
                </Dialog>
            )}
        </li>
    );
}

export default function Accounts({
    accounts,
    filters,
}: {
    accounts: Paginated<Account>;
    filters: { search: string; type: string };
}) {
    return (
        <RegistryPage
            title="User Accounts"
            description="Suspending an account blocks sign-in and ends its existing sessions."
        >
            <Panel title="Registered Accounts">
                <Form
                    key={JSON.stringify(filters)}
                    action={index()}
                    className="flex flex-wrap items-end gap-3 border-b pb-4"
                >
                    <div className="min-w-56 flex-1">
                        <Field
                            id="account-search"
                            label="Name or Email"
                            name="search"
                            type="search"
                            maxLength={255}
                            defaultValue={filters.search}
                        />
                    </div>
                    <SelectField
                        id="account-type"
                        label="Account Type"
                        name="type"
                        defaultValue={filters.type}
                    >
                        <option value="">All account types</option>
                        <option value="lgu">{accountTypeLabels.lgu}</option>
                        <option value="enterprise">
                            {accountTypeLabels.enterprise}
                        </option>
                        <option value="tourist">
                            {accountTypeLabels.tourist}
                        </option>
                    </SelectField>
                    <Button>Filter</Button>
                    {(filters.search || filters.type) && (
                        <Button variant="ghost" asChild>
                            <Link href={index()}>Clear Filters</Link>
                        </Button>
                    )}
                </Form>
                <ul className="divide-y">
                    {accounts.data.map((account) => (
                        <AccountRow key={account.id} account={account} />
                    ))}
                </ul>
                {accounts.data.length === 0 && (
                    <p className="pt-4 text-sm text-muted-foreground">
                        No matching accounts.
                    </p>
                )}
                <Pager data={accounts} />
            </Panel>
        </RegistryPage>
    );
}
