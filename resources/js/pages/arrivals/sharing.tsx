import { formatUiLabel } from '@/lib/utils';
import { useForm } from '@inertiajs/react';
import {
    RegistryPage,
    Panel,
    Field,
    SelectField,
    ErrorList,
    Pager,
} from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import * as routes from '@/routes/arrival-sharing';
import { ArrivalNav } from './partials';
import type { Paginated } from '@/types/tenancy';
type Grant = {
    id: number;
    grantee: { name: string };
    authority_reference: string;
    expires_at: string;
    revoked_at: string | null;
};
export default function ArrivalSharing({
    grants,
    grantees,
    independent_city,
}: {
    grants: Paginated<Grant>;
    grantees: { id: number; name: string; type: string }[];
    independent_city: boolean;
}) {
    const form = useForm({
        grantee_id: '',
        authority_reference: '',
        expires_at: '',
        independent_authority_confirmed: false,
    });
    return (
        <RegistryPage
            title="Arrival Reporting Grants"
            description="Only your approved LGU-wide figures may be shared. This gives no access to drafts, source documents, enterprise records or editing."
        >
            <ArrivalNav />
            <Panel title="Grant Time-Limited Aggregate Access">
                {independent_city && (
                    <p className="mb-4 text-sm font-semibold">
                        This city is administratively independent. Geographic
                        association does not establish provincial reporting
                        authority.
                    </p>
                )}
                <form
                    className="space-y-4"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post(routes.store().url, {
                            onSuccess: () => form.reset(),
                        });
                    }}
                >
                    <SelectField
                        id="grantee"
                        label="Authorized Reporting Organization"
                        required
                        value={form.data.grantee_id}
                        onChange={(e) =>
                            form.setData('grantee_id', e.target.value)
                        }
                    >
                        <option value="">Select Verified Organization</option>
                        {grantees.map((g) => (
                            <option key={g.id} value={g.id}>
                                {g.name} ({formatUiLabel(g.type)})
                            </option>
                        ))}
                    </SelectField>
                    <Field
                        id="sharing-reference"
                        label="Written Reporting / Sharing Authority Reference"
                        required
                        minLength={10}
                        value={form.data.authority_reference}
                        onChange={(e) =>
                            form.setData('authority_reference', e.target.value)
                        }
                    />
                    <Field
                        id="sharing-expiry"
                        label="Expiry Date (Within One Year)"
                        required
                        type="date"
                        value={form.data.expires_at}
                        onChange={(e) =>
                            form.setData('expires_at', e.target.value)
                        }
                    />
                    <label className="flex items-start gap-3 text-sm">
                        <input
                            type="checkbox"
                            className="mt-1"
                            checked={form.data.independent_authority_confirmed}
                            onChange={(e) =>
                                form.setData(
                                    'independent_authority_confirmed',
                                    e.target.checked,
                                )
                            }
                        />
                        I confirm this office has explicit authority to share
                        these approved figures with the selected organization,
                        including any independent-city authority.
                    </label>
                    <ErrorList errors={form.errors} />
                    <Button disabled={form.processing}>
                        Grant Aggregate Access
                    </Button>
                </form>
            </Panel>
            <Panel title="Grant History">
                <ul className="space-y-5">
                    {grants.data.map((g) => (
                        <li key={g.id} className="border-b pb-4">
                            <h3 className="font-semibold">{g.grantee.name}</h3>
                            <p className="text-sm">{g.authority_reference}</p>
                            <p className="my-2 text-sm">
                                Expires {g.expires_at.slice(0, 10)} ·{' '}
                                {g.revoked_at ? 'Revoked' : 'Not revoked'}
                            </p>
                            {!g.revoked_at && <RevokeGrant grant={g} />}
                        </li>
                    ))}
                </ul>
                {grants.data.length === 0 && <p>No reporting grants.</p>}
                <Pager data={grants} />
            </Panel>
        </RegistryPage>
    );
}
function RevokeGrant({ grant }: { grant: Grant }) {
    const form = useForm({ reason: '' });
    return (
        <form
            className="space-y-3"
            onSubmit={(e) => {
                e.preventDefault();
                form.post(routes.revoke(grant.id).url);
            }}
        >
            <Field
                id={'revoke-' + grant.id}
                label="Revocation Reason"
                required
                minLength={10}
                value={form.data.reason}
                onChange={(e) => form.setData('reason', e.target.value)}
            />
            <ErrorList errors={form.errors} />
            <Button variant="outline" disabled={form.processing}>
                Revoke Access
            </Button>
        </form>
    );
}
