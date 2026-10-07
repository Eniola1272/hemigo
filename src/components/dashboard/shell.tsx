"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, ChevronDown, CircleHelp, CreditCard, LayoutGrid, Menu, MessageCircle, Package2, PanelLeftClose, ReceiptText, Settings, Store, Ticket, Users, WalletCards, X } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { cn, initials } from "@/lib/utils";

const navItems = [["Overview","/dashboard"],["Windows","/dashboard/windows"],["Products","/dashboard/products"],["Events","/dashboard/events"],["Orders","/dashboard/orders"],["Customers","/dashboard/customers"],["Messages","/messages"],["Payouts","/dashboard/payouts"],["Billing","/dashboard/billing"]] as const;
const icons = [LayoutGrid, BarChart3, Package2, Ticket, ReceiptText, Users, MessageCircle, WalletCards, CreditCard];

export function DashboardShell({ children, workspace, userName, category, openOrders, unreadMessages, subscriptionPastDue }: { children: React.ReactNode; workspace: string; userName: string; category: string; openOrders: number; unreadMessages: number; subscriptionPastDue?: boolean }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const pageName = navItems.find(([,href]) => href === pathname)?.[0] ?? (pathname.includes("fulfillment") ? "Fulfillment" : pathname.includes("/new") ? "New selling window" : "Hemigo");
  return (
    <div className="min-h-screen bg-slate-50">
      <aside className={cn("fixed inset-y-0 left-0 z-50 flex w-[252px] flex-col border-r border-slate-200 bg-white transition-transform lg:translate-x-0", open ? "translate-x-0" : "-translate-x-full")}>
        <div className="flex h-18 items-center justify-between px-5"><Logo/><button onClick={()=>setOpen(false)} className="rounded-lg p-2 text-slate-500 lg:hidden" aria-label="Close navigation"><X size={20}/></button></div>
        <button className="mx-3 mt-3 flex items-center gap-3 rounded-[10px] border border-slate-200 p-3 text-left transition hover:bg-slate-50"><span className="grid size-9 place-items-center rounded-lg bg-amber-100 text-sm font-bold text-amber-800">{initials(workspace)}</span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{workspace}</span><span className="block truncate text-xs text-slate-500">{category}</span></span><ChevronDown size={15} className="text-slate-400"/></button>
        <nav className="mt-6 flex-1 space-y-1 px-3" aria-label="Dashboard navigation">{navItems.map(([label,href],index)=>{const Icon=icons[index]; const active=pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`)); const count=label==="Orders"?openOrders:label==="Messages"?unreadMessages:0;return <Link key={href} href={href} onClick={()=>setOpen(false)} className={cn("focus-ring flex items-center gap-3 rounded-[9px] px-3 py-2.5 text-sm font-semibold transition",active ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-950")}><Icon size={18}/>{label}{count>0&&<span className="ml-auto rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-800">{count}</span>}</Link>})}</nav>
        <div className="border-t border-slate-100 p-3"><Link href="/dashboard/settings" className="flex items-center gap-3 rounded-[9px] px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"><Settings size={18}/>Settings</Link><a href="mailto:help@hemigo.com.ng" className="flex items-center gap-3 rounded-[9px] px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"><CircleHelp size={18}/>Help</a><button onClick={async()=>{await fetch("/api/auth/logout",{method:"POST"});window.location.href="/login"}} className="mt-2 flex w-full items-center gap-3 rounded-[10px] bg-slate-50 p-3 text-left"><span className="grid size-8 place-items-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">{initials(userName)}</span><span className="flex-1"><span className="block text-xs font-bold">{userName}</span><span className="block text-[11px] text-slate-500">Log out</span></span><PanelLeftClose size={16} className="text-slate-400"/></button></div>
      </aside>
      {open && <button className="fixed inset-0 z-40 bg-slate-950/30 lg:hidden" onClick={()=>setOpen(false)} aria-label="Close navigation overlay"/>}
      <div className="lg:pl-[252px]">
        {subscriptionPastDue && (
          <div className="bg-amber-600 px-4 py-2 text-center text-xs font-semibold text-white">
            ⚠️ Your subscription or trial has expired.{" "}
            <Link href="/dashboard/billing" className="underline font-bold hover:text-amber-100">
              Activate Hemigo Vendor in Billing
            </Link>{" "}
            to publish new selling windows.
          </div>
        )}
        <header className="sticky top-0 z-30 flex h-18 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur-lg sm:px-7 lg:px-10"><div className="flex items-center gap-3"><button onClick={()=>setOpen(true)} className="rounded-lg p-2 text-slate-600 lg:hidden" aria-label="Open navigation"><Menu size={21}/></button><p className="text-sm font-bold text-slate-800">{pageName}</p></div><div className="flex items-center gap-2"><Link href="/dashboard/windows" className="focus-ring hidden items-center gap-2 rounded-[9px] px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 sm:flex"><Store size={17}/>View store</Link><span className="relative grid size-9 place-items-center rounded-full bg-indigo-100 text-xs font-extrabold text-indigo-700">{initials(userName)}<span className="absolute bottom-0 right-0 size-2.5 rounded-full border-2 border-white bg-emerald-500"/></span></div></header>
        <main className="mx-auto max-w-[1440px] p-4 sm:p-7 lg:p-10">{children}</main>
      </div>
    </div>
  );
}
