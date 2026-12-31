import { describe, expect, it } from "vitest";

import { recordOutfitWear, setWardrobeItemStatus } from "@/data/wardrobeState";
import type { WardrobeItem } from "@/data/mockWardrobe";

const sampleItems: WardrobeItem[] = [
  { id: "tee", name: "Cotton tee", category: "Tops", kind: "tee", colorName: "Cream", artColor: "#E7DDC9", warmth: 1, formality: "Everyday", status: "Clean", wears: 2, note: "Soft cotton." },
  { id: "trousers", name: "Chinos", category: "Bottoms", kind: "trousers", colorName: "Stone", artColor: "#C6B89F", warmth: 2, formality: "Smart casual", status: "Clean", wears: 1, note: "Tapered fit." },
];

describe("wardrobe state changes", () => {
  it("changes the selected garment status without changing other items", () => {
    const updated = setWardrobeItemStatus(sampleItems, "tee", "In laundry");

    expect(updated[0]?.status).toBe("In laundry");
    expect(updated[1]?.status).toBe("Clean");
  });

  it("increments wear counts only for garments in the worn outfit", () => {
    const updated = recordOutfitWear(sampleItems, ["tee"]);

    expect(updated[0]?.wears).toBe(3);
    expect(updated[1]?.wears).toBe(1);
  });
});