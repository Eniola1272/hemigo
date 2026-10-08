"use client";

import { useState } from "react";
import {
  Download,
  Mail,
  MessageCircle,
  Phone,
  Search,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatNaira, initials } from "@/lib/utils";

export type CustomerSummary = {
  name: string;
  phone: string;
  email: string | null;
  ordersCount: number;
  totalSpentKobo: number;
  lastOrderAt: string;
};

function sanitizeCsv(val: string): string {
  let cleaned = val.replace(/"/g, '""');
  if (/^[=\+\-@]/.test(cleaned)) {
    cleaned = `'${cleaned}`;
  }
  return `"${cleaned}"`;
}

export function CustomerDirectory({
  customers,
  vendorName,
}: {
  customers: CustomerSummary[];
  vendorName: string;
}) {
  const [query, setQuery] = useState("");

  const filtered = customers.filter((c) => {
    const q = query.toLowerCase().trim();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      (c.email && c.email.toLowerCase().includes(q))
    );
  });

  const returning = customers.filter((c) => c.ordersCount > 1).length;
  const averageSpent = customers.length
    ? Math.round(
        customers.reduce((sum, c) => sum + c.totalSpentKobo, 0) / customers.length
      )
    : 0;

  const exportCsv = () => {
    const headers = [
      "Customer Name",
      "Phone",
      "Email",
      "Orders Count",
      "Total Spent (NGN)",
      "Last Order Date",
    ];

    const rows = filtered.map((c) => [
      sanitizeCsv(c.name),
      sanitizeCsv(c.phone),
      sanitizeCsv(c.email || ""),
      c.ordersCount,
      (c.totalSpentKobo / 100).toFixed(2),
      sanitizeCsv(new Date(c.lastOrderAt).toLocaleDateString("en-NG")),
    ]);

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `customers-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getCleanPhone = (phone: string) => {
    let digits = phone.replace(/\D/g, "");
    if (digits.startsWith("0")) {
      digits = "234" + digits.slice(1);
    }
    return digits;
  };

  return (
    <div className="space-y-7">
      {/* Metrics */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-indigo-700">
              <Users size={20} />
            </span>
          </div>
          <p className="mt-4 text-2xl font-extrabold text-slate-900">{customers.length}</p>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Customers</p>
        </div>

        <div className="card p-5">
          <p className="text-2xl font-extrabold text-slate-900">
            {customers.length ? Math.round((returning / customers.length) * 100) : 0}%
          </p>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Returning Customers ({returning})
          </p>
        </div>

        <div className="card p-5">
          <p className="text-2xl font-extrabold text-slate-900">{formatNaira(averageSpent)}</p>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Average Customer Spend
          </p>
        </div>
      </div>

      {/* Directory Section */}
      <section className="card overflow-hidden">
        {/* Search & Export Toolbar */}
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by customer name, phone, or email…"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 pl-9 pr-4 text-sm text-slate-900 outline-none transition focus:border-indigo-600 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          {customers.length > 0 && (
            <Button tone="secondary" onClick={exportCsv} className="shrink-0">
              <Download size={16} />
              Export CSV ({filtered.length})
            </Button>
          )}
        </div>

        {/* Customer List */}
        {filtered.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {filtered.map((customer) => {
              const cleanPhone = getCleanPhone(customer.phone);
              const waText = encodeURIComponent(
                `Hello ${customer.name}, this is ${vendorName} reaching out from Hemigo regarding your orders!`
              );

              return (
                <div
                  key={customer.phone}
                  className="flex flex-col justify-between gap-4 p-4 transition hover:bg-slate-50/80 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-3.5">
                    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-indigo-100 text-xs font-extrabold text-indigo-700">
                      {initials(customer.name)}
                    </span>
                    <div>
                      <p className="font-bold text-slate-900">{customer.name}</p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span>{customer.phone}</span>
                        {customer.email && (
                          <>
                            <span className="text-slate-300">•</span>
                            <span>{customer.email}</span>
                          </>
                        )}
                        <span className="text-slate-300">•</span>
                        <span>
                          Last ordered {new Date(customer.lastOrderAt).toLocaleDateString("en-NG")}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <div className="text-left sm:text-right">
                      <p className="text-sm font-bold text-slate-900">
                        {customer.ordersCount} {customer.ordersCount === 1 ? "order" : "orders"}
                      </p>
                      <p className="text-xs font-semibold text-emerald-700">
                        {formatNaira(customer.totalSpentKobo)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      {cleanPhone && (
                        <>
                          <a
                            href={`https://wa.me/${cleanPhone}?text=${waText}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`WhatsApp ${customer.name}`}
                            title="Chat on WhatsApp"
                            className="focus-ring grid size-8 place-items-center rounded-lg text-emerald-600 transition hover:bg-emerald-50"
                          >
                            <MessageCircle size={16} />
                          </a>
                          <a
                            href={`tel:${customer.phone}`}
                            aria-label={`Call ${customer.name}`}
                            title="Call customer"
                            className="focus-ring grid size-8 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                          >
                            <Phone size={15} />
                          </a>
                        </>
                      )}
                      {customer.email && (
                        <a
                          href={`mailto:${customer.email}?subject=${encodeURIComponent(
                            `Order inquiry from ${vendorName}`
                          )}`}
                          aria-label={`Email ${customer.name}`}
                          title="Send email"
                          className="focus-ring grid size-8 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                        >
                          <Mail size={15} />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-12 text-center text-slate-500">
            {customers.length === 0 ? (
              <p>Customers will appear here automatically after their first paid order.</p>
            ) : (
              <p>No customers match &ldquo;{query}&rdquo;.</p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
