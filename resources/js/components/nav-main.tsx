import { Link } from '@inertiajs/react';
import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from '@/components/ui/sidebar';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { toUrl } from '@/lib/utils';
import type { NavItem } from '@/types';

export function NavMain({
    items,
    label = 'Workspace',
    closeOnNavigate = false,
}: {
    items: NavItem[];
    label?: string;
    closeOnNavigate?: boolean;
}) {
    const { isCurrentUrl, currentUrl } = useCurrentUrl();
    const { setOpenMobile } = useSidebar();

    return (
        <SidebarGroup className="px-2 py-0">
            <SidebarGroupLabel>{label}</SidebarGroupLabel>
            <SidebarMenu>
                {items.map((item) => {
                    const exact = isCurrentUrl(item.href);
                    const active =
                        exact ||
                        item.matchPaths?.some(
                            (path) =>
                                currentUrl === path ||
                                currentUrl.startsWith(`${path}/`),
                        ) ||
                        (closeOnNavigate &&
                            currentUrl.startsWith(
                                `${new URL(toUrl(item.href), 'http://localhost').pathname}/`,
                            ));
                    return (
                        <SidebarMenuItem key={item.title}>
                            <SidebarMenuButton
                                asChild
                                isActive={active}
                                tooltip={{ children: item.title }}
                            >
                                <Link
                                    href={item.href}
                                    prefetch
                                    aria-current={
                                        exact
                                            ? 'page'
                                            : active
                                              ? 'location'
                                              : undefined
                                    }
                                    onSuccess={
                                        closeOnNavigate
                                            ? () => setOpenMobile(false)
                                            : undefined
                                    }
                                >
                                    {item.icon && <item.icon />}
                                    <span>{item.title}</span>
                                </Link>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    );
                })}
            </SidebarMenu>
        </SidebarGroup>
    );
}
