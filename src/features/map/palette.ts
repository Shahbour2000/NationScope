/**
 * The game's own colour table for its named country schemes, read out of its front end. The API only sends
 * the scheme name (red, sand, emerald…), so this is the table that turns it into the colour a player sees
 * in the game. Kept local to the map on purpose: the rest of the site keeps its own palette.
 */
export const GAME_PALETTE: Record<string, string> = {
  red: "#b5413a", orange: "#c2702f", lightOrange: "#cf9152", amber: "#c79a2c", yellow: "#c9b23e",
  sand: "#b9a274", lime: "#93ad3c", lightGreen: "#7fb269", green: "#4c9450", emerald: "#2f9273",
  olive: "#7c8442", teal: "#2c8c8a", cyan: "#3aa3b8", lightBlue: "#5d9fd0", blue: "#3f73b8",
  indigo: "#5560b4", violet: "#7a5cb0", purple: "#94509f", pink: "#bf6190", deepPink: "#b23f73",
  brown: "#8a6044", gray: "#7b8a8f",
};

export const gameColor = (scheme: string | null | undefined): string => (scheme && GAME_PALETTE[scheme]) || "#7b8a8f";

/** Same shade the game's "Owners" layer uses, so the map reads like the game's own map. */
export const OWNERS_SHADE = 0.58;

export function dim(hex: string, factor = OWNERS_SHADE): string {
  const h = hex.replace("#", "");
  const r = Math.round(parseInt(h.slice(0, 2), 16) * factor);
  const g = Math.round(parseInt(h.slice(2, 4), 16) * factor);
  const b = Math.round(parseInt(h.slice(4, 6), 16) * factor);
  return `rgb(${r},${g},${b})`;
}
