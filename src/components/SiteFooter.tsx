import type { Messages } from "@/i18n/messages";
import teaGlass from "../../tea-glass.png";
import { PROFILE_URL, SUPPORT_URL } from "@/lib/support";

/**
 * Quiet site footer: the credit on one side and the support link on the other, the same shape
 * as the AoN Role Bot and WarEra Role Bot footers. The name opens the owner's in-game profile.
 */
export function SiteFooter({ labels }: { labels: Messages["support"] }) {
  return (
    <footer className="site-footer">
      <span className="sf-credit">
        {labels.by}{" "}
        <a href={PROFILE_URL} target="_blank" rel="noopener noreferrer">AbuDujana</a>
      </span>
      <a className="sf-tea" href={SUPPORT_URL} target="_blank" rel="noopener noreferrer">
        {/* The buytea.me glass itself, downloaded from the support page. */}
        <img src={teaGlass.src} alt="" width={14} height={18} loading="lazy" decoding="async" />
        <span>{labels.cta}</span>
      </a>
    </footer>
  );
}
