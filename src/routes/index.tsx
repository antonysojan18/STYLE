import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  ArrowDownRight,
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  CircleCheck,
  Cloud,
  Droplets,
  Glasses,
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
  Shirt,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Thermometer,
  Upload,
  Watch,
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
import { GarmentArt, StatusPill, WardrobeItemCard, WarmthDots } from "@/components/wardrobe-ui";
import { categories, initialWardrobe, locations, occasions, outfits, type Category, type GarmentKind, type Outfit, type WardrobeItem, type WardrobeStatus } from "@/data/mockWardrobe";
import { recordOutfitWear, setWardrobeItemStatus } from "@/data/wardrobeState";

type Screen = "Today" | "Closet" | "Stylist" | "Laundry";
type LaundryTab = "In Laundry" | "Clean & Ready" | "Australia Packing List";

const dockItems = [
  { label: "Today" as const, icon: House },
  { label: "Closet" as const, icon: Grid2X2 },
  { label: "Stylist" as const, icon: Sparkles },
  { label: "Laundry" as const, icon: Droplets },
];

const colorOptions = [
  { name: "Warm oat", color: "#C6B89F" },
  { name: "Midnight", color: "#253C5A" },
  { name: "Soft olive", color: "#78836F" },
  { name: "Chalk", color: "#E6E4DF" },
];

const formalityOptions = ["Everyday", "Smart casual", "Work-ready", "Active"];

function itemKindFor(category: Category): GarmentKind {
  if (category === "Bottoms") return "trousers";
  if (category === "Outerwear") return "jacket";
  if (category === "Footwear") return "sneakers";
  if (category === "Accessories") return "watch";
  return "tee";
}

function outfitItemList(outfit: Outfit, items: WardrobeItem[]) {
  return outfit.itemIds.flatMap((id) => {
    const item = items.find((candidate) => candidate.id === id);
    return item ? [item] : [];
  });
}

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "STYLE — A wardrobe, well considered" },
      { name: "description", content: "Keep the pieces you wear in view, find a better combination, and pack with confidence." },
      { property: "og:title", content: "STYLE — A wardrobe, well considered" },
      { property: "og:description", content: "Your personal wardrobe for considered everyday dressing." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WardrobeApp,
});

function WardrobeApp() {
  const [isHydrated, setIsHydrated] = useState(false);
  const [screen, setScreen] = useState<Screen>("Today");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [items, setItems] = useState(initialWardrobe);
  const [locationIndex, setLocationIndex] = useState(0);
  const [occasion, setOccasion] = useState(occasions[0] ?? "Uni Lecture");
  const [todayLookIndex, setTodayLookIndex] = useState(0);
  const [closetCategory, setClosetCategory] = useState<Category | "All">("All");
  const [searchText, setSearchText] = useState("");
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [stylistAnchorId, setStylistAnchorId] = useState<string | null>(null);
  const [stylistWeather, setStylistWeather] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generated, setGenerated] = useState(false);
  const [selectedOutfitId, setSelectedOutfitId] = useState<string | null>(null);
  const [savedOutfitIds, setSavedOutfitIds] = useState<string[]>([]);
  const [laundryTab, setLaundryTab] = useState<LaundryTab>("In Laundry");
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState<Category>("Tops");
  const [newColorName, setNewColorName] = useState(colorOptions[0]?.name ?? "Warm oat");
  const [newColor, setNewColor] = useState(colorOptions[0]?.color ?? "#C6B89F");
  const [newWarmth, setNewWarmth] = useState(3);
  const [newFormality, setNewFormality] = useState("Smart casual");
  const [isScanning, setIsScanning] = useState(false);
  const [scanReady, setScanReady] = useState(false);
  const [selectedPhotoName, setSelectedPhotoName] = useState("");

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  const currentOutfit = outfits[todayLookIndex] ?? outfits[0];
  const currentLocation = locations[locationIndex] ?? locations[0];
  const selectedItem = items.find((item) => item.id === selectedItemId);
  const cleanCount = items.filter((item) => item.status === "Clean").length;
  const laundryCount = items.filter((item) => item.status === "In laundry").length;
  const packedCount = items.filter((item) => item.status === "Packed for AU").length;
  const recentlyWorn = [...items].filter((item) => item.wears > 0).sort((a, b) => b.wears - a.wears).slice(0, 5);
  const filteredItems = useMemo(() => items.filter((item) => {
    const matchesCategory = closetCategory === "All" || item.category === closetCategory;
    const matchesSearch = `${item.name} ${item.colorName} ${item.formality}`.toLowerCase().includes(searchText.toLowerCase());
    return matchesCategory && matchesSearch;
  }), [closetCategory, items, searchText]);
  const currentOutfitItems = currentOutfit ? outfitItemList(currentOutfit, items) : [];
  const baseStylistOutfits = generated ? outfits.slice(1, 4) : outfits.slice(0, 3);
  const stylistOutfits = stylistAnchorId
    ? [...baseStylistOutfits].sort((a, b) => Number(b.itemIds.includes(stylistAnchorId)) - Number(a.itemIds.includes(stylistAnchorId)))
    : baseStylistOutfits;
  const laundryItems = laundryTab === "In Laundry"
    ? items.filter((item) => item.status === "In laundry")
    : laundryTab === "Clean & Ready"
      ? items.filter((item) => item.status === "Clean")
      : [...items].sort((a, b) => Number(b.status === "Packed for AU") - Number(a.status === "Packed for AU"));

  const changeStatus = (itemId: string, status: WardrobeStatus) => {
    setItems((current) => setWardrobeItemStatus(current, itemId, status));
  };

  const wearOutfit = (outfit: Outfit) => {
    setItems((current) => recordOutfitWear(current, outfit.itemIds));
    toast.success("Look marked as worn", { description: "Your wardrobe history has been updated." });
  };

  const sendCurrentLookToLaundry = () => {
    setItems((current) => current.map((item) => currentOutfit?.itemIds.includes(item.id) ? { ...item, status: "In laundry" } : item));
    toast("Look sent to laundry", { description: "The pieces from today's look are now in your laundry list." });
  };

  const generateOutfits = () => {
    setIsGenerating(true);
    window.setTimeout(() => {
      setGenerated((value) => !value);
      setSelectedOutfitId(null);
      setIsGenerating(false);
      toast.success("Three looks are ready", { description: `Built around ${occasion.toLowerCase()} and your wardrobe.` });
    }, 850);
  };

  const runSampleScan = (fileName = "Sample scan · merino-knit-polo.jpg") => {
    setSelectedPhotoName(fileName);
    setScanReady(false);
    setIsScanning(true);
    window.setTimeout(() => {
      setNewName("Merino knit polo");
      setNewCategory("Tops");
      setNewColorName("Warm oat");
      setNewColor("#BDB09A");
      setNewWarmth(3);
      setNewFormality("Smart casual");
      setIsScanning(false);
      setScanReady(true);
      toast.success("Details ready to review", { description: "Check the tags before saving to your closet." });
    }, 900);
  };

  const saveNewItem = () => {
    if (!newName.trim()) {
      toast.error("Add a name first", { description: "Give this piece a name before saving it." });
      return;
    }
    const item: WardrobeItem = {
      id: `wardrobe-${Date.now()}`,
      name: newName.trim(),
      category: newCategory,
      kind: itemKindFor(newCategory),
      colorName: newColorName,
      artColor: newColor,
      warmth: newWarmth,
      formality: newFormality,
      status: "Clean",
      wears: 0,
      note: "Newly added to your personal wardrobe.",
    };
    setItems((current) => [item, ...current]);
    setIsAddOpen(false);
    setScreen("Closet");
    setNewName("");
    setSelectedPhotoName("");
    setScanReady(false);
    toast.success("Added to your closet", { description: `${item.name} is ready to wear.` });
  };

  const changeFormality = (itemId: string, formality: string) => {
    setItems((current) => current.map((item) => item.id === itemId ? { ...item, formality } : item));
  };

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
        <motion.button type="button" className="brand-wordmark" onClick={() => setScreen("Today")} aria-label="STYLE home" whileHover={{ x: 2 }} whileTap={{ scale: 0.98 }}>
          <span className="brand-wordmark__name">STYLE<span className="brand-period">.</span></span>
          <span className="brand-wordmark__caption">THE PERSONAL EDIT</span>
        </motion.button>
        <div className="topbar-center">
          <span className="topbar-center__index" aria-hidden="true">01</span>
          <span className="topbar-center__copy">
            <motion.span key={screen} className="topbar-center__title" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 380, damping: 32 }}>{screen}</motion.span>
            <span className="topbar-center__subtitle">WARDROBE / PRIVATE EDITION</span>
          </span>
        </div>
        <div className="topbar-actions">
          <motion.button type="button" className="weather-pill" onClick={() => setLocationIndex((index) => (index + 1) % locations.length)} aria-label="Switch location" whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
            <span className="weather-pill__icon">{currentLocation?.icon === "sun" ? <Sun size={15} /> : <Cloud size={15} />}</span>
            <span className="weather-pill__location">{currentLocation?.place}</span>
            <span className="weather-pill__temp">{currentLocation?.temp}</span>
            <span className="weather-pill__detail">{currentLocation?.detail}</span>
            <ChevronDown size={13} className="weather-pill__chevron" />
          </motion.button>
          <div className="profile-chip" role="img" aria-label="Personal wardrobe for Tony"><span>T</span></div>
        </div>
      </motion.header>

      <AnimatePresence mode="wait" initial={false}>
        <motion.main
          key={screen}
          className="screen-content"
          data-hydrated={isHydrated ? "true" : undefined}
          initial={{ opacity: 0, y: 11, scale: 0.994 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -5, scale: 0.997 }}
          transition={{ type: "spring", stiffness: 380, damping: 32 }}
        >
          {screen === "Today" && currentOutfit && (
            <>
              <div className="page-heading page-heading--today">
                <div><p className="eyebrow">THURSDAY, DECEMBER 31 <span className="eyebrow-dot" /> YOUR STYLE, IN CONTEXT</p><h1>Good afternoon, Tony<span className="heading-period">.</span></h1><p className="page-subtitle">A little clarity for getting dressed today.</p></div>
                <div className="heading-note"><span className="heading-note__icon"><Sparkles size={15} /></span><span>Curated from your closet</span></div>
              </div>

              <div className="today-layout">
                <section className="glass-panel pick-panel">
                  <div className="pick-panel__topline"><div><span className="section-label">TODAY'S PICK</span><span className="pick-index">LOOK / {String(todayLookIndex + 14).padStart(2, "0")}</span></div><button type="button" className="icon-button" onClick={() => setTodayLookIndex((index) => (index + 1) % outfits.length)} aria-label="Shuffle today's look"><RefreshCw size={17} /></button></div>
                  <div className="pick-content">
                    <div className="pick-visual-wrap">
                      <div className="pick-visual-glow" />
                      <div className="pick-piece-grid">{currentOutfitItems.map((item, index) => <motion.div className="pick-piece" key={item.id} initial={{ opacity: 0, y: 9, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 380, damping: 32, delay: index * 0.045 }}><GarmentArt kind={item.kind} color={item.artColor} tone={index} size="small" /><span>{item.name}</span></motion.div>)}</div>
                      <div className="pick-visual-caption"><span>4 PIECE EDIT</span><span><span className="tiny-status-dot" />READY TO WEAR</span></div>
                    </div>
                    <div className="pick-details">
                      <div className="tag-row"><span className="occasion-badge">{currentOutfit.occasion}</span><span className="temperature-badge"><Thermometer size={13} />{currentOutfit.warmth}</span></div>
                      <h2>{currentOutfit.title}</h2>
                      <p className="pick-note">{currentOutfit.note}</p>
                      <div className="pick-color-row"><span>COLOR STORY</span>{currentOutfit.palette.map((color, index) => <span className="palette-dot" key={`${color}-${index}`} style={{ backgroundColor: color }} />)}</div>
                      <div className="pick-actions"><Button className="button-primary" onClick={() => wearOutfit(currentOutfit)}><Check size={16} />Wear Today</Button><Button variant="outline" className="button-soft" onClick={() => setTodayLookIndex((index) => (index + 1) % outfits.length)}><RefreshCw size={15} />Shuffle</Button><button type="button" className="text-action" onClick={sendCurrentLookToLaundry}>Send to laundry</button></div>
                    </div>
                  </div>
                </section>

                <aside className="today-side">
                  <section className="glass-panel occasion-panel">
                    <div className="card-heading"><div><span className="section-label">WHAT'S ON THE AGENDA?</span><p className="small-heading">Choose the feeling</p></div><ArrowDownRight size={17} className="heading-mark" /></div>
                    <div className="occasion-chips">{occasions.map((option, index) => <button type="button" key={option} className={`occasion-chip ${occasion === option ? "is-selected" : ""}`} onClick={() => setOccasion(option)}><span className="occasion-chip__icon">{index === 0 ? <House size={13} /> : index === 1 ? <MapPin size={13} /> : index === 2 ? <Heart size={13} /> : index === 3 ? <Moon size={13} /> : <Wind size={13} />}</span>{option}</button>)}</div>
                    <p className="occasion-footnote">Your edit is tuned for <strong>{occasion.toLowerCase()}</strong>.</p>
                  </section>

                  <section className="glass-panel health-panel">
                    <div className="card-heading"><div><span className="section-label">WARDROBE HEALTH</span><p className="small-heading">Everything in rhythm</p></div><span className="health-mark"><CircleCheck size={16} /></span></div>
                    <div className="health-stats"><div className="health-stat"><span className="health-stat__icon health-stat__icon--clean"><Check size={14} /></span><strong>{cleanCount}</strong><span>Clean & ready</span></div><div className="health-stat"><span className="health-stat__icon health-stat__icon--laundry"><Droplets size={14} /></span><strong>{laundryCount}</strong><span>In laundry</span></div><div className="health-stat"><span className="health-stat__icon health-stat__icon--packed"><Luggage size={14} /></span><strong>{packedCount}</strong><span>Packed for AU</span></div></div>
                    <button className="health-link" type="button" onClick={() => setScreen("Laundry")}>Open wardrobe care <ArrowRight size={14} /></button>
                  </section>

                  <section className="glass-panel recent-panel">
                    <div className="card-heading"><div><span className="section-label">IN THE ROTATION</span><p className="small-heading">Recently worn</p></div><button type="button" className="quiet-link" onClick={() => setScreen("Closet")}>See closet <ArrowRight size={13} /></button></div>
                    <div className="recent-strip">{recentlyWorn.map((item, index) => <button type="button" className="recent-item" key={item.id} onClick={() => setSelectedItemId(item.id)}><span className="recent-item__art"><GarmentArt kind={item.kind} color={item.artColor} tone={index} size="micro" /></span><span className="recent-item__name">{item.name}</span><span className="recent-item__wear">Worn {item.wears}×</span></button>)}</div>
                  </section>
                </aside>
              </div>
              <div className="below-note"><span className="note-line" /><span>MAKE THE MOST OF WHAT YOU OWN</span><span className="note-line" /></div>
            </>
          )}

          {screen === "Closet" && (
            <>
              <div className="page-heading"><div><p className="eyebrow">YOUR WARDROBE <span className="eyebrow-dot" />{items.length} THOUGHTFUL PIECES</p><h1>Every piece, <span className="serif-italic">in its place.</span></h1><p className="page-subtitle">A considered view of what you own and how you wear it.</p></div><Button className="button-primary heading-add" onClick={() => setIsAddOpen(true)}><Plus size={16} />Add a piece</Button></div>
              <section className="closet-toolbar glass-panel">
                <label className="search-field"><Search size={16} /><input type="search" aria-label="Search your wardrobe" placeholder="Search pieces, colors, occasions..." value={searchText} onChange={(event) => setSearchText(event.currentTarget.value)} /><span className="search-shortcut">⌘ K</span></label>
                <span className="toolbar-divider" />
                <div className="category-filters" aria-label="Filter by category">{(["All", ...categories] as const).map((category) => <button type="button" key={category} className={`filter-chip ${closetCategory === category ? "is-selected" : ""}`} onClick={() => setClosetCategory(category)}>{category}</button>)}</div>
                  <button type="button" className="filter-icon-button" aria-label="Clear filters" onClick={() => { setClosetCategory("All"); setSearchText(""); toast("Closet filters cleared"); }}><SlidersHorizontal size={16} /></button>
              </section>
              <div className="closet-results-heading"><span>{filteredItems.length} PIECES</span><span>ORDERED BY MOST WORN <ChevronDown size={12} /></span></div>
              {filteredItems.length > 0 ? <div className="closet-grid">{filteredItems.map((item, index) => <WardrobeItemCard key={item.id} item={item} index={index} onClick={() => setSelectedItemId(item.id)} />)}</div> : <div className="glass-panel empty-state"><Search size={22} /><h2>No pieces found</h2><p>Try a different search or category.</p><Button variant="outline" className="button-soft" onClick={() => { setSearchText(""); setClosetCategory("All"); }}>Clear filters</Button></div>}
            </>
          )}

          {screen === "Stylist" && (
            <>
              <div className="page-heading"><div><p className="eyebrow">YOUR PERSONAL EDIT <span className="eyebrow-dot" />STYLIST STUDIO</p><h1>Make a little <span className="serif-italic">harmony.</span></h1><p className="page-subtitle">Thoughtful combinations, built from pieces you already own.</p></div><span className="studio-status"><span />YOUR CLOSET IS THE SOURCE</span></div>
              <section className="stylist-controls glass-panel">
                <div className="stylist-control-block"><span className="section-label">DRESSING FOR</span><div className="occasion-chips occasion-chips--compact">{occasions.map((option) => <button type="button" key={option} className={`occasion-chip ${occasion === option ? "is-selected" : ""}`} onClick={() => setOccasion(option)}>{option}</button>)}</div></div>
                <div className="stylist-control-bottom"><div className="anchor-control"><div className="anchor-copy"><span className="section-label">ANCHOR PIECE</span><span className="anchor-description">{stylistAnchorId ? items.find((item) => item.id === stylistAnchorId)?.name ?? "Choose a piece" : "Start with something you love"}</span></div><div className="anchor-options"><button type="button" className={`anchor-chip anchor-chip--all ${stylistAnchorId === null ? "is-selected" : ""}`} onClick={() => setStylistAnchorId(null)}>Any piece</button>{items.slice(0, 6).map((item) => <button type="button" key={item.id} className={`anchor-chip ${stylistAnchorId === item.id ? "is-selected" : ""}`} onClick={() => setStylistAnchorId(item.id)}><span className="color-swatch" style={{ backgroundColor: item.artColor }} />{item.name}</button>)}</div></div>
                  <div className="stylist-actions"><button type="button" className={`weather-context ${stylistWeather ? "is-on" : ""}`} onClick={() => setStylistWeather((value) => !value)}><span className="weather-context__icon">{stylistWeather ? <Cloud size={15} /> : <Sun size={15} />}</span><span>Weather context</span><span className="toggle-dot"><span /></span></button><Button className={`button-primary generate-button ${isGenerating ? "is-generating" : ""}`} onClick={generateOutfits} disabled={isGenerating}><Sparkles size={16} />{isGenerating ? "Finding your harmony…" : "Generate 3 Outfits"}</Button></div>
                </div>
              </section>
              <div className="stylist-results-heading"><div><span className="section-label">YOUR THREE-LOOK EDIT</span><h2>A good place to start.</h2></div><span className="results-context">{stylistWeather ? `${currentLocation?.place} · ${currentLocation?.temp} · ${currentLocation?.detail}` : "Weather context is off"}</span></div>
              <div className={`stylist-grid ${isGenerating ? "is-generating" : ""}`}>{stylistOutfits.map((outfit, index) => {
                const lookItems = outfitItemList(outfit, items);
                const isSaved = savedOutfitIds.includes(outfit.id);
                return <motion.article key={outfit.id} className={`stylist-card glass-panel ${selectedOutfitId === outfit.id ? "is-selected" : ""}`} onClick={() => setSelectedOutfitId(outfit.id)} whileHover={{ y: -4 }} transition={{ type: "spring", stiffness: 380, damping: 32 }}>
                  <div className="stylist-card__top"><span>LOOK 0{index + 1}</span><button type="button" className={`save-look ${isSaved ? "is-saved" : ""}`} aria-label={isSaved ? "Remove saved outfit" : "Save outfit"} onClick={(event) => { event.stopPropagation(); setSavedOutfitIds((current) => isSaved ? current.filter((id) => id !== outfit.id) : [...current, outfit.id]); toast.success(isSaved ? "Removed from saved looks" : "Look saved to your edit"); }}>{isSaved ? <Check size={16} /> : <Bookmark size={16} />}</button></div>
                  <div className="stylist-card__visual">{lookItems.map((item, itemIndex) => <span className="stylist-card__piece" key={item.id}><GarmentArt kind={item.kind} color={item.artColor} tone={itemIndex} size="small" /></span>)}</div>
                  <div className="stylist-card__content"><div className="tag-row"><span className="occasion-badge">{outfit.occasion}</span><span className="temperature-badge"><Thermometer size={13} />{outfit.warmth}</span></div><h3>{outfit.title}</h3><p>{outfit.note}</p><div className="stylist-palette"><span>HARMONY</span>{outfit.palette.map((color, colorIndex) => <i key={`${color}-${colorIndex}`} style={{ backgroundColor: color }} />)}</div></div>
                  <div className="stylist-card__actions"><Button variant="outline" className="button-soft" onClick={(event) => { event.stopPropagation(); setSavedOutfitIds((current) => isSaved ? current.filter((id) => id !== outfit.id) : [...current, outfit.id]); toast.success(isSaved ? "Removed from saved looks" : "Look saved to your edit"); }}>{isSaved ? <Check size={15} /> : <Bookmark size={15} />}{isSaved ? "Saved" : "Save Outfit"}</Button><Button className="button-primary" onClick={(event) => { event.stopPropagation(); wearOutfit(outfit); }}><Check size={15} />Wear Today</Button></div>
                </motion.article>;
              })}</div>
              <div className="below-note"><span className="note-line" /><span>THE BEST LOOKS ARE ALREADY YOURS</span><span className="note-line" /></div>
            </>
          )}

          {screen === "Laundry" && (
            <>
              <div className="page-heading"><div><p className="eyebrow">WARDROBE CARE <span className="eyebrow-dot" />A LITTLE ORDER, A LOT OF EASE</p><h1>Care for the <span className="serif-italic">rotation.</span></h1><p className="page-subtitle">Keep laundry moving and your travel edit close at hand.</p></div><div className="care-badge"><Droplets size={16} /><span>{laundryCount} pieces need a wash</span></div></div>
              <section className="laundry-overview glass-panel"><div className="laundry-segments" role="tablist" aria-label="Wardrobe care views">{(["In Laundry", "Clean & Ready", "Australia Packing List"] as const).map((tab) => <button type="button" role="tab" aria-selected={laundryTab === tab} key={tab} className={`laundry-segment ${laundryTab === tab ? "is-selected" : ""}`} onClick={() => setLaundryTab(tab)}>{tab === "Australia Packing List" ? <Luggage size={15} /> : tab === "In Laundry" ? <Droplets size={15} /> : <Check size={15} />}{tab}<span className="segment-count">{tab === "In Laundry" ? laundryCount : tab === "Clean & Ready" ? cleanCount : packedCount}</span></button>)}</div>
                <div className="laundry-panel-heading"><div><span className="section-label">{laundryTab === "In Laundry" ? "WASH DAY" : laundryTab === "Clean & Ready" ? "READY FOR ANOTHER WEAR" : "TRAVEL CAPSULE"}</span><h2>{laundryTab === "In Laundry" ? "A fresh start is close." : laundryTab === "Clean & Ready" ? "Fresh, folded, ready." : "Your Australia edit."}</h2><p>{laundryTab === "Australia Packing List" ? "A light, versatile capsule for the days ahead." : "Small care rituals keep your best pieces in the rotation."}</p></div>{laundryTab === "In Laundry" && <Button className="button-primary" onClick={() => { setItems((current) => current.map((item) => item.status === "In laundry" ? { ...item, status: "Clean" } : item)); toast.success("Laundry refreshed", { description: "Everything in the wash is now clean and ready." }); }} disabled={laundryCount === 0}><Check size={15} />All Washed</Button>}</div>
                {laundryTab === "Australia Packing List" && <div className="packing-progress"><div className="packing-progress__top"><span><Luggage size={15} /> CAPSULE COUNT</span><strong>{packedCount} <i>/ 20</i></strong></div><div className="progress-track"><span style={{ width: `${Math.min((packedCount / 20) * 100, 100)}%` }} /></div><p>{20 - packedCount} considered essentials left to pack.</p></div>}
                <div className="laundry-list">{laundryItems.map((item, index) => <div className="laundry-item" key={item.id}><div className="laundry-item__visual"><GarmentArt kind={item.kind} color={item.artColor} tone={index} size="small" /></div><div className="laundry-item__details"><span className="section-label">{item.category.toUpperCase()}</span><h3>{item.name}</h3><span className="laundry-item__sub"><span className="color-swatch" style={{ backgroundColor: item.artColor }} />{item.colorName}<span className="meta-divider">·</span><WarmthDots value={item.warmth} /></span></div><StatusPill status={item.status} /><div className="laundry-item__action">{laundryTab === "In Laundry" ? <Button variant="outline" className="button-soft" onClick={() => { changeStatus(item.id, "Clean"); toast.success(`${item.name} is clean and ready.`); }}><Check size={14} />Mark clean</Button> : laundryTab === "Australia Packing List" ? <Button variant={item.status === "Packed for AU" ? "outline" : "default"} className={item.status === "Packed for AU" ? "button-soft" : "button-primary"} onClick={() => { const nextStatus: WardrobeStatus = item.status === "Packed for AU" ? "Clean" : "Packed for AU"; changeStatus(item.id, nextStatus); toast.success(nextStatus === "Packed for AU" ? "Added to your packing list" : "Removed from your packing list"); }}>{item.status === "Packed for AU" ? <Check size={14} /> : <Plus size={14} />}{item.status === "Packed for AU" ? "Packed" : "Add to list"}</Button> : <Button variant="ghost" className="quiet-button" onClick={() => { changeStatus(item.id, "In laundry"); toast("Added to laundry"); }}>Send to laundry <ArrowRight size={14} /></Button>}</div></div>)}</div>
                {laundryItems.length === 0 && <div className="laundry-empty"><CircleCheck size={21} /><p>{laundryTab === "In Laundry" ? "Nothing in the wash. Everything is in good rhythm." : "Add a few pieces from your clean wardrobe."}</p></div>}
              </section>
              <div className="care-footnote"><span className="care-footnote__icon"><Sparkles size={15} /></span><span>Care that keeps the pieces you love in the rotation.</span></div>
            </>
          )}
        </motion.main>
      </AnimatePresence>

      <nav className="floating-dock" aria-label="Main navigation">{dockItems.map(({ label, icon: Icon }) => <motion.button type="button" key={label} className={`dock-item ${screen === label ? "is-active" : ""}`} onClick={() => setScreen(label)} aria-current={screen === label ? "page" : undefined} whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }}>{screen === label && <motion.span layoutId="active-dock" className="dock-active-pill" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}<Icon size={17} /><span>{label}</span></motion.button>)}<motion.button type="button" className="dock-item dock-add" onClick={() => setIsAddOpen(true)} whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }}><span className="dock-add__icon"><Plus size={16} /></span><span>Add</span></motion.button></nav>

      <Dialog open={Boolean(selectedItem)} onOpenChange={(open) => { if (!open) setSelectedItemId(null); }}>
        <DialogContent className="style-dialog glass-panel">
          {selectedItem && <div className="item-detail-layout"><div className="item-detail-visual"><GarmentArt kind={selectedItem.kind} color={selectedItem.artColor} tone={2} /><span className="detail-category">{selectedItem.category.toUpperCase()}</span></div><div className="item-detail-content"><DialogHeader><span className="section-label">YOUR PIECE / {selectedItem.wears} WEARS</span><DialogTitle>{selectedItem.name}</DialogTitle><DialogDescription>{selectedItem.note}</DialogDescription></DialogHeader><div className="detail-meta-row"><span><span className="color-swatch" style={{ backgroundColor: selectedItem.artColor }} />{selectedItem.colorName}</span><WarmthDots value={selectedItem.warmth} /></div><div className="detail-status"><span className="section-label">PIECE STATUS</span><div className="detail-status-options">{(["Clean", "In laundry", "Packed for AU"] as const).map((status) => <button type="button" key={status} className={`detail-status-chip ${selectedItem.status === status ? "is-selected" : ""}`} onClick={() => { changeStatus(selectedItem.id, status); toast.success(`Status changed to ${status.toLowerCase()}`); }}>{status}</button>)}</div></div><div className="detail-tags"><span className="section-label">EDIT FORMALITY TAG</span><div className="detail-status-options">{formalityOptions.map((tag) => <button type="button" key={tag} className={`detail-status-chip ${selectedItem.formality === tag ? "is-selected" : ""}`} onClick={() => changeFormality(selectedItem.id, tag)}>{tag}</button>)}</div></div><Button className="button-primary detail-build-button" onClick={() => { setStylistAnchorId(selectedItem.id); setSelectedItemId(null); setScreen("Stylist"); }}><Sparkles size={15} />Build Outfit Around This</Button></div></div>}
        </DialogContent>
      </Dialog>

      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="style-dialog add-dialog glass-panel">
          <DialogHeader className="add-dialog__header"><span className="section-label">A NEW PIECE, IN GOOD COMPANY</span><DialogTitle>Add to your closet</DialogTitle><DialogDescription>Start with a photo; we’ll suggest a few details for you to review.</DialogDescription></DialogHeader>
          <label className={`upload-zone ${isScanning ? "is-scanning" : ""}`}>
            <input type="file" accept="image/*" capture="environment" aria-label="Choose a clothing photo" onChange={(event) => { const file = event.currentTarget.files?.[0]; if (file) runSampleScan(file.name); }} />
            <span className="upload-zone__icon">{isScanning ? <ScanLine size={20} /> : <Upload size={19} />}</span>
            {isScanning ? <><strong>Reading the details…</strong><span>A little scan, then a quick review.</span></> : selectedPhotoName ? <><strong>{selectedPhotoName}</strong><span>Choose another photo, or update the suggested details below.</span></> : <><strong>Drop a photo here, or tap to browse</strong><span>Camera capture works on your phone too.</span></>}
            {isScanning && <span className="scan-sweep" />}
          </label>
          <Button type="button" variant="outline" className="button-soft sample-scan-button" onClick={() => runSampleScan()} disabled={isScanning}><Sparkles size={14} />Try Sample Scan</Button>
          {scanReady && <div className="scan-ready"><CircleCheck size={14} />Suggested details are ready — make them yours.</div>}
          <div className="add-form-grid"><label className="form-field form-field--wide"><span>Name</span><input value={newName} onChange={(event) => setNewName(event.currentTarget.value)} placeholder="e.g. Cotton oxford shirt" /></label><div className="form-field form-field--wide"><span>Category</span><div className="form-chip-row">{categories.map((category) => <button type="button" key={category} className={`form-chip ${newCategory === category ? "is-selected" : ""}`} onClick={() => setNewCategory(category)}>{category}</button>)}</div></div><div className="form-field"><span>Color</span><div className="color-picker-row">{colorOptions.map((color) => <button type="button" key={color.name} className={`color-choice ${newColorName === color.name ? "is-selected" : ""}`} aria-label={color.name} title={color.name} onClick={() => { setNewColorName(color.name); setNewColor(color.color); }}><i style={{ backgroundColor: color.color }} /></button>)}<span className="color-choice-label">{newColorName}</span></div></div><label className="form-field"><span>Warmth <strong>{newWarmth} / 5</strong></span><input type="range" min="1" max="5" value={newWarmth} onChange={(event) => setNewWarmth(Number(event.currentTarget.value))} aria-label="Warmth score" /></label><div className="form-field form-field--wide"><span>Formality</span><div className="form-chip-row">{formalityOptions.map((tag) => <button type="button" key={tag} className={`form-chip ${newFormality === tag ? "is-selected" : ""}`} onClick={() => setNewFormality(tag)}>{tag}</button>)}</div></div></div>
          <div className="add-dialog__footer"><span><span className="tiny-status-dot" />Saved only in this preview</span><Button className="button-primary" onClick={saveNewItem}><Plus size={15} />Save to Closet</Button></div>
        </DialogContent>
      </Dialog>
    </div>
    </MotionConfig>
  );
}