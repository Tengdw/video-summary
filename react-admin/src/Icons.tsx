import type { ReactNode } from "react";

interface IconProps {
  readonly size?: number;
  readonly className?: string;
}
function icon(drawing: ReactNode) {
  return function Icon({ size = 18, className }: IconProps) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={className}
      >
        {drawing}
      </svg>
    );
  };
}
export const ChartColumn = icon(<path d="M4 20h16M6 16v-5m6 5V4m6 12V8" />);
export const CheckCheck = icon(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="m7.5 12 3 3 6-7" />
  </>,
);
export const Database = icon(
  <>
    <ellipse cx="12" cy="6" rx="8" ry="3" />
    <path d="M4 6v12c0 4 16 4 16 0V6M4 12c0 4 16 4 16 0" />
  </>,
);
export const FileText = icon(
  <path d="M6 3h8l4 4v14H6z M14 3v5h4M9 12h6m-6 4h6" />,
);
export const LayoutDashboard = icon(
  <path d="M3 3h7v9H3zM14 3h7v5h-7zM3 16h7v5H3zM14 12h7v9h-7z" />,
);
export const Menu = icon(<path d="M3 6h18M3 12h18M3 18h18" />);
export const PanelsTopLeft = icon(
  <>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M3 9h18M9 9v11" />
  </>,
);
export const Search = icon(
  <>
    <circle cx="10" cy="10" r="6.5" />
    <path d="m15 15 6 6" />
  </>,
);
export const Settings = icon(
  <>
    <path d="m10 3 4 0 .7 2.5 2 .9 2.4-.7 2 3.5-1.7 1.8v2l1.7 1.8-2 3.5-2.4-.7-2 .9L14 21h-4l-.7-2.5-2-.9-2.4.7-2-3.5L4.6 13v-2L2.9 9.2l2-3.5 2.4.7 2-.9z" />
    <circle cx="12" cy="12" r="3" />
  </>,
);
export const SlidersHorizontal = icon(
  <path d="M3 6h6m4 0h8M9 3v6m-6 8h12m4 0h2m-6-3v6" />,
);
export const SquarePlay = icon(
  <>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m10 9 5 3-5 3z" />
  </>,
);
export const UserRound = icon(
  <>
    <circle cx="12" cy="8" r="3" />
    <path d="M5 20v-2c0-6 14-6 14 0v2z" />
  </>,
);
export const X = icon(<path d="m6 6 12 12M6 18 18 6" />);
export const AlertCircle = icon(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v6m0 3v.1" />
  </>,
);
export const CheckCircle2 = CheckCheck;
export const ChevronDown = icon(<path d="m5 9 7 7 7-7" />);
export const ChevronRight = icon(<path d="m9 5 7 7-7 7" />);
export const Circle = icon(<circle cx="12" cy="12" r="9" />);
export const Clock3 = icon(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 6v6h4" />
  </>,
);
