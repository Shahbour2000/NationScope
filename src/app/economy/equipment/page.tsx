import OffersPage from "@/app/equipment/page";
import { EconHub } from "@/features/economy/EconHub";
import { getLocale, getMessages } from "@/i18n";

export const dynamic = "force-dynamic";

/** Equipment offers and the floor prices under one tab strip: one section, two views. */
export default async function EquipmentHubPage({ searchParams }: { searchParams: Promise<{ slot?: string; rarity?: string; sort?: string; offset?: string }> }) {
  const sp = await searchParams;
  const n = getMessages(await getLocale()).nav;
  const tabs = [{ href: "/economy/equipment", label: n.equipment }, { href: "/economy/equipment/floor", label: n.equipmentFloor }];
  return (
    <EconHub label={n.equipment} tabs={tabs} active="/economy/equipment">
      <OffersPage searchParams={Promise.resolve(sp)} />
    </EconHub>
  );
}
