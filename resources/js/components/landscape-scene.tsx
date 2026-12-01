import { useId } from 'react';
import { cn } from '@/lib/utils';

/** Decorative Negros skyline: sunrise behind Mount Kanlaon, seen from the sea. */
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
    const sea = `${id}-sea`;
    const shade = `${id}-shade`;

    return (
        <svg
            aria-hidden="true"
            viewBox={banner ? '0 70 1440 600' : '-1000 0 2440 880'}
            preserveAspectRatio={banner ? 'xMaxYMid slice' : 'xMaxYMax slice'}
            className={cn('size-full', className)}
        >
            <defs>
                <linearGradient id={sky} x1="0" y1="0" x2="1" y2="0.6">
                    <stop offset="0" stopColor="var(--color-brand-950)" />
                    <stop offset="0.55" stopColor="var(--color-brand-900)" />
                    <stop offset="1" stopColor="var(--color-brand-700)" />
                </linearGradient>
                <radialGradient id={glow}>
                    <stop
                        offset="0"
                        stopColor="var(--color-sun-400)"
                        stopOpacity="0.75"
                    />
                    <stop
                        offset="0.45"
                        stopColor="var(--color-sun-500)"
                        stopOpacity="0.28"
                    />
                    <stop
                        offset="1"
                        stopColor="var(--color-sun-500)"
                        stopOpacity="0"
                    />
                </radialGradient>
                <linearGradient id={sea} x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0.45" stopColor="var(--color-brand-950)" />
                    <stop offset="0.9" stopColor="var(--color-brand-800)" />
                </linearGradient>
                <linearGradient id={shade} x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0" stopColor="var(--color-brand-900)" />
                    <stop offset="0.7" stopColor="var(--color-brand-600)" />
                </linearGradient>
            </defs>
            <rect x="-1000" width="2440" height="880" fill={`url(#${sky})`} />
            <g className="landscape-sun">
                <circle cx="1100" cy="330" r="430" fill={`url(#${glow})`} />
                <circle cx="1100" cy="330" r="126" className="fill-sun-500" />
            </g>

            {/* Far ridge, then Kanlaon with its lit western slope. */}
            <path
                className="fill-brand-700"
                fillOpacity="0.55"
                d="M180 700C400 640 500 545 640 520C720 508 790 548 860 520C980 470 1150 520 1260 470C1330 440 1390 455 1440 430V700H180Z"
            />
            <path
                fill={`url(#${shade})`}
                d="M400 700C640 660 770 545 880 418Q938 352 975 330L1001 343L1034 334L1058 350Q1114 402 1192 486C1270 566 1350 606 1440 622V700H400Z"
            />
            <path
                className="fill-brand-500"
                fillOpacity="0.6"
                d="M1034 334L1058 350Q1114 402 1192 486C1270 566 1350 606 1440 622V680C1270 664 1150 560 1086 436Q1056 378 1034 334Z"
            />
            <path
                className="fill-brand-700"
                d="M520 700C700 650 820 596 960 604C1110 614 1230 660 1440 590V700H520Z"
            />
            <path
                className="fill-brand-800"
                d="M-1000 672C-760 640 -520 690 -280 676C-160 668 -80 682 0 668C160 640 300 654 460 660C640 668 800 640 980 646C1160 652 1300 668 1440 644V720H-1000Z"
            />

            {/* Sea with the sun's reflection. */}
            <rect
                x="-1000"
                y="676"
                width="2440"
                height="204"
                fill={`url(#${sea})`}
            />
            <g className="fill-sun-400">
                <rect x="1040" y="684" width="120" height="3" rx="1.5" />
                <rect
                    x="1016"
                    y="696"
                    width="176"
                    height="3"
                    rx="1.5"
                    fillOpacity="0.75"
                />
                <rect
                    x="1060"
                    y="709"
                    width="92"
                    height="3"
                    rx="1.5"
                    fillOpacity="0.55"
                />
                <rect
                    x="1000"
                    y="723"
                    width="138"
                    height="3"
                    rx="1.5"
                    fillOpacity="0.4"
                />
                <rect
                    x="1084"
                    y="738"
                    width="110"
                    height="3"
                    rx="1.5"
                    fillOpacity="0.28"
                />
            </g>

            {/* Outrigger sailboat. */}
            <g className="landscape-boat">
                <path
                    className="fill-white"
                    d="M872 704L872 612C896 636 912 668 918 698Z"
                />
                <path
                    className="fill-sun-300"
                    d="M866 704L866 630C848 654 836 680 832 698Z"
                />
                <path
                    className="fill-brand-950"
                    d="M816 708H936C928 718 916 723 900 723H852C836 723 824 718 816 708Z"
                />
                <path
                    className="stroke-brand-950"
                    fill="none"
                    strokeWidth="3"
                    strokeLinecap="round"
                    d="M869 708V606M808 728H944M842 722L836 728M908 722L916 728"
                />
            </g>
        </svg>
    );
}
