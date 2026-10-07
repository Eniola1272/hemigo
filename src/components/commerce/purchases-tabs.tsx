"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  CreditCard,
  ExternalLink,
  FileText,
  MapPin,
  MessageCircle,
  PackageCheck,
  QrCode,
  Receipt,
  ReceiptText,
  ShoppingBag,
  Ticket,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatNaira } from "@/lib/utils";

export type PurchaseOrder = {
  id: string;
  orderNumber: string;
  publicToken: string;
  totalKobo: number;
  status: string;
  fulfillmentStatus: string;
  fulfillmentType: string;
  createdAt: string;
  itemCount: number;
  vendor: {
    name: string;
    slug: string;
  };
  window: {
    name: string;
    slug: string;
  };
  invoice?: {
    id: string;
    publicToken: string;
    status: string;
  } | null;
};

export type PurchaseTicket = {
  id: string;
  ticketNumber: string;
  publicToken: string;
  status: string;
  createdAt: string;
  productName: string;
  vendorName: string;
  event: {
    name: string;
    venue: string;
    startsAt: string;
  };
};

export type PurchaseInvoice = {
  id: string;
  invoiceNumber: string;
  publicToken: string;
  amountKobo: number;
  status: string;
  dueAt: string;
  paidAt?: string | null;
  vendor: {
    name: string;
    slug: string;
  };
  orderNumber: string;
};

export function PurchasesTabs({
  orders,
  tickets,
  invoices,
}: {
  orders: PurchaseOrder[];
  tickets: PurchaseTicket[];
  invoices: PurchaseInvoice[];
}) {
  const [tab, setTab] = useState<"orders" | "tickets" | "invoices">("orders");

  const unpaidInvoices = invoices.filter((i) => i.status === "UNPAID");
  const validTickets = tickets.filter((t) => t.status === "VALID");

  return (
    <div className="mt-8 space-y-6">
      {/* Overview Stat Counters */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <button
          onClick={() => setTab("orders")}
          className={`card flex items-center gap-4 p-5 text-left transition ${
            tab === "orders" ? "border-indigo-600 bg-indigo-50/40 ring-2 ring-indigo-500/20" : "hover:border-slate-300"
          }`}
        >
          <span className="grid size-12 place-items-center rounded-xl bg-indigo-100 text-indigo-700">
            <ShoppingBag size={22} />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Orders</p>
            <p className="text-2xl font-extrabold text-slate-900">{orders.length}</p>
          </div>
        </button>

        <button
          onClick={() => setTab("tickets")}
          className={`card flex items-center gap-4 p-5 text-left transition ${
            tab === "tickets" ? "border-indigo-600 bg-indigo-50/40 ring-2 ring-indigo-500/20" : "hover:border-slate-300"
          }`}
        >
          <span className="grid size-12 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
            <Ticket size={22} />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Event Passes</p>
            <div className="flex items-center gap-2">
              <p className="text-2xl font-extrabold text-slate-900">{tickets.length}</p>
              {validTickets.length > 0 && (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-700">
                  {validTickets.length} active
                </span>
              )}
            </div>
          </div>
        </button>

        <button
          onClick={() => setTab("invoices")}
          className={`card flex items-center gap-4 p-5 text-left transition ${
            tab === "invoices" ? "border-indigo-600 bg-indigo-50/40 ring-2 ring-indigo-500/20" : "hover:border-slate-300"
          }`}
        >
          <span className="grid size-12 place-items-center rounded-xl bg-amber-100 text-amber-700">
            <FileText size={22} />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Invoices</p>
            <div className="flex items-center gap-2">
              <p className="text-2xl font-extrabold text-slate-900">{invoices.length}</p>
              {unpaidInvoices.length > 0 && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                  {unpaidInvoices.length} due
                </span>
              )}
            </div>
          </div>
        </button>
      </div>

      {/* Navigation Pills */}
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setTab("orders")}
          className={`flex items-center gap-2 border-b-2 px-5 py-3 text-sm font-bold transition ${
            tab === "orders"
              ? "border-indigo-600 text-indigo-700"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          <ShoppingBag size={17} />
          Orders ({orders.length})
        </button>
        <button
          onClick={() => setTab("tickets")}
          className={`flex items-center gap-2 border-b-2 px-5 py-3 text-sm font-bold transition ${
            tab === "tickets"
              ? "border-indigo-600 text-indigo-700"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          <Ticket size={17} />
          Event Tickets ({tickets.length})
        </button>
        <button
          onClick={() => setTab("invoices")}
          className={`flex items-center gap-2 border-b-2 px-5 py-3 text-sm font-bold transition ${
            tab === "invoices"
              ? "border-indigo-600 text-indigo-700"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          <FileText size={17} />
          Invoices ({invoices.length})
        </button>
      </div>

      {/* TAB CONTENT: ORDERS */}
      {tab === "orders" && (
        <div className="space-y-4">
          {orders.length > 0 ? (
            orders.map((order) => (
              <div
                key={order.id}
                className="card flex flex-col justify-between gap-5 p-5 transition hover:border-slate-300 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-4">
                  <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-700">
                    <PackageCheck size={24} />
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-slate-900">{order.vendor.name}</p>
                      <span className="text-slate-300">•</span>
                      <p className="text-sm font-medium text-slate-600">{order.window.name}</p>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Order #{order.orderNumber} · {order.itemCount} items · Placed {new Date(order.createdAt).toLocaleDateString("en-NG")}
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <Badge tone={order.status === "PAID" ? "success" : "warning"}>
                        {order.status}
                      </Badge>
                      <Badge tone={order.fulfillmentStatus === "FULFILLED" ? "success" : "neutral"}>
                        {order.fulfillmentStatus === "FULFILLED" ? "Fulfilled" : "Pending fulfillment"}
                      </Badge>
                      <span className="text-xs text-slate-500 capitalize">{order.fulfillmentType}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-start gap-3 sm:items-end">
                  <p className="text-lg font-extrabold text-slate-950">{formatNaira(order.totalKobo)}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button href={`/order/${order.publicToken}`} tone="secondary">
                      View details
                    </Button>
                    {order.status === "PAID" && (
                      <Button href={`/receipt/${order.publicToken}`} tone="ghost">
                        <Receipt size={15} />
                        Receipt
                      </Button>
                    )}
                    <Button href={`/messages/new?order=${order.publicToken}`} tone="ghost">
                      <MessageCircle size={15} />
                      Message
                    </Button>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="card p-14 text-center">
              <ReceiptText className="mx-auto text-indigo-300" size={44} />
              <h2 className="mt-4 text-xl font-bold">No orders yet</h2>
              <p className="mt-2 text-slate-500">Orders placed on Hemigo will be organized right here.</p>
              <Link href="/explore" className="mt-5 inline-block font-semibold text-indigo-700 hover:underline">
                Explore drops & shops →
              </Link>
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: TICKETS */}
      {tab === "tickets" && (
        <div className="space-y-4">
          {tickets.length > 0 ? (
            tickets.map((ticket) => (
              <div
                key={ticket.id}
                className="card flex flex-col justify-between gap-5 p-5 transition hover:border-slate-300 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-4">
                  <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                    <QrCode size={24} />
                  </span>
                  <div>
                    <p className="font-bold text-slate-900">{ticket.event.name}</p>
                    <p className="mt-0.5 text-sm font-semibold text-indigo-600">{ticket.productName}</p>
                    <div className="mt-2 grid gap-1 text-xs text-slate-600">
                      <p className="flex items-center gap-1.5">
                        <CalendarDays size={14} className="text-slate-400" />
                        {new Date(ticket.event.startsAt).toLocaleString("en-NG", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </p>
                      <p className="flex items-center gap-1.5">
                        <MapPin size={14} className="text-slate-400" />
                        {ticket.event.venue}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-start gap-3 sm:items-end">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-slate-800">{ticket.ticketNumber}</span>
                    <Badge tone={ticket.status === "VALID" ? "success" : "neutral"}>
                      {ticket.status.replace("_", " ")}
                    </Badge>
                  </div>
                  <Button href={`/ticket/${ticket.publicToken}`} className="bg-indigo-700 text-white hover:bg-indigo-800">
                    <QrCode size={16} />
                    View & Scan Ticket
                  </Button>
                </div>
              </div>
            ))
          ) : (
            <div className="card p-14 text-center">
              <Ticket className="mx-auto text-emerald-300" size={44} />
              <h2 className="mt-4 text-xl font-bold">No event tickets yet</h2>
              <p className="mt-2 text-slate-500">Tickets for upcoming experiences and events will be stored here.</p>
              <Link href="/explore" className="mt-5 inline-block font-semibold text-indigo-700 hover:underline">
                Discover event tickets →
              </Link>
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: INVOICES */}
      {tab === "invoices" && (
        <div className="space-y-4">
          {invoices.length > 0 ? (
            invoices.map((inv) => (
              <div
                key={inv.id}
                className="card flex flex-col justify-between gap-5 p-5 transition hover:border-slate-300 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-4">
                  <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700">
                    <FileText size={24} />
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-slate-900">{inv.vendor.name}</p>
                      <span className="text-slate-300">•</span>
                      <p className="text-sm font-medium text-slate-600">#{inv.invoiceNumber}</p>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Order #{inv.orderNumber} · Due {new Date(inv.dueAt).toLocaleDateString("en-NG")}
                    </p>
                    <div className="mt-2">
                      <Badge tone={inv.status === "PAID" ? "success" : inv.status === "UNPAID" ? "warning" : "neutral"}>
                        {inv.status}
                      </Badge>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-start gap-3 sm:items-end">
                  <p className="text-lg font-extrabold text-slate-950">{formatNaira(inv.amountKobo)}</p>
                  <Button
                    href={`/invoice/${inv.publicToken}`}
                    className={inv.status === "UNPAID" ? "bg-amber-600 hover:bg-amber-700 text-white" : ""}
                    tone={inv.status === "UNPAID" ? "primary" : "secondary"}
                  >
                    {inv.status === "UNPAID" ? (
                      <>
                        <CreditCard size={15} />
                        Pay Invoice
                      </>
                    ) : (
                      <>
                        <ExternalLink size={15} />
                        View Invoice
                      </>
                    )}
                  </Button>
                </div>
              </div>
            ))
          ) : (
            <div className="card p-14 text-center">
              <FileText className="mx-auto text-amber-300" size={44} />
              <h2 className="mt-4 text-xl font-bold">No invoices found</h2>
              <p className="mt-2 text-slate-500">Invoices issued for custom orders or bulk purchases will appear here.</p>
              <Link href="/explore" className="mt-5 inline-block font-semibold text-indigo-700 hover:underline">
                Explore Hemigos →
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
