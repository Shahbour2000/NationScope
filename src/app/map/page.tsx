import { PageHero } from "@/components/PageHero";
import { StateMessage } from "@/components/StateMessage";
import { MapTimeline } from "@/features/map/MapTimeline";
import { getLocale, getMessages } from "@/i18n";
import { getMapSnapshot, mapPathsUrl } from "@/lib/data/history-map";

export const metadata = { title: "Map history" };
export const revalidate = 3600;

/**
 * The world as it stood on any day since it opened. Both files it reads are built by the daily snapshot job
 * and published to the data branch, so a visit costs the game nothing and the page has no per-visitor work.
 */
export default async function MapPage() {
  const locale = await getLocale();
  const t = getMessages(locale).mapPage;
  const data = await getMapSnapshot();
  return (
    <>
      <PageHero icon="map" kicker={t.kicker} title={t.title} sub={t.intro} />
      {data
        ? <MapTimeline data={data} pathsUrl={mapPathsUrl()} t={t} locale={locale} />
        : <StateMessage tone="empty" title={t.title} detail={t.failed} />}
      <p className="provenance">{t.source}</p>
    </>
  );
}
