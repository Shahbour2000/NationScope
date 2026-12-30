import { describe, expect, it } from "vitest";
import { parseBattleName } from "@/lib/api/chronicle";

describe("battle names from the game's Chronicle", () => {
  it("reads the name out of the tRPC batch envelope", () => {
    expect(parseBattleName([{ result: { data: { json: { name: "Vote Maddox", by: { id: "usr_1" }, canName: false } } } }])).toBe("Vote Maddox");
  });

  it("keeps a name in another script exactly as the game stored it", () => {
    expect(parseBattleName([{ result: { data: { json: { name: "رايات المدينة" } } } }])).toBe("رايات المدينة");
  });

  it("treats an unknown battle as no name", () => {
    expect(parseBattleName([{ result: { data: { json: null } } }])).toBeNull();
  });

  it("treats a nameless battle as no name", () => {
    expect(parseBattleName([{ result: { data: { json: { name: null, canName: true } } } }])).toBeNull();
  });

  it("treats a blank name as no name", () => {
    expect(parseBattleName([{ result: { data: { json: { name: "   " } } } }])).toBeNull();
  });

  it("treats an error or a malformed payload as no name instead of failing", () => {
    expect(parseBattleName([{ error: { message: "nope" } }])).toBeNull();
    expect(parseBattleName({ unexpected: true })).toBeNull();
    expect(parseBattleName(null)).toBeNull();
  });
});
