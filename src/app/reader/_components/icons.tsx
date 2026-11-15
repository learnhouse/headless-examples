import type { SVGProps } from "react";

function Svg({ size = 16, children, ...rest }: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const ArrowRight = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Svg {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Svg>
);

export const ArrowLeft = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Svg {...p}>
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </Svg>
);

export const Check = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Svg {...p}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Svg>
);

export const Focus = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Svg {...p}>
    <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" />
  </Svg>
);

export const Close = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Svg {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Svg>
);

/** Two-letter "Aa" glyph for the type settings button. */
export const TypeIcon = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Svg {...p} strokeWidth="1.6">
    <path d="M3 18l5-12 5 12M4.8 14h6.4" />
    <path d="M20.5 18v-5.2a2.8 2.8 0 0 0-5.3-1.2M20.5 15.2c-.6-.6-1.6-.9-2.6-.9-1.5 0-2.6.8-2.6 1.9s1 1.9 2.4 1.9c1.2 0 2.2-.6 2.8-1.4" />
  </Svg>
);

export const Narrow = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Svg {...p}>
    <path d="M8 6h8M8 10h8M8 14h8M8 18h5" />
  </Svg>
);

export const Wide = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Svg {...p}>
    <path d="M3 6h18M3 10h18M3 14h18M3 18h11" />
  </Svg>
);

export const Play = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Svg {...p}>
    <path d="M8 5.5v13l10-6.5-10-6.5z" />
  </Svg>
);

export const Asterism = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <svg
    width={p.size ?? 36}
    height={(p.size ?? 36) / 2}
    viewBox="0 0 36 18"
    fill="currentColor"
    aria-hidden="true"
    focusable="false"
    className={p.className}
  >
    <circle cx="6" cy="9" r="1.6" />
    <circle cx="18" cy="9" r="1.6" />
    <circle cx="30" cy="9" r="1.6" />
  </svg>
);
