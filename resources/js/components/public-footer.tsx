import { Link, usePage } from '@inertiajs/react';
import { Compass } from 'lucide-react';
import { dashboard, home, register } from '@/routes';
import {
    account as enterpriseAccount,
    signIn as enterpriseSignIn,
} from '@/routes/enterprise';
import {
    index as touristAccount,
    login as touristLogin,
    register as touristRegister,
} from '@/routes/tourist';
import { explore, map as interactiveMap } from '@/routes/tourism';

type FooterGroup = { title: string; links: [label: string, href: string][] };

const linkClass =
    'inline-flex min-h-10 items-center text-sm underline-offset-4 hover:text-white hover:underline focus-visible:outline-2 focus-visible:outline-white';

function FooterLink({ label, href }: { label: string; href: string }) {
    const [currentPath] = usePage().url.split(/[?#]/);
    const [path, section] = href.split('#');

    // Jump within the open page instead of loading it again.
    return section && path === currentPath ? (
        <a href={`#${section}`} className={linkClass}>
            {label}
        </a>
    ) : (
        <Link href={href} className={linkClass}>
            {label}
        </Link>
    );
}

export default function PublicFooter({
    name,
    text,
    showLinks,
    signedIn,
    tourist,
}: {
    name: string;
    text: string | null;
    showLinks: boolean;
    signedIn: boolean;
    tourist: boolean;
}) {
    const groups: FooterGroup[] = [
        {
            title: 'Explore',
            links: [
                ['Destinations', `${home.url()}#explore`],
                ['Interactive Map', interactiveMap.url()],
                ['Explore by Address', explore.url()],
            ],
        },
    ];
    if (signedIn)
        groups.push({
            title: 'Account',
            links: [
                tourist
                    ? ['My Tourist Account', touristAccount.url()]
                    : ['My Dashboard', dashboard.url()],
            ],
        });
    else
        groups.push(
            {
                title: 'Tourists',
                links: [
                    ['Tourist Registration', touristRegister.url()],
                    ['Tourist Sign In', touristLogin.url()],
                ],
            },
            {
                title: 'LGU Offices',
                links: [
                    ['LGU Registration', register.url()],
                    ['LGU Sign In', `${register.url()}#sign-in`],
                ],
            },
            {
                title: 'Enterprises',
                links: [
                    ['Enterprise Registration', enterpriseAccount.url()],
                    ['Enterprise Login', enterpriseSignIn.url()],
                ],
            },
        );

    return (
        <footer className="shrink-0 border-t-4 border-sun-500 bg-brand-900 text-brand-100">
            <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-x-16 gap-y-10 px-6 py-12">
                <div className="max-w-sm">
                    <p className="flex items-center gap-2 font-heading text-xl font-bold tracking-tight text-white">
                        <Compass
                            className="size-6 shrink-0 text-sun-400"
                            strokeWidth={1.75}
                            aria-hidden="true"
                        />
                        {name}
                    </p>
                    {text && (
                        <p className="mt-3 text-sm leading-6 break-words whitespace-pre-line">
                            {text}
                        </p>
                    )}
                </div>
                {showLinks && (
                    <nav
                        aria-label="Footer"
                        className="grid w-full grid-cols-2 gap-x-10 gap-y-8 sm:flex sm:w-auto sm:flex-wrap lg:gap-x-14"
                    >
                        {groups.map(({ title, links }) => (
                            <div key={title}>
                                <h2 className="text-sm font-semibold text-white">
                                    {title}
                                </h2>
                                <ul className="mt-2">
                                    {links.map(([label, href]) => (
                                        <li key={label}>
                                            <FooterLink
                                                label={label}
                                                href={href}
                                            />
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </nav>
                )}
            </div>
        </footer>
    );
}
