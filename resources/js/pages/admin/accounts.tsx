import { Form, Link, usePage } from '@inertiajs/react';
import { useId, useState } from 'react';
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
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { formatUiLabel } from '@/lib/utils';
import {
    destroy,
    index,
    store,
    update,
    updateDetails,
} from '@/routes/admin/accounts';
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
    email_verified: boolean;
    status: 'active' | 'suspended';
    types: (keyof typeof accountTypeLabels)[];
    can_edit: boolean;
    can_update_status: boolean;
    can_delete: boolean;
};

function AccountDetailsDialog({
    account,
    passwordRules,
}: {
    account?: Account;
    passwordRules: string;
}) {
    const [open, setOpen] = useState(false);
    const id = useId();

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button
                    type="button"
                    variant={account ? 'outline' : 'default'}
                    aria-label={account && `Edit account for ${account.name}`}
                >
                    {account ? 'Edit Account' : 'Create Account'}
                </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>
                        {account ? 'Edit Account' : 'Create Tourist Account'}
                    </DialogTitle>
                    <DialogDescription>
                        {account
                            ? 'Leave the password fields blank to keep the current password.'
                            : 'Set the email and password the tourist will use to sign in.'}
                    </DialogDescription>
                </DialogHeader>
                <Form
                    action={account ? updateDetails(account.id) : store()}
                    errorBag={
                        account ? `editAccount${account.id}` : 'createAccount'
                    }
                    options={{ preserveScroll: true }}
                    onSuccess={() => setOpen(false)}
                    className="space-y-4"
                >
                    {({ errors, processing }) => (
                        <>
                            <Field
                                id={`${id}-name`}
                                label="Name"
                                name="name"
                                defaultValue={account?.name}
                                autoComplete="off"
                                maxLength={255}
                                error={errors.name}
                                required
                            />
                            <Field
                                id={`${id}-email`}
                                label="Email"
                                name="email"
                                type="email"
                                defaultValue={account?.email}
                                autoComplete="off"
                                maxLength={255}
                                error={errors.email}
                                required
                            />
                            <Field
                                id={`${id}-password`}
                                label={account ? 'New Password' : 'Password'}
                                name="password"
                                type="password"
                                autoComplete="new-password"
                                passwordrules={passwordRules}
                                error={errors.password}
                                required={!account}
                            />
                            <Field
                                id={`${id}-password-confirmation`}
                                label="Confirm Password"
                                name="password_confirmation"
                                type="password"
                                autoComplete="new-password"
                                required={!account}
                            />
                            <div className="flex items-start gap-2">
                                <Checkbox
                                    id={`${id}-skip-verification`}
                                    name="skip_email_verification"
                                    value="1"
                                    aria-describedby={`${id}-verification-description`}
                                    aria-invalid={
                                        !!errors.skip_email_verification
                                    }
                                />
                                <div className="space-y-1">
                                    <Label htmlFor={`${id}-skip-verification`}>
                                        Skip email verification
                                    </Label>
                                    <p
                                        id={`${id}-verification-description`}
                                        className="text-sm text-muted-foreground"
                                    >
                                        Treat the email as verified without
                                        sending a confirmation email.
                                    </p>
                                    {errors.skip_email_verification && (
                                        <p className="text-sm text-destructive">
                                            {errors.skip_email_verification}
                                        </p>
                                    )}
                                </div>
                            </div>
                            <DialogFooter>
                                <DialogClose asChild>
                                    <Button type="button" variant="outline">
                                        Cancel
                                    </Button>
                                </DialogClose>
                                <Button disabled={processing}>
                                    {account
                                        ? 'Save Changes'
                                        : 'Create Account'}
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </Form>
            </DialogContent>
        </Dialog>
    );
}

function AccountRow({
    account,
    passwordRules,
}: {
    account: Account;
    passwordRules: string;
}) {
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
                    <Badge variant="outline">
                        {account.email_verified
                            ? 'Email verified'
                            : 'Email unverified'}
                    </Badge>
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
                    errorBag={`accountStatus${account.id}`}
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

            {(account.can_edit || account.can_delete) && (
                <div className="flex flex-wrap items-center gap-2 lg:col-start-3 lg:justify-end">
                    {account.can_edit && (
                        <AccountDetailsDialog
                            account={account}
                            passwordRules={passwordRules}
                        />
                    )}
                    {account.can_delete && (
                        <Dialog>
                            <DialogTrigger asChild>
                                <Button
                                    variant="destructive"
                                    aria-label={`Delete account for ${account.name}`}
                                >
                                    Delete Account
                                </Button>
                            </DialogTrigger>
                            <DialogContent>
                                <DialogTitle>Delete this account?</DialogTitle>
                                <DialogDescription>
                                    This permanently removes the account for{' '}
                                    <strong>{account.email}</strong> and ends
                                    its sessions.
                                </DialogDescription>
                                <Form
                                    action={destroy(account.id)}
                                    errorBag={`deleteAccount${account.id}`}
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
                </div>
            )}
        </li>
    );
}

export default function Accounts({
    accounts,
    filters,
    passwordRules,
}: {
    accounts: Paginated<Account>;
    filters: { search: string; type: string };
    passwordRules: string;
}) {
    return (
        <RegistryPage
            title="User Accounts"
            description="Suspending an account blocks sign-in and ends its existing sessions."
        >
            <Panel title="Registered Accounts">
                <div className="mb-4 flex justify-end">
                    <AccountDetailsDialog passwordRules={passwordRules} />
                </div>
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
                        <AccountRow
                            key={account.id}
                            account={account}
                            passwordRules={passwordRules}
                        />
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
