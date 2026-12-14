import { formatNaira } from "./utils";

export type InvoiceExport = {
  number: string;
  orderNumber: string;
  vendor: string;
  customer: string;
  issued: string;
  due: string;
  status: string;
  items: { productName: string; quantity: number; unitPriceKobo: number; lineTotalKobo: number }[];
  subtotal: number;
  delivery: number;
  total: number;
  paymentUrl: string | null;
  payableUntil: number;
  bank: { name: string; accountName: string; accountNumber: string } | null;
};

export function renderInvoicePages(invoice: InvoiceExport) {
  const pages: HTMLCanvasElement[] = [];
  const width = 794;
  const height = 1123;
  const margin = 52;
  const right = width - margin;
  const contentWidth = right - margin;
  let ctx!: CanvasRenderingContext2D;
  let y = 0;

  function write(value: string, x: number, top: number, size = 14, bold = false, color = "#0f172a") {
    ctx.font = `${bold ? 700 : 400} ${size}px system-ui, sans-serif`;
    ctx.fillStyle = color;
    ctx.fillText(value, x, top);
  }

  function wrap(value: string, maxWidth: number, size = 14, bold = false) {
    ctx.font = `${bold ? 700 : 400} ${size}px system-ui, sans-serif`;
    const lines: string[] = [];
    let line = "";
    for (const word of value.trim().split(/\s+/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) { line = candidate; continue; }
      if (line) lines.push(line);
      line = "";
      for (const character of word) {
        if (ctx.measureText(line + character).width > maxWidth) {
          lines.push(line);
          line = "";
        }
        line += character;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function startPage() {
    const canvas = document.createElement("canvas");
    canvas.width = width * 2;
    canvas.height = height * 2;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser cannot render the invoice.");
    ctx = context;
    ctx.scale(2, 2);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#4338ca";
    ctx.fillRect(0, 0, width, 8);
    pages.push(canvas);
    write("Hemigo", margin, 65, 20, true, "#4338ca");
    write("Invoice", margin, 108, 32, true);
    write(`${invoice.number}  ·  Order #${invoice.orderNumber}`, margin, 138, 14, true);
    write(`Page ${pages.length}`, margin, height - 34, 12, false, "#64748b");
    y = 175;
  }

  function ensureSpace(space: number) {
    if (y + space > height - 76) startPage();
  }

  function paragraph(value: string, size = 14, bold = false, color?: string) {
    for (const line of wrap(value, contentWidth, size, bold)) {
      ensureSpace(size + 8);
      write(line, margin, y, size, bold, color);
      y += size + 8;
    }
  }

  function amount(label: string, kobo: number, bold = false) {
    ensureSpace(26);
    const size = bold ? 19 : 14;
    write(label, margin, y, size, bold);
    ctx.textAlign = "right";
    write(formatNaira(kobo), right, y, size, bold);
    ctx.textAlign = "left";
    y += 26;
  }

  startPage();
  paragraph(invoice.status, 14, true, "#4338ca");
  paragraph(`Issued by ${invoice.vendor}`, 17, true);
  paragraph(`Bill to ${invoice.customer}`);
  paragraph(`Issued ${invoice.issued}  ·  Due ${invoice.due} (WAT)`, 14, false, "#475569");
  y += 20;
  paragraph("Items", 16, true);

  for (const item of invoice.items) {
    const lines = wrap(item.productName, contentWidth - 175, 14, true);
    ensureSpace(Math.min(lines.length * 22 + 38, height - 260));
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(margin, y - 14, contentWidth, 1);
    ctx.textAlign = "right";
    write(formatNaira(item.lineTotalKobo), right, y + 8, 14, true);
    ctx.textAlign = "left";
    y += 8;
    for (const line of lines) {
      ensureSpace(22);
      write(line, margin, y, 14, true);
      y += 22;
    }
    paragraph(`${item.quantity} × ${formatNaira(item.unitPriceKobo)}`, 14, false, "#475569");
    y += 10;
  }

  ensureSpace(100);
  y += 10;
  amount("Subtotal", invoice.subtotal);
  if (invoice.delivery) amount("Delivery", invoice.delivery);
  amount("Total", invoice.total, true);
  if (invoice.paymentUrl) {
    ensureSpace(invoice.bank ? 210 : 90);
    y += 18;
    paragraph("Payment", 16, true, "#4338ca");
    paragraph("Pay securely with Paystack");
    paragraph(invoice.paymentUrl, 14, false, "#4338ca");
    if (invoice.bank) {
      y += 12;
      paragraph("Direct transfer to vendor", 14, true);
      paragraph(invoice.bank.name);
      paragraph(invoice.bank.accountName);
      paragraph(`Account number ${invoice.bank.accountNumber}`, 14, true);
      paragraph("If you transfer directly, send proof to the vendor for confirmation.");
    }
  } else {
    paragraph(invoice.status === "Paid" ? "Payment received." : "This invoice is no longer payable.");
  }
  return pages;
}

export async function createInvoiceFile(invoice: InvoiceExport, format: "png" | "pdf") {
  if (invoice.paymentUrl && invoice.payableUntil <= Date.now()) {
    throw new Error("This invoice has expired. Refresh the order before exporting.");
  }
  const pages = renderInvoicePages(invoice);
  const name = invoice.number.replace(/[^a-zA-Z0-9_-]/g, "_");
  if (format === "pdf") {
    const { PDFDocument } = await import("pdf-lib");
    const pdf = await PDFDocument.create();
    for (const canvas of pages) {
      const image = await pdf.embedPng(canvas.toDataURL("image/png"));
      const page = pdf.addPage([595.28, 841.89]);
      page.drawImage(image, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
    }
    return new File([new Uint8Array(await pdf.save())], `${name}.pdf`, { type: "application/pdf" });
  }

  const canvas = document.createElement("canvas");
  canvas.width = pages[0].width;
  canvas.height = pages[0].height * pages.length;
  if (canvas.height > 16384) throw new Error("This invoice is too long for one image. Choose PDF.");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot render the invoice.");
  pages.forEach((page, index) => ctx.drawImage(page, 0, index * page.height));
  const png = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Could not create the invoice image.")), "image/png");
  });
  return new File([png], `${name}.png`, { type: "image/png" });
}
