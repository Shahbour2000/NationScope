import { Icon, type IconName } from "@/components/Icon";
import type { BuildKind } from "./classify";

/** One icon and one colour per build kind, used everywhere a build count or label appears. */
export const BUILD_ICON: Record<BuildKind, IconName> = { war: "flame", eco: "coins", hybrid: "shuffle" };
export const BUILD_COLOR: Record<BuildKind, string> = { war: "#ff5a6e", eco: "#f5a623", hybrid: "#a855f7" };

/** The build mark: icon plus optional label, coloured by kind. Server-safe so any page can render it. */
export function BuildMark({ kind, size = 14, label }: { kind: BuildKind; size?: number; label?: string }) {
  return (
    <span className="buildmark" data-kind={kind} title={label} role={label ? "img" : undefined} aria-label={label}>
      <Icon name={BUILD_ICON[kind]} size={size} />
      {label ? <span>{label}</span> : null}
    </span>
  );
}
