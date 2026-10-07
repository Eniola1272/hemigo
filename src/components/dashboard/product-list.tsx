"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Pencil, Plus, Search, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatNaira } from "@/lib/utils";

export type ProductWithStats = {
  id: string;
  name: string;
  description: string;
  imageUrl: string | null;
  active: boolean;
  type: string;
  defaultPrice: number;
  _count: {
    windowItems: number;
  };
};

export function ProductList({ initialProducts }: { initialProducts: ProductWithStats[] }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "ARCHIVED">("ALL");

  const filtered = useMemo(() => {
    return initialProducts.filter((product) => {
      if (statusFilter === "ACTIVE" && !product.active) return false;
      if (statusFilter === "ARCHIVED" && product.active) return false;

      if (!search.trim()) return true;
      const query = search.toLowerCase();
      return (
        product.name.toLowerCase().includes(query) ||
        product.description.toLowerCase().includes(query) ||
        product.type.toLowerCase().replace(/_/g, " ").includes(query)
      );
    });
  }, [initialProducts, search, statusFilter]);

  if (initialProducts.length === 0) {
    return (
      <div className="card p-12 text-center">
        <h2 className="text-xl font-bold">Nothing here yet.</h2>
        <p className="mt-2 text-slate-500">
          Add your first product and make your next selling window easier.
        </p>
        <Button href="/dashboard/products/new" className="mt-5">
          <Plus size={17} />
          Add product
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="card flex flex-1 items-center gap-3 p-3">
          <Search size={18} className="ml-1 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
            placeholder="Search products by title, description or type..."
            aria-label="Search products"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="rounded p-1 text-slate-400 hover:text-slate-600"
              aria-label="Clear search"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 self-start sm:self-auto">
          {(["ALL", "ACTIVE", "ARCHIVED"] as const).map((filter) => (
            <button
              key={filter}
              onClick={() => setStatusFilter(filter)}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                statusFilter === filter
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {filter === "ALL" ? "All" : filter === "ACTIVE" ? "Active" : "Archived"}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>
          Showing {filtered.length} of {initialProducts.length} product
          {initialProducts.length === 1 ? "" : "s"}
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="card p-12 text-center">
          <h2 className="text-xl font-bold">No matching products found</h2>
          <p className="mt-2 text-slate-500">
            {search
              ? `No products match "${search}". Try another search term or reset filters.`
              : "No products match the selected status filter."}
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Button
              tone="secondary"
              onClick={() => {
                setSearch("");
                setStatusFilter("ALL");
              }}
            >
              Reset filters
            </Button>
            <Button href="/dashboard/products/new">
              <Plus size={16} />
              Add new product
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((product) => (
            <Link
              key={product.id}
              href={`/dashboard/products/${product.id}`}
              className="card overflow-hidden transition hover:ring-2 hover:ring-indigo-200"
            >
              <div className="relative h-52 overflow-hidden bg-slate-100">
                <Image
                  src={
                    product.imageUrl ||
                    "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1000&q=80"
                  }
                  alt={product.name}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw"
                  className="object-cover transition duration-500 hover:scale-105"
                />
                <Badge
                  tone={product.active ? "success" : "neutral"}
                  className="absolute left-4 top-4 bg-white/95"
                >
                  {product.active ? "ACTIVE" : "ARCHIVED"}
                </Badge>
                <Badge tone="indigo" className="absolute bottom-4 left-4 bg-white/95">
                  {product.type.replace(/_/g, " ")}
                </Badge>
                <span className="absolute right-4 top-4 rounded-lg bg-white/95 p-2 shadow-sm">
                  <Pencil size={16} />
                </span>
              </div>
              <div className="p-5">
                <h2 className="text-lg font-bold">{product.name}</h2>
                <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500">
                  {product.description}
                </p>
                <div className="mt-5 flex items-end justify-between border-t border-slate-100 pt-4">
                  <strong className="text-xl">{formatNaira(product.defaultPrice)}</strong>
                  <span className="text-xs text-slate-500">
                    Used in {product._count.windowItems} window
                    {product._count.windowItems === 1 ? "" : "s"}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
