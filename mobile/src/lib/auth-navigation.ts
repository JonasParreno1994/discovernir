import { router } from 'expo-router';

/**
 * Closes the sign-in, registration, and password screens stacked above the tabs, returning the
 * visitor to where they started (for example a listing they wanted to reserve).
 */
export function leaveAuthScreens(routes: readonly { name: string }[]) {
    let count = 0;
    for (let index = routes.length - 1; index >= 0 && routes[index].name.startsWith('tourist/'); index--) {
        count++;
    }

    if (count > 0 && count < routes.length) {
        router.dismiss(count);
    } else {
        router.replace('/tourist');
    }
}
