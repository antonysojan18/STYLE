export type WardrobeStatus = "Clean" | "In laundry" | "Packed for AU";
export type Category = "Tops" | "Bottoms" | "Outerwear" | "Footwear" | "Accessories";
export type GarmentKind = "tee" | "shirt" | "polo" | "overshirt" | "jacket" | "hoodie" | "trousers" | "jeans" | "sneakers" | "loafers" | "watch" | "sunglasses";

export interface WardrobeItem {
  id: string;
  name: string;
  category: Category;
  kind: GarmentKind;
  colorName: string;
  artColor: string;
  warmth: number;
  formality: string;
  status: WardrobeStatus;
  wears: number;
  note: string;
}

export interface Outfit {
  id: string;
  title: string;
  occasion: string;
  note: string;
  itemIds: string[];
  warmth: string;
  palette: string[];
}

export const categories: Category[] = ["Tops", "Bottoms", "Outerwear", "Footwear", "Accessories"];

export const occasions = ["Uni Lecture", "Part-Time Shift", "Casual", "Dinner", "Badminton / Gym"];

export const locations = [
  { place: "Toowoomba, AU", temp: "16°", detail: "Chilly morning", icon: "cloud" },
  { place: "Palakkad, IN", temp: "31°", detail: "Humid afternoon", icon: "sun" },
];

export const initialWardrobe: WardrobeItem[] = [
  { id: "cream-tee", name: "Heavy cotton tee", category: "Tops", kind: "tee", colorName: "Soft cream", artColor: "#E7DDC9", warmth: 1, formality: "Everyday", status: "Clean", wears: 12, note: "A substantial cotton jersey with a relaxed shoulder." },
  { id: "navy-overshirt", name: "Brushed twill overshirt", category: "Outerwear", kind: "overshirt", colorName: "Midnight navy", artColor: "#253C5A", warmth: 4, formality: "Smart casual", status: "Clean", wears: 7, note: "Soft structure, easy layers, generous chest pockets." },
  { id: "stone-chinos", name: "Tapered cotton chinos", category: "Bottoms", kind: "trousers", colorName: "Warm stone", artColor: "#C6B89F", warmth: 2, formality: "Smart casual", status: "Clean", wears: 9, note: "A neat taper that works from lectures to dinner." },
  { id: "white-sneakers", name: "Leather court sneakers", category: "Footwear", kind: "sneakers", colorName: "Chalk white", artColor: "#E6E4DF", warmth: 1, formality: "Everyday", status: "Clean", wears: 15, note: "Low-profile leather with a soft ivory sole." },
  { id: "blue-oxford", name: "Oxford button-down", category: "Tops", kind: "shirt", colorName: "Pale blue", artColor: "#AFC3CF", warmth: 2, formality: "Work-ready", status: "Clean", wears: 6, note: "Crisp cotton oxford with a gentle washed finish." },
  { id: "indigo-jeans", name: "Straight-leg denim", category: "Bottoms", kind: "jeans", colorName: "Rinsed indigo", artColor: "#465E78", warmth: 3, formality: "Everyday", status: "In laundry", wears: 11, note: "Dark rinse denim with a clean straight leg." },
  { id: "olive-jacket", name: "Light field jacket", category: "Outerwear", kind: "jacket", colorName: "Dusty olive", artColor: "#78836F", warmth: 4, formality: "Everyday", status: "Packed for AU", wears: 4, note: "A light utility layer with a soft collar." },
  { id: "merino-polo", name: "Merino knit polo", category: "Tops", kind: "polo", colorName: "Oatmeal", artColor: "#BDB09A", warmth: 3, formality: "Smart casual", status: "Clean", wears: 5, note: "Fine-gauge merino with a clean open collar." },
  { id: "charcoal-trouser", name: "Pleated wool trousers", category: "Bottoms", kind: "trousers", colorName: "Soft charcoal", artColor: "#55565A", warmth: 3, formality: "Work-ready", status: "Clean", wears: 3, note: "A relaxed pleat and a polished drape." },
  { id: "brown-loafers", name: "Suede penny loafers", category: "Footwear", kind: "loafers", colorName: "Burnished tobacco", artColor: "#98684A", warmth: 1, formality: "Smart casual", status: "Clean", wears: 4, note: "Unlined suede loafers with a quiet, rounded toe." },
  { id: "black-hoodie", name: "Loopback cotton hoodie", category: "Tops", kind: "hoodie", colorName: "Washed black", artColor: "#37383A", warmth: 4, formality: "Everyday", status: "In laundry", wears: 8, note: "Midweight loopback cotton for early starts." },
  { id: "silver-watch", name: "Steel field watch", category: "Accessories", kind: "watch", colorName: "Brushed steel", artColor: "#A9ADB0", warmth: 1, formality: "Everyday", status: "Packed for AU", wears: 18, note: "A clean dial on a brushed stainless bracelet." },
  { id: "tortoise-sunglasses", name: "Tortoise acetate frames", category: "Accessories", kind: "sunglasses", colorName: "Dark tortoise", artColor: "#6E4D37", warmth: 1, formality: "Everyday", status: "Packed for AU", wears: 10, note: "Warm acetate frames with a lightly tinted lens." },
  { id: "linen-shirt", name: "Linen camp-collar shirt", category: "Tops", kind: "shirt", colorName: "Natural flax", artColor: "#D7C6A7", warmth: 1, formality: "Casual", status: "Packed for AU", wears: 2, note: "Airy linen with a relaxed, open collar." },
  { id: "badminton-tee", name: "Performance training tee", category: "Tops", kind: "tee", colorName: "Deep slate", artColor: "#536B7A", warmth: 1, formality: "Active", status: "In laundry", wears: 6, note: "Quick-dry stretch jersey for court sessions." },
  { id: "track-pant", name: "Technical track pants", category: "Bottoms", kind: "trousers", colorName: "Graphite", artColor: "#686A6C", warmth: 2, formality: "Active", status: "Packed for AU", wears: 3, note: "Lightweight tapered pants with a quiet sheen." },
];

export const outfits: Outfit[] = [
  {
    id: "soft-structure",
    title: "Soft structure",
    occasion: "Uni Lecture",
    note: "The navy overshirt sits cleanly over cream cotton for a composed, comfortable start in crisp 16°C weather.",
    itemIds: ["cream-tee", "navy-overshirt", "stone-chinos", "white-sneakers"],
    warmth: "Just right for 16°C",
    palette: ["#E7DDC9", "#253C5A", "#C6B89F", "#E6E4DF"],
  },
  {
    id: "blue-hour",
    title: "The blue-hour oxford",
    occasion: "Part-Time Shift",
    note: "A pale oxford and dark denim keep the shift look tidy without feeling too formal.",
    itemIds: ["blue-oxford", "indigo-jeans", "white-sneakers", "silver-watch"],
    warmth: "Easy in 18°C",
    palette: ["#AFC3CF", "#465E78", "#E6E4DF", "#A9ADB0"],
  },
  {
    id: "late-table",
    title: "Easy after-hours",
    occasion: "Dinner",
    note: "Fine merino, charcoal wool and warm suede make an understated dinner combination.",
    itemIds: ["merino-polo", "charcoal-trouser", "brown-loafers", "silver-watch"],
    warmth: "A light layer at 20°C",
    palette: ["#BDB09A", "#55565A", "#98684A", "#A9ADB0"],
  },
  {
    id: "weekend-rally",
    title: "Weekend court run",
    occasion: "Badminton / Gym",
    note: "Breathable performance jersey and a tapered track pant keep movement first and the palette quiet.",
    itemIds: ["badminton-tee", "track-pant", "white-sneakers", "tortoise-sunglasses"],
    warmth: "Cool and breathable",
    palette: ["#536B7A", "#686A6C", "#E6E4DF", "#6E4D37"],
  },
];