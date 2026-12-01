import { Link } from '@inertiajs/react';
import { Pager, Panel, RegistryPage } from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import { cache, users } from '@/routes/admin/activity';
import type { Paginated } from '@/types/tenancy';

type UserEvent = {
    id: number;
    created_at: string;
    action: string;
    ip_address: string | null;
    actor: { name: string } | null;
    organization: { name: string } | null;
};

type CacheEvent = {
    id: number;
    created_at: string;
    operation: string;
    store: string | null;
};

type ActivityLogsProps =
    | { tab: 'users'; events: Paginated<UserEvent> }
    | { tab: 'cache'; events: Paginated<CacheEvent> };

function LogTime({ value }: { value: string }) {
    return <time dateTime={value}>{value.slice(0, 19).replace('T', ' ')}</time>;
}

export default function ActivityLogs(props: ActivityLogsProps) {
    const { tab, events } = props;
    const isUsers = tab === 'users';
    const title = isUsers ? 'Users Log' : 'Cache Log';
    const headings = isUsers
        ? ['Time (UTC)', 'User', 'IP Address', 'Activity', 'Organization']
        : ['Time (UTC)', 'Operation', 'Cache Store'];

    return (
        <RegistryPage title={title}>
            <nav aria-label="Activity logs" className="flex gap-2">
                <Button asChild variant={isUsers ? 'default' : 'outline'}>
                    <Link
                        href={users()}
                        aria-current={isUsers ? 'page' : undefined}
                    >
                        Users Log
                    </Link>
                </Button>
                <Button asChild variant={isUsers ? 'outline' : 'default'}>
                    <Link
                        href={cache()}
                        aria-current={isUsers ? undefined : 'page'}
                    >
                        Cache Log
                    </Link>
                </Button>
            </nav>
            <Panel title="Recent Events">
                {events.data.length > 0 ? (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <caption className="sr-only">{title}</caption>
                            <thead>
                                <tr>
                                    {headings.map((heading) => (
                                        <th
                                            key={heading}
                                            scope="col"
                                            className="p-3"
                                        >
                                            {heading}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {props.tab === 'users'
                                    ? props.events.data.map((event) => (
                                          <tr
                                              key={event.id}
                                              className="border-t"
                                          >
                                              <td className="p-3 whitespace-nowrap">
                                                  <LogTime
                                                      value={event.created_at}
                                                  />
                                              </td>
                                              <td className="p-3">
                                                  {event.actor?.name ??
                                                      'Unknown account'}
                                              </td>
                                              <td className="p-3 font-mono">
                                                  {event.ip_address ??
                                                      'Unavailable'}
                                              </td>
                                              <td className="p-3 break-all">
                                                  {event.action}
                                              </td>
                                              <td className="p-3">
                                                  {event.organization?.name ??
                                                      '—'}
                                              </td>
                                          </tr>
                                      ))
                                    : props.events.data.map((event) => (
                                          <tr
                                              key={event.id}
                                              className="border-t"
                                          >
                                              <td className="p-3 whitespace-nowrap">
                                                  <LogTime
                                                      value={event.created_at}
                                                  />
                                              </td>
                                              <td className="p-3">
                                                  {event.operation}
                                              </td>
                                              <td className="p-3">
                                                  {event.store ?? 'Unavailable'}
                                              </td>
                                          </tr>
                                      ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <p className="text-sm text-muted-foreground">
                        No events recorded.
                    </p>
                )}
                <Pager data={events} />
            </Panel>
        </RegistryPage>
    );
}
