import { formatUiLabel } from '@/lib/utils';
import { useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { ErrorList, Panel, RegistryPage } from '@/components/registry-ui';
import { accept } from '@/routes/invitations';
export default function Invitation({
    organizationName,
    role,
    token,
}: {
    organizationName: string;
    role: string;
    token: string;
}) {
    const form = useForm({});
    return (
        <RegistryPage title="Review Organization Invitation">
            <Panel title={organizationName}>
                <p className="mb-5 text-sm">
                    You have been invited as {formatUiLabel(role)}. Accepting
                    creates a pending membership. An administrator must approve
                    access.
                </p>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post(accept(token).url);
                    }}
                >
                    <ErrorList errors={form.errors} />
                    <Button disabled={form.processing}>
                        Accept Invitation
                    </Button>
                </form>
            </Panel>
        </RegistryPage>
    );
}
