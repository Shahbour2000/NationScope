import { Bed, Radio, Skull, Flame, Bookmark, ChevronRight, ChevronUp, ChevronDown, ChevronsUpDown, ArrowLeft, ArrowRight, Pill, Shuffle, Award, Pin, PinOff, Bug, ChartColumn, ChevronLeft, Clock, Coins, Crosshair, Factory, FileText, Flag, Globe, House, Landmark, Map, Menu, Newspaper, Package, Scale, Search, Shield, Swords, Trophy, User, Users, Wrench, X, TrendingUp, Briefcase, Crown, Medal, type LucideIcon } from "lucide-react";

const ICONS = {
  home: House, flag: Flag, shield: Shield, map: Map, unit: Swords, battle: Crosshair, war: Swords, chart: ChartColumn, box: Package,
  briefcase: Briefcase, trophy: Trophy, clock: Clock, news: Newspaper, contract: FileText, tool: Wrench, bug: Bug, search: Search,
  menu: Menu, close: X, chevron: ChevronLeft, coins: Coins, user: User, users: Users, landmark: Landmark, factory: Factory,
  flame: Flame, chevronr: ChevronRight, chevronup: ChevronUp, chevrondown: ChevronDown, updown: ChevronsUpDown, arrowleft: ArrowLeft, arrowright: ArrowRight,
  trend: TrendingUp, globe: Globe, bed: Bed, hotspot: Radio, scale: Scale, pin: Pin, pinoff: PinOff, crown: Crown, medal: Medal, award: Award, bookmark: Bookmark, pill: Pill, shuffle: Shuffle, skull: Skull,
} satisfies Record<string, LucideIcon>;


/**
 * Solid glyphs: the shapes the reference site draws for these meanings, taken from its own inline SVGs
 * (24x24, fill) rather than approximated with an outline icon. `hybrid` and `online` are ours, drawn to the
 * same weight: a disc half filled, and a ring around a dot.
 */
const SOLID: Record<string, { d: string; evenodd?: boolean }> = {
  eco: { d: "M12 5C7.031 5 2 6.546 2 9.5S7.031 14 12 14c4.97 0 10-1.546 10-4.5S16.97 5 12 5zm-5 9.938v3c1.237.299 2.605.482 4 .541v-3a21.166 21.166 0 0 1-4-.541zm6 .54v3a20.994 20.994 0 0 0 4-.541v-3a20.994 20.994 0 0 1-4 .541zm6-1.181v3c1.801-.755 3-1.857 3-3.297v-3c0 1.44-1.199 2.542-3 3.297zm-14 3v-3C3.2 13.542 2 12.439 2 11v3c0 1.439 1.2 2.542 3 3.297z" },
  war: { d: "M6.23316 8.59556C6.30214 8.03946 6.39735 6.92211 7.65403 5.34032C9.25423 3.32614 12.9443 1.00678 16.1654 1C8.5369 2.58693 13.5375 16.0826 18.3726 11.8508C19.221 11.0641 17.269 8.59556 17.269 8.59556C18.5037 9.19236 19.9038 9.62639 20.5798 10.7657C21.3109 12.5697 20.5867 15.0993 18.3726 18.3613C19.8004 17.7441 21.2143 17.1202 21.6834 16.1911C22.042 19.0259 22.3041 21.7996 19.4762 22.7016C18.952 22.8169 18.3519 22.9118 17.7036 23C18.2554 21.1215 15.4412 19.4328 16.7862 16.1911C15.8757 16.815 14.6618 16.7133 14.4894 19.0734C13.7858 16.8829 12.8133 14.7466 9.93707 12.9359C10.2613 15.2552 11.0545 18.3748 9.11628 19.4464C7.84716 20.1517 5.79862 18.3613 5.12958 17.6831C5.30891 19.8397 6.36421 21.5758 8.14375 22.7626C5.63998 22.2133 3.59835 21.1893 2.9224 19.4464C1.5912 17.188 1.81882 12.9359 4.02599 10.7657C6.23316 18.8089 7.75059 12.2713 6.23316 8.59556Z" },
  hybrid: { d: "M12 2a10 10 0 1 0 0 20a10 10 0 0 0 0-20zm0 2a8 8 0 1 1 0 16a8 8 0 0 1 0-16zM12 4a8 8 0 0 1 0 16z", evenodd: true },
  buff: { d: "M4.22,11.29L11.29,4.22C13.64,1.88 17.43,1.88 19.78,4.22C22.12,6.56 22.12,10.36 19.78,12.71L12.71,19.78C10.36,22.12 6.56,22.12 4.22,19.78C1.88,17.43 1.88,13.64 4.22,11.29M5.64,12.71C4.59,13.75 4.24,15.24 4.6,16.57L10.59,10.59L14.83,14.83L18.36,11.29C19.93,9.73 19.93,7.2 18.36,5.64C16.8,4.07 14.27,4.07 12.71,5.64L5.64,12.71Z" },
  debuff: { d: "M4.22,11.29L11.29,4.22C13.64,1.88 17.43,1.88 19.78,4.22C22.12,6.56 22.12,10.36 19.78,12.71L12.71,19.78C10.36,22.12 6.56,22.12 4.22,19.78C1.88,17.43 1.88,13.64 4.22,11.29M5.64,12.71C4.59,13.75 4.24,15.24 4.6,16.57L10.59,10.59L14.83,14.83L18.36,11.29C19.93,9.73 19.93,7.2 18.36,5.64C16.8,4.07 14.27,4.07 12.71,5.64L5.64,12.71Z" },
  hq: { d: "M12 7.5C12.69 7.5 13.27 7.73 13.76 8.2S14.5 9.27 14.5 10C14.5 11.05 14 11.81 13 12.28V21H11V12.28C10 11.81 9.5 11.05 9.5 10C9.5 9.27 9.76 8.67 10.24 8.2S11.31 7.5 12 7.5M16.69 5.3C17.94 6.55 18.61 8.11 18.7 10C18.7 11.8 18.03 13.38 16.69 14.72L15.5 13.5C16.5 12.59 17 11.42 17 10C17 8.67 16.5 7.5 15.5 6.5L16.69 5.3M6.09 4.08C4.5 5.67 3.7 7.64 3.7 10S4.5 14.3 6.09 15.89L4.92 17.11C3 15.08 2 12.7 2 10C2 7.3 3 4.94 4.92 2.91L6.09 4.08M19.08 2.91C21 4.94 22 7.3 22 10C22 12.8 21 15.17 19.08 17.11L17.91 15.89C19.5 14.3 20.3 12.33 20.3 10S19.5 5.67 17.91 4.08L19.08 2.91M7.31 5.3L8.5 6.5C7.5 7.42 7 8.58 7 10C7 11.33 7.5 12.5 8.5 13.5L7.31 14.72C5.97 13.38 5.3 11.8 5.3 10C5.3 8.2 5.97 6.64 7.31 5.3Z" },
  dorm: { d: "M19,7H5V14H3V5H1V20H3V17H21V20H23V11A4,4 0 0,0 19,7" },
  online: { d: "M12 2a10 10 0 1 0 0 20a10 10 0 0 0 0-20zm0 2a8 8 0 1 1 0 16a8 8 0 0 1 0-16zM12 7.5a4.5 4.5 0 1 0 0 9a4.5 4.5 0 0 0 0-9z", evenodd: true },
};

export type IconName = keyof typeof ICONS | keyof typeof SOLID;

/** Thin wrapper over lucide-react so icon names stay a closed, typed set; a few names are the solid glyphs above. */
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const solid = SOLID[name as keyof typeof SOLID];
  if (solid) {
    return (
      <svg className="icon icon-solid" data-icon={name} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
        <path d={solid.d} fillRule={solid.evenodd ? "evenodd" : "nonzero"} />
      </svg>
    );
  }
  const Cmp = ICONS[name as keyof typeof ICONS];
  return <Cmp className="icon" size={size} strokeWidth={1.75} aria-hidden="true" focusable="false" />;
}
