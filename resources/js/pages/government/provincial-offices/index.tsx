import { formatUiLabel } from '@/lib/utils';
import { Link, useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import {
    ErrorList,
    Field,
    Panel,
    RegistryPage,
    SelectField,
} from '@/components/registry-ui';
import { store } from '@/routes/government/provincial-offices';
import { index as members } from '@/routes/members';

type ProvincialOffice = {
    id: number;
    name: string;
    is_active: boolean;
    verification_status: string;
    pending_memberships_count: number;
    active_invitations_count: number;
};

type Province = {
    id: number;
    psgc_code: string;
    name: string;
    office: ProvincialOffice | null;
};

export default function ProvincialOffices({
    provinces,
}: {
    provinces: Province[];
}) {
    const form = useForm({ province_id: '', officer_email: '' });

    return (
        <RegistryPage
            title="Provincial Tourism Offices"
            description="Create or reuse one office for a province in your NIR scope, then invite its designated officer through secure email activation."
        >
            <Panel title="Provision A Designated Officer">
                <form
                    className="grid gap-4 sm:grid-cols-3"
                    onSubmit={(event) => {
                        event.preventDefault();
                        form.post(store().url, {
                            onSuccess: () => form.reset('officer_email'),
                        });
                    }}
                >
                    <SelectField
                        id="province-id"
                        label="Province"
                        required
                        value={form.data.province_id}
                        onChange={(event) =>
                            form.setData('province_id', event.target.value)
                        }
                        error={form.errors.province_id}
                    >
                        <option value="">Select A Province</option>
                        {provinces.map((province) => (
                            <option key={province.id} value={province.id}>
                                {province.name}
                            </option>
                        ))}
                    </SelectField>
                    <Field
                        id="officer-email"
                        label="Designated Officer Email"
                        type="email"
                        autoComplete="email"
                        required
                        value={form.data.officer_email}
                        onChange={(event) =>
                            form.setData('officer_email', event.target.value)
                        }
                        error={form.errors.officer_email}
                    />
                    <Button className="self-end" disabled={form.processing}>
                        Create Or Reuse Office And Invite
                    </Button>
                    <div className="sm:col-span-3">
                        <ErrorList errors={form.errors} />
                        <p className="mt-2 text-sm text-muted-foreground">
                            No password is created here. The recipient registers
                            with this email, chooses their own password,
                            verifies the email, accepts the invitation and
                            remains pending until NIR Tourism approves the
                            membership.
                        </p>
                    </div>
                </form>
            </Panel>

            <Panel title="Provincial Office Registry">
                <div className="divide-y">
                    {provinces.map((province) => (
                        <article
                            key={province.id}
                            className="flex flex-wrap items-center justify-between gap-3 py-4"
                        >
                            <div>
                                <p className="font-medium">{province.name}</p>
                                <p className="text-sm text-muted-foreground">
                                    PSGC {province.psgc_code}
                                </p>
                                {province.office ? (
                                    <p className="mt-1 text-sm">
                                        {province.office.name} ·{' '}
                                        {formatUiLabel(
                                            province.office.verification_status,
                                        )}{' '}
                                        ·{' '}
                                        {province.office.is_active
                                            ? 'active'
                                            : 'inactive'}
                                        <br />
                                        {
                                            province.office
                                                .active_invitations_count
                                        }{' '}
                                        open invitation(s) ·{' '}
                                        {
                                            province.office
                                                .pending_memberships_count
                                        }{' '}
                                        pending membership(s)
                                    </p>
                                ) : (
                                    <p className="mt-1 text-sm text-muted-foreground">
                                        No Provincial Tourism office
                                        provisioned.
                                    </p>
                                )}
                            </div>
                            {province.office?.is_active &&
                                province.office.verification_status ===
                                    'verified' && (
                                    <Link
                                        className="underline"
                                        href={members(province.office.id)}
                                    >
                                        Review Members And Invitations
                                    </Link>
                                )}
                        </article>
                    ))}
                </div>
                {!provinces.length && (
                    <p className="text-sm text-muted-foreground">
                        No provinces are assigned to this regional office.
                    </p>
                )}
            </Panel>
        </RegistryPage>
    );
}
