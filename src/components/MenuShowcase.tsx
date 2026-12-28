"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  FoodType,
  MenuCategory,
  MenuItem,
  foodTypes,
  menuCategories,
} from "@/data/menu";

const ITEMS_PER_PAGE = 8;

type CategoryFilter = "All" | MenuCategory;
type FoodTypeFilter = "All" | FoodType;

export default function MenuShowcase() {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [category, setCategory] = useState<CategoryFilter>("All");
  const [foodType, setFoodType] = useState<FoodTypeFilter>("All");
  const [search, setSearch] = useState("");
  const [visibleCount, setVisibleCount] = useState(ITEMS_PER_PAGE);
  const [activeItemId, setActiveItemId] = useState(0);
  const [expandedItemId, setExpandedItemId] = useState<number | null>(null);

  useEffect(() => {
    fetch("/api/public")
      .then(async (response) => {
        const json = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(json.error || "Menu unavailable");
        return json;
      })
      .then((json) => {
        const items = Array.isArray(json.data?.menu) ? (json.data.menu as MenuItem[]) : [];
        setMenuItems(items);
        if (items[0]) setActiveItemId(items[0].id);
      })
      .catch(() => setMenuItems([]));
  }, []);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();

    return menuItems.filter((item) => {
      const matchesCategory = category === "All" || item.category === category;
      const matchesFoodType = foodType === "All" || item.foodType === foodType;
      const matchesSearch =
        query.length === 0 ||
        item.name.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query);

      return matchesCategory && matchesFoodType && matchesSearch;
    });
  }, [menuItems, category, foodType, search]);

  const visibleItems = filteredItems.slice(0, visibleCount);
  const activeItem =
    filteredItems.find((item) => item.id === activeItemId) ?? filteredItems[0];
  const hasMoreItems = visibleCount < filteredItems.length;

  useEffect(() => {
    setVisibleCount(ITEMS_PER_PAGE);
    setExpandedItemId(null);

    if (filteredItems.length > 0) {
      setActiveItemId(filteredItems[0].id);
    }
  }, [category, foodType, search, filteredItems.length]);

  const resetFilters = () => {
    setCategory("All");
    setFoodType("All");
    setSearch("");
  };

  const toggleMobileItem = (item: MenuItem) => {
    setActiveItemId(item.id);
    setExpandedItemId((currentId) => (currentId === item.id ? null : item.id));
  };

  return (
    <section id="menu" className="bg-olive py-24 text-ivory">
      <div className="mx-auto max-w-7xl px-6">
        <MenuHeading />

        <div className="mt-10 space-y-5">
          <SearchBar value={search} onChange={setSearch} />

          <FilterRow
            category={category}
            foodType={foodType}
            onCategoryChange={setCategory}
            onFoodTypeChange={setFoodType}
          />
        </div>

        <div className="mt-12 grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
          <div>
            {visibleItems.length > 0 ? (
              <div className="divide-y divide-white/10 border-y border-white/10">
                {visibleItems.map((item, index) => (
                  <MenuRow
                    key={item.id}
                    item={item}
                    index={index}
                    active={item.id === activeItem?.id}
                    expanded={item.id === expandedItemId}
                    onActivate={() => setActiveItemId(item.id)}
                    onToggle={() => toggleMobileItem(item)}
                  />
                ))}
              </div>
            ) : (
              <EmptyMenu onReset={resetFilters} />
            )}

            {hasMoreItems && (
              <button
                type="button"
                onClick={() => setVisibleCount((count) => count + ITEMS_PER_PAGE)}
                className="mt-8 w-full rounded-full border border-white/20 px-6 py-3 text-sm transition hover:border-gold hover:text-gold sm:w-auto"
              >
                Load more dishes
              </button>
            )}

            {filteredItems.length > 0 && (
              <p className="mt-5 text-xs uppercase tracking-[0.18em] text-ivory/40">
                Showing {Math.min(visibleCount, filteredItems.length)} of{" "}
                {filteredItems.length} dishes
              </p>
            )}
          </div>

          <DesktopPreview item={activeItem} />
        </div>
      </div>
    </section>
  );
}

function MenuHeading() {
  return (
    <div className="max-w-3xl">
      <p className="mb-4 text-xs uppercase tracking-[0.4em] text-gold">
        Seasonal dining
      </p>
      <h2 className="font-serif text-5xl md:text-6xl">Explore the menu</h2>
      <p className="mt-5 max-w-2xl leading-7 text-ivory/55">
        Search, filter and preview every plate. The menu is designed to stay clean
        even when a restaurant adds dozens of dishes.
      </p>
    </div>
  );
}

type SearchBarProps = {
  value: string;
  onChange: (value: string) => void;
};

function SearchBar({ value, onChange }: SearchBarProps) {
  return (
    <label className="relative block max-w-xl">
      <span className="sr-only">Search dishes</span>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        className="absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-ivory/35"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search dishes or ingredients..."
        className="w-full rounded-full border border-white/15 bg-white/5 py-4 pl-14 pr-5 text-sm text-ivory outline-none transition placeholder:text-ivory/30 focus:border-gold/70"
      />
    </label>
  );
}

type FilterRowProps = {
  category: CategoryFilter;
  foodType: FoodTypeFilter;
  onCategoryChange: (category: CategoryFilter) => void;
  onFoodTypeChange: (foodType: FoodTypeFilter) => void;
};

function FilterRow({
  category,
  foodType,
  onCategoryChange,
  onFoodTypeChange,
}: FilterRowProps) {
  const categories: CategoryFilter[] = ["All", ...menuCategories];
  const types: FoodTypeFilter[] = ["All", ...foodTypes];

  return (
    <div className="space-y-4">
      <div className="flex gap-2 overflow-x-auto pb-2">
        {categories.map((item) => (
          <FilterButton
            key={item}
            label={item}
            active={category === item}
            onClick={() => onCategoryChange(item)}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-2 text-xs uppercase tracking-[0.22em] text-ivory/35">
          Preference
        </span>
        {types.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => onFoodTypeChange(item)}
            className={`rounded-full px-4 py-2 text-xs transition ${
              foodType === item
                ? "bg-ivory text-espresso"
                : "bg-white/5 text-ivory/55 hover:bg-white/10 hover:text-ivory"
            }`}
          >
            {item}
          </button>
        ))}
      </div>
    </div>
  );
}

type FilterButtonProps = {
  label: string;
  active: boolean;
  onClick: () => void;
};

function FilterButton({ label, active, onClick }: FilterButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`whitespace-nowrap rounded-full border px-5 py-2.5 text-sm transition-all duration-300 ${
        active
          ? "border-gold bg-gold text-espresso"
          : "border-white/15 text-ivory/60 hover:border-gold/70 hover:text-gold"
      }`}
    >
      {label}
    </button>
  );
}

type MenuRowProps = {
  item: MenuItem;
  index: number;
  active: boolean;
  expanded: boolean;
  onActivate: () => void;
  onToggle: () => void;
};

function MenuRow({
  item,
  index,
  active,
  expanded,
  onActivate,
  onToggle,
}: MenuRowProps) {
  return (
    <div>
      <button
        type="button"
        onMouseEnter={onActivate}
        onFocus={onActivate}
        onClick={onToggle}
        className="group w-full py-7 text-left"
      >
        <div
          className={`grid gap-4 transition-transform duration-300 sm:grid-cols-[44px_1fr_auto] sm:items-center ${
            active ? "sm:translate-x-2" : "sm:group-hover:translate-x-2"
          }`}
        >
          <span className="text-xs text-gold/60">
            {String(index + 1).padStart(2, "0")}
          </span>

          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h3
                className={`font-serif text-2xl transition-colors duration-300 md:text-3xl ${
                  active ? "text-gold" : "text-ivory group-hover:text-gold"
                }`}
              >
                {item.name}
              </h3>
              <FoodBadge type={item.foodType} />
            </div>
            <p className="mt-2 text-sm leading-6 text-ivory/45">
              {item.description}
            </p>
          </div>

          <div className="flex items-center justify-between gap-5 sm:block">
            <span className="font-serif text-xl text-gold">₹{item.price}</span>
            <span className="text-xs text-ivory/35 sm:hidden">
              {expanded ? "Close" : "View"}
            </span>
          </div>
        </div>
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden lg:hidden"
          >
            <div className="mb-6 overflow-hidden rounded-3xl bg-espresso">
              <img
                src={item.image}
                alt={item.name}
                className="h-64 w-full object-cover"
              />
              <div className="p-5">
                <p className="text-xs uppercase tracking-[0.22em] text-gold">
                  {item.category}
                </p>
                <p className="mt-3 text-sm leading-6 text-ivory/55">
                  {item.description}
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function FoodBadge({ type }: { type: FoodType }) {
  return (
    <span className="rounded-full border border-white/10 px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] text-ivory/40">
      {type}
    </span>
  );
}

function DesktopPreview({ item }: { item?: MenuItem }) {
  return (
    <div className="relative hidden min-h-[560px] overflow-hidden rounded-[2rem] bg-espresso lg:sticky lg:top-28 lg:block">
      <AnimatePresence mode="wait">
        {item && (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, scale: 1.025 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.985 }}
            transition={{ duration: 0.3 }}
            className="absolute inset-0"
          >
            <img
              src={item.image}
              alt={item.name}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent" />

            <div className="absolute inset-x-0 bottom-0 p-9">
              <div className="mb-4 flex items-center gap-3">
                <p className="text-xs uppercase tracking-[0.28em] text-gold">
                  {item.category}
                </p>
                <FoodBadge type={item.foodType} />
              </div>

              <div className="flex items-end justify-between gap-8">
                <div>
                  <h3 className="font-serif text-4xl">{item.name}</h3>
                  <p className="mt-3 max-w-md text-sm leading-6 text-white/65">
                    {item.description}
                  </p>
                </div>
                <span className="font-serif text-3xl text-gold">₹{item.price}</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function EmptyMenu({ onReset }: { onReset: () => void }) {
  return (
    <div className="rounded-3xl border border-white/10 bg-white/5 px-6 py-14 text-center">
      <h3 className="font-serif text-3xl">No dishes found</h3>
      <p className="mt-3 text-sm text-ivory/45">
        Try another search or clear the selected filters.
      </p>
      <button
        type="button"
        onClick={onReset}
        className="mt-6 rounded-full border border-gold px-5 py-2.5 text-sm text-gold transition hover:bg-gold hover:text-espresso"
      >
        Clear filters
      </button>
    </div>
  );
}
