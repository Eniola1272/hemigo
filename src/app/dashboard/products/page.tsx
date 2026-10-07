import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { requireVendor } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { ProductList } from "@/components/dashboard/product-list";

export default async function ProductsPage() {
  const { vendor } = await requireVendor();
  const products = await db.product.findMany({
    where: { vendorId: vendor.id },
    include: { _count: { select: { windowItems: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-[-.04em]">Products</h1>
          <p className="mt-2 text-slate-500">Your reusable catalogue for every selling window.</p>
        </div>
        <Button href="/dashboard/products/new">
          <Plus size={18} />
          Add product
        </Button>
      </div>

      <ProductList initialProducts={products} />
    </div>
  );
}
