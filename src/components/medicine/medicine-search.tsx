"use client";

import { useState } from "react";
import { Search, Pill, Loader2 } from "lucide-react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { GlassCard } from "@/components/shared/glass-card";
import { PageTransition } from "@/components/shared/motion";
import type { FdaDrugResult } from "@/lib/fda/openfda-client";

export function MedicineSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<FdaDrugResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setSearched(true);
    try {
      const res = await fetch(`/api/v1/fda/search?q=${encodeURIComponent(query)}`);
      const data = await res.json();
      setResults(data.results ?? []);
    } finally {
      setLoading(false);
    }
  }

  return (
    <PageTransition className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-bold">
          <Pill className="size-6 text-primary" />
          Medicine Information
        </h2>
        <p className="text-sm text-muted-foreground">
          OpenFDA label data — educational only. Consult your pharmacist or doctor.
        </p>
      </div>

      <form onSubmit={search} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search drug name..."
            className="pl-10"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-primary px-6 py-2 text-sm font-medium text-primary-foreground"
        >
          {loading ? <Loader2 className="size-4 animate-spin" /> : "Search"}
        </button>
      </form>

      <div className="grid gap-4 sm:grid-cols-2">
        {results.map((drug) => (
          <Link key={drug.id} href={`/medicine/${encodeURIComponent(drug.id)}`}>
            <GlassCard className="p-5 transition-all hover:shadow-lg hover:shadow-primary/5" glow>
              <h3 className="font-semibold">{drug.brandName}</h3>
              <p className="text-sm text-muted-foreground">{drug.genericName}</p>
              <p className="mt-2 text-xs text-muted-foreground">{drug.manufacturer}</p>
            </GlassCard>
          </Link>
        ))}
      </div>

      {searched && results.length === 0 && !loading && (
        <GlassCard className="p-8 text-center text-muted-foreground">
          No results found. Try a different search term.
        </GlassCard>
      )}
    </PageTransition>
  );
}
