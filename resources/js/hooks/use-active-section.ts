import { useEffect, useState } from 'react';

/** The id of the section currently under the middle of the screen. */
export function useActiveSection(ids: string[]) {
    const [active, setActive] = useState<string | null>(null);
    const list = ids.join(' ');

    useEffect(() => {
        const observer = new IntersectionObserver(
            (entries) => {
                for (const { target, isIntersecting } of entries) {
                    if (isIntersecting) setActive(target.id);
                    else
                        setActive((current) =>
                            current === target.id ? null : current,
                        );
                }
            },
            { rootMargin: '-45% 0px -54% 0px' },
        );
        for (const id of list.split(' ')) {
            const section = document.getElementById(id);
            if (section) observer.observe(section);
        }
        return () => observer.disconnect();
    }, [list]);

    return active;
}
