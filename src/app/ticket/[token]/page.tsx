import Image from "next/image";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { CalendarDays, MapPin } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Badge } from "@/components/ui/badge";
import { TicketActions } from "@/components/commerce/ticket-actions";
import { db } from "@/lib/db";
import { getAppUrl } from "@/lib/url";

export default async function TicketPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const ticket = await db.ticket.findUnique({
    where: { publicToken: token },
    include: {
      orderItem: {
        include: {
          order: {
            include: {
              vendor: { select: { name: true } },
            },
          },
          windowProduct: {
            include: {
              product: {
                include: {
                  event: true,
                },
              },
            },
          },
        },
      },
    },
  });

  const event = ticket?.orderItem.windowProduct.product.event;
  if (!ticket || !event || ticket.orderItem.order.status !== "PAID") notFound();

  const url = `${getAppUrl()}/ticket/${ticket.publicToken}`;
  const qr = await QRCode.toDataURL(url, {
    width: 420,
    margin: 1,
    color: { dark: "#0f172a", light: "#ffffff" },
  });

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-8 text-white print:bg-white print:p-0 print:text-black">
      <div className="mx-auto max-w-md">
        <header className="print:hidden">
          <Logo light className="justify-center" />
        </header>

        <section className="mt-8 overflow-hidden rounded-[24px] bg-white text-slate-950 shadow-2xl print:mt-0 print:border print:shadow-none">
          <div className="bg-indigo-700 p-7 text-center text-white print:bg-indigo-900">
            <p className="eyebrow text-indigo-200">Hemigo ticket pass</p>
            <h1 className="mt-3 text-3xl font-bold">{event.name}</h1>
            <p className="mt-2 text-indigo-100">{ticket.orderItem.productName}</p>
          </div>

          <div className="p-7 text-center">
            <Image
              src={qr}
              alt="Ticket QR code"
              width={300}
              height={300}
              className="mx-auto size-[260px]"
              unoptimized
            />
            <p className="mt-4 font-mono text-xl font-bold tracking-wider">{ticket.ticketNumber}</p>
            <div className="mt-2 flex justify-center">
              <Badge tone={ticket.status === "VALID" ? "success" : "neutral"}>
                {ticket.status.replace("_", " ")}
              </Badge>
            </div>

            <div className="mt-6 grid gap-3 rounded-[14px] bg-slate-50 p-5 text-left text-sm print:bg-slate-100">
              <p className="flex items-center gap-2">
                <CalendarDays size={16} className="text-indigo-700 print:text-slate-800" />
                <span>{event.startsAt.toLocaleString("en-NG", { dateStyle: "full", timeStyle: "short" })}</span>
              </p>
              <p className="flex items-center gap-2">
                <MapPin size={16} className="text-indigo-700 print:text-slate-800" />
                <span>{event.venue}</span>
              </p>
              <div className="border-t border-slate-200 pt-2 text-xs text-slate-600">
                <p><strong>Guest:</strong> {ticket.orderItem.order.customerName}</p>
                <p className="mt-0.5"><strong>Vendor:</strong> {ticket.orderItem.order.vendor.name ?? event.name}</p>
              </div>
            </div>
          </div>
        </section>

        <TicketActions ticketNumber={ticket.ticketNumber} eventName={event.name} />

        <p className="mt-5 text-center text-xs text-slate-400 print:hidden">
          Present this QR code or ticket ID at the check-in desk. Each ticket admits one attendee.
        </p>
      </div>
    </main>
  );
}

