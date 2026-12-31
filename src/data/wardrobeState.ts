import type { WardrobeItem, WardrobeStatus } from "./mockWardrobe";

export function setWardrobeItemStatus(
  items: WardrobeItem[],
  itemId: string,
  status: WardrobeStatus,
): WardrobeItem[] {
  return items.map((item) => (item.id === itemId ? { ...item, status } : item));
}

export function recordOutfitWear(items: WardrobeItem[], itemIds: string[]): WardrobeItem[] {
  const wornItems = new Set(itemIds);
  return items.map((item) => (wornItems.has(item.id) ? { ...item, wears: item.wears + 1 } : item));
}