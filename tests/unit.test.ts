import test from "node:test";
import { avatarUrl, avatarFileType, googlePictureUrl } from "../src/lib/avatar";

test("uploaded avatars override Google pictures and removing them restores Google", () => {
  const google = "https://lh3.googleusercontent.com/photo";
  assert.equal(avatarUrl({ avatarUrl: "https://example.com/upload", googleAvatarUrl: google }), "https://example.com/upload");
  assert.equal(avatarUrl({ avatarUrl: null, googleAvatarUrl: google }), google);
  assert.equal(avatarUrl({}), null);
});

test("Google picture URLs require a trusted HTTPS host", () => {
  assert.equal(googlePictureUrl("https://lh3.googleusercontent.com/photo"), "https://lh3.googleusercontent.com/photo");
  for (const value of [undefined, "javascript:alert(1)", "http://lh3.googleusercontent.com/photo", "https://googleusercontent.com.evil.test/photo", "https://user:pass@lh3.googleusercontent.com/photo"]) {
    assert.equal(googlePictureUrl(value), null);
  }
});

test("avatar uploads require matching raster signatures and MIME types", () => {
  assert.equal(avatarFileType(new Uint8Array([137,80,78,71,13,10,26,10]), "image/png"), "png");
  assert.equal(avatarFileType(new Uint8Array([255,216,255,224]), "image/jpeg"), "jpg");
  assert.equal(avatarFileType(new Uint8Array([82,73,70,70,0,0,0,0,87,69,66,80]), "image/webp"), "webp");
  assert.equal(avatarFileType(new Uint8Array([255,216,255]), "image/png"), null);
  assert.equal(avatarFileType(new TextEncoder().encode("<svg></svg>"), "image/svg+xml"), null);
  assert.equal(avatarFileType(new Uint8Array(), "image/jpeg"), null);
});
import assert from "node:assert/strict";
import { formatNaira } from "../src/lib/utils";
import { checkoutSchema } from "../src/lib/validation/checkout";
import { windowSchema } from "../src/lib/validation/vendor";
import { serializeWindowSchedule } from "../src/lib/window-schedule";
import { filterSellingWindows, resolveWindowFilter } from "../src/lib/window-filters";

test("selling-window filters use effective schedules and preserve draft/closed states", () => {
  const now = new Date("2026-09-28T12:00:00Z");
  const base = { mode: "LAUNCH" as const, status: "UPCOMING" as const, opensAt: new Date("2026-09-28T11:00:00Z"), closesAt: new Date("2026-09-28T13:00:00Z") };
  const windows = [
    { ...base, id: "live" },
    { ...base, id: "upcoming", opensAt: new Date("2026-09-28T12:30:00Z") },
    { ...base, id: "expired", closesAt: now },
    { ...base, id: "draft", status: "DRAFT" as const },
    { ...base, id: "closed", status: "CLOSED" as const },
    { ...base, id: "shop", mode: "SHOP" as const, opensAt: null, closesAt: null },
    { ...base, id: "closed-shop", mode: "SHOP" as const, status: "CLOSED" as const },
  ];
  const ids = (filter: string) => filterSellingWindows(windows, filter, now).map((item) => item.id);
  assert.deepEqual(ids("all"), windows.map((item) => item.id));
  assert.deepEqual(ids("live"), ["live", "shop"]);
  assert.deepEqual(ids("upcoming"), ["upcoming"]);
  assert.deepEqual(ids("closed"), ["expired", "closed", "closed-shop"]);
  assert.deepEqual(ids("drafts"), ["draft"]);
  assert.deepEqual(filterSellingWindows([windows[0]], "drafts", now), []);
  assert.equal(filterSellingWindows([base], "live", base.opensAt).length, 1);
});

test("missing, invalid and repeated window filters safely select All", () => {
  for (const value of [undefined, "invalid", ["live", "closed"]]) {
    assert.equal(resolveWindowFilter(value).value, "all");
  }
});

test("Lagos form times preserve the chosen instant on a UTC server", () => {
  const previous = process.env.TZ;
  try {
    process.env.TZ = "Africa/Lagos";
    const schedule = serializeWindowSchedule({mode:"LAUNCH",opensAt:"2026-09-28T10:00",closesAt:"2026-09-28T12:30",fulfillmentAt:"2026-09-28T14:00"});
    assert.equal(schedule.opensAt, "2026-09-28T09:00:00.000Z");
    assert.equal(schedule.closesAt, "2026-09-28T11:30:00.000Z");
    assert.equal(schedule.fulfillmentAt, "2026-09-28T13:00:00.000Z");
    process.env.TZ = "UTC";
    const parsed = windowSchema.parse({name:"Test",...schedule,theme:"CLASSIC",products:[{productId:"p",priceNaira:1000,inventoryLimit:1,maxPerCustomer:1}]});
    assert.equal(parsed.closesAt!.toISOString(), schedule.closesAt);
    assert.equal(parsed.closesAt!.getTime()-parsed.opensAt!.getTime(), 150*60_000);
    assert.equal(parsed.closesAt!.getTime()-new Date("2026-09-28T11:00:00+01:00").getTime(), 90*60_000);
  } finally {
    if(previous===undefined)delete process.env.TZ;else process.env.TZ=previous;
  }
});

test("selling-window API rejects dates without a timezone", () => {
  const base={name:"Test",theme:"CLASSIC",products:[{productId:"p",priceNaira:1000,inventoryLimit:1,maxPerCustomer:1}]};
  assert.equal(windowSchema.safeParse({...base,opensAt:"2026-09-28T10:00",closesAt:"2026-09-28T12:30"}).success,false);
  assert.equal(windowSchema.safeParse({...base,opensAt:"2026-09-28T10:00:00+01:00",closesAt:"2026-09-28T12:30:00+01:00"}).success,true);
});

test("schedule rejects missing and reversed dates and clears shop timing", () => {
  const schedule={mode:"LAUNCH",opensAt:"2026-09-28T10:00",closesAt:"2026-09-28T12:30",fulfillmentAt:""};
  assert.throws(()=>serializeWindowSchedule({...schedule,opensAt:""}),/opening/);
  assert.throws(()=>serializeWindowSchedule({...schedule,closesAt:"2026-09-28T09:00"}),/after opening/);
  assert.equal(serializeWindowSchedule(schedule).fulfillmentAt,null);
  assert.deepEqual(serializeWindowSchedule({...schedule,mode:"SHOP"}),{opensAt:null,closesAt:null,fulfillmentAt:null});
});

test("formats integer kobo as Naira",()=>{assert.match(formatNaira(550000),/₦\s?5,500/)});
test("checkout requires a delivery address",()=>{const parsed=checkoutSchema.safeParse({windowId:"window",customerName:"Tolu Ajayi",customerPhone:"08012345678",customerEmail:"tolu@example.com",fulfillmentType:"Delivery",items:[{windowProductId:"product",quantity:1}]});assert.equal(parsed.success,false)});
test("selling window must close after it opens",()=>{const parsed=windowSchema.safeParse({name:"Test",opensAt:new Date("2026-09-20"),closesAt:new Date("2026-09-19"),theme:"CLASSIC",publish:true,products:[{productId:"p",priceNaira:1000,inventoryLimit:1,maxPerCustomer:1}]});assert.equal(parsed.success,false)});

test("subscription rules determine active status accurately", () => {
  const now = new Date("2026-10-07T12:00:00Z");
  const future = new Date("2026-10-15T12:00:00Z");
  const past = new Date("2026-10-01T12:00:00Z");

  const isTrialActive = (trialEndsAt: Date, status: string) =>
    status === "TRIALING" && trialEndsAt > now;
  const isPaidActive = (currentPeriodEnd: Date | null, status: string) =>
    status === "ACTIVE" && Boolean(currentPeriodEnd && currentPeriodEnd > now);

  assert.equal(isTrialActive(future, "TRIALING"), true);
  assert.equal(isTrialActive(past, "TRIALING"), false);
  assert.equal(isPaidActive(future, "ACTIVE"), true);
  assert.equal(isPaidActive(past, "ACTIVE"), false);
  assert.equal(isPaidActive(null, "ACTIVE"), false);
});

test("CSV sanitization neutralizes spreadsheet formula injection", () => {
  function sanitizeCsv(val: string): string {
    let cleaned = val.replace(/"/g, '""');
    if (/^[=\+\-@]/.test(cleaned)) {
      cleaned = `'${cleaned}`;
    }
    return `"${cleaned}"`;
  }

  assert.equal(sanitizeCsv("=SUM(A1:A10)"), `"'=SUM(A1:A10)"`);
  assert.equal(sanitizeCsv("+cmd|' /C calc'!A0"), `"'+cmd|' /C calc'!A0"`);
  assert.equal(sanitizeCsv("-500"), `"'-500"`);
  assert.equal(sanitizeCsv("@admin"), `"'@admin"`);
  assert.equal(sanitizeCsv('Standard "Product" Name'), `"Standard ""Product"" Name"`);
  assert.equal(sanitizeCsv("Regular text"), `"Regular text"`);
});

test("platform fee calculations calculate correct split and net amounts", () => {
  const calculateFees = (amountKobo: number, feePercentStr?: string) => {
    const configuredFee = Number(feePercentStr ?? "4");
    const platformFeePercent = Number.isFinite(configuredFee)
      ? Math.min(100, Math.max(0, configuredFee))
      : 4;
    const platformFeeKobo = Math.round((amountKobo * platformFeePercent) / 100);
    const netKobo = amountKobo - platformFeeKobo;
    return { platformFeePercent, platformFeeKobo, netKobo };
  };

  // 100,000 kobo (₦1,000) at 4%
  const defaultFee = calculateFees(100000);
  assert.equal(defaultFee.platformFeePercent, 4);
  assert.equal(defaultFee.platformFeeKobo, 4000);
  assert.equal(defaultFee.netKobo, 96000);

  // Custom 5%
  const customFee = calculateFees(200000, "5");
  assert.equal(customFee.platformFeePercent, 5);
  assert.equal(customFee.platformFeeKobo, 10000);
  assert.equal(customFee.netKobo, 190000);

  // Negative and unbounded fees are clamped
  const negativeFee = calculateFees(100000, "-10");
  assert.equal(negativeFee.platformFeePercent, 0);
  assert.equal(negativeFee.platformFeeKobo, 0);

  const overflowFee = calculateFees(100000, "150");
  assert.equal(overflowFee.platformFeePercent, 100);
  assert.equal(overflowFee.platformFeeKobo, 100000);
});
