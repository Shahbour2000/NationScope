import { BannerIcon, PageBanner } from "@/components/PageBanner";
import { Tabs, type TabItem } from "@/components/Tabs";
import { countryName, type Display } from "@/features/entities/display";
import { flagSrc } from "@/lib/flags";

/** Shared heading for country sub-pages: the country as the banner kicker, the section as the title, then the tab bar. */
export function SubHead({ id, title, tabs, d }: { id: string; title: string; tabs: TabItem[]; d: Display }) {
  const src = flagSrc(id);
  return (
    <>
      <PageBanner
        flag
        badge={src ? <img src={src} alt="" width={72} height={54} /> : <BannerIcon name="flag" />}
        label={countryName(id, d.dir)}
        title={title}
      />
      <Tabs items={tabs} label={title} />
    </>
  );
}
