import { router } from '@inertiajs/react';
import { useEffect } from 'react';
import { toast } from 'sonner';
import type { FlashToast } from '@/types/ui';

/** Shows the toast the server sends with a page, such as "Account deleted." */
export function useFlashToast(): void {
    useEffect(() => {
        return router.on('flash', (event) => {
            const flash = (event as CustomEvent).detail?.flash;
            const data = flash?.toast as FlashToast | undefined;

            if (!data?.message) {
                return;
            }

            toast[data.type](data.message, {
                // Problems stay up longer so there is time to read them.
                duration: data.type === 'error' ? 9000 : 5000,
            });
        });
    }, []);
}
