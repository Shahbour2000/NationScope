import type { ReactNode } from "react";
import { Tabs } from "@/components/Tabs";

export interface HubTab { href: string; label: string }

/** One economy section with its views under a single tab strip. The strip names the views; the view renders itself
 *  exactly as its own page did, so no figure and no filter changes shape by being moved under a tab. */
export function EconHub({ label, tabs, active, children }: { label: string; tabs: HubTab[]; active: string; children: ReactNode }) {
  return (
    <div className="econhub">
      <Tabs items={tabs.map((t) => ({ href: t.href, label: t.label, current: t.href === active }))} label={label} />
      <div className="econhub-body">{children}</div>
    </div>
  );
}
