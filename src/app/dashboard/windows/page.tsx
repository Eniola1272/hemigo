import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { requireVendor } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { WindowList } from "@/components/dashboard/window-list";

export default async function WindowsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[] }>;
}) {
  const { status } = await searchParams;
  const initialFilterValue = typeof status === "string" ? status : "all";
  const { vendor } = await requireVendor();
  const windows = await db.sellingWindow.findMany({
    where: { vendorId: vendor.id },
    include: {
      orders: { where: { status: "PAID" }, select: { totalKobo: true } },
      _count: { select: { orders: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-[-.04em]">Selling windows</h1>
          <p className="mt-2 text-slate-500">Open, close, and track every batch from one place.</p>
        </div>
        <Button href="/dashboard/windows/new">
          <Plus size={18} />
          Create window
        </Button>
      </div>

      <WindowList initialWindows={windows} initialFilterValue={initialFilterValue} />
    </div>
  );
}

