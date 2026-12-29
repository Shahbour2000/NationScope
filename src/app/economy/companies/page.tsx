import CompaniesPage from "@/app/companies/page";
import { EconHub } from "@/features/economy/EconHub";
import { getLocale, getMessages } from "@/i18n";

export const dynamic = "force-dynamic";

/** Companies, their statistics and the citizens behind them under one tab strip. */
export default async function CompaniesHubPage({ searchParams }: { searchParams: Promise<{ country?: string; item?: string; sort?: string; offset?: string }> }) {
  const sp = await searchParams;
  const n = getMessages(await getLocale()).nav;
  const tabs = [
    { href: "/economy/companies", label: n.companies },
    { href: "/economy/companies/stats", label: n.companyStats },
    { href: "/economy/companies/citizens", label: n.citizens },
  ];
  return (
    <EconHub label={n.companies} tabs={tabs} active="/economy/companies">
      <CompaniesPage searchParams={Promise.resolve(sp)} />
    </EconHub>
  );
}
