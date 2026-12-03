import { Form, Link, usePage } from '@inertiajs/react';
import { useState } from 'react';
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
import { destroy, index, store, update } from '@/routes/admin/accounts';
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

function CreateAccountDialog({ passwordRules }: { passwordRules: string }) {
    const [open, setOpen] = useState(false);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button type="button">Create Account</Button>
            </DialogTrigger>
            <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Create Tourist Account</DialogTitle>
                    <DialogDescription>
                        Set the email and password the tourist will use to sign
                        in.
                    </DialogDescription>
                </DialogHeader>
                <Form
                    action={store()}
                    errorBag="createAccount"
                    options={{ preserveScroll: true }}
                    onSuccess={() => setOpen(false)}
                    className="space-y-4"
                >
                    {({ errors, processing }) => (
                        <>
                            <Field
                                id="create-account-name"
                                label="Name"
                                name="name"
                                autoComplete="off"
                                maxLength={255}
                                error={errors.name}
                                required
                            />
                            <Field
                                id="create-account-email"
                                label="Email"
                                name="email"
                                type="email"
                                autoComplete="off"
                                maxLength={255}
                                error={errors.email}
                                required
                            />
                            <Field
                                id="create-account-password"
                                label="Password"
                                name="password"
                                type="password"
                                autoComplete="new-password"
                                passwordrules={passwordRules}
                                error={errors.password}
                                required
                            />
                            <Field
                                id="create-account-password-confirmation"
                                label="Confirm Password"
                                name="password_confirmation"
                                type="password"
                                autoComplete="new-password"
                                required
                            />
                            <div className="flex items-start gap-2">
                                <Checkbox
                                    id="create-account-skip-verification"
                                    name="skip_email_verification"
                                    value="1"
                                    aria-describedby="create-account-verification-description"
                                    aria-invalid={
                                        !!errors.skip_email_verification
                                    }
                                />
                                <div className="space-y-1">
                                    <Label htmlFor="create-account-skip-verification">
                                        Skip email verification
                                    </Label>
                                    <p
                                        id="create-account-verification-description"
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
                                    Create Account
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </Form>
            </DialogContent>
        </Dialog>
    );
}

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
                    <CreateAccountDialog passwordRules={passwordRules} />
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
