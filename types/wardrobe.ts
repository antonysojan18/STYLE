export type DbCategory = "top" | "bottom" | "outerwear" | "footwear" | "accessory";
export type DbFormality = "casual" | "smart_casual" | "formal" | "gym" | "lounge";
export type DbStatus = "clean" | "laundry" | "packed";

export type GarmentKind =
  | "tee"
  | "shirt"
  | "polo"
  | "overshirt"
  | "jacket"
  | "hoodie"
  | "trousers"
  | "jeans"
  | "sneakers"
  | "loafers"
  | "watch"
  | "sunglasses";

export interface WardrobeItem {
  id: string;
  image_url: string | null;
  name: string;
  category: DbCategory;
  colors: string[];
  warmth_score: number;
  formality: DbFormality;
  status: DbStatus;
  wear_count: number;
  last_worn: string | null;
  created_at?: string;
  // Optional UI/art metadata for SVG fallback rendering
  kind?: GarmentKind;
  art_color?: string;
  note?: string;
}

export interface OutfitRecord {
  id: string;
  title: string;
  occasion: string;
  weather_note: string | null;
  item_ids: string[];
  ai_reasoning: string | null;
  is_favorite: boolean;
  created_at?: string;
}

export interface WearLogRecord {
  id: string;
  outfit_id: string | null;
  item_ids: string[];
  worn_date: string;
}

export interface WeatherContext {
  locationKey: "toowoomba" | "palakkad" | "geolocation";
  place: string;
  latitude: number;
  longitude: number;
  temperatureC: number;
  apparentTemperatureC: number;
  minTempC: number;
  maxTempC: number;
  rainProbability: number;
  condition: "sun" | "cloud" | "rain";
  detail: string;
  note: string;
  timezone?: string;
  isFallback?: boolean;
}

export interface RecommendedOutfit {
  id: string;
  title: string;
  occasion: string;
  item_ids: string[];
  warmth_match: string;
  ai_reasoning: string;
  is_favorite?: boolean;
}

export const CATEGORY_LABELS: Record<DbCategory, string> = {
  top: "Tops",
  bottom: "Bottoms",
  outerwear: "Outerwear",
  footwear: "Footwear",
  accessory: "Accessories",
};

export const FORMALITY_LABELS: Record<DbFormality, string> = {
  casual: "Casual",
  smart_casual: "Casual",
  formal: "Formal",
  gym: "Fitness",
  lounge: "Homewear",
};

export const OCCASION_FORMALITY_OPTIONS: Array<{ value: DbFormality; label: string }> = [
  { value: "casual", label: "Casual" },
  { value: "formal", label: "Formal" },
  { value: "gym", label: "Fitness" },
  { value: "lounge", label: "Homewear" },
];

export const STATUS_LABELS: Record<DbStatus, string> = {
  clean: "Clean",
  laundry: "In laundry",
  packed: "Packed for AU",
};

export const OCCASIONS = [
  "Casual",
  "Formal",
  "Fitness",
  "Homewear",
] as const;

export const COLOR_SWATCH_MAP: Record<string, string> = {
  "soft cream": "#E7DDC9",
  cream: "#E7DDC9",
  ivory: "#F2E9D8",
  "warm oat": "#C6B89F",
  oatmeal: "#BDB09A",
  "warm stone": "#C6B89F",
  stone: "#C6B89F",
  "natural flax": "#D7C6A7",
  beige: "#D7C6A7",
  "midnight navy": "#253C5A",
  navy: "#253C5A",
  "pale blue": "#AFC3CF",
  "rinsed indigo": "#465E78",
  indigo: "#465E78",
  "deep slate": "#536B7A",
  slate: "#536B7A",
  "dusty olive": "#78836F",
  olive: "#78836F",
  "chalk white": "#E6E4DF",
  white: "#E6E4DF",
  "soft charcoal": "#55565A",
  charcoal: "#55565A",
  graphite: "#686A6C",
  "washed black": "#37383A",
  black: "#37383A",
  "burnished tobacco": "#98684A",
  brown: "#98684A",
  "dark tortoise": "#6E4D37",
  "brushed steel": "#A9ADB0",
  grey: "#9AA0A6",
  gray: "#9AA0A6",
  orange: "#E85D2A",
};

export function resolveColorHex(colorName?: string): string {
  if (!colorName) return "#C6B89F";
  const normalized = colorName.trim().toLowerCase();
  if (normalized.startsWith("#")) return normalized;
  if (COLOR_SWATCH_MAP[normalized]) return COLOR_SWATCH_MAP[normalized];
  for (const [key, hex] of Object.entries(COLOR_SWATCH_MAP)) {
    if (normalized.includes(key)) return hex;
  }
  return "#C6B89F";
}

export function inferGarmentKind(name: string, category: DbCategory): GarmentKind {
  const lower = name.toLowerCase();
  if (category === "bottom") {
    return lower.includes("jean") || lower.includes("denim") ? "jeans" : "trousers";
  }
  if (category === "outerwear") {
    if (lower.includes("overshirt")) return "overshirt";
    if (lower.includes("hoodie")) return "hoodie";
    return "jacket";
  }
  if (category === "footwear") {
    return lower.includes("loafer") || lower.includes("brogue") || lower.includes("boot")
      ? "loafers"
      : "sneakers";
  }
  if (category === "accessory") {
    return lower.includes("glass") || lower.includes("frame") || lower.includes("shade")
      ? "sunglasses"
      : "watch";
  }
  if (lower.includes("polo")) return "polo";
  if (lower.includes("shirt") || lower.includes("oxford") || lower.includes("linen")) return "shirt";
  if (lower.includes("hoodie")) return "hoodie";
  return "tee";
}
