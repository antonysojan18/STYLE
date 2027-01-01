import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { getSupabaseClient } from "@/lib/supabase";
import { MOCK_WARDROBE } from "@/lib/mock-data";
import type { DbFormality, RecommendedOutfit, WardrobeItem, WeatherContext } from "@/types/wardrobe";

type NormalizedOccasion = "casual" | "formal" | "fitness" | "homewear";

function normalizeOccasion(raw: string): NormalizedOccasion {
  const lower = raw.trim().toLowerCase();
  if (lower.includes("formal")) return "formal";
  if (lower.includes("fit") || lower.includes("gym")) return "fitness";
  if (lower.includes("home") || lower.includes("lounge")) return "homewear";
  return "casual";
}

const OCCASION_FORMALITY_PRIORITY: Record<NormalizedOccasion, DbFormality[]> = {
  casual: ["casual", "smart_casual"],
  formal: ["formal", "smart_casual"],
  fitness: ["gym"],
  homewear: ["lounge", "casual"],
};

const OCCASION_GUIDANCE: Record<NormalizedOccasion, string> = {
  casual:
    "Everyday relaxed menswear: pair casual or smart_casual tops, chinos/jeans, sneakers/loafers, and optional overshirt/jacket. STRICTLY EXCLUDE all gym and lounge (homewear) pieces.",
  formal:
    "Sharp, polished menswear: pair formal or smart_casual shirts/polos, wool trousers/chinos, loafers, and structured outerwear. STRICTLY EXCLUDE gym wear, hoodies, track pants, and lounge (homewear) pieces.",
  fitness:
    "Athletic training menswear: pair gym/performance tops and technical track pants/shorts with sneakers. STRICTLY EXCLUDE formal shirts, wool trousers, loafers, overshirts, and lounge (homewear) pieces.",
  homewear:
    "Indoor-only comfort: pair lounge (homewear) t-shirts, hoodies, and home shorts. STRICTLY EXCLUDE outdoor formal trousers, dress shirts, overshirts, and outside shoes.",
};

function isWithinLast3Days(lastWorn: string | null): boolean {
  if (!lastWorn) return false;
  const wornTime = Date.parse(lastWorn);
  if (Number.isNaN(wornTime)) return false;
  const diffDays = (Date.now() - wornTime) / (1000 * 60 * 60 * 24);
  return diffDays >= 0 && diffDays <= 3;
}

type ClimateMode = "hot" | "cold";

function scoreItemForOccasion(
  item: WardrobeItem,
  occ: NormalizedOccasion,
  weather: WeatherContext | null,
  climate?: ClimateMode,
): number {
  const allowed = OCCASION_FORMALITY_PRIORITY[occ];
  const formalityIdx = allowed.indexOf(item.formality);

  // Higher is better
  let score = 0;
  if (formalityIdx === 0) score += 100;
  else if (formalityIdx === 1) score += 70;
  else if (occ === "fitness" && item.category === "footwear" && !item.name.toLowerCase().includes("loafer")) score += 60;
  else if (occ === "homewear" && item.formality === "gym" && item.category === "bottom") score += 45;
  else score -= 80;

  // Climate (Hot = lighter 1-2, Cold = thicker 3-5)
  const resolvedClimate: ClimateMode =
    climate ?? ((weather?.temperatureC ?? 20) <= 20 ? "cold" : "hot");

  if (resolvedClimate === "hot") {
    if (item.warmth_score <= 2) score += 28;
    else if (item.warmth_score === 3) score -= 8;
    else score -= 35;
    if (item.category === "outerwear") score -= 40;
  } else {
    if (item.warmth_score >= 3) score += 28;
    else if (item.warmth_score === 2) score += 6;
    else score -= 18;
    if (item.category === "outerwear") score += 16;
  }

  // Rotation freshness
  if (isWithinLast3Days(item.last_worn)) score -= 25;
  score -= Math.min(item.wear_count ?? 0, 20) * 0.5;

  return score;
}

function pickCategoryCandidates(
  cleanItems: WardrobeItem[],
  category: WardrobeItem["category"],
  occ: NormalizedOccasion,
  weather: WeatherContext | null,
  climate?: ClimateMode,
): WardrobeItem[] {
  const inCategory = cleanItems.filter((i) => i.category === category);
  if (inCategory.length === 0) return [];

  // For fitness footwear, avoid dress loafers
  const filtered =
    occ === "fitness" && category === "footwear"
      ? inCategory.filter((i) => !i.name.toLowerCase().includes("loafer"))
      : occ === "formal" && category === "top"
        ? inCategory.filter((i) => i.formality !== "gym" && !i.name.toLowerCase().includes("hoodie"))
        : occ === "homewear" && category === "bottom"
          ? inCategory.filter((i) => i.formality !== "formal")
          : inCategory;

  const pool = filtered.length > 0 ? filtered : inCategory;
  return [...pool].sort(
    (a, b) => scoreItemForOccasion(b, occ, weather, climate) - scoreItemForOccasion(a, occ, weather, climate),
  );
}

function colorHarmonyBonus(a: WardrobeItem, b: WardrobeItem): number {
  const c1 = (a.colors[0] ?? "").toLowerCase();
  const c2 = (b.colors[0] ?? "").toLowerCase();
  if (!c1 || !c2) return 0;
  // Slightly reward tonal contrast over identical top+bottom colors
  return c1 === c2 ? -12 : 14;
}

function buildFallbackOutfits(
  cleanItems: WardrobeItem[],
  occasionLabel: string,
  weather: WeatherContext | null,
  anchorItemId?: string,
  previousSignatures: string[] = [],
  climate?: ClimateMode,
): RecommendedOutfit[] {
  const occ = normalizeOccasion(occasionLabel);
  const resolvedClimate: ClimateMode = climate ?? ((weather?.temperatureC ?? 20) <= 20 ? "cold" : "hot");
  const tops = pickCategoryCandidates(cleanItems, "top", occ, weather, resolvedClimate);
  const bottoms = pickCategoryCandidates(cleanItems, "bottom", occ, weather, resolvedClimate);
  const outerwear = pickCategoryCandidates(cleanItems, "outerwear", occ, weather, resolvedClimate);
  const footwear = pickCategoryCandidates(cleanItems, "footwear", occ, weather, resolvedClimate);
  const accessories = pickCategoryCandidates(cleanItems, "accessory", occ, weather, resolvedClimate);

  const anchor = anchorItemId ? cleanItems.find((i) => i.id === anchorItemId) : undefined;
  const tempLabel = resolvedClimate === "cold" ? "Cold weather (thicker layers)" : "Hot weather (lighter fabrics)";
  const needsOuterwear = resolvedClimate === "cold" && occ !== "fitness" && occ !== "homewear";

  const titlesByOccasion: Record<NormalizedOccasion, string[]> = {
    casual: ["Soft structure", "Everyday ease", "Relaxed rotation", "Tonal balance", "Weekend edit", "Off-duty sharp"],
    formal: ["Sharp tailoring", "The composed edit", "Clean & structured", "Evening poise", "Crisp line", "Modern classic"],
    fitness: ["Court & track ready", "Breathable motion", "Active minimal", "Pace & form", "Light sprint", "Clean session"],
    homewear: ["Quiet comfort", "Soft lounge edit", "Unstructured ease", "Sunday slow", "Indoor calm", "Easy cotton"],
  };

  const reasoningsByOccasion: Record<NormalizedOccasion, string[]> = {
    casual: [
      `Balanced casual proportions and tonal harmony suited for ${tempLabel}.`,
      `Effortless everyday layering with clean contrast and comfortable warmth.`,
      `Freshly rotated casual pairing built for relaxed structure.`,
    ],
    formal: [
      `Crisp shirting and tailored trousers keep the silhouette sharp for formal settings in ${tempLabel}.`,
      `Refined textures and cohesive dark-to-neutral tones for an understated formal look.`,
      `Polished layering with clean footwear for a composed finish.`,
    ],
    fitness: [
      `Lightweight, breathable athletic pieces designed for unrestricted movement.`,
      `Quick-dry training essentials paired with supportive court footwear.`,
      `Minimal, functional kit tuned for active sessions in ${tempLabel}.`,
    ],
    homewear: [
      `Soft, breathable fabrics prioritized for relaxed indoor comfort.`,
      `Easygoing lounge layers with zero stiffness for winding down at home.`,
      `Comfortable cotton and relaxed silhouettes suited for ${tempLabel} indoors.`,
    ],
  };

  // Build all valid pairwise (top x bottom) combinations with optional outerwear/shoe/accessory
  interface CandidateCombo {
    itemIds: string[];
    sig: string;
    score: number;
  }

  const candidates: CandidateCombo[] = [];
  const topPool = tops.length > 0 ? tops : [undefined];
  const bottomPool = bottoms.length > 0 ? bottoms : [undefined];

  for (const top of topPool) {
    for (const bottom of bottomPool) {
      const picked = new Set<string>();
      if (anchor) picked.add(anchor.id);
      if (top && anchor?.category !== "top") picked.add(top.id);
      if (bottom && anchor?.category !== "bottom") picked.add(bottom.id);

      if (needsOuterwear && outerwear.length > 0 && anchor?.category !== "outerwear") {
        const outer = outerwear[Math.floor(Math.random() * outerwear.length)];
        if (outer) picked.add(outer.id);
      }
      if (occ !== "homewear" && footwear.length > 0 && anchor?.category !== "footwear") {
        const shoe = footwear[Math.floor(Math.random() * footwear.length)];
        if (shoe) picked.add(shoe.id);
      }
      if (occ !== "fitness" && occ !== "homewear" && accessories.length > 0 && picked.size < 4) {
        const acc = accessories[Math.floor(Math.random() * accessories.length)];
        if (acc) picked.add(acc.id);
      }

      const itemIds = Array.from(picked);
      if (itemIds.length < 2) continue;

      const sig = [...itemIds].sort().join("|");
      const baseScore =
        (top ? scoreItemForOccasion(top, occ, weather, resolvedClimate) : 0) +
        (bottom ? scoreItemForOccasion(bottom, occ, weather, resolvedClimate) : 0) +
        (top && bottom ? colorHarmonyBonus(top, bottom) : 0);

      // Add jitter so repeated clicks explore new combinations among top pairings
      const jitter = Math.random() * 28;
      candidates.push({ itemIds, sig, score: baseScore + jitter });
    }
  }

  const prevSet = new Set(previousSignatures);
  const freshCandidates = candidates.filter((c) => !prevSet.has(c.sig));
  const pool = freshCandidates.length >= 3 ? freshCandidates : candidates;
  pool.sort((a, b) => b.score - a.score);

  const selected: CandidateCombo[] = [];
  const usedSigs = new Set<string>();
  for (const cand of pool) {
    if (usedSigs.has(cand.sig)) continue;
    usedSigs.add(cand.sig);
    selected.push(cand);
    if (selected.length === 3) break;
  }

  const titlePool = titlesByOccasion[occ];
  const offset = Math.floor(Math.random() * titlePool.length);

  return selected.map((combo, i) => ({
    id: `rec-${Date.now()}-${i}-${Math.floor(Math.random() * 1000)}`,
    title: titlePool[(i + offset) % titlePool.length] ?? `Edit 0${i + 1}`,
    occasion: occasionLabel,
    item_ids: combo.itemIds,
    warmth_match:
      resolvedClimate === "cold" ? "Cold · Thicker layers" : "Hot · Lighter & breathable",
    ai_reasoning: reasoningsByOccasion[occ][i % 3] ?? "A clean, balanced menswear combination.",
  }));
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      occasion?: string;
      weather?: WeatherContext | null;
      climate?: ClimateMode;
      anchorItemId?: string;
      items?: WardrobeItem[];
      previousSignatures?: string[];
    };

    const occasion = body.occasion?.trim() || "Casual";
    const occ = normalizeOccasion(occasion);
    const weather = body.weather ?? null;
    const climate: ClimateMode = body.climate ?? ((weather?.temperatureC ?? 20) <= 20 ? "cold" : "hot");
    const anchorItemId = body.anchorItemId?.trim() || undefined;
    const previousSignatures = Array.isArray(body.previousSignatures) ? body.previousSignatures : [];

    let cleanItems: WardrobeItem[] = [];
    const supabase = getSupabaseClient();

    if (supabase) {
      const { data, error } = await supabase
        .from("wardrobe_items")
        .select("*")
        .eq("status", "clean");

      if (!error && data && data.length > 0) {
        cleanItems = data as WardrobeItem[];
      }
    }

    if (cleanItems.length === 0) {
      const source = Array.isArray(body.items) && body.items.length > 0 ? body.items : MOCK_WARDROBE;
      cleanItems = source.filter((item) => item.status === "clean");
    }

    if (cleanItems.length === 0) {
      return NextResponse.json(
        { error: "No clean wardrobe items available to style." },
        { status: 400 },
      );
    }

    // Strictly isolate indoor-only Homewear (lounge) from outside occasions (Casual, Formal, Fitness)
    const occasionScopedItems =
      occ === "homewear"
        ? cleanItems.filter((item) => item.formality === "lounge")
        : cleanItems.filter((item) => item.formality !== "lounge");

    const workingPool = occasionScopedItems.length >= 2 ? occasionScopedItems : cleanItems;

    // Score and sort inventory for the requested occasion + climate + 3-day rotation freshness
    const sortedCleanItems = [...workingPool].sort(
      (a, b) => scoreItemForOccasion(b, occ, weather, climate) - scoreItemForOccasion(a, occ, weather, climate),
    );

    const validIdSet = new Set(sortedCleanItems.map((item) => item.id));
    const apiKey = process.env.GEMINI_API_KEY?.trim();

    if (!apiKey) {
      return NextResponse.json({
        fallback: true,
        outfits: buildFallbackOutfits(sortedCleanItems, occasion, weather, anchorItemId, previousSignatures, climate),
      });
    }

    const inventoryForPrompt = sortedCleanItems.map((item) => ({
      id: item.id,
      name: item.name,
      category: item.category,
      colors: item.colors,
      warmth_score: item.warmth_score,
      formality: item.formality,
      recently_worn_3d: isWithinLast3Days(item.last_worn),
    }));

    const ai = new GoogleGenAI({ apiKey });
    const prompt = `You are a personal menswear stylist. The core goal of this app is maximizing outfit variety from a capsule wardrobe (e.g., 5 shirts × 5 pants = 25+ distinct combinations). Build EXACTLY 3 fresh, distinct, color-harmonious menswear outfits using ONLY item IDs from the provided clean inventory.

Occasion: ${occasion}
Occasion Styling Rule: ${OCCASION_GUIDANCE[occ]}
Climate Mode: ${climate === "cold" ? "COLD — prefer thicker, warmer clothes (warmth_score 3–5) and include outerwear/layers for outdoor occasions." : "HOT — prefer lighter, breathable clothes (warmth_score 1–2) and skip heavy outerwear."}
Weather Context: ${weather ? `${weather.place} — ${weather.note}` : "Not provided"}
Anchor Item ID (if provided, include this item in at least 2 outfits): ${anchorItemId && validIdSet.has(anchorItemId) ? anchorItemId : "None"}
Previously Shown Combinations to AVOID repeating (create fresh pairings instead): ${previousSignatures.length > 0 ? JSON.stringify(previousSignatures) : "None"}

Strict Rules:
- Every outfit MUST be genuinely distinct (never repeat the same item_ids across the 3 outfits or from the avoided list).
- Respect the Occasion Styling Rule strictly — never mix gym clothes into Formal, and never put formal trousers/loafers into Fitness or Homewear.
- Match warmth_score to the Weather Context (include outerwear when temperature <= 19°C for outdoor occasions, skip heavy outerwear when >= 25°C).
- Softly deprioritize items with "recently_worn_3d": true unless needed for category coverage.
- Return STRICT JSON (no markdown fences) matching this exact schema:
{
  "outfits": [
    {
      "title": "Short outfit title",
      "item_ids": ["uuid1", "uuid2", "..."],
      "warmth_match": "e.g., Ideal for 16°C morning",
      "ai_reasoning": "1 crisp sentence explaining why colors, fit, and layering work."
    }
  ]
}

Clean Inventory:
${JSON.stringify(inventoryForPrompt)}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: {
        responseMimeType: "application/json",
        temperature: 0.9,
      },
    });

    const text = response.text?.trim() ?? "";
    const jsonText = text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    const parsed = JSON.parse(jsonText) as {
      outfits?: Array<{
        title?: string;
        item_ids?: string[];
        warmth_match?: string;
        ai_reasoning?: string;
      }>;
    };

    const validatedOutfits: RecommendedOutfit[] = (parsed.outfits ?? [])
      .slice(0, 3)
      .map((entry, idx) => {
        const filteredIds = Array.from(
          new Set((entry.item_ids ?? []).filter((id) => validIdSet.has(id))),
        );
        return {
          id: `ai-${Date.now()}-${idx}`,
          title: entry.title?.trim() || `Look 0${idx + 1}`,
          occasion,
          item_ids: filteredIds,
          warmth_match:
            entry.warmth_match?.trim() ||
            (weather ? `Tuned for ${weather.temperatureC}°C` : "Balanced edit"),
          ai_reasoning:
            entry.ai_reasoning?.trim() ||
            "Clean proportions and cohesive tones tailored to your agenda.",
        };
      })
      .filter((outfit) => outfit.item_ids.length >= 2);

    if (validatedOutfits.length === 0) {
      return NextResponse.json({
        fallback: true,
        outfits: buildFallbackOutfits(sortedCleanItems, occasion, weather, anchorItemId, previousSignatures, climate),
      });
    }

    return NextResponse.json({
      fallback: false,
      outfits: validatedOutfits,
    });
  } catch (error) {
    console.error("Error in /api/recommend-outfit:", error);
    return NextResponse.json(
      { error: "Unable to generate outfit recommendations right now." },
      { status: 500 },
    );
  }
}
