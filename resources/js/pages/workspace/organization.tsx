import { formatUiLabel } from '@/lib/utils';
import { Head, useForm } from '@inertiajs/react';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { ErrorList, Field } from '@/components/registry-ui';
import { update } from '@/routes/workspace/organizations';
import type { Organization } from '@/types/tenancy';
export default function OrganizationProfile({
    organization,
    canUpdate,
}: {
    organization: Organization;
    canUpdate: boolean;
}) {
    const form = useForm({
        contact_email: organization.contact_email ?? '',
        contact_phone: organization.contact_phone ?? '',
        description: organization.description ?? '',
    });
    return (
        <div className="space-y-6">
            <Head title="Organization Profile" />
            <Heading
                variant="small"
                title="Organization Profile"
                description={organization.name}
            />
            <p className="text-sm text-muted-foreground">
                {formatUiLabel(organization.type)} ·{' '}
                {formatUiLabel(organization.verification_status)}
            </p>
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.patch(update(organization.id).url);
                }}
                className="space-y-4"
            >
                <Field
                    id="contact_email"
                    label="Contact Email"
                    type="email"
                    value={form.data.contact_email}
                    disabled={!canUpdate}
                    onChange={(e) =>
                        form.setData('contact_email', e.target.value)
                    }
                    error={form.errors.contact_email}
                />
                <Field
                    id="contact_phone"
                    label="Contact Phone"
                    value={form.data.contact_phone}
                    disabled={!canUpdate}
                    onChange={(e) =>
                        form.setData('contact_phone', e.target.value)
                    }
                    error={form.errors.contact_phone}
                />
                <Field
                    id="description"
                    label="Description"
                    value={form.data.description}
                    disabled={!canUpdate}
                    onChange={(e) =>
                        form.setData('description', e.target.value)
                    }
                    error={form.errors.description}
                />
                <ErrorList errors={form.errors} />
                {canUpdate && (
                    <Button disabled={form.processing}>
                        Save Contact Details
                    </Button>
                )}
            </form>
        </div>
    );
}
