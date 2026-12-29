import CitizensPage from "@/app/economy/citizens/page";
import { EconHub } from "@/features/economy/EconHub";
import { getLocale, getMessages } from "@/i18n";

export const dynamic = "force-dynamic";

export default async function CitizensHubPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const n = getMessages(await getLocale()).nav;
  const tabs = [
    { href: "/economy/companies", label: n.companies },
    { href: "/economy/companies/stats", label: n.companyStats },
    { href: "/economy/companies/citizens", label: n.citizens },
  ];
  return (
    <EconHub label={n.companies} tabs={tabs} active="/economy/companies/citizens">
      <CitizensPage searchParams={Promise.resolve(sp)} />
    </EconHub>
  );
}
