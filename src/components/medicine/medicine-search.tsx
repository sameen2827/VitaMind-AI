"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertCircle,
  Building2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FileText,
  FlaskConical,
  Loader2,
  Pill,
  Route,
  Search,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  X,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { GlassCard } from "@/components/shared/glass-card";
import { PageTransition } from "@/components/shared/motion";
import { MedicineDetailDrawer } from "@/components/medicine/medicine-detail-drawer";
import {
  INFORMATION_NOT_AVAILABLE,
  MEDICINE_CATEGORIES,
  type FdaDrugResult,
  type FdaSearchResponse,
  type MedicineCategory,
} from "@/lib/fda/openfda-client";

const POPULAR_MEDICINES = [
  "Paracetamol",
  "Ibuprofen",
  "Aspirin",
  "Metformin",
  "Amoxicillin",
  "Cetirizine",
  "Tylenol",
  "Panadol",
] as const;

const RECENT_SEARCHES_KEY = "vitamind:medicine-recent-searches";

type SearchPayload = FdaSearchResponse & {
  query: string;
  error?: string;
  code?: string;
};

export function MedicineSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<FdaDrugResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<MedicineCategory>("All");
  const [pagination, setPagination] = useState<FdaSearchResponse["pagination"]>({
    page: 1,
    pageSize: 8,
    total: 0,
    totalPages: 1,
    hasNextPage: false,
  });
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [inputFocused, setInputFocused] = useState(false);
  const [selectedDrug, setSelectedDrug] = useState<FdaDrugResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const lastExecutedRef = useRef("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const stored = JSON.parse(localStorage.getItem(RECENT_SEARCHES_KEY) ?? "[]");
        if (Array.isArray(stored)) {
          setRecentSearches(
            stored
              .filter((item): item is string => typeof item === "string")
              .slice(0, 6),
          );
        }
      } catch {
        localStorage.removeItem(RECENT_SEARCHES_KEY);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const saveRecentSearch = useCallback((term: string) => {
    setRecentSearches((current) => {
      const next = [
        term,
        ...current.filter((item) => item.toLocaleLowerCase("en") !== term.toLocaleLowerCase("en")),
      ].slice(0, 6);
      localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const runSearch = useCallback(async (
    term: string,
    requestedPage = 1,
    requestedCategory: MedicineCategory = category,
  ) => {
    const normalized = term.trim();
    if (normalized.length < 2) {
      setError("Enter at least two letters of a medicine name.");
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    lastExecutedRef.current = `${normalized}|${requestedPage}|${requestedCategory}`;
    setLoading(true);
    setSearched(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        q: normalized,
        page: String(requestedPage),
        pageSize: "8",
        category: requestedCategory,
      });
      const response = await fetch(`/api/v1/fda/search?${params.toString()}`, {
        signal: controller.signal,
      });
      const data = (await response.json()) as SearchPayload;
      if (!response.ok) {
        throw new Error(data.error || "Medicine search could not be completed.");
      }

      setResults(data.results);
      setPagination(data.pagination);
      saveRecentSearch(normalized);
    } catch (searchError) {
      if (searchError instanceof DOMException && searchError.name === "AbortError") return;
      setResults([]);
      setError(
        searchError instanceof Error
          ? searchError.message
          : "Medicine information is temporarily unavailable.",
      );
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, [category, saveRecentSearch]);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) return;
    const timer = window.setTimeout(() => {
      const key = `${term}|1|${category}`;
      if (lastExecutedRef.current !== key) void runSearch(term, 1, category);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [category, query, runSearch]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const suggestions = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("en");
    if (!normalized) return [];
    return [...new Set([
      ...POPULAR_MEDICINES,
      ...recentSearches,
      ...results.flatMap((drug) => [drug.medicineName, drug.genericName, drug.brandName]),
    ])]
      .filter(
        (item) =>
          item !== INFORMATION_NOT_AVAILABLE &&
          item.toLocaleLowerCase("en").includes(normalized) &&
          item.toLocaleLowerCase("en") !== normalized,
      )
      .slice(0, 6);
  }, [query, recentSearches, results]);

  function search(event: React.FormEvent) {
    event.preventDefault();
    void runSearch(query, 1, category);
  }

  function chooseSearch(term: string) {
    setQuery(term);
    setInputFocused(false);
    void runSearch(term, 1, category);
  }

  function clearSearch() {
    abortRef.current?.abort();
    lastExecutedRef.current = "";
    setQuery("");
    setResults([]);
    setError(null);
    setSearched(false);
    setLoading(false);
    setPagination({
      page: 1,
      pageSize: 8,
      total: 0,
      totalPages: 1,
      hasNextPage: false,
    });
  }

  function selectCategory(nextCategory: MedicineCategory) {
    setCategory(nextCategory);
    if (searched && query.trim().length >= 2) {
      void runSearch(query, 1, nextCategory);
    }
  }

  return (
    <PageTransition className="mx-auto max-w-7xl space-y-6">
      <GlassCard className="overflow-visible border-primary/20 bg-gradient-to-br from-primary/10 via-card/70 to-cyan-500/5 p-5 sm:p-8" glow>
        <div className="mx-auto max-w-3xl text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary/15 sm:size-14">
            <Pill className="size-6 text-primary sm:size-7" />
          </div>
          <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
            Understand your medicine
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Search official OpenFDA label information to learn a medicine&apos;s purpose,
            uses, warnings, ingredients, and route. This service does not recommend medicines.
          </p>
        </div>

        <form onSubmit={search} className="mx-auto mt-6 flex max-w-4xl flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 z-10 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onFocus={() => setInputFocused(true)}
              onBlur={() => window.setTimeout(() => setInputFocused(false), 150)}
              placeholder="Search paracetamol, ibuprofen, Tylenol..."
              className="h-11 bg-background/80 pl-10 pr-10 shadow-sm"
              aria-label="Medicine name"
              autoComplete="off"
            />
            {query && (
              <button
                type="button"
                onClick={clearSearch}
                aria-label="Clear medicine search"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            )}

            {inputFocused && suggestions.length > 0 && (
              <div className="absolute inset-x-0 top-12 z-30 overflow-hidden rounded-xl border border-border/70 bg-popover shadow-xl">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => chooseSearch(suggestion)}
                    className="flex w-full items-center gap-2 border-b border-border/50 px-4 py-2.5 text-left text-sm last:border-0 hover:bg-muted/60"
                  >
                    <Search className="size-3.5 text-muted-foreground" />
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
          </div>
          <Button type="submit" className="h-11 px-6" disabled={loading || query.trim().length < 2}>
            {loading ? <Loader2 className="animate-spin" /> : <Search />}
            {loading ? "Searching..." : "Search"}
          </Button>
        </form>

        <div className="mx-auto mt-5 flex max-w-4xl flex-wrap items-center justify-center gap-2">
          <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
            <Sparkles className="size-3.5" /> Popular:
          </span>
          {POPULAR_MEDICINES.slice(0, 6).map((medicine) => (
            <button
              key={medicine}
              type="button"
              onClick={() => chooseSearch(medicine)}
              className="rounded-full border border-border/70 bg-background/60 px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
            >
              {medicine}
            </button>
          ))}
        </div>

        {recentSearches.length > 0 && (
          <div className="mx-auto mt-4 flex max-w-4xl flex-wrap items-center justify-center gap-2">
            <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
              <Clock3 className="size-3.5" /> Recent:
            </span>
            {recentSearches.map((medicine) => (
              <button
                key={medicine}
                type="button"
                onClick={() => chooseSearch(medicine)}
                className="rounded-full bg-muted/60 px-3 py-1.5 text-xs hover:bg-muted"
              >
                {medicine}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem(RECENT_SEARCHES_KEY);
                setRecentSearches([]);
              }}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              Clear history
            </button>
          </div>
        )}
      </GlassCard>

      <GlassCard className="p-4">
        <div className="flex flex-wrap gap-2" aria-label="Medicine categories">
          {MEDICINE_CATEGORIES.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => selectCategory(item)}
              aria-pressed={category === item}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                category === item
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted/60 text-muted-foreground hover:text-foreground"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </GlassCard>

      <div aria-live="polite" aria-busy={loading}>
        {loading && <MedicineLoadingSkeleton />}

        {!loading && error && (
          <GlassCard className="border-destructive/25 bg-destructive/5 p-8 text-center">
            <AlertCircle className="mx-auto size-8 text-destructive" />
            <h3 className="mt-3 font-semibold">Medicine search unavailable</h3>
            <p className="mx-auto mt-2 max-w-lg text-sm text-muted-foreground">{error}</p>
            <Button type="button" variant="outline" className="mt-4" onClick={() => void runSearch(query, 1, category)}>
              Try again
            </Button>
          </GlassCard>
        )}

        {!loading && !error && results.length > 0 && (
          <>
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold">Relevant FDA label results</h3>
                <p className="text-xs text-muted-foreground">
                  {pagination.total} relevant {pagination.total === 1 ? "label" : "labels"} found
                </p>
              </div>
              <Badge variant="outline">{category}</Badge>
            </div>

            <div className="grid gap-5 xl:grid-cols-2">
              {results.map((drug) => (
                <MedicineResultCard key={drug.id} drug={drug} onOpen={() => setSelectedDrug(drug)} />
              ))}
            </div>

            {pagination.totalPages > 1 && (
              <nav className="mt-6 flex items-center justify-center gap-3" aria-label="Medicine result pages">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pagination.page <= 1}
                  onClick={() => void runSearch(query, pagination.page - 1, category)}
                >
                  <ChevronLeft /> Previous
                </Button>
                <span className="text-sm text-muted-foreground">
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!pagination.hasNextPage}
                  onClick={() => void runSearch(query, pagination.page + 1, category)}
                >
                  Next <ChevronRight />
                </Button>
              </nav>
            )}
          </>
        )}

        {!loading && !error && searched && results.length === 0 && (
          <GlassCard className="p-10 text-center">
            <Search className="mx-auto size-9 text-muted-foreground/60" />
            <h3 className="mt-3 font-semibold">No relevant medicine found</h3>
            <p className="mx-auto mt-2 max-w-lg text-sm text-muted-foreground">
              Check the spelling, try a generic or brand name, or select “All” categories.
              OpenFDA primarily contains medicines marketed in the United States.
            </p>
            <Button type="button" variant="outline" className="mt-4" onClick={clearSearch}>
              Clear search
            </Button>
          </GlassCard>
        )}
      </div>

      {!searched && !loading && (
        <div className="grid gap-4 sm:grid-cols-3">
          <SafetyCard icon={FileText} title="Official label data" text="Uses and safety details come from OpenFDA drug labels." />
          <SafetyCard icon={ShieldAlert} title="Do not self-medicate" text="Search results are educational and are not treatment recommendations." />
          <SafetyCard icon={Stethoscope} title="Consult a professional" text="Ask your doctor or pharmacist what is safe for your situation." />
        </div>
      )}

      <MedicineDetailDrawer drug={selectedDrug} onClose={() => setSelectedDrug(null)} />
    </PageTransition>
  );
}

function MedicineResultCard({
  drug,
  onOpen,
}: {
  drug: FdaDrugResult;
  onOpen: () => void;
}) {
  const uses =
    firstPreview(drug.indications.length ? drug.indications : drug.purpose) ??
    INFORMATION_NOT_AVAILABLE;
  const dosage = firstPreview(drug.dosage) ?? INFORMATION_NOT_AVAILABLE;
  const warnings =
    firstPreview([...drug.boxedWarnings, ...drug.warnings]) ??
    INFORMATION_NOT_AVAILABLE;

  return (
    <GlassCard className="flex h-full flex-col p-0 transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-xl hover:shadow-primary/5">
      <div className="flex-1 p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap gap-2">
              <Badge>{drug.category}</Badge>
              <Badge variant="outline">Educational use only</Badge>
            </div>
            <h3 className="truncate text-xl font-bold">{drug.medicineName}</h3>
            {drug.genericName !== INFORMATION_NOT_AVAILABLE && (
              <p className="mt-1 text-sm text-muted-foreground">
                Generic: {drug.genericName}
              </p>
            )}
          </div>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
            <Pill className="size-5 text-primary" />
          </span>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <MedicineFact icon={Building2} label="Manufacturer" value={drug.manufacturer} />
          <MedicineFact
            icon={FlaskConical}
            label="Active ingredient"
            value={drug.activeIngredients.join(", ") || INFORMATION_NOT_AVAILABLE}
          />
          <MedicineFact
            icon={Route}
            label="Route"
            value={drug.route.join(", ") || INFORMATION_NOT_AVAILABLE}
          />
          <MedicineFact icon={Stethoscope} label="Uses" value={uses} />
          <MedicineFact icon={FileText} label="FDA label instructions" value={dosage} />
          <MedicineFact icon={ShieldAlert} label="Warnings" value={warnings} />
        </div>
      </div>

      <div className="border-t border-primary/20 bg-primary/5 p-5 sm:p-6">
        <div className="flex items-center gap-2 text-primary">
          <Sparkles className="size-4" />
          <h4 className="text-sm font-semibold">Medicine purpose</h4>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {drug.purposeSummary}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
            Do not self-medicate · Consult your doctor
          </p>
          <Button type="button" variant="outline" size="sm" onClick={onOpen}>
            View full details
          </Button>
        </div>
      </div>
    </GlassCard>
  );
}

function MedicineFact({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Pill;
  label: string;
  value: string;
}) {
  return (
    <div className="flex min-w-0 gap-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-primary" />
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className="mt-1 line-clamp-3 text-xs leading-5">{value}</p>
      </div>
    </div>
  );
}

function MedicineLoadingSkeleton() {
  return (
    <div className="grid gap-5 xl:grid-cols-2" aria-label="Loading medicine results">
      {Array.from({ length: 4 }, (_, index) => (
        <GlassCard key={index} className="animate-pulse p-6">
          <div className="h-5 w-24 rounded bg-muted" />
          <div className="mt-4 h-7 w-2/3 rounded bg-muted" />
          <div className="mt-2 h-4 w-1/2 rounded bg-muted" />
          <div className="mt-6 grid grid-cols-2 gap-4">
            {Array.from({ length: 4 }, (_, item) => (
              <div key={item} className="h-14 rounded-xl bg-muted/70" />
            ))}
          </div>
          <div className="mt-6 h-24 rounded-xl bg-primary/5" />
        </GlassCard>
      ))}
    </div>
  );
}

function SafetyCard({
  icon: Icon,
  title,
  text,
}: {
  icon: typeof Pill;
  title: string;
  text: string;
}) {
  return (
    <GlassCard className="p-5 text-center">
      <Icon className="mx-auto size-5 text-primary" />
      <h3 className="mt-3 text-sm font-semibold">{title}</h3>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{text}</p>
    </GlassCard>
  );
}

function firstPreview(items: string[]): string | null {
  const item = items[0];
  if (!item) return null;
  return item.length > 180 ? `${item.slice(0, 177).trimEnd()}...` : item;
}
