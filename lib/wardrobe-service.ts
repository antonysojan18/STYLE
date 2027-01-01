import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { MOCK_WARDROBE } from "@/lib/mock-data";
import {
  inferGarmentKind,
  resolveColorHex,
  type DbCategory,
  type DbFormality,
  type DbStatus,
  type RecommendedOutfit,
  type WardrobeItem,
} from "@/types/wardrobe";

function normalizeRow(row: Record<string, unknown>): WardrobeItem {
  const name = String(row.name ?? "Untitled piece");
  const category = (row.category as DbCategory) ?? "top";
  const colors = Array.isArray(row.colors)
    ? row.colors.map((c) => String(c)).filter(Boolean)
    : ["Warm oat"];

  return {
    id: String(row.id),
    image_url: row.image_url ? String(row.image_url) : null,
    name,
    category,
    colors: colors.length > 0 ? colors : ["Warm oat"],
    warmth_score: Math.min(5, Math.max(1, Number(row.warmth_score ?? 2))),
    formality: (row.formality as DbFormality) ?? "casual",
    status: (row.status as DbStatus) ?? "clean",
    wear_count: Number(row.wear_count ?? 0),
    last_worn: row.last_worn ? String(row.last_worn) : null,
    created_at: row.created_at ? String(row.created_at) : undefined,
    kind: inferGarmentKind(name, category),
    art_color: resolveColorHex(colors[0]),
  };
}

export async function fetchWardrobeItems(): Promise<{
  items: WardrobeItem[];
  usingFallback: boolean;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { items: MOCK_WARDROBE, usingFallback: true };
  }

  const { data, error } = await supabase
    .from("wardrobe_items")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.warn("Supabase fetchWardrobeItems error, using fallback:", error.message);
    return { items: MOCK_WARDROBE, usingFallback: true };
  }

  if (!data || data.length === 0) {
    return { items: [], usingFallback: false };
  }

  return {
    items: data.map((row) => normalizeRow(row as Record<string, unknown>)),
    usingFallback: false,
  };
}

export async function uploadWardrobeImage(blob: Blob, fileName: string): Promise<string | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/\.[^.]+$/, "");
  const path = `${Date.now()}-${safeName || "garment"}.webp`;

  const { error: uploadError } = await supabase.storage
    .from("wardrobe")
    .upload(path, blob, {
      contentType: "image/webp",
      upsert: false,
    });

  if (uploadError) {
    console.warn("Supabase storage upload error:", uploadError.message);
    return null;
  }

  const { data } = supabase.storage.from("wardrobe").getPublicUrl(path);
  return data.publicUrl ?? null;
}

export async function createWardrobeItem(input: {
  name: string;
  category: DbCategory;
  colors: string[];
  warmth_score: number;
  formality: DbFormality;
  image_url?: string | null;
}): Promise<WardrobeItem> {
  const supabase = getSupabaseClient();
  const payload = {
    name: input.name.trim(),
    category: input.category,
    colors: input.colors.length > 0 ? input.colors : ["Warm oat"],
    warmth_score: Math.min(5, Math.max(1, input.warmth_score)),
    formality: input.formality,
    status: "clean" as DbStatus,
    wear_count: 0,
    last_worn: null,
    image_url: input.image_url ?? null,
  };

  if (supabase) {
    const { data, error } = await supabase
      .from("wardrobe_items")
      .insert(payload)
      .select("*")
      .single();

    if (!error && data) {
      return normalizeRow(data as Record<string, unknown>);
    }
    if (error) {
      console.warn("Supabase insert wardrobe_items error:", error.message);
    }
  }

  return {
    id: crypto.randomUUID(),
    ...payload,
    created_at: new Date().toISOString(),
    kind: inferGarmentKind(payload.name, payload.category),
    art_color: resolveColorHex(payload.colors[0]),
    note: "Newly added to your personal wardrobe.",
  };
}

export async function updateWardrobeItemStatus(itemId: string, status: DbStatus): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;

  const { error } = await supabase
    .from("wardrobe_items")
    .update({ status })
    .eq("id", itemId);

  if (error) {
    console.warn("Supabase update status error:", error.message);
  }
}

export async function updateWardrobeItemsStatus(itemIds: string[], status: DbStatus): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || itemIds.length === 0) return;

  const { error } = await supabase
    .from("wardrobe_items")
    .update({ status })
    .in("id", itemIds);

  if (error) {
    console.warn("Supabase batch status update error:", error.message);
  }
}

export async function updateWardrobeItemFormality(itemId: string, formality: DbFormality): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;

  const { error } = await supabase
    .from("wardrobe_items")
    .update({ formality })
    .eq("id", itemId);

  if (error) {
    console.warn("Supabase update formality error:", error.message);
  }
}

export async function deleteWardrobeItem(itemId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;

  const { error } = await supabase
    .from("wardrobe_items")
    .delete()
    .eq("id", itemId);

  if (error) {
    console.warn("Supabase delete wardrobe item error:", error.message);
  }
}

export async function logOutfitWear(
  items: WardrobeItem[],
  itemIds: string[],
  outfitId?: string | null,
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || itemIds.length === 0) return;

  const today = new Date().toISOString().slice(0, 10);

  // Check if outfitId is a valid UUID before passing as FK
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const safeOutfitId = outfitId && uuidRegex.test(outfitId) ? outfitId : null;

  const { error: logError } = await supabase.from("wear_logs").insert({
    outfit_id: safeOutfitId,
    item_ids: itemIds,
    worn_date: today,
  });

  if (logError) {
    console.warn("Supabase wear_logs insert error:", logError.message);
  }

  await Promise.all(
    itemIds.map(async (id) => {
      const current = items.find((item) => item.id === id);
      const nextCount = (current?.wear_count ?? 0) + 1;
      const { error } = await supabase
        .from("wardrobe_items")
        .update({ wear_count: nextCount, last_worn: today })
        .eq("id", id);

      if (error) {
        console.warn("Supabase wear_count update error:", error.message);
      }
    }),
  );
}

export async function saveFavoriteOutfit(
  outfit: RecommendedOutfit,
  weatherNote?: string,
): Promise<string | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("outfits")
    .insert({
      title: outfit.title,
      occasion: outfit.occasion,
      weather_note: weatherNote ?? outfit.warmth_match,
      item_ids: outfit.item_ids,
      ai_reasoning: outfit.ai_reasoning,
      is_favorite: true,
    })
    .select("id")
    .single();

  if (error) {
    console.warn("Supabase save outfit error:", error.message);
    return null;
  }

  return data?.id ? String(data.id) : null;
}

export { isSupabaseConfigured };
