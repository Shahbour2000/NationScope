import JobsPage from "@/app/jobs/page";
import { EconHub } from "@/features/economy/EconHub";
import { getLocale, getMessages } from "@/i18n";

export const dynamic = "force-dynamic";

/** Open job offers and employment under one tab strip. */
export default async function JobsHubPage() {
  const n = getMessages(await getLocale()).nav;
  const tabs = [{ href: "/economy/jobs", label: n.jobs }, { href: "/economy/jobs/employment", label: n.employment }];
  return (
    <EconHub label={n.jobs} tabs={tabs} active="/economy/jobs">
      <JobsPage />
    </EconHub>
  );
}
