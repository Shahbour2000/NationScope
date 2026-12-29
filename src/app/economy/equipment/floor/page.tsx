import FloorPage from "@/app/equipment-floor/page";
import { EconHub } from "@/features/economy/EconHub";
import { getLocale, getMessages } from "@/i18n";

export const dynamic = "force-dynamic";

export default async function EquipmentFloorHubPage({ searchParams }: { searchParams: Promise<{ slot?: string; rarity?: string }> }) {
  const sp = await searchParams;
  const n = getMessages(await getLocale()).nav;
  const tabs = [{ href: "/economy/equipment", label: n.equipment }, { href: "/economy/equipment/floor", label: n.equipmentFloor }];
  return (
    <EconHub label={n.equipment} tabs={tabs} active="/economy/equipment/floor">
      <FloorPage searchParams={Promise.resolve(sp)} />
    </EconHub>
  );
}
