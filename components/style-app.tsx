"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  ArrowDownRight,
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  CircleCheck,
  Cloud,
  CloudRain,
  Compass,
  Droplets,
  Grid2X2,
  Heart,
  House,
  Luggage,
  MapPin,
  Moon,
  Plus,
  RefreshCw,
  ScanLine,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Thermometer,
  Trash2,
  Upload,
  Wind,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ItemVisual, WardrobeItemCard, WarmthDots } from "@/components/wardrobe-ui";
import { compressImageToWebP } from "@/lib/image-compress";
import { MOCK_OUTFITS, MOCK_WARDROBE } from "@/lib/mock-data";
import { buildFallbackWeather } from "@/lib/weather";
import {
  createWardrobeItem,
  deleteWardrobeItem,
  fetchWardrobeItems,
  isSupabaseConfigured,
  logOutfitWear,
  saveFavoriteOutfit,
  updateWardrobeItemFormality,
  uploadWardrobeImage,
} from "@/lib/wardrobe-service";
import {
  CATEGORY_LABELS,
  FORMALITY_LABELS,
  OCCASIONS,
  OCCASION_FORMALITY_OPTIONS,
  resolveColorHex,
  type DbCategory,
  type DbFormality,
  type RecommendedOutfit,
  type WardrobeItem,
  type WeatherContext,
} from "@/types/wardrobe";

type Screen = "Home" | "Wardrobe";

const DOCK_ITEMS = [
  { label: "Home" as const, icon: House },
  { label: "Wardrobe" as const, icon: Grid2X2 },
];

const CATEGORIES: DbCategory[] = ["top", "bottom", "outerwear", "footwear", "accessory"];

function outfitItemList(outfit: RecommendedOutfit, items: WardrobeItem[]): WardrobeItem[] {
  return outfit.item_ids.flatMap((id) => {
    const found = items.find((item) => item.id === id);
    return found ? [found] : [];
  });
}

function formatTodayHeading(timezone?: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      ...(timezone ? { timeZone: timezone } : {}),
    })
      .format(new Date())
      .toUpperCase();
  } catch {
    return new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
    })
      .format(new Date())
      .toUpperCase();
  }
}

function getGreetingForTimezone(timezone?: string): string {
  let hour = new Date().getHours();
  if (timezone) {
    try {
      const hourStr = new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        hour12: false,
        timeZone: timezone,
      }).format(new Date());
      const parsed = Number(hourStr);
      if (Number.isFinite(parsed)) {
        hour = parsed % 24;
      }
    } catch {
      // Fallback to local hour
    }
  }
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function StyleApp() {
  const [screen, setScreen] = useState<Screen>("Home");
  const [items, setItems] = useState<WardrobeItem[]>(MOCK_WARDROBE);
  const [usingFallbackDb, setUsingFallbackDb] = useState(!isSupabaseConfigured());
  const [isLoadingWardrobe, setIsLoadingWardrobe] = useState(true);

  // Weather state
  const [weather, setWeather] = useState<WeatherContext>(() => buildFallbackWeather("toowoomba"));
  const [weatherMenuOpen, setWeatherMenuOpen] = useState(false);
  const [isLoadingWeather, setIsLoadingWeather] = useState(false);

  // Home / Stylist state
  const [occasion, setOccasion] = useState<string>(OCCASIONS[0]);
  const [todayLookIndex, setTodayLookIndex] = useState(0);
  const [stylistOutfits, setStylistOutfits] = useState<RecommendedOutfit[]>(MOCK_OUTFITS);
  const [stylistAnchorId, setStylistAnchorId] = useState<string | null>(null);
  const [climateMode, setClimateMode] = useState<"hot" | "cold">("cold");
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedOutfitId, setSelectedOutfitId] = useState<string | null>(null);
  const [savedOutfitIds, setSavedOutfitIds] = useState<string[]>([]);

  // Wardrobe state
  const [closetCategory, setClosetCategory] = useState<DbCategory | "All" | "Homewear">("All");
  const [searchText, setSearchText] = useState("");
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [confirmRemoveItem, setConfirmRemoveItem] = useState<WardrobeItem | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Add Item Modal state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState<DbCategory>("top");
  const [newColors, setNewColors] = useState<string[]>(["Warm oat"]);
  const [newWarmth, setNewWarmth] = useState(3);
  const [newFormality, setNewFormality] = useState<DbFormality>("casual");
  const [isScanning, setIsScanning] = useState(false);
  const [isSavingItem, setIsSavingItem] = useState(false);
  const [scanReady, setScanReady] = useState(false);
  const [selectedPhotoName, setSelectedPhotoName] = useState("");
  const [compressedBlob, setCompressedBlob] = useState<Blob | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);

  const loadWeather = useCallback(
    async (location: "toowoomba" | "palakkad" | "geolocation", coords?: { lat: number; lon: number }) => {
      setIsLoadingWeather(true);
      try {
        const params = new URLSearchParams({ location });
        if (coords) {
          params.set("lat", String(coords.lat));
          params.set("lon", String(coords.lon));
        }
        const res = await fetch(`/api/weather?${params.toString()}`);
        if (res.ok) {
          const data = (await res.json()) as WeatherContext;
          setWeather(data);
        }
      } catch (error) {
        console.warn("Failed to load weather:", error);
      } finally {
        setIsLoadingWeather(false);
      }
    },
    [],
  );

  useEffect(() => {
    let active = true;
    (async () => {
      const { items: loadedItems, usingFallback } = await fetchWardrobeItems();
      if (!active) return;
      if (loadedItems.length > 0) {
        setItems(loadedItems);
      } else if (!usingFallback) {
        setItems([]);
      }
      setUsingFallbackDb(usingFallback);
      setIsLoadingWardrobe(false);
    })();
    void loadWeather("toowoomba");
    return () => {
      active = false;
    };
  }, [loadWeather]);

  // Cmd/Ctrl + K search focus shortcut
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setScreen("Wardrobe");
        window.setTimeout(() => searchInputRef.current?.focus(), 60);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const currentOutfit = stylistOutfits[todayLookIndex % Math.max(1, stylistOutfits.length)] ?? MOCK_OUTFITS[0];
  const currentOutfitItems = currentOutfit ? outfitItemList(currentOutfit, items) : [];
  const selectedItem = items.find((item) => item.id === selectedItemId) ?? null;

  const recentlyWorn = useMemo(
    () => [...items].filter((item) => item.wear_count > 0).sort((a, b) => b.wear_count - a.wear_count).slice(0, 5),
    [items],
  );

  const filteredItems = useMemo(() => {
    return items
      .filter((item) => {
        const matchesCategory =
          closetCategory === "All"
            ? true
            : closetCategory === "Homewear"
              ? item.formality === "lounge"
              : item.category === closetCategory && item.formality !== "lounge";
        const searchable = `${item.name} ${item.colors.join(" ")} ${FORMALITY_LABELS[item.formality]}`.toLowerCase();
        const matchesSearch = searchable.includes(searchText.toLowerCase());
        return matchesCategory && matchesSearch;
      })
      .sort((a, b) => b.wear_count - a.wear_count);
  }, [closetCategory, items, searchText]);

  const orderedStylistOutfits = useMemo(() => {
    if (!stylistAnchorId) return stylistOutfits;
    return [...stylistOutfits].sort(
      (a, b) => Number(b.item_ids.includes(stylistAnchorId)) - Number(a.item_ids.includes(stylistAnchorId)),
    );
  }, [stylistAnchorId, stylistOutfits]);

  const handleUseGeolocation = () => {
    setWeatherMenuOpen(false);
    if (!("geolocation" in navigator)) {
      toast.error("Geolocation is unavailable in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void loadWeather("geolocation", {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        });
        toast.success("Updated to your local weather");
      },
      () => {
        toast.error("Location permission denied");
      },
    );
  };

  const changeFormality = (itemId: string, formality: DbFormality) => {
    setItems((current) => current.map((item) => (item.id === itemId ? { ...item, formality } : item)));
    void updateWardrobeItemFormality(itemId, formality);
  };

  const wearOutfit = (outfit: RecommendedOutfit) => {
    const today = new Date().toISOString().slice(0, 10);
    const wornSet = new Set(outfit.item_ids);
    setItems((current) =>
      current.map((item) =>
        wornSet.has(item.id)
          ? { ...item, wear_count: item.wear_count + 1, last_worn: today }
          : item,
      ),
    );
    void logOutfitWear(items, outfit.item_ids, outfit.id);
    toast.success("Look marked as worn", { description: "Wear count and history updated." });
  };

  const generateOutfits = async (
    overrideOccasion?: string,
    overrideClimate?: "hot" | "cold",
    overrideAnchorId?: string | null,
  ) => {
    const targetOccasion = overrideOccasion ?? occasion;
    const targetClimate = overrideClimate ?? climateMode;
    const targetAnchorId = overrideAnchorId === undefined ? stylistAnchorId : overrideAnchorId;
    const previousSignatures = stylistOutfits.map((o) => [...o.item_ids].sort().join("|"));
    setIsGenerating(true);
    try {
      const response = await fetch("/api/recommend-outfit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          occasion: targetOccasion,
          weather,
          climate: targetClimate,
          anchorItemId: targetAnchorId ?? undefined,
          items,
          previousSignatures,
        }),
      });

      const data = (await response.json()) as {
        outfits?: RecommendedOutfit[];
        fallback?: boolean;
        error?: string;
      };

      if (!response.ok || !data.outfits?.length) {
        throw new Error(data.error || "Could not generate outfits.");
      }

      setStylistOutfits(data.outfits);
      setSelectedOutfitId(null);
      setTodayLookIndex(0);
      toast.success("Three looks are ready", {
        description: data.fallback
          ? `Curated locally for ${targetOccasion.toLowerCase()}.`
          : `Gemini styled 3 looks for ${targetOccasion.toLowerCase()}.`,
      });
    } catch (error) {
      toast.error("Stylist unavailable", {
        description: error instanceof Error ? error.message : "Try again in a moment.",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const requestRemoveItem = (item: WardrobeItem) => {
    setConfirmRemoveItem(item);
  };

  const confirmRemove = () => {
    if (!confirmRemoveItem) return;
    const item = confirmRemoveItem;
    setConfirmRemoveItem(null);
    setItems((current) => current.filter((candidate) => candidate.id !== item.id));
    if (selectedItemId === item.id) setSelectedItemId(null);
    if (stylistAnchorId === item.id) setStylistAnchorId(null);
    void deleteWardrobeItem(item.id);
    toast.success(`Removed ${item.name}`, { description: "Taken out of your wardrobe." });
  };

  const handleBuildAroundItem = (item: WardrobeItem) => {
    const matchedOccasion =
      item.formality === "lounge"
        ? "Homewear"
        : item.formality === "gym"
          ? "Fitness"
          : item.formality === "formal"
            ? "Formal"
            : "Casual";

    setOccasion(matchedOccasion);
    setStylistAnchorId(item.id);
    setSelectedItemId(null);
    setScreen("Home");
    void generateOutfits(matchedOccasion, climateMode, item.id);
  };

  const handlePhotoUpload = async (file: File) => {
    setSelectedPhotoName(file.name);
    setScanReady(false);
    setIsScanning(true);

    try {
      const compressed = await compressImageToWebP(file);
      setCompressedBlob(compressed.blob);
      setPreviewDataUrl(compressed.dataUrl);

      const response = await fetch("/api/tag-item", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: compressed.base64,
          mimeType: "image/webp",
        }),
      });

      const data = (await response.json()) as {
        fallback?: boolean;
        item?: {
          name: string;
          category: DbCategory;
          colors: string[];
          warmth_score: number;
          formality: DbFormality;
        };
      };

      if (data.item) {
        setNewName(data.item.name);
        setNewCategory(data.item.category);
        setNewColors(data.item.colors.length > 0 ? data.item.colors : ["Warm oat"]);
        setNewWarmth(data.item.warmth_score);
        setNewFormality(data.item.formality);
        setScanReady(true);
        toast.success(data.fallback ? "Suggested tags ready" : "Gemini tagged your piece", {
          description: "Review and adjust the fields before saving.",
        });
      }
    } catch (error) {
      toast.error("Could not analyze photo", {
        description: error instanceof Error ? error.message : "You can still enter details manually.",
      });
    } finally {
      setIsScanning(false);
    }
  };

  const runSampleScan = () => {
    setSelectedPhotoName("Sample scan · merino-knit-polo.webp");
    setScanReady(false);
    setIsScanning(true);
    window.setTimeout(() => {
      setNewName("Merino knit polo");
      setNewCategory("top");
      setNewColors(["Warm oat"]);
      setNewWarmth(3);
      setNewFormality("smart_casual");
      setIsScanning(false);
      setScanReady(true);
      toast.success("Details ready to review", { description: "Check the tags before saving to your wardrobe." });
    }, 650);
  };

  const saveNewItem = async () => {
    if (!newName.trim()) {
      toast.error("Add a name first", { description: "Give this piece a name before saving it." });
      return;
    }

    setIsSavingItem(true);
    try {
      let imageUrl: string | null = null;
      if (compressedBlob) {
        imageUrl = await uploadWardrobeImage(compressedBlob, selectedPhotoName || "garment.webp");
        if (!imageUrl && previewDataUrl && usingFallbackDb) {
          imageUrl = previewDataUrl;
        }
      }

      const created = await createWardrobeItem({
        name: newName.trim(),
        category: newCategory,
        colors: newColors,
        warmth_score: newWarmth,
        formality: newFormality,
        image_url: imageUrl,
      });

      setItems((current) => [created, ...current]);
      setIsAddOpen(false);
      setScreen("Wardrobe");
      setNewName("");
      setSelectedPhotoName("");
      setCompressedBlob(null);
      setPreviewDataUrl(null);
      setScanReady(false);
      toast.success("Added to your wardrobe", { description: `${created.name} is ready to wear.` });
    } finally {
      setIsSavingItem(false);
    }
  };

  const handleSaveOutfit = async (outfit: RecommendedOutfit) => {
    const isSaved = savedOutfitIds.includes(outfit.id);
    if (isSaved) {
      setSavedOutfitIds((current) => current.filter((id) => id !== outfit.id));
      toast.success("Removed from saved looks");
      return;
    }
    setSavedOutfitIds((current) => [...current, outfit.id]);
    await saveFavoriteOutfit(outfit, weather.note);
    toast.success("Look saved to your edit");
  };

  const WeatherIcon =
    weather.condition === "rain" ? CloudRain : weather.condition === "sun" ? Sun : Cloud;

  return (
    <MotionConfig reducedMotion="user">
      <div className="app-shell">
        <div className="ambient-orb ambient-orb--blue" />
        <div className="ambient-orb ambient-orb--orange" />

        <motion.header
          className="topbar"
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 380, damping: 32 }}
        >
          <motion.button
            type="button"
            className="brand-wordmark"
            onClick={() => setScreen("Home")}
            aria-label="STYLE home"
            whileHover={{ x: 2 }}
            whileTap={{ scale: 0.98 }}
          >
            <span className="brand-wordmark__name">STYLE</span>
          </motion.button>

          <div className="topbar-actions">
            <div className="weather-switcher-wrap">
              <motion.button
                type="button"
                className="weather-pill"
                onClick={() => setWeatherMenuOpen((open) => !open)}
                aria-label="Switch weather location"
                aria-expanded={weatherMenuOpen}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
              >
                <span className="weather-pill__icon">
                  <WeatherIcon size={15} />
                </span>
                <span className="weather-pill__location">{weather.place}</span>
                <span className="weather-pill__temp">
                  {isLoadingWeather ? "…" : `${weather.temperatureC}°`}
                </span>
                <span className="weather-pill__detail">{weather.detail}</span>
                <ChevronDown size={13} className="weather-pill__chevron" />
              </motion.button>

              <AnimatePresence>
                {weatherMenuOpen && (
                  <motion.div
                    className="weather-menu"
                    role="menu"
                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.97 }}
                    transition={{ type: "spring", stiffness: 420, damping: 30 }}
                  >
                    <button
                      type="button"
                      className={`weather-menu__item ${weather.locationKey === "toowoomba" ? "is-active" : ""}`}
                      onClick={() => {
                        setWeatherMenuOpen(false);
                        void loadWeather("toowoomba");
                      }}
                    >
                      <span>Toowoomba, AU</span>
                      <span>-27.56°</span>
                    </button>
                    <button
                      type="button"
                      className={`weather-menu__item ${weather.locationKey === "palakkad" ? "is-active" : ""}`}
                      onClick={() => {
                        setWeatherMenuOpen(false);
                        void loadWeather("palakkad");
                      }}
                    >
                      <span>Palakkad, IN</span>
                      <span>10.79°</span>
                    </button>
                    <button
                      type="button"
                      className={`weather-menu__item ${weather.locationKey === "geolocation" ? "is-active" : ""}`}
                      onClick={handleUseGeolocation}
                    >
                      <span>Use current location</span>
                      <Compass size={13} />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.header>

        {usingFallbackDb && (
          <div className="fallback-banner glass-panel" role="status">
            <span>
              <strong>Preview Mode:</strong> Supabase env vars are not configured locally — running with curated menswear fallback data.
            </span>
          </div>
        )}

        <AnimatePresence mode="wait" initial={false}>
          <motion.main
            key={screen}
            className="screen-content"
            initial={{ opacity: 0, y: 11, scale: 0.994 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -5, scale: 0.997 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
          >
            {screen === "Home" && currentOutfit && (
              <>
                <div className="page-heading page-heading--today">
                  <div>
                    <p className="eyebrow">
                      {formatTodayHeading(weather.timezone)}
                    </p>
                    <h1>
                      {getGreetingForTimezone(weather.timezone)}
                      <span className="heading-period">.</span>
                    </h1>
                    <p className="page-subtitle">
                      {weather.note} — a little clarity for getting dressed today.
                    </p>
                  </div>
                </div>

                <div className="today-layout">
                  <section className="glass-panel pick-panel">
                    <div className="pick-panel__topline">
                      <div>
                        <span className="section-label">TODAY&apos;S PICK</span>
                        <span className="pick-index">
                          LOOK / {String((todayLookIndex % Math.max(1, stylistOutfits.length)) + 1).padStart(2, "0")}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="icon-button"
                        onClick={() => setTodayLookIndex((index) => (index + 1) % Math.max(1, stylistOutfits.length))}
                        aria-label="Shuffle today's look"
                      >
                        <RefreshCw size={17} />
                      </button>
                    </div>

                    <AnimatePresence mode="wait">
                      <motion.div
                        key={currentOutfit.id}
                        className="pick-content"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      >
                        <div className="pick-visual-wrap">
                          <div className="pick-visual-glow" />
                          <div className="pick-piece-grid">
                            {currentOutfitItems.map((item, index) => (
                              <motion.div
                                className="pick-piece"
                                key={item.id}
                                initial={{ opacity: 0, y: 9, scale: 0.97 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                transition={{ type: "spring", stiffness: 380, damping: 32, delay: index * 0.045 }}
                              >
                                <ItemVisual item={item} tone={index} size="small" />
                                <span>{item.name}</span>
                              </motion.div>
                            ))}
                          </div>
                          <div className="pick-visual-caption">
                            <span>{currentOutfitItems.length} PIECE EDIT</span>
                            <span>
                              <span className="tiny-status-dot" />
                              READY TO WEAR
                            </span>
                          </div>
                        </div>

                        <div className="pick-details">
                          <div className="tag-row">
                            <span className="occasion-badge">{currentOutfit.occasion}</span>
                            <span className="temperature-badge">
                              <Thermometer size={13} />
                              {currentOutfit.warmth_match}
                            </span>
                          </div>
                          <h2>{currentOutfit.title}</h2>
                          <p className="pick-note">{currentOutfit.ai_reasoning}</p>
                          <div className="pick-color-row">
                            <span>COLOR STORY</span>
                            {currentOutfitItems.map((item) => (
                              <span
                                className="palette-dot"
                                key={item.id}
                                style={{ backgroundColor: item.art_color ?? resolveColorHex(item.colors[0]) }}
                              />
                            ))}
                          </div>
                          <div className="pick-actions">
                            <Button className="button-primary" onClick={() => wearOutfit(currentOutfit)}>
                              <Check size={16} />
                              Wear Today
                            </Button>
                            <Button
                              variant="outline"
                              className="button-soft"
                              onClick={() => setTodayLookIndex((index) => (index + 1) % Math.max(1, stylistOutfits.length))}
                            >
                              <RefreshCw size={15} />
                              Shuffle
                            </Button>
                          </div>
                        </div>
                      </motion.div>
                    </AnimatePresence>
                  </section>

                  <div className="stylist-results-heading">
                    <div>
                      <span className="section-label">YOUR THREE-LOOK EDIT</span>
                      <h2>Tailored for {occasion.toLowerCase()}.</h2>
                      {stylistAnchorId && items.find((i) => i.id === stylistAnchorId) && (
                        <div className="anchor-active-pill">
                          <span>Built around: {items.find((i) => i.id === stylistAnchorId)?.name}</span>
                          <button
                            type="button"
                            aria-label="Clear anchor piece"
                            onClick={() => {
                              setStylistAnchorId(null);
                              void generateOutfits(occasion, climateMode, null);
                            }}
                          >
                            <X size={13} />
                          </button>
                        </div>
                      )}
                    </div>
                    <span className="results-context">
                      {climateMode === "hot" ? "Hot · Lighter clothes" : "Cold · Thicker layers"}
                    </span>
                  </div>

                  <section className="stylist-controls glass-panel">
                    <div className="stylist-control-block">
                      <span className="section-label">OCCASION</span>
                      <div className="occasion-chips occasion-chips--compact">
                        {OCCASIONS.map((option) => {
                          const selected = occasion === option;
                          return (
                            <motion.button
                              type="button"
                              key={option}
                              className={`occasion-chip ${selected ? "is-selected" : ""}`}
                              whileTap={{ scale: 0.96 }}
                              onClick={() => {
                                setOccasion(option);
                                void generateOutfits(option);
                              }}
                            >
                              {selected && (
                                <motion.span
                                  layoutId="active-occasion-pill"
                                  className="occasion-chip__pill"
                                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                                />
                              )}
                              <span className="occasion-chip__label">{option}</span>
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="stylist-control-bottom">
                      <div className="stylist-actions">
                        <div className="form-chip-row" role="group" aria-label="Hot or Cold">
                          <motion.button
                            type="button"
                            className={`occasion-chip ${climateMode === "hot" ? "is-selected" : ""}`}
                            whileTap={{ scale: 0.96 }}
                            onClick={() => {
                              setClimateMode("hot");
                              void generateOutfits(occasion, "hot");
                            }}
                          >
                            {climateMode === "hot" && (
                              <motion.span
                                layoutId="active-climate-pill"
                                className="occasion-chip__pill"
                                transition={{ type: "spring", stiffness: 380, damping: 32 }}
                              />
                            )}
                            <span className="occasion-chip__label">
                              <Sun size={14} />
                              Hot (Lighter)
                            </span>
                          </motion.button>
                          <motion.button
                            type="button"
                            className={`occasion-chip ${climateMode === "cold" ? "is-selected" : ""}`}
                            whileTap={{ scale: 0.96 }}
                            onClick={() => {
                              setClimateMode("cold");
                              void generateOutfits(occasion, "cold");
                            }}
                          >
                            {climateMode === "cold" && (
                              <motion.span
                                layoutId="active-climate-pill"
                                className="occasion-chip__pill"
                                transition={{ type: "spring", stiffness: 380, damping: 32 }}
                              />
                            )}
                            <span className="occasion-chip__label">
                              <Cloud size={14} />
                              Cold (Thicker)
                            </span>
                          </motion.button>
                        </div>

                        <Button
                          className={`button-primary generate-button ${isGenerating ? "is-generating" : ""}`}
                          onClick={() => void generateOutfits()}
                          disabled={isGenerating}
                        >
                          <Sparkles size={16} />
                          {isGenerating ? "Finding your harmony…" : "Generate 3 Outfits"}
                        </Button>
                      </div>
                    </div>
                  </section>

                  <div className={`stylist-grid ${isGenerating ? "is-generating" : ""}`}>
                    {orderedStylistOutfits.map((outfit, index) => {
                      const lookItems = outfitItemList(outfit, items);
                      const isSaved = savedOutfitIds.includes(outfit.id);
                      return (
                        <motion.article
                          key={outfit.id}
                          className={`stylist-card glass-panel ${selectedOutfitId === outfit.id ? "is-selected" : ""}`}
                          onClick={() => {
                            setSelectedOutfitId(outfit.id);
                            setTodayLookIndex(index);
                          }}
                          initial={{ opacity: 0, y: 14, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          whileHover={{ y: -5, scale: 1.01 }}
                          whileTap={{ scale: 0.99 }}
                          transition={{ type: "spring", stiffness: 380, damping: 32, delay: index * 0.055 }}
                        >
                          <div className="stylist-card__top">
                            <span>LOOK 0{index + 1}</span>
                            <button
                              type="button"
                              className={`save-look ${isSaved ? "is-saved" : ""}`}
                              aria-label={isSaved ? "Remove saved outfit" : "Save outfit"}
                              onClick={(event) => {
                                event.stopPropagation();
                                void handleSaveOutfit(outfit);
                              }}
                            >
                              {isSaved ? <Check size={16} /> : <Bookmark size={16} />}
                            </button>
                          </div>
                          <div className="stylist-card__visual">
                            {lookItems.map((item, itemIndex) => (
                              <span className="stylist-card__piece" key={item.id}>
                                <ItemVisual item={item} tone={itemIndex} size="small" />
                              </span>
                            ))}
                          </div>
                          <div className="stylist-card__content">
                            <div className="tag-row">
                              <span className="occasion-badge">{outfit.occasion}</span>
                              <span className="temperature-badge">
                                <Thermometer size={13} />
                                {outfit.warmth_match}
                              </span>
                            </div>
                            <h3>{outfit.title}</h3>
                            <p>{outfit.ai_reasoning}</p>
                            <div className="stylist-palette">
                              <span>HARMONY</span>
                              {lookItems.map((item) => (
                                <i
                                  key={item.id}
                                  style={{ backgroundColor: item.art_color ?? resolveColorHex(item.colors[0]) }}
                                />
                              ))}
                            </div>
                          </div>
                          <div className="stylist-card__actions">
                            <Button
                              variant="outline"
                              className="button-soft"
                              onClick={(event) => {
                                event.stopPropagation();
                                void handleSaveOutfit(outfit);
                              }}
                            >
                              {isSaved ? <Check size={15} /> : <Bookmark size={15} />}
                              {isSaved ? "Saved" : "Save Outfit"}
                            </Button>
                            <Button
                              className="button-primary"
                              onClick={(event) => {
                                event.stopPropagation();
                                wearOutfit(outfit);
                              }}
                            >
                              <Check size={15} />
                              Wear Today
                            </Button>
                          </div>
                        </motion.article>
                      );
                    })}
                  </div>
                </div>

                <div className="below-note">
                  <span className="note-line" />
                  <span>MAKE THE MOST OF WHAT YOU OWN</span>
                  <span className="note-line" />
                </div>
              </>
            )}

            {screen === "Wardrobe" && (
              <>
                <div className="page-heading">
                  <div>
                    <p className="eyebrow">YOUR WARDROBE</p>
                    <h1>
                      Every piece, <span className="serif-italic">in its place.</span>
                    </h1>
                    <p className="page-subtitle">A considered view of what you own and how you wear it.</p>
                  </div>
                  <Button className="button-primary heading-add" onClick={() => setIsAddOpen(true)}>
                    <Plus size={16} />
                    Add a piece
                  </Button>
                </div>

                <section className="closet-toolbar glass-panel">
                  <label className="search-field">
                    <Search size={16} />
                    <input
                      ref={searchInputRef}
                      type="search"
                      aria-label="Search your wardrobe"
                      placeholder="Search pieces, colors, occasions..."
                      value={searchText}
                      onChange={(event) => setSearchText(event.currentTarget.value)}
                    />
                    <span className="search-shortcut">⌘ K</span>
                  </label>
                  <span className="toolbar-divider" />
                  <div className="category-filters" aria-label="Filter by category">
                    {(["All", ...CATEGORIES, "Homewear"] as const).map((category) => {
                      const label =
                        category === "All"
                          ? "All"
                          : category === "Homewear"
                            ? "Homewear"
                            : CATEGORY_LABELS[category];
                      const selected = closetCategory === category;
                      return (
                        <button
                          type="button"
                          key={category}
                          className={`filter-chip ${selected ? "is-selected" : ""}`}
                          onClick={() => setClosetCategory(category)}
                        >
                          {selected && (
                            <motion.span
                              layoutId="active-category-filter"
                              className="filter-chip__pill"
                              transition={{ type: "spring", stiffness: 380, damping: 32 }}
                            />
                          )}
                          <span className="filter-chip__label">{label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    className="filter-icon-button"
                    aria-label="Clear filters"
                    onClick={() => {
                      setClosetCategory("All");
                      setSearchText("");
                      toast("Wardrobe filters cleared");
                    }}
                  >
                    <SlidersHorizontal size={16} />
                  </button>
                </section>

                <div className="closet-results-heading">
                  <span>{filteredItems.length} PIECES</span>
                  <span>
                    ORDERED BY MOST WORN <ChevronDown size={12} />
                  </span>
                </div>

                {filteredItems.length > 0 ? (
                  <div className="closet-grid">
                    {filteredItems.map((item, index) => (
                      <WardrobeItemCard
                        key={item.id}
                        item={item}
                        index={index}
                        onClick={() => setSelectedItemId(item.id)}
                        onRemove={() => requestRemoveItem(item)}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="glass-panel empty-state">
                    <Search size={22} />
                    <h2>No pieces found</h2>
                    <p>Try a different search or category.</p>
                    <Button
                      variant="outline"
                      className="button-soft"
                      onClick={() => {
                        setSearchText("");
                        setClosetCategory("All");
                      }}
                    >
                      Clear filters
                    </Button>
                  </div>
                )}
              </>
            )}

          </motion.main>
        </AnimatePresence>

        <nav className="floating-dock" aria-label="Main navigation">
          {DOCK_ITEMS.map(({ label, icon: Icon }) => (
            <motion.button
              type="button"
              key={label}
              className={`dock-item ${screen === label ? "is-active" : ""}`}
              onClick={() => setScreen(label)}
              aria-current={screen === label ? "page" : undefined}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.96 }}
            >
              {screen === label && (
                <motion.span
                  layoutId="active-dock"
                  className="dock-active-pill"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                />
              )}
              <Icon size={17} />
              <span>{label}</span>
            </motion.button>
          ))}
          <motion.button
            type="button"
            className="dock-item dock-add"
            onClick={() => setIsAddOpen(true)}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.96 }}
          >
            <span className="dock-add__icon">
              <Plus size={16} />
            </span>
            <span>Add</span>
          </motion.button>
        </nav>

        <Dialog
          open={Boolean(selectedItem)}
          onOpenChange={(open) => {
            if (!open) setSelectedItemId(null);
          }}
        >
          <DialogContent className="style-dialog glass-panel">
            {selectedItem && (
              <div className="item-detail-layout">
                <div className="item-detail-visual">
                  <ItemVisual item={selectedItem} tone={2} />
                  <span className="detail-category">{CATEGORY_LABELS[selectedItem.category].toUpperCase()}</span>
                </div>
                <div className="item-detail-content">
                  <DialogHeader>
                    <span className="section-label">YOUR PIECE / {selectedItem.wear_count} WEARS</span>
                    <DialogTitle>{selectedItem.name}</DialogTitle>
                    <DialogDescription>
                      {selectedItem.note ?? "A considered piece in your personal menswear edit."}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="detail-meta-row">
                    <span>
                      <span
                        className="color-swatch"
                        style={{ backgroundColor: selectedItem.art_color ?? resolveColorHex(selectedItem.colors[0]) }}
                      />
                      {selectedItem.colors.join(" · ")}
                    </span>
                    <WarmthDots value={selectedItem.warmth_score} />
                  </div>
                  <div className="detail-tags">
                    <span className="section-label">OCCASION</span>
                    <div className="detail-status-options">
                      {OCCASION_FORMALITY_OPTIONS.map((opt) => (
                        <button
                          type="button"
                          key={opt.value}
                          className={`detail-status-chip ${selectedItem.formality === opt.value || (opt.value === "casual" && selectedItem.formality === "smart_casual") ? "is-selected" : ""}`}
                          onClick={() => changeFormality(selectedItem.id, opt.value)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="detail-actions-row">
                    <Button
                      className="button-primary detail-build-button"
                      onClick={() => handleBuildAroundItem(selectedItem)}
                    >
                      <Sparkles size={15} />
                      Build Outfit Around This
                    </Button>
                    <Button
                      variant="outline"
                      className="button-soft"
                      onClick={() => requestRemoveItem(selectedItem)}
                    >
                      <Trash2 size={14} />
                      Remove
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogContent className="style-dialog add-dialog glass-panel">
            <DialogHeader className="add-dialog__header">
              <span className="section-label">A NEW PIECE, IN GOOD COMPANY</span>
              <DialogTitle>Add to your wardrobe</DialogTitle>
              <DialogDescription>
                Start with a photo; Gemini will compress it to WebP and auto-tag the details.
              </DialogDescription>
            </DialogHeader>

            <label className={`upload-zone ${isScanning ? "is-scanning" : ""}`}>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                aria-label="Choose a clothing photo"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  if (file) void handlePhotoUpload(file);
                }}
              />
              {previewDataUrl && <img src={previewDataUrl} alt="Garment preview" className="upload-preview" />}
              <span className="upload-zone__icon">
                {isScanning ? <ScanLine size={20} /> : <Upload size={19} />}
              </span>
              {isScanning ? (
                <>
                  <strong>Reading the details…</strong>
                  <span>Compressing to WebP &amp; tagging with Gemini.</span>
                </>
              ) : selectedPhotoName ? (
                <>
                  <strong>{selectedPhotoName}</strong>
                  <span>Choose another photo, or update the suggested details below.</span>
                </>
              ) : (
                <>
                  <strong>Drop a photo here, or tap to browse</strong>
                  <span>Camera capture works on Realme Pad 3 &amp; iPhone too.</span>
                </>
              )}
              {isScanning && <span className="scan-sweep" />}
            </label>

            <Button
              type="button"
              variant="outline"
              className="button-soft sample-scan-button"
              onClick={runSampleScan}
              disabled={isScanning}
            >
              <Sparkles size={14} />
              Try Sample Scan
            </Button>

            {scanReady && (
              <div className="scan-ready">
                <CircleCheck size={14} />
                Suggested details are ready — make them yours.
              </div>
            )}

            <div className="add-form-grid">
              <label className="form-field form-field--wide">
                <span>Name</span>
                <input
                  value={newName}
                  onChange={(event) => setNewName(event.currentTarget.value)}
                  placeholder="e.g. Cotton oxford shirt"
                />
              </label>

              <div className="form-field form-field--wide">
                <span>Category</span>
                <div className="form-chip-row">
                  {CATEGORIES.map((category) => (
                    <button
                      type="button"
                      key={category}
                      className={`form-chip ${newCategory === category ? "is-selected" : ""}`}
                      onClick={() => setNewCategory(category)}
                    >
                      {CATEGORY_LABELS[category]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-field form-field--wide">
                <span>
                  Hot – Cold <strong>{newWarmth <= 2 ? "Hot (Lighter)" : newWarmth === 3 ? "Balanced" : "Cold (Thicker)"} · {newWarmth}/5</strong>
                </span>
                <div className="form-chip-row" style={{ marginBottom: "8px" }}>
                  <button
                    type="button"
                    className={`form-chip ${newWarmth <= 2 ? "is-selected" : ""}`}
                    onClick={() => setNewWarmth(1)}
                  >
                    Hot · Lighter
                  </button>
                  <button
                    type="button"
                    className={`form-chip ${newWarmth === 3 ? "is-selected" : ""}`}
                    onClick={() => setNewWarmth(3)}
                  >
                    Balanced
                  </button>
                  <button
                    type="button"
                    className={`form-chip ${newWarmth >= 4 ? "is-selected" : ""}`}
                    onClick={() => setNewWarmth(4)}
                  >
                    Cold · Thicker
                  </button>
                </div>
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={newWarmth}
                  onChange={(event) => setNewWarmth(Number(event.currentTarget.value))}
                  aria-label="Hot to Cold thickness score"
                />
              </div>

              <div className="form-field form-field--wide">
                <span>Occasion</span>
                <div className="form-chip-row">
                  {OCCASION_FORMALITY_OPTIONS.map((opt) => (
                    <button
                      type="button"
                      key={opt.value}
                      className={`form-chip ${newFormality === opt.value || (opt.value === "casual" && newFormality === "smart_casual") ? "is-selected" : ""}`}
                      onClick={() => setNewFormality(opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {newFormality === "lounge" && (
                  <small style={{ color: "var(--ink-soft)", fontSize: "10px", marginTop: "4px" }}>
                    Indoor-only: Homewear pieces are kept separate and won&apos;t appear in outside outfits.
                  </small>
                )}
              </div>
            </div>

            <div className="add-dialog__footer">
              <span>
                <span className="tiny-status-dot" />
                {usingFallbackDb ? "Saved in local preview" : "Synced to Supabase"}
              </span>
              <Button className="button-primary" onClick={() => void saveNewItem()} disabled={isSavingItem}>
                <Plus size={15} />
                {isSavingItem ? "Saving…" : "Save to Wardrobe"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog
          open={Boolean(confirmRemoveItem)}
          onOpenChange={(open) => {
            if (!open) setConfirmRemoveItem(null);
          }}
        >
          <DialogContent className="style-dialog glass-panel" style={{ maxWidth: "420px" }}>
            {confirmRemoveItem && (
              <>
                <DialogHeader>
                  <span className="section-label">CONFIRM REMOVAL</span>
                  <DialogTitle>Remove &ldquo;{confirmRemoveItem.name}&rdquo;?</DialogTitle>
                  <DialogDescription>
                    This piece will be removed from your wardrobe and cannot be undone.
                  </DialogDescription>
                </DialogHeader>
                <div className="detail-actions-row" style={{ justifyContent: "flex-end", marginTop: "18px" }}>
                  <Button variant="outline" className="button-soft" onClick={() => setConfirmRemoveItem(null)}>
                    Cancel
                  </Button>
                  <Button className="button-primary" onClick={confirmRemove}>
                    <Trash2 size={14} />
                    Remove
                  </Button>
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </MotionConfig>
  );
}
