"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, Pencil, Plus, Search, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatNaira } from "@/lib/utils";
import { effectiveWindowStatus } from "@/lib/commerce";
import type { SellingMode, WindowStatus } from "@prisma/client";

export type WindowWithStats = {
  id: string;
  name: string;
  mode: SellingMode;
  status: WindowStatus;
  opensAt: string | Date | null;
  closesAt: string | Date | null;
  fulfillmentAt: string | Date | null;
  orders: { totalKobo: number }[];
  _count: { orders: number };
};

const filterTabs = [
  { value: "all", label: "All", status: null },
  { value: "live", label: "Live", status: "LIVE" },
  { value: "upcoming", label: "Upcoming", status: "UPCOMING" },
  { value: "closed", label: "Closed", status: "CLOSED" },
  { value: "drafts", label: "Drafts", status: "DRAFT" },
] as const;

export function WindowList({
  initialWindows,
  initialFilterValue = "all",
}: {
  initialWindows: WindowWithStats[];
  initialFilterValue?: string;
}) {
  const [activeTab, setActiveTab] = useState<string>(initialFilterValue);
  const [search, setSearch] = useState("");

  const parsedWindows = useMemo(() => {
    return initialWindows.map((w) => ({
      ...w,
      opensAt: w.opensAt ? new Date(w.opensAt) : null,
      closesAt: w.closesAt ? new Date(w.closesAt) : null,
      fulfillmentAt: w.fulfillmentAt ? new Date(w.fulfillmentAt) : null,
    }));
  }, [initialWindows]);

  const filteredWindows = useMemo(() => {
    const now = new Date();
    const currentTabObj = filterTabs.find((t) => t.value === activeTab) ?? filterTabs[0];

    return parsedWindows.filter((item) => {
      const effective = effectiveWindowStatus(item, now);

      if (currentTabObj.status && effective !== currentTabObj.status) {
        return false;
      }

      if (!search.trim()) return true;
      const query = search.toLowerCase();
      return (
        item.name.toLowerCase().includes(query) ||
        item.mode.toLowerCase().includes(query)
      );
    });
  }, [parsedWindows, activeTab, search]);

  if (initialWindows.length === 0) {
    return (
      <div className="card p-12 text-center">
        <h2 className="text-xl font-bold">Your first selling window starts here.</h2>
        <p className="mt-2 text-slate-500">
          Create a selling window or shop to start accepting pre-orders.
        </p>
        <Button href="/dashboard/windows/new" className="mt-5">
          <Plus size={16} />
          Create selling window
        </Button>
      </div>
    );
  }

  const now = new Date();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="card flex flex-1 items-center gap-3 p-3">
          <Search size={18} className="ml-1 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
            placeholder="Search selling windows by name..."
            aria-label="Search selling windows"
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
      </div>

      <nav
        aria-label="Filter selling windows"
        className="hide-scrollbar flex gap-2 overflow-x-auto border-b border-slate-200"
      >
        {filterTabs.map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setActiveTab(tab.value)}
            className={`focus-ring shrink-0 border-b-2 px-3 py-3 text-sm font-semibold transition ${
              activeTab === tab.value
                ? "border-indigo-700 text-indigo-700"
                : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>
          Showing {filteredWindows.length} of {initialWindows.length} window
          {initialWindows.length === 1 ? "" : "s"}
        </span>
      </div>

      {filteredWindows.length === 0 ? (
        <div className="card p-12 text-center">
          <h2 className="text-xl font-bold">No selling windows found</h2>
          <p className="mt-2 text-slate-500">
            {search
              ? `No windows match "${search}". Try another keyword or switch tabs.`
              : "No windows match the selected status filter."}
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Button
              tone="secondary"
              onClick={() => {
                setSearch("");
                setActiveTab("all");
              }}
            >
              Reset filters
            </Button>
            <Button href="/dashboard/windows/new">
              <Plus size={16} />
              Create new window
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredWindows.map((item) => {
            const effective = effectiveWindowStatus(item, now);
            const revenue = item.orders.reduce((sum, o) => sum + o.totalKobo, 0);
            const timing =
              effective === "DRAFT"
                ? "Not published"
                : effective === "CLOSED"
                ? "Closed"
                : item.mode === "SHOP"
                ? "Always open"
                : effective === "LIVE" && item.closesAt
                ? `Closes ${item.closesAt.toLocaleString()}`
                : effective === "UPCOMING" && item.opensAt
                ? `Opens ${item.opensAt.toLocaleString()}`
                : item.closesAt
                ? `Closed ${item.closesAt.toLocaleDateString()}`
                : "Not scheduled";

            return (
              <article
                key={item.id}
                className="card group overflow-hidden transition hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(15,23,42,.07)]"
              >
                <div
                  className={`h-1.5 ${
                    effective === "LIVE"
                      ? "bg-emerald-500"
                      : effective === "UPCOMING"
                      ? "bg-indigo-600"
                      : "bg-slate-200"
                  }`}
                />
                <div className="p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex gap-2">
                      <Badge
                        tone={
                          effective === "LIVE"
                            ? "success"
                            : effective === "UPCOMING"
                            ? "indigo"
                            : "neutral"
                        }
                      >
                        {effective}
                      </Badge>
                      <Badge tone="neutral">{item.mode}</Badge>
                    </div>
                    <Link
                      href={`/dashboard/windows/${item.id}`}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 transition"
                      aria-label="Edit window"
                      title="Edit window"
                    >
                      <Pencil size={16} />
                    </Link>
                  </div>
                  <Link
                    href={`/dashboard/windows/${item.id}`}
                    className="block group-hover:text-indigo-600 transition"
                  >
                    <h2 className="mt-5 text-xl font-bold tracking-tight">{item.name}</h2>
                  </Link>
                  <p className="mt-2 flex items-center gap-2 text-sm text-slate-500">
                    <CalendarDays size={15} />
                    {timing}
                  </p>
                  <div className="mt-7 grid grid-cols-2 gap-3 rounded-[10px] bg-slate-50 p-4">
                    <div>
                      <span className="text-xs text-slate-500">Orders</span>
                      <strong className="mt-1 block">{item._count.orders}</strong>
                    </div>
                    <div>
                      <span className="text-xs text-slate-500">Revenue</span>
                      <strong className="mt-1 block">{formatNaira(revenue)}</strong>
                    </div>
                  </div>
                  <div className="mt-4 flex gap-2">
                    <Button
                      href={`/dashboard/windows/${item.id}`}
                      tone="secondary"
                      size="sm"
                      className="flex-1"
                    >
                      <Pencil size={14} />
                      Edit
                    </Button>
                    <Button
                      href={`/dashboard/windows/${item.id}/fulfillment`}
                      tone="ghost"
                      size="sm"
                      className="flex-1"
                    >
                      Fulfillment
                      <ArrowRight size={14} />
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
