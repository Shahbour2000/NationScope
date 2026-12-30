/**
 * Data for the history map.
 *
 * Both files are built out of band by `scripts/snapshot.mjs --part=map` and published to the `data` branch,
 * the same way every other snapshot on this site works: a visitor never calls the game, the page reads two
 * static files. `map.json` carries the ownership timeline (every change since the world opened, replayed into
 * a state per day) and `map-paths.json` carries the region outlines already projected to SVG paths.
 */

const REMOTE = (process.env.NATIONSCOPE_SNAPSHOT_BASE ?? "https://raw.githubusercontent.com/Shahbour2000/NationScope/data/snapshots").replace(/\/+$/, "");

export interface MapCountry {
  id: string;
  name: string;
  scheme: string | null;
  /** Region id of the country's capital, used as the anchor for its name on the map. */
  capital: string | null;
}

export interface MapRegion {
  id: string;
  name: string | null;
  /** Label anchor in map units (the centroid of the region's biggest polygon), or null when it has no shape. */
  label: [number, number] | null;
}

/** [day index, region index, previous holder index, new holder index, battle id or null] */
export type MapEvent = [number, number, number, number, string | null];

export interface MapSnapshot {
  generatedAt: string;
  source: string;
  attribution: string;
  countries: MapCountry[];
  regions: MapRegion[];
  /** UTC day keys, oldest first, from the world's first day to today. */
  days: string[];
  /** Holder country index per region on the first day. */
  start: number[];
  /** Oldest first. */
  events: MapEvent[];
}

/** The published timeline, or null when the snapshot has not been built yet. */
export async function getMapSnapshot(): Promise<MapSnapshot | null> {
  try {
    const res = await fetch(`${REMOTE}/map.json`, { next: { revalidate: 3600 } });
    if (!res.ok) return null;
    const data = (await res.json()) as MapSnapshot;
    return data && Array.isArray(data.regions) && Array.isArray(data.days) && data.regions.length > 0 ? data : null;
  } catch {
    return null;
  }
}

/** Where the browser reads the region outlines from. One request, cached by the browser between visits. */
export function mapPathsUrl(): string {
  return `${REMOTE}/map-paths.json`;
}
