import { useId } from 'react';
import { cn } from '@/lib/utils';

/** Decorative Negros skyline: sunrise behind Mount Kanlaon and the fields. */
export default function LandscapeScene({
    className,
    banner = false,
}: {
    className?: string;
    /** Short, wide areas: keep the peak and the sun in view. */
    banner?: boolean;
}) {
    const id = useId();
    const sky = `${id}-sky`;
    const glow = `${id}-glow`;

    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 1440 800"
            preserveAspectRatio={banner ? 'xMaxYMid slice' : 'xMaxYMax slice'}
            className={cn('size-full', className)}
        >
            <defs>
                <linearGradient id={sky} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="var(--color-brand-950)" />
                    <stop offset="0.5" stopColor="var(--color-brand-900)" />
                    <stop offset="1" stopColor="var(--color-brand-600)" />
                </linearGradient>
                <radialGradient id={glow}>
                    <stop
                        offset="0"
                        stopColor="var(--color-sun-400)"
                        stopOpacity="0.6"
                    />
                    <stop
                        offset="1"
                        stopColor="var(--color-sun-400)"
                        stopOpacity="0"
                    />
                </radialGradient>
            </defs>
            <rect width="1440" height="800" fill={`url(#${sky})`} />
            <circle cx="1130" cy="320" r="380" fill={`url(#${glow})`} />
            <circle cx="1130" cy="320" r="122" className="fill-sun-500" />
            <path
                className="fill-brand-600"
                d="M520 640C700 600 800 520 900 410Q960 345 1000 322L1026 334L1058 326L1082 340Q1140 392 1220 478C1300 560 1370 600 1440 618V800H520Z"
            />
            <path
                className="fill-brand-500"
                fillOpacity="0.5"
                d="M1058 326L1082 340Q1140 392 1220 478C1300 560 1370 600 1440 618V700C1260 680 1150 560 1096 430Q1070 370 1058 326Z"
            />
            <path
                className="fill-brand-700"
                d="M0 640C180 560 330 590 480 630C640 672 760 560 930 570C1120 580 1240 660 1440 570V800H0Z"
            />
            <path
                className="fill-brand-800"
                d="M0 690C200 640 380 690 560 700C780 712 900 630 1100 650C1260 666 1340 690 1440 660V800H0Z"
            />
            <g
                className="stroke-brand-600"
                fill="none"
                strokeWidth="2"
                strokeOpacity="0.8"
            >
                <path d="M620 722C820 722 940 662 1100 674C1260 686 1350 706 1440 684" />
                <path d="M560 742C800 748 940 690 1110 700C1270 708 1350 728 1440 708" />
                <path d="M500 764C780 774 950 716 1120 726C1280 734 1350 750 1440 732" />
            </g>
            <path
                className="fill-brand-900"
                d="M0 740C260 700 460 752 720 768C980 784 1200 756 1440 766V800H0Z"
            />
        </svg>
    );
}
