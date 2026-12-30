import { getCountryPresence } from "@/lib/data/country-presence";

/** Background refresh of a country's presence snapshot. The page never waits on this. */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) return Response.json({ error: "invalid_country" }, { status: 400 });
  try {
    const presence = await getCountryPresence(id);
    return Response.json(presence, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    console.error("presence refresh failed", error);
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
}
