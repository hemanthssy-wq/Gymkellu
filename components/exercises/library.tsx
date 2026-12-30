"use client";

import { Dumbbell, Heart, Search, SearchX } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useDeferredValue, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/misc";
import { DIFFICULTY_LABELS, MUSCLE_GROUPS, MUSCLE_LABELS } from "@/lib/constants";
import { filterExercises } from "@/lib/filter-exercises";
import { cn, plural } from "@/lib/utils";
import type { ExerciseSummary } from "@/types";
import { ExerciseImage } from "./exercise-image";
import { FavoriteButton } from "./favorite-button";

export function ExerciseLibrary({ exercises, favorites }: { exercises: ExerciseSummary[]; favorites: string[] }) {
  // Filters live in the address, so going back from an exercise keeps them.
  const params = useSearchParams();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const muscle = params.get("muscle") ?? "";
  const equipment = params.get("equipment") ?? "";
  const onlyFavorites = params.has("favorites");

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(key, value);
    else next.delete(key);
    window.history.replaceState(null, "", next.size ? `?${next}` : window.location.pathname);
  };
  const clear = () => {
    setQuery("");
    window.history.replaceState(null, "", window.location.pathname);
  };

  const favoriteIds = useMemo(() => new Set(favorites), [favorites]);
  const equipmentOptions = useMemo(() => [...new Set(exercises.map((e) => e.equipment))].sort(), [exercises]);
  const deferredQuery = useDeferredValue(query);
  const groups = useMemo(() => {
    const found = filterExercises(exercises, { query: deferredQuery, muscle, equipment, favorites: onlyFavorites ? favoriteIds : undefined });
    return MUSCLE_GROUPS.map((group) => ({ group, items: found.filter((e) => e.muscle_group === group) })).filter((g) => g.items.length);
  }, [exercises, deferredQuery, muscle, equipment, onlyFavorites, favoriteIds]);

  return (
    <>
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted" aria-hidden />
          <Input type="search" value={query} placeholder="Search exercises" aria-label="Search exercises" className="pl-11"
            onChange={(e) => { setQuery(e.target.value); setParam("q", e.target.value); }} />
        </div>
        <div className="grid grid-cols-[1fr_1fr_auto] gap-2 sm:max-w-xl">
          <Select value={muscle} onChange={(e) => setParam("muscle", e.target.value)} aria-label="Muscle group">
            <option value="">All muscles</option>
            {MUSCLE_GROUPS.map((m) => <option key={m} value={m}>{MUSCLE_LABELS[m]}</option>)}
          </Select>
          <Select value={equipment} onChange={(e) => setParam("equipment", e.target.value)} aria-label="Equipment">
            <option value="">All equipment</option>
            {equipmentOptions.map((e) => <option key={e}>{e}</option>)}
          </Select>
          <button type="button" aria-pressed={onlyFavorites} aria-label="Only favorites" onClick={() => setParam("favorites", onlyFavorites ? "" : "1")}
            className={cn("grid size-12 place-items-center rounded-xl border transition-colors", onlyFavorites ? "border-lime bg-lime-dim text-lime" : "border-line bg-raised text-muted hover:text-ink")}>
            <Heart className="size-5" fill={onlyFavorites ? "currentColor" : "none"} aria-hidden />
          </button>
        </div>
      </div>

      {groups.length === 0 && (
        <div className="mt-8">
          {exercises.length === 0
            ? <EmptyState icon={Dumbbell} title="The library is empty">An admin can add exercises.</EmptyState>
            : <EmptyState icon={SearchX} title={onlyFavorites && !favorites.length ? "No favorites yet" : "No exercises found"} action={<Button variant="secondary" onClick={clear}>Clear filters</Button>}>
                {onlyFavorites && !favorites.length ? "Tap the heart on an exercise to save it here." : "Try another word or fewer filters."}
              </EmptyState>}
        </div>
      )}

      {groups.map(({ group, items }) => (
        <section key={group} className="mt-8" aria-labelledby={`group-${group}`}>
          <h2 id={`group-${group}`} className="mb-3 text-lg font-semibold">
            {MUSCLE_LABELS[group]} <span className="text-sm font-normal text-muted">{plural(items.length, "exercise")}</span>
          </h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {items.map((e) => (
              <li key={e.id} className="relative overflow-hidden rounded-card border border-line bg-surface transition-colors hover:border-line-strong">
                <Link href={`/exercises/${e.slug}`} className="block rounded-card">
                  <ExerciseImage src={e.thumbnail} alt="" className="w-full" />
                  <span className="block p-3">
                    <span className="block leading-snug font-semibold">{e.name}</span>
                    <span className="mt-1 block text-sm text-muted">{e.equipment}</span>
                    <span className="block text-sm text-muted">{DIFFICULTY_LABELS[e.difficulty]}</span>
                  </span>
                </Link>
                <FavoriteButton exerciseId={e.id} name={e.name} favorite={favoriteIds.has(e.id)} className="absolute top-1.5 right-1.5 bg-bg/80 text-ink" />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
