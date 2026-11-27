import { Pager, Panel, RegistryPage } from '@/components/registry-ui';
import type { Paginated } from '@/types/tenancy';
type AuditEvent = {
    id: number;
    action: string;
    created_at: string;
    actor: { name: string } | null;
    organization: { name: string } | null;
    metadata: Record<string, unknown> | null;
};
export default function Audit({ events }: { events: Paginated<AuditEvent> }) {
    return (
        <RegistryPage
            title="Audit history"
            description="Application audit events are read-only. Credentials and invitation tokens are excluded."
        >
            <Panel title="Recent events">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <caption className="sr-only">
                            Application audit history
                        </caption>
                        <thead>
                            <tr>
                                {[
                                    'Time',
                                    'Action',
                                    'Actor',
                                    'Organization',
                                    'Details',
                                ].map((x) => (
                                    <th className="border-b p-3" key={x}>
                                        {x}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {events.data.map((e) => (
                                <tr key={e.id}>
                                    <td className="p-3 whitespace-nowrap">
                                        <time dateTime={e.created_at}>
                                            {e.created_at
                                                .slice(0, 19)
                                                .replace('T', ' ')}{' '}
                                            UTC
                                        </time>
                                    </td>
                                    <td className="p-3">{e.action}</td>
                                    <td className="p-3">
                                        {e.actor?.name ??
                                            'System or unknown account'}
                                    </td>
                                    <td className="p-3">
                                        {e.organization?.name ?? 'Platform'}
                                    </td>
                                    <td className="p-3">
                                        <code>
                                            {e.metadata
                                                ? JSON.stringify(e.metadata)
                                                : '—'}
                                        </code>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {!events.data.length && <p>No audit events recorded.</p>}
                <Pager data={events} />
            </Panel>
        </RegistryPage>
    );
}
