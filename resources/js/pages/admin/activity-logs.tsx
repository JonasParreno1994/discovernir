import {
    EmptyState,
    Pager,
    Panel,
    RegistryPage,
    TabLink,
    TabNav,
} from '@/components/registry-ui';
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
            <TabNav label="Activity logs">
                <TabLink href={users()} current={isUsers}>
                    Users Log
                </TabLink>
                <TabLink href={cache()} current={!isUsers}>
                    Cache Log
                </TabLink>
            </TabNav>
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
                    <EmptyState>No events recorded.</EmptyState>
                )}
                <Pager data={events} />
            </Panel>
        </RegistryPage>
    );
}
