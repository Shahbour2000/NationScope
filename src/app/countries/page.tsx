import { ApiErrorState } from "@/components/ApiErrorState";
import { Provenance } from "@/components/Provenance";
import { CountriesBoard } from "@/features/countries/CountriesBoard";
import { getDisplay } from "@/features/entities/display.server";
import { getLocale, getMessages } from "@/i18n";
import { getCountries } from "@/lib/data/world";
import { BannerIcon, PageBanner } from "@/components/PageBanner";

export const dynamic = "force-dynamic";

export default async function CountriesPage() {
  const m = getMessages(await getLocale());
  let result;
  try { result = await getCountries(); } catch (e) { return <ApiErrorState error={e} retryLabel={m.common.retry} />; }
  const d = await getDisplay();
  return (
    <>
      <PageBanner badge={<BannerIcon name="flag" />}
        label={m.nav.countries}
        title={m.countriesPage.title}
        desc={m.countriesPage.intro}
      />
      <CountriesBoard rows={result.countries} d={d} m={m.countriesPage} />
      {result.skipped > 0 && <p className="banner" role="status">{result.skipped} {m.units.skipped}</p>}
      <Provenance meta={result.meta} m={m} />
    </>
  );
}
