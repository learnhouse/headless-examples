import type { SVGProps } from "react";

/** Small stroke icons for Stage. 24px grid, currentColor. */
function Svg({ children, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

export const IconPrev = (p: SVGProps<SVGSVGElement>) => (
  <Svg {...p}>
    <polyline points="15 18 9 12 15 6" />
  </Svg>
);

export const IconNext = (p: SVGProps<SVGSVGElement>) => (
  <Svg {...p}>
    <polyline points="9 18 15 12 9 6" />
  </Svg>
);

export const IconGrid = (p: SVGProps<SVGSVGElement>) => (
  <Svg {...p}>
    <rect x="3.5" y="4.5" width="7" height="6" rx="1" />
    <rect x="13.5" y="4.5" width="7" height="6" rx="1" />
    <rect x="3.5" y="13.5" width="7" height="6" rx="1" />
    <rect x="13.5" y="13.5" width="7" height="6" rx="1" />
  </Svg>
);

export const IconSpeaker = (p: SVGProps<SVGSVGElement>) => (
  <Svg {...p}>
    <rect x="2.5" y="4.5" width="12" height="9" rx="1" />
    <rect x="16.5" y="4.5" width="5" height="4" rx="0.8" />
    <line x1="16.5" y1="12" x2="21.5" y2="12" />
    <line x1="16.5" y1="15" x2="20" y2="15" />
    <line x1="2.5" y1="18.5" x2="14.5" y2="18.5" />
  </Svg>
);

export const IconExpand = (p: SVGProps<SVGSVGElement>) => (
  <Svg {...p}>
    <polyline points="15 3.5 20.5 3.5 20.5 9" />
    <polyline points="9 20.5 3.5 20.5 3.5 15" />
    <line x1="20.5" y1="3.5" x2="14" y2="10" />
    <line x1="3.5" y1="20.5" x2="10" y2="14" />
  </Svg>
);

export const IconShrink = (p: SVGProps<SVGSVGElement>) => (
  <Svg {...p}>
    <polyline points="14 4 14 10 20 10" />
    <polyline points="10 20 10 14 4 14" />
    <line x1="14" y1="10" x2="21" y2="3" />
    <line x1="3" y1="21" x2="10" y2="14" />
  </Svg>
);

export const IconKeyboard = (p: SVGProps<SVGSVGElement>) => (
  <Svg {...p}>
    <rect x="2.5" y="6" width="19" height="12" rx="2" />
    <path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M8 14h8" />
  </Svg>
);

export const IconClose = (p: SVGProps<SVGSVGElement>) => (
  <Svg {...p}>
    <line x1="6" y1="6" x2="18" y2="18" />
    <line x1="18" y1="6" x2="6" y2="18" />
  </Svg>
);

export const IconPlay = (p: SVGProps<SVGSVGElement>) => (
  <Svg {...p}>
    <polygon points="7 4.5 19 12 7 19.5 7 4.5" fill="currentColor" stroke="none" />
  </Svg>
);

export const IconPause = (p: SVGProps<SVGSVGElement>) => (
  <Svg {...p}>
    <line x1="9" y1="5" x2="9" y2="19" strokeWidth="2.6" />
    <line x1="15" y1="5" x2="15" y2="19" strokeWidth="2.6" />
  </Svg>
);

export const IconReset = (p: SVGProps<SVGSVGElement>) => (
  <Svg {...p}>
    <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1" />
    <polyline points="3.5 3.5 3.5 8.5 8.5 8.5" />
  </Svg>
);

export const IconFilm = (p: SVGProps<SVGSVGElement>) => (
  <Svg {...p}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <polygon points="10 9 15 12 10 15 10 9" fill="currentColor" stroke="none" />
  </Svg>
);

export const IconDoc = (p: SVGProps<SVGSVGElement>) => (
  <Svg {...p}>
    <path d="M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5z" />
    <polyline points="14 3.5 14 8.5 19 8.5" />
    <line x1="8.5" y1="13" x2="15.5" y2="13" />
    <line x1="8.5" y1="16.5" x2="13" y2="16.5" />
  </Svg>
);

export const IconTask = (p: SVGProps<SVGSVGElement>) => (
  <Svg {...p}>
    <rect x="4" y="3.5" width="16" height="17" rx="2" />
    <polyline points="8.5 12 11 14.5 15.5 9.5" />
  </Svg>
);

export const IconArrowRight = (p: SVGProps<SVGSVGElement>) => (
  <Svg {...p}>
    <line x1="5" y1="12" x2="19" y2="12" />
    <polyline points="13 6 19 12 13 18" />
  </Svg>
);

export const IconExit = (p: SVGProps<SVGSVGElement>) => (
  <Svg {...p}>
    <path d="M9.5 20.5h-4a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2h4" />
    <polyline points="15 16.5 19.5 12 15 7.5" />
    <line x1="19.5" y1="12" x2="9" y2="12" />
  </Svg>
);
