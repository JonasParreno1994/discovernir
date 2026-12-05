import { Download } from 'lucide-react';
import { Pager, Panel, RegistryPage } from '@/components/registry-ui';
import { Button } from '@/components/ui/button';
import { exportMethod as exportSummary } from '@/routes/enterprise/arrival-summary';
import { index as guestVisits } from '@/routes/enterprise/guest-visits';
import type { Paginated } from '@/types/tenancy';

type Arrival = { date: string; total: number };

export default function ArrivalSummary({
    enterprise,
    arrivals,
}: {
    enterprise: string;
    arrivals: Paginated<Arrival>;
}) {
    return (
        <RegistryPage
            title="Tourist Arrival Summary"
            description={enterprise}
            back={{ href: guestVisits(), label: 'Guest Register' }}
            actions={
                <Button asChild>
                    <a href={exportSummary.url()} download>
                        <Download aria-hidden="true" /> Export CSV
                    </a>
                </Button>
            }
        >
            <Panel
                title="Daily Arrivals"
                description="Dates follow Philippine time. Counts include all guests recorded at check-in."
            >
                <table className="w-full text-left text-sm">
                    <caption className="sr-only">
                        Tourist arrivals by date
                    </caption>
                    <thead className="border-b bg-muted/50">
                        <tr>
                            <th scope="col" className="p-3">
                                Year-Month-Day
                            </th>
                            <th scope="col" className="p-3 text-right">
                                Number of Tourist Arrivals
                            </th>
                        </tr>
                    </thead>
                    <tbody className="divide-y">
                        {arrivals.data.map(({ date, total }) => (
                            <tr key={date}>
                                <th
                                    scope="row"
                                    className="p-3 font-medium whitespace-nowrap tabular-nums"
                                >
                                    <time dateTime={date}>{date}</time>
                                </th>
                                <td className="p-3 text-right tabular-nums">
                                    {total.toLocaleString('en-PH')}
                                </td>
                            </tr>
                        ))}
                        {arrivals.data.length === 0 && (
                            <tr>
                                <td
                                    colSpan={2}
                                    className="p-3 text-muted-foreground"
                                >
                                    No tourist arrivals recorded yet.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
                {arrivals.last_page > 1 && (
                    <Pager
                        data={arrivals}
                        label="Daily arrival pages"
                        preserveScroll
                    />
                )}
            </Panel>
        </RegistryPage>
    );
}
