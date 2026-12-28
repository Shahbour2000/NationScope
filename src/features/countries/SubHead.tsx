import { Icon } from "@/components/Icon";
import { ProfileHeader } from "@/components/ProfileHeader";
import { Tabs, type TabItem } from "@/components/Tabs";
import { countryName, type Display } from "@/features/entities/display";
import { flagSrc } from "@/lib/flags";

/** Shared heading for country sub-pages: the country as the kicker, the section as the title, then the tab bar. */
export function SubHead({ id, title, tabs, d }: { id: string; title: string; tabs: TabItem[]; d: Display }) {
  const src = flagSrc(id);
  return (
    <ProfileHeader
      d={d}
      kicker={countryName(id, d.dir)}
      image={src ? <img src={src} alt="" width={72} height={54} /> : <Icon name="flag" size={26} />}
      imageFlag
      title={title}
      tabs={<Tabs items={tabs} label={title} />}
    />
  );
}
