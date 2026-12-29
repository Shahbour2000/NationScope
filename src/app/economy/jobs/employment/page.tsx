import EmploymentPage from "@/app/economy/employment/page";
import { EconHub } from "@/features/economy/EconHub";
import { getLocale, getMessages } from "@/i18n";

export const dynamic = "force-dynamic";

export default async function EmploymentHubPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const n = getMessages(await getLocale()).nav;
  const tabs = [{ href: "/economy/jobs", label: n.jobs }, { href: "/economy/jobs/employment", label: n.employment }];
  return (
    <EconHub label={n.jobs} tabs={tabs} active="/economy/jobs/employment">
      <EmploymentPage searchParams={Promise.resolve(sp)} />
    </EconHub>
  );
}
