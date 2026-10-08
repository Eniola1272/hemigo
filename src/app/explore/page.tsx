import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CalendarDays, MapPin, Store } from "lucide-react";
import { Navbar } from "@/components/marketing/navbar";
import { MarketingFooter } from "@/components/marketing/footer";
import { Badge } from "@/components/ui/badge";
import { Countdown } from "@/components/countdown";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { effectiveWindowStatus, publicLocation } from "@/lib/commerce";
import { siteConfig } from "@/lib/seo";


const categories=["Everything","Food & catering","Fashion & thrift","Farm produce","Beauty & cosmetics","Events","Digital","Other"];

export const metadata: Metadata = {
  title: "Explore shops, launches and events",
  description: "Discover live Hemigo launches, independent online shops, event tickets, food preorders, digital products and services.",
  alternates: { canonical: "/explore" },
  openGraph: {
    title: "Explore what is happening on Hemigo",
    description: "Discover products, launches, shops and events from independent businesses.",
    url: "/explore",
    type: "website",
    locale: "en_NG",
    siteName: "Hemigo",
    images: [{ url: siteConfig.logo, width: 2172, height: 724, alt: "Explore Hemigo" }],
  },
  twitter: { card: "summary_large_image", title: "Explore Hemigo", description: "Discover products, launches, shops and events from independent businesses.", images: [siteConfig.logo] },
};

export default async function ExplorePage({searchParams}:{searchParams:Promise<{category?:string}>}){
  const {category="Everything"}=await searchParams;
  const user=await getCurrentUser();
  const hasVendor=user?Boolean(await db.vendorMember.findFirst({where:{userId:user.id},select:{id:true}})):false;
  const now=new Date();
  const windows=await db.sellingWindow.findMany({where:{status:{not:"DRAFT"},vendor:category!=="Everything"?{category}:undefined,OR:[{mode:"SHOP",status:"LIVE"},{mode:"LAUNCH",closesAt:{gt:now}}]},include:{vendor:true,windowProducts:{where:{product:{active:true}},include:{product:true},take:3}},orderBy:[{mode:"asc"},{closesAt:"asc"}],take:48});
  return (
    <main className="min-h-screen bg-slate-50">
      <Navbar user={user ? { name: user.name || user.email, avatarUrl: user.avatarUrl || user.googleAvatarUrl, hasVendor } : null} />
      <section className="border-b bg-white">
        <div className="container-shell py-14">
          <p className="eyebrow text-indigo-700">Discover</p>
          <h1 className="mt-3 text-4xl font-bold tracking-[-.05em] sm:text-5xl">
            What&apos;s happening on Hemigo?
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-slate-500">
            Live launches, always-open shops, events, digital goods and services from independent businesses.
          </p>
          <div className="hide-scrollbar mt-8 flex gap-2 overflow-x-auto">
            {categories.map((item) => (
              <Link
                key={item}
                href={item === "Everything" ? "/explore" : `/explore?category=${encodeURIComponent(item)}`}
                className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
                  category === item
                    ? "bg-indigo-700 text-white"
                    : "border border-slate-200 bg-white text-slate-600"
                }`}
              >
                {item}
              </Link>
            ))}
          </div>
        </div>
      </section>
      <section className="container-shell py-10">
        {windows.length ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {windows.map((window) => {
              const effective = effectiveWindowStatus(window, now);
              const image =
                window.windowProducts[0]?.product.imageUrl ||
                "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1200&q=80";
              const location = publicLocation({
                visibility: window.vendor.locationVisibility,
                location: window.vendor.location,
                publicLocation: window.vendor.publicLocation,
              });

              const isUpcoming = effective === "UPCOMING" && Boolean(window.opensAt);
              const isLiveLaunch = effective === "LIVE" && window.mode === "LAUNCH" && Boolean(window.closesAt);

              return (
                <Link
                  href={
                    window.mode === "SHOP"
                      ? `/${window.vendor.slug}`
                      : `/${window.vendor.slug}/${window.slug}`
                  }
                  key={window.id}
                  className="card group overflow-hidden transition hover:-translate-y-1 hover:shadow-xl"
                >
                  <div className="relative aspect-[16/10]">
                    <Image
                      src={image}
                      alt={`${window.name} by ${window.vendor.name}`}
                      fill
                      sizes="(max-width:768px) 100vw, 33vw"
                      className="object-cover transition duration-500 group-hover:scale-105"
                    />
                    <Badge
                      tone={
                        window.mode === "SHOP"
                          ? "indigo"
                          : isUpcoming
                          ? "indigo"
                          : "success"
                      }
                      className="absolute left-4 top-4 bg-white/95"
                    >
                      {window.mode === "SHOP"
                        ? "SHOP"
                        : isUpcoming
                        ? "UPCOMING DROP"
                        : "LIVE DROP"}
                    </Badge>
                  </div>
                  <div className="p-5">
                    <p className="eyebrow text-indigo-700">{window.vendor.name}</p>
                    <h2 className="mt-2 text-2xl font-bold">{window.name}</h2>
                    <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500">
                      {window.headline || window.description}
                    </p>
                    <div className="mt-5 flex flex-wrap gap-2 text-xs text-slate-500">
                      {location && (
                        <span className="flex items-center gap-1">
                          <MapPin size={13} />
                          {location}
                        </span>
                      )}
                      {window.fulfillmentAt && (
                        <span className="flex items-center gap-1">
                          <CalendarDays size={13} />
                          {window.fulfillmentAt.toLocaleDateString("en-NG")}
                        </span>
                      )}
                    </div>

                    {isUpcoming && window.opensAt ? (
                      <div className="mt-5 border-t pt-4">
                        <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                          Drops in
                        </p>
                        <Countdown target={window.opensAt.toISOString()} />
                      </div>
                    ) : isLiveLaunch && window.closesAt ? (
                      <div className="mt-5 border-t pt-4">
                        <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Orders close in
                        </p>
                        <Countdown target={window.closesAt.toISOString()} />
                      </div>
                    ) : (
                      <div className="mt-5 flex items-center gap-2 border-t pt-4 text-sm font-bold text-indigo-700">
                        <Store size={16} />
                        Always open
                      </div>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="card p-14 text-center">
            <Store className="mx-auto text-indigo-300" size={40} />
            <h2 className="mt-4 text-2xl font-bold">Nothing live in this category yet.</h2>
            <p className="mt-2 text-slate-500">Try Everything or check back soon.</p>
          </div>
        )}
      </section>
      <MarketingFooter />
    </main>
  );
}
