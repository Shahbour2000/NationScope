/** The six equipment tiers, in the game's order. The palette is used for the rarity frame behind every item image. */
export const RARITY_COLOR: Record<string, string> = {
  common: "#9aa4b2",
  uncommon: "#4ade80",
  rare: "#3b82f6",
  epic: "#a855f7",
  legendary: "#f5c542",
  mythic: "#ef4444",
};

/** Colour for a rarity code; unknown codes fall back to the neutral grey so a new tier never renders colourless. */
export const rarityColor = (rarity: string | null | undefined): string => (rarity && RARITY_COLOR[rarity]) || RARITY_COLOR.common!;

/** True for the tiers this build knows how to colour and label. */
export const isKnownTier = (rarity: string | null | undefined): boolean => !!rarity && rarity in RARITY_COLOR;
