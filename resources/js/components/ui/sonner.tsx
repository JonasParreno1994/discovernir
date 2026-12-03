import {
    CircleAlert,
    CircleCheck,
    Info,
    LoaderCircle,
    TriangleAlert,
} from 'lucide-react';
import { Toaster as Sonner, type ToasterProps } from 'sonner';
import { useAppearance } from '@/hooks/use-appearance';
import { useFlashToast } from '@/hooks/use-flash-toast';

const icon = (Icon: typeof Info, tone: string) => (
    <span className={`grid size-8 place-items-center rounded-full ${tone}`}>
        <Icon aria-hidden="true" className="size-4.5" strokeWidth={2.25} />
    </span>
);

function Toaster({ ...props }: ToasterProps) {
    const { appearance } = useAppearance();

    useFlashToast();

    return (
        <Sonner
            theme={appearance}
            className="toaster group"
            position="bottom-right"
            closeButton
            gap={10}
            icons={{
                success: icon(
                    CircleCheck,
                    'bg-brand-100 text-brand-700 dark:bg-brand-900 dark:text-brand-200',
                ),
                error: icon(
                    CircleAlert,
                    'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
                ),
                warning: icon(
                    TriangleAlert,
                    'bg-sun-100 text-sun-700 dark:bg-sun-950 dark:text-sun-300',
                ),
                info: icon(
                    Info,
                    'bg-brand-50 text-brand-800 dark:bg-brand-900 dark:text-brand-200',
                ),
                loading: (
                    <LoaderCircle
                        aria-hidden="true"
                        className="size-5 animate-spin text-brand-700"
                    />
                ),
            }}
            toastOptions={{
                classNames: {
                    toast: 'w-full items-center gap-3 rounded-2xl border border-border bg-popover p-3.5 pr-4 font-sans text-popover-foreground shadow-lift data-[type=error]:border-red-200 data-[type=success]:border-brand-200 dark:data-[type=error]:border-red-900 dark:data-[type=success]:border-brand-800',
                    // Sonner's own sizes would squeeze the round icon over the text.
                    icon: 'size-8! shrink-0 m-0!',
                    title: 'text-sm leading-snug font-semibold',
                    description: 'text-sm text-muted-foreground',
                    closeButton:
                        'border-border bg-popover text-muted-foreground hover:text-foreground',
                    actionButton: 'bg-primary text-primary-foreground',
                },
            }}
            style={
                {
                    '--normal-bg': 'var(--popover)',
                    '--normal-text': 'var(--popover-foreground)',
                    '--normal-border': 'var(--border)',
                    // Close button at the top right, away from the icon.
                    '--toast-close-button-start': 'unset',
                    '--toast-close-button-end': '0',
                    '--toast-close-button-transform': 'translate(35%, -35%)',
                } as React.CSSProperties
            }
            {...props}
        />
    );
}

export { Toaster };
