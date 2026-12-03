import { formatUiLabel } from '@/lib/utils';
import { useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import {
    EmptyState,
    Field,
    Pager,
    Panel,
    RegistryPage,
} from '@/components/registry-ui';
import { index } from '@/routes/admin/geography';
import type { Paginated } from '@/types/tenancy';
type Lgu = {
    id: number;
    psgc_code: string;
    name: string;
    classification: string;
    independent_admin_status: boolean;
    province: { name: string };
    participating_offices_count: number;
};
export default function Geography({
    lgus,
    coverage,
    release,
    search,
}: {
    lgus: Paginated<Lgu>;
    coverage: Record<string, number>;
    release: {
        release_date: string;
        source_url: string;
        checksum: string;
        is_fixture: boolean;
    } | null;
    search: string;
}) {
    const form = useForm({ search });
    return (
        <RegistryPage
            title="NIR Geographic Registry"
            description="Geographic coverage and verified LGU participation are tracked separately."
        >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {Object.entries(coverage).map(([key, value]) => (
                    <Panel title={formatUiLabel(key)} key={key}>
                        <p className="text-3xl font-semibold">{value}</p>
                    </Panel>
                ))}
            </div>
            <Panel title="PSGC Release">
                {release ? (
                    <div className="space-y-2 text-sm">
                        <p>
                            {release.release_date.slice(0, 10)}
                            {release.is_fixture
                                ? ' · Synthetic test fixture'
                                : ''}
                        </p>
                        <a
                            className="underline"
                            href={release.source_url}
                            target="_blank"
                            rel="noreferrer"
                        >
                            {release.is_fixture
                                ? 'Fixture Provenance'
                                : 'Official Source'}
                        </a>
                        <p className="font-mono break-all">
                            SHA-256: {release.checksum}
                        </p>
                    </div>
                ) : (
                    <EmptyState>
                        No official PSGC release has been imported. Use the
                        documented nir:import-psgc command with a validated
                        official release. No LGUs have been invented.
                    </EmptyState>
                )}
            </Panel>
            <Panel title="Cities And Municipalities">
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.get(index().url, { preserveState: true });
                    }}
                    className="mb-5 flex items-end gap-3"
                >
                    <Field
                        id="geography-search"
                        label="Search LGUs"
                        value={form.data.search}
                        onChange={(e) => form.setData('search', e.target.value)}
                    />
                    <Button disabled={form.processing}>Search</Button>
                </form>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <caption className="sr-only">
                            Geographic registry and participation
                        </caption>
                        <thead>
                            <tr>
                                {[
                                    'PSGC',
                                    'LGU',
                                    'Province',
                                    'Authority',
                                    'Participation',
                                ].map((x) => (
                                    <th key={x} className="border-b p-3">
                                        {x}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {lgus.data.map((lgu) => (
                                <tr key={lgu.id}>
                                    <td className="p-3 font-mono">
                                        {lgu.psgc_code}
                                    </td>
                                    <td className="p-3">{lgu.name}</td>
                                    <td className="p-3">{lgu.province.name}</td>
                                    <td className="p-3">
                                        {lgu.classification.replaceAll(
                                            '_',
                                            ' ',
                                        )}
                                        {lgu.independent_admin_status
                                            ? ' · Independent'
                                            : ''}
                                    </td>
                                    <td className="p-3">
                                        {lgu.participating_offices_count
                                            ? 'Participating'
                                            : 'Not onboarded'}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {!lgus.data.length && (
                        <EmptyState className="mt-4">
                            No matching geographic records.
                        </EmptyState>
                    )}
                </div>
                <Pager data={lgus} />
            </Panel>
        </RegistryPage>
    );
}
