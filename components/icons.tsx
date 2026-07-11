// Hand-drawn 20px stroke icons — one visual family, no icon-library dependency.
import type { SVGProps } from "react";

function I(props: SVGProps<SVGSVGElement> & { children: React.ReactNode }) {
  const { children, ...rest } = props;
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const IconOverview = (p: SVGProps<SVGSVGElement>) => (
  <I {...p}>
    <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
    <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
    <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
    <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
  </I>
);

export const IconChat = (p: SVGProps<SVGSVGElement>) => (
  <I {...p}>
    <path d="M21 14.5a2.5 2.5 0 0 1-2.5 2.5H8l-4.5 4V6a2.5 2.5 0 0 1 2.5-2.5h12.5A2.5 2.5 0 0 1 21 6z" />
    <path d="M8 9h8M8 12.5h5" />
  </I>
);

export const IconPulse = (p: SVGProps<SVGSVGElement>) => (
  <I {...p}>
    <path d="M2.5 12h4l3 7.5L14 4l3 8h4.5" />
  </I>
);

export const IconStatus = (p: SVGProps<SVGSVGElement>) => (
  <I {...p}>
    <circle cx="12" cy="12" r="2.4" fill="currentColor" stroke="none" />
    <path d="M6.8 17.2a7.3 7.3 0 0 1 0-10.4M17.2 6.8a7.3 7.3 0 0 1 0 10.4" />
    <path d="M4 20a11.3 11.3 0 0 1 0-16M20 4a11.3 11.3 0 0 1 0 16" opacity="0.55" />
  </I>
);

export const IconIncident = (p: SVGProps<SVGSVGElement>) => (
  <I {...p}>
    <path d="M12 3.5 22 20H2z" />
    <path d="M12 10v4.5" />
    <circle cx="12" cy="17.2" r="0.4" fill="currentColor" />
  </I>
);

export const IconBell = (p: SVGProps<SVGSVGElement>) => (
  <I {...p}>
    <path d="M18 9a6 6 0 1 0-12 0c0 6-2.5 7-2.5 7h17S18 15 18 9" />
    <path d="M10 20a2.2 2.2 0 0 0 4 0" />
  </I>
);

export const IconCard = (p: SVGProps<SVGSVGElement>) => (
  <I {...p}>
    <rect x="2.5" y="5" width="19" height="14" rx="2" />
    <path d="M2.5 9.5h19" />
  </I>
);

export const IconGear = (p: SVGProps<SVGSVGElement>) => (
  <I {...p}>
    <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
    <circle cx="15" cy="7" r="2.2" />
    <circle cx="9" cy="17" r="2.2" />
  </I>
);

export const IconStar = (p: SVGProps<SVGSVGElement>) => (
  <I {...p}>
    <path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1.1 5.8L12 16.8l-5.3 2.8 1.1-5.8-4.3-4.1 5.9-.8z" />
  </I>
);

export const IconArrow = (p: SVGProps<SVGSVGElement>) => (
  <I {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </I>
);
