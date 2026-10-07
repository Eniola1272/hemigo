"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form-field";
type Vendor = {
  name: string;
  category: string;
  phone: string;
  whatsapp: string | null;
  contactEmail?: string | null;
  location: string | null;
  publicLocation: string | null;
  fulfillmentInstructions: string | null;
  locationVisibility: "PUBLIC" | "GENERAL_AREA" | "AFTER_PAYMENT";
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  deliveryFeeKobo: number;
};

export function SettingsForm({ vendor }: { vendor: Vendor }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const f = new FormData(event.currentTarget);
    const response = await fetch("/api/dashboard/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: f.get("name"),
        category: f.get("category"),
        phone: f.get("phone"),
        whatsapp: f.get("whatsapp"),
        contactEmail: f.get("contactEmail"),
        location: f.get("location"),
        publicLocation: f.get("publicLocation"),
        fulfillmentInstructions: f.get("fulfillmentInstructions"),
        locationVisibility: f.get("locationVisibility"),
        deliveryEnabled: f.get("deliveryEnabled") === "on",
        pickupEnabled: f.get("pickupEnabled") === "on",
        deliveryFeeNaira: f.get("deliveryFee"),
      }),
    });
    setMessage(response.ok ? "Changes saved." : (await response.json()).error);
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="card p-6 sm:p-8">
      <h2 className="text-lg font-bold">Business profile</h2>
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <Field label="Business name">
          <Input name="name" defaultValue={vendor.name} />
        </Field>
        <Field label="Category">
          <Select name="category" defaultValue={vendor.category}>
            <option>Food & catering</option>
            <option>Fashion & thrift</option>
            <option>Farm produce</option>
            <option>Beauty & cosmetics</option>
            <option>Events</option>
            <option>Digital</option>
            <option>Other</option>
          </Select>
        </Field>
        <Field label="Phone">
          <Input name="phone" defaultValue={vendor.phone} />
        </Field>
        <Field label="WhatsApp">
          <Input name="whatsapp" defaultValue={vendor.whatsapp || ""} />
        </Field>
        <Field label="Order notification email">
          <Input
            name="contactEmail"
            type="email"
            defaultValue={vendor.contactEmail || ""}
            placeholder="orders@yourbusiness.com"
          />
        </Field>
        <Field label="Delivery fee (₦)">
          <Input name="deliveryFee" type="number" defaultValue={vendor.deliveryFeeKobo / 100} />
        </Field>
        <Field label="Full location">
          <Input name="location" defaultValue={vendor.location || ""} />
        </Field>
        <Field label="Public area">
          <Input
            name="publicLocation"
            defaultValue={vendor.publicLocation || ""}
            placeholder="Lekki, Lagos"
          />
        </Field>
        <Field label="Location visibility">
          <Select name="locationVisibility" defaultValue={vendor.locationVisibility}>
            <option value="PUBLIC">Show full location publicly</option>
            <option value="GENERAL_AREA">Show general area publicly</option>
            <option value="AFTER_PAYMENT">Full location only after payment</option>
          </Select>
        </Field>
        <div className="sm:col-span-2">
          <Field label="Paid customer instructions">
            <Input
              name="fulfillmentInstructions"
              defaultValue={vendor.fulfillmentInstructions || ""}
              placeholder="Gate code, pickup directions, contact instructions…"
            />
          </Field>
        </div>
      </div>
      <div className="mt-6 flex gap-5">
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input name="deliveryEnabled" type="checkbox" defaultChecked={vendor.deliveryEnabled} />
          Delivery
        </label>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input name="pickupEnabled" type="checkbox" defaultChecked={vendor.pickupEnabled} />
          Pickup
        </label>
      </div>
      {message && (
        <p
          className={`mt-5 text-sm font-semibold ${
            message.includes("saved") ? "text-emerald-700" : "text-red-700"
          }`}
        >
          {message}
        </p>
      )}
      <Button type="submit" disabled={busy} className="mt-7">
        {busy ? "Saving…" : "Save changes"}
      </Button>
    </form>
  );
}

