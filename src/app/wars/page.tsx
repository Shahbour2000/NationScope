import { ApiErrorState } from "@/components/ApiErrorState";
import { Provenance } from "@/components/Provenance";
import { getDisplay } from "@/features/entities/display.server";
import { WarsBoard } from "@/features/wars/WarsBoard";
import { getLocale, getMessages } from "@/i18n";
import { getWars } from "@/lib/data/world";
import { BannerIcon, PageBanner } from "@/components/PageBanner";

export const dynamic = "force-dynamic";

export default async function WarsPage() {
  const m = getMessages(await getLocale());
  let res;
  try { res = await getWars(); } catch (e) { return <ApiErrorState error={e} retryLabel={m.common.retry} />; }
  const d = await getDisplay();
  return (
    <>
      <PageBanner badge={<BannerIcon name="war" />}
        label={m.nav.wars}
        title={m.warsPage.title}
        desc={m.warsPage.intro}
      />
      <WarsBoard rows={res.rows} d={d} m={m.warsPage} nowMs={Date.now()} />
      {res.skipped > 0 && <p className="banner" role="status">{res.skipped} {m.units.skipped}</p>}
      <Provenance meta={res.meta} m={m} />
    </>
  );
}
