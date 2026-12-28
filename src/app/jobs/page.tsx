import { ApiErrorState } from "@/components/ApiErrorState";
import { Provenance } from "@/components/Provenance";
import { getDisplay } from "@/features/entities/display.server";
import { JobsBoard } from "@/features/economy/JobsBoard";
import { getLocale, getMessages } from "@/i18n";
import { getJobs } from "@/lib/data/economy";
import { BannerIcon, PageBanner } from "@/components/PageBanner";

export const dynamic = "force-dynamic";

export default async function JobsPage() {
  const m = getMessages(await getLocale());
  const e = m.economyPage;
  let res;
  try { res = await getJobs(); } catch (err) { return <ApiErrorState error={err} retryLabel={m.common.retry} />; }
  const d = await getDisplay();
  return (
    <>
      <PageBanner badge={<BannerIcon name="briefcase" />}
        label={m.nav.jobs}
        title={e.jobsTitle}
        desc={e.jobsIntro}
      />
      <JobsBoard rows={res.rows} d={d} m={m} wage={res.wage} />
      <p className="hint">{e.pricePerPoint}. {e.payNote}</p>
      <Provenance meta={res.meta} m={m} />
    </>
  );
}
