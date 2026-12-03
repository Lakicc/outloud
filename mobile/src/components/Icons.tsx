import type { ReactNode } from "react";
import Svg, { Circle, Path, Rect } from "react-native-svg";

/** The web app's icon set, drawn with the phone's SVG renderer. */

export interface IconProps {
  size?: number;
  color: string;
  strokeWidth?: number;
}

function Line({ size = 20, color, strokeWidth = 1.8, children }: IconProps & { children: ReactNode }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </Svg>
  );
}

const path = (d: string, defaults?: Partial<IconProps>) =>
  function PathIcon(props: IconProps) {
    return (
      <Line {...defaults} {...props}>
        <Path d={d} />
      </Line>
    );
  };

export const PlusIcon = path("M12 5v14M5 12h14");
export const CheckIcon = path("m5 12.5 4.5 4.5L19 7.5", { strokeWidth: 2.4 });
export const FlagIcon = path("M5 21V4M5 4h11l-2 4 2 4H5");
export const HashIcon = path("M5 9h14M5 15h14M10 4 8 20M16 4l-2 16");
export const TrashIcon = path("M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13");
export const ListIcon = path("M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01");
export const RepeatIcon = path("M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3");
export const BellIcon = path("M6 9a6 6 0 1 1 12 0c0 6 2 7.5 2 7.5H4S6 15 6 9zM10 20a2 2 0 0 0 4 0");
export const DownloadIcon = path("M12 4v11M7 11l5 5 5-5M5 20h14");
export const UploadIcon = path("M12 16V5M7 9l5-5 5 5M5 20h14");
export const MoonIcon = path("M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z");
export const CloseIcon = path("M6 6l12 12M18 6 6 18");
export const PencilIcon = path("M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4zM13.5 6.5l4 4");
export const ChevronIcon = path("m6 9 6 6 6-6");
export const ShareIcon = path("M12 15V3.5M7.5 8 12 3.5 16.5 8M5 12.5v5.2A2.3 2.3 0 0 0 7.3 20h9.4a2.3 2.3 0 0 0 2.3-2.3v-5.2");

export const MicIcon = (props: IconProps) => (
  <Line {...props}>
    <Rect x="9" y="3" width="6" height="11" rx="3" />
    <Path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </Line>
);

export const CalendarIcon = (props: IconProps) => (
  <Line {...props}>
    <Rect x="3" y="5" width="18" height="16" rx="3" />
    <Path d="M3 10h18M8 3v4M16 3v4" />
  </Line>
);

export const SearchIcon = (props: IconProps) => (
  <Line {...props}>
    <Circle cx="11" cy="11" r="7" />
    <Path d="m20 20-3.5-3.5" />
  </Line>
);

export const NoteIcon = (props: IconProps) => (
  <Line {...props}>
    <Rect x="4" y="3.5" width="16" height="17" rx="3.5" />
    <Path d="M8 9h8M8 13h8M8 17h4.5" />
  </Line>
);

export const ClockIcon = (props: IconProps) => (
  <Line {...props}>
    <Circle cx="12" cy="12" r="8.5" />
    <Path d="M12 7.5V12l3 2" />
  </Line>
);

export const DotsIcon = ({ size = 20, color }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
    <Circle cx="5" cy="12" r="1.7" />
    <Circle cx="12" cy="12" r="1.7" />
    <Circle cx="19" cy="12" r="1.7" />
  </Svg>
);

export type Icon = (props: IconProps) => ReactNode;
