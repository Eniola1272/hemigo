import { Sparkles } from "lucide-react";
import { CopywritingForm } from "@/components/dashboard/copywriting-form";
import { CopywritingRequestsList, PastCopywritingRequest, DeliverablesData } from "@/components/dashboard/copywriting-requests-list";
import { requireVendor } from "@/lib/auth/session";
import { db } from "@/lib/db";

export default async function CopywritingPage({
  searchParams,
}: {
  searchParams: Promise<{ windowId?: string }>;
}) {
  const { vendor } = await requireVendor();
  const { windowId } = await searchParams;

  const [rawRequests, window] = await Promise.all([
    db.copywritingRequest.findMany({
      where: { vendorId: vendor.id },
      include: {
        window: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    windowId
      ? db.sellingWindow.findFirst({
          where: { id: windowId, vendorId: vendor.id },
          select: { name: true },
        })
      : null,
  ]);

  const requests: PastCopywritingRequest[] = rawRequests.map((r) => ({
    id: r.id,
    audience: r.audience,
    tone: r.tone,
    notes: r.notes,
    status: r.status,
    isFree: r.isFree,
    createdAt: r.createdAt.toISOString(),
    windowName: r.window?.name ?? null,
    deliverables: r.deliverables as DeliverablesData | null,
  }));

  const firstFree = requests.length === 0;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <span className="grid size-12 place-items-center rounded-xl bg-indigo-100 text-indigo-700">
          <Sparkles size={24} />
        </span>
        <p className="eyebrow mt-5 text-indigo-700">Hemigo Services</p>
        <h1 className="mt-2 text-4xl font-extrabold tracking-tight text-slate-950">
          Make this launch irresistible.
        </h1>
        <p className="mt-3 text-slate-600">
          A professional copywriter analyzes your business, audience, and launch context, then crafts high-converting copy for your storefront, WhatsApp broadcasts, and social captions.
        </p>
        {window && (
          <p className="mt-3 inline-block rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700">
            Window: {window.name}
          </p>
        )}
      </div>

      <CopywritingForm windowId={windowId} firstFree={firstFree} />

      <CopywritingRequestsList requests={requests} />
    </div>
  );
}

