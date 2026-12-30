/** NationScope brand: the globe-and-orbit mark (bundled from the repo root, re-padded so the orbit ring is not cut at the canvas edge) plus a live wordmark ("Nation" white, "Scope" gradient). */
import logoMark from "../../logo-mark.png";

export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="ns-mark" src={logoMark.src} alt="" width={size} height={size} style={{ blockSize: size }} />
  );
}

export function Logo({ showWordmark = true }: { showWordmark?: boolean }) {
  return (
    <span className="ns-logo">
      <LogoMark />
      {showWordmark && <span className="ns-wordmark" dir="ltr">Nation<b>Scope</b></span>}
    </span>
  );
}
