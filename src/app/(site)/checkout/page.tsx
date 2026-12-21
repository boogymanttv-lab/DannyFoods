"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useCart } from "@/lib/cart-context";
import { CheckoutCancelledNotice } from "@/components/site/CheckoutCancelledNotice";
import { formatPrice } from "@/lib/format";
import { useT } from "@/lib/i18n/LocaleProvider";
import type { DeliverySlot } from "@/lib/delivery-slots";
import type { CustomerAddress, DeliveryZone, OrderType } from "@/lib/types";
import { findNeighborhoodZone, neighborhoodOptions } from "@/lib/varna-neighborhoods";

const GUEST_KEY = "dd_guest_details";

type GuestDetails = {
  name: string;
  phone: string;
  email: string;
  quarter: string;
  street: string;
  houseNumber: string;
  intercom: string;
  addressNotes: string;
};

function readGuestDetails(): GuestDetails | null {
  try {
    const raw = localStorage.getItem(GUEST_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    return d && typeof d === "object" ? (d as GuestDetails) : null;
  } catch {
    return null;
  }
}

function slotKey(s: DeliverySlot): string {
  return `${s.date}|${s.time}`;
}

export default function CheckoutPage() {
  const { lines, subtotal, keyOf, clear, updateQuantity } = useCart();
  const router = useRouter();
  const t = useT();

  const [orderType, setOrderType] = useState<OrderType>("delivery");
  const [quarter, setQuarter] = useState("");
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [zonesLoaded, setZonesLoaded] = useState(false);
  const [freeDeliveryOver, setFreeDeliveryOver] = useState(0);
  const [minOrderGlobal, setMinOrderGlobal] = useState(0);
  const [pickupAddress, setPickupAddress] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [street, setStreet] = useState("");
  const [houseNumber, setHouseNumber] = useState("");
  const [intercom, setIntercom] = useState("");
  const [addressNotes, setAddressNotes] = useState("");
  const [notes, setNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "card_on_delivery" | "stripe">(
    "cash"
  );
  const [promoInput, setPromoInput] = useState("");
  const [promoApplied, setPromoApplied] = useState<{ code: string; discount: number } | null>(
    null
  );
  const [promoError, setPromoError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [loggedIn, setLoggedIn] = useState(false);
  const [hasSavedGuest, setHasSavedGuest] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState<CustomerAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | "new">("new");
  const addressTouchedRef = useRef(false);

  const [deliveryTiming, setDeliveryTiming] = useState<"asap" | "scheduled">("asap");
  const [availableSlots, setAvailableSlots] = useState<DeliverySlot[]>([]);
  const [selectedSlotKey, setSelectedSlotKey] = useState("");
  const [shopOpenNow, setShopOpenNow] = useState(true);
  const [closedToday, setClosedToday] = useState(false);

  useEffect(() => {
    const reset = (e: PageTransitionEvent) => {
      if (e.persisted) setSubmitting(false);
    };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  useEffect(() => {
    let active = true;
    function refresh() {
      fetch("/api/delivery-slots", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        const slots: DeliverySlot[] = d.slots ?? [];
        setAvailableSlots(slots);
        setSelectedSlotKey((previous) =>
          slots.some((s) => slotKey(s) === previous) ? previous : slots.length ? slotKey(slots[0]) : ""
        );
        if (!d.isOpenNow) setDeliveryTiming("scheduled");
        setShopOpenNow(Boolean(d.isOpenNow));
        setClosedToday(Boolean(d.closedToday));
        if (typeof d.freeDeliveryOver === "number") setFreeDeliveryOver(d.freeDeliveryOver);
        if (typeof d.minOrderGlobal === "number") setMinOrderGlobal(d.minOrderGlobal);
        if (d.pickupAddress) setPickupAddress(d.pickupAddress);
      })
      .catch(() => {});
    }
    refresh();
    const interval = setInterval(refresh, 60_000);
    return () => { active = false; clearInterval(interval); };
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/zones", { cache: "no-store" })
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then((d) => { if (active) setZones(Array.isArray(d.zones) ? d.zones : []); })
      .catch(() => {})
      .finally(() => { if (active) setZonesLoaded(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    fetch("/api/account/session")
      .then((r) => r.json())
      .then((d) => {
        if (!d.loggedIn) {
          const saved = readGuestDetails();
          if (saved) {
            setHasSavedGuest(true);
            setName(saved.name ?? "");
            setPhone(saved.phone ?? "");
            setEmail(saved.email ?? "");
            setQuarter(saved.quarter ?? "");
            setStreet(saved.street ?? "");
            setHouseNumber(saved.houseNumber ?? "");
            setIntercom(saved.intercom ?? "");
            setAddressNotes(saved.addressNotes ?? "");
          }
          return;
        }
        setLoggedIn(true);
        setName(d.customer.name);
        setPhone(d.customer.phone ?? "");
        setEmail(d.customer.email ?? "");
        const addresses: CustomerAddress[] = d.addresses ?? [];
        setSavedAddresses(addresses);
        if (addressTouchedRef.current) return;
        const defaultAddr = addresses.find((a) => a.is_default === 1) ?? addresses[0];
        if (defaultAddr) {
          setSelectedAddressId(defaultAddr.id);
          setStreet(defaultAddr.street);
          setHouseNumber(defaultAddr.house_number);
          setIntercom(defaultAddr.intercom);
          setAddressNotes(defaultAddr.address_notes);
          setQuarter(defaultAddr.quarter ?? "");
        }
      })
      .catch(() => {
      });
  }, []);

  function clearGuestDetails() {
    try {
      localStorage.removeItem(GUEST_KEY);
    } catch {
    }
    setHasSavedGuest(false);
    setName("");
    setPhone("");
    setEmail("");
    setQuarter("");
    setStreet("");
    setHouseNumber("");
    setIntercom("");
    setAddressNotes("");
  }

  function pickSavedAddress(id: number | "new") {
    addressTouchedRef.current = true;
    setSelectedAddressId(id);
    if (id === "new") {
      setStreet("");
      setHouseNumber("");
      setIntercom("");
      setAddressNotes("");
      setQuarter("");
      return;
    }
    const addr = savedAddresses.find((a) => a.id === id);
    if (addr) {
      setStreet(addr.street);
      setHouseNumber(addr.house_number);
      setIntercom(addr.intercom);
      setAddressNotes(addr.address_notes);
      setQuarter(addr.quarter ?? "");
    }
  }

  const selectedZone = findNeighborhoodZone(quarter, zones);
  const usingSavedAddress =
    orderType === "delivery" &&
    Boolean(selectedZone) &&
    selectedAddressId !== "new" &&
    street.trim() !== "" &&
    houseNumber.trim() !== "";

  const isPickup = orderType === "pickup";
  const deliveryFee = isPickup
    ? 0
    : freeDeliveryOver > 0 && subtotal >= freeDeliveryOver
      ? 0
      : Number(selectedZone?.delivery_fee ?? 0);
  const discount = promoApplied?.discount ?? 0;
  const total = Math.max(0, subtotal + deliveryFee - discount);
  const minimum = isPickup ? minOrderGlobal : Number(selectedZone?.min_order ?? 0);
  const meetsMinimum = subtotal >= minimum;

  // Quantities can now be changed right here in the summary, so an applied
  // promo code is re-checked against the new subtotal (its discount or
  // minimum may no longer match).
  useEffect(() => {
    if (!promoApplied) return;
    let cancelled = false;
    const code = promoApplied.code;
    fetch("/api/promo/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, subtotal }),
    })
      .then((res) => res.json().then((data) => ({ res, data })))
      .then(({ res, data }) => {
        if (cancelled) return;
        if (!res.ok || !data.ok) {
          setPromoApplied(null);
          setPromoError(data.error ?? t("checkout.invalidPromoCode"));
          return;
        }
        if (data.discount !== promoApplied.discount) {
          setPromoApplied({ code, discount: data.discount });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal]);

  async function applyPromo() {
    setPromoError("");
    if (!promoInput.trim()) return;
    const res = await fetch("/api/promo/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: promoInput.trim(), subtotal }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      setPromoError(data.error ?? t("checkout.invalidPromoCode"));
      setPromoApplied(null);
      return;
    }
    setPromoApplied({ code: promoInput.trim().toUpperCase(), discount: data.discount });
  }

  async function submitOrder() {
    setSubmitError("");
    if (closedToday) return;
    if (!phone.trim()) {
      setSubmitError(t("checkout.requiredFieldsError"));
      return;
    }
    if (orderType === "delivery" && (!selectedZone || !street.trim() || !houseNumber.trim())) {
      setSubmitError(t("checkout.requiredFieldsError"));
      return;
    }
    if (!meetsMinimum) {
      // The minimum-order notice is already shown above the button — no
      // need to repeat the same sentence a second time.
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: name,
          phone,
          email: email.trim() || undefined,
          order_type: orderType,
          ...(orderType === "delivery"
            ? {
                quarter,
                zone_id: selectedZone?.id,
                street,
                house_number: houseNumber,
                intercom,
                address_notes: addressNotes,
              }
            : {}),
          notes,
          promo_code: promoApplied?.code,
          payment_method: paymentMethod,
          requested_time:
            deliveryTiming === "scheduled" ? selectedSlotKey.replace("|", " ") : undefined,
          items: lines.map((l) => ({
            productId: l.productId,
            sizeId: l.sizeId,
            extras: l.extras.map((e) => ({ id: e.id, optionId: e.optionId })),
            removed: l.removedIngredients,
            quantity: l.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error ?? t("checkout.genericError"));
        setSubmitting(false);
        return;
      }
      if (!loggedIn) {
        try {
          const details: GuestDetails = {
            name,
            phone,
            email,
            quarter,
            street,
            houseNumber,
            intercom,
            addressNotes,
          };
          localStorage.setItem(GUEST_KEY, JSON.stringify(details));
        } catch {
        }
      }
      if (/^https?:\/\//.test(data.redirectUrl)) {
        window.location.assign(data.redirectUrl);
        return;
      }
      clear();
      router.push(data.redirectUrl);
    } catch {
      setSubmitError(t("checkout.connectionError"));
      setSubmitting(false);
    }
  }

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <p className="text-5xl mb-4">🛒</p>
        <h1 className="font-display font-bold text-xl mb-2">{t("cart.emptyShort")}</h1>
        <p className="text-muted mb-6">{t("checkout.cartEmptyHint")}</p>
        <Link href="/" className="inline-block bg-brand text-white rounded-xl px-6 py-3 font-bold">
          {t("checkout.toMenu")}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 grid lg:grid-cols-[1fr_360px] gap-8">
      <div className="space-y-6">
        <Suspense fallback={null}>
          <CheckoutCancelledNotice />
        </Suspense>
        <h1 className="font-display font-extrabold text-2xl">{t("checkout.title")}</h1>
        {closedToday && (
          <p role="status" className="rounded-xl border border-brand/30 bg-brand/5 p-4 text-brand font-semibold">
            {t("checkout.closedToday")}
          </p>
        )}

        <div className="bg-surface rounded-2xl border border-border p-2 grid grid-cols-2 gap-2">
          {(
            [
              { value: "delivery", label: t("checkout.orderTypeDelivery") },
              { value: "pickup", label: t("checkout.orderTypePickup") },
            ] as const
          ).map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setOrderType(opt.value)}
              className={`rounded-xl py-3 text-sm font-bold transition-colors ${
                orderType === opt.value
                  ? "bg-brand text-white"
                  : "bg-transparent text-foreground/60"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="bg-surface rounded-2xl border border-border p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">
              {orderType === "delivery" ? t("checkout.deliveryDetails") : t("checkout.orderDetails")}
            </h2>
            {!loggedIn && (
              <Link href="/account/login?redirect=/checkout" className="text-xs font-semibold text-brand">
                {t("checkout.loginFaster")}
              </Link>
            )}
          </div>

          {orderType === "delivery" && loggedIn && savedAddresses.length > 0 && (
            <div className="space-y-1">
              <label className="text-xs text-muted block">
                {t("checkout.loadSavedAddress")}
              </label>
              <select
                className="w-full rounded-xl border border-border px-3.5 py-2.5 text-sm"
                value={selectedAddressId}
                onChange={(e) =>
                  pickSavedAddress(e.target.value === "new" ? "new" : Number(e.target.value))
                }
              >
                {savedAddresses.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label} ({a.address})
                  </option>
                ))}
                <option value="new">{t("checkout.newAddress")}</option>
              </select>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <input
              className="rounded-xl border border-border px-3.5 py-2.5 text-sm"
              placeholder={t("checkout.nameOptional")}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <input
              className="rounded-xl border border-border px-3.5 py-2.5 text-sm"
              placeholder={t("checkout.phoneRequired")}
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <input
              type="email"
              autoComplete="email"
              className="rounded-xl border border-border px-3.5 py-2.5 text-sm sm:col-span-2"
              placeholder={t("checkout.emailPlaceholder")}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          {hasSavedGuest && !loggedIn && (
            <p className="text-xs text-muted">
              {t("checkout.savedOnDevice")}{" "}
              <button
                type="button"
                onClick={clearGuestDetails}
                className="font-semibold text-brand underline"
              >
                {t("checkout.clearSaved")}
              </button>
            </p>
          )}

          {orderType === "pickup" ? (
            pickupAddress && (
              <p className="rounded-xl border border-border bg-black/5 px-3.5 py-2.5 text-sm">
                <span className="text-muted">{t("checkout.pickupFrom")}</span>
                {pickupAddress}
              </p>
            )
          ) : usingSavedAddress ? (
            <div className="rounded-xl border border-border bg-black/5 px-3.5 py-2.5 text-sm space-y-1">
              <p>
                <span className="text-muted">{t("checkout.quarterLabel")}</span>
                {quarter}
              </p>
              <p>
                <span className="text-muted">{t("checkout.addressLabel")}</span>
                {street} {houseNumber}
              </p>
              {addressNotes && (
                <p className="text-xs text-muted">{t("checkout.floorApt")}{addressNotes}</p>
              )}
              {intercom && <p className="text-xs text-muted">{t("checkout.intercomLabel")}{intercom}</p>}
              <button
                type="button"
                onClick={() => pickSavedAddress("new")}
                className="text-xs font-semibold text-brand"
              >
                {t("checkout.changeAddress")}
              </button>
            </div>
          ) : (
            <>
              <select
                className="w-full rounded-xl border border-border px-3.5 py-2.5 text-sm"
                aria-label={t("checkout.quarterRequired")}
                value={selectedZone?.name ?? quarter}
                onChange={(e) => {
                  addressTouchedRef.current = true;
                  setQuarter(e.target.value);
                }}
              >
                <option value="">{t("checkout.selectQuarter")}</option>
                {quarter && !selectedZone && !neighborhoodOptions(zones).some((o) => o.name === quarter) && (
                  <option value={quarter}>{quarter} — {t("checkout.noZone")}</option>
                )}
                {neighborhoodOptions(zones).map((option) => (
                  <option key={option.zone ? `zone-${option.zone.id}` : option.name} value={option.name}>
                    {option.name}{option.zone ? "" : ` — ${t("checkout.noZone")}`}
                  </option>
                ))}
              </select>
              {zonesLoaded && quarter && !selectedZone && (
                <p className="text-sm text-brand">{t("checkout.noZone")}</p>
              )}
              {selectedZone && (
                <p className="text-xs text-muted">
                  {t("checkout.deliveryFee")}: {formatPrice(selectedZone.delivery_fee)} · {t("checkout.minOrderNotice")} {formatPrice(selectedZone.min_order)}
                </p>
              )}
              <div className="grid sm:grid-cols-[1fr_140px] gap-3">
                <input
                  className="rounded-xl border border-border px-3.5 py-2.5 text-sm"
                  placeholder={t("checkout.streetRequired")}
                  value={street}
                  autoComplete="address-line1"
                  onChange={(e) => setStreet(e.target.value)}
                />
                <input
                  className="rounded-xl border border-border px-3.5 py-2.5 text-sm"
                  placeholder={t("checkout.houseNumberRequired")}
                  value={houseNumber}
                  onChange={(e) => setHouseNumber(e.target.value)}
                />
              </div>
              <p className="text-xs text-muted -mt-2">{t("checkout.addressHint")}</p>
              <input
                className="w-full rounded-xl border border-border px-3.5 py-2.5 text-sm"
                placeholder={t("checkout.floorBlockApt")}
                value={addressNotes}
                onChange={(e) => setAddressNotes(e.target.value)}
              />
              <input
                className="w-full rounded-xl border border-border px-3.5 py-2.5 text-sm"
                placeholder={t("checkout.intercomPlaceholder")}
                value={intercom}
                onChange={(e) => setIntercom(e.target.value)}
              />
            </>
          )}
          <textarea
            className="w-full rounded-xl border border-border px-3.5 py-2.5 text-sm"
            placeholder={t("checkout.orderNotesPlaceholder")}
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className="bg-surface rounded-2xl border border-border p-5 space-y-3">
          <h2 className="font-semibold">{t("checkout.paymentMethodTitle")}</h2>
          {(
            [
              {
                value: "cash",
                label: isPickup ? t("checkout.paymentCashPickup") : t("checkout.paymentCashDelivery"),
              },
              {
                value: "card_on_delivery",
                label: isPickup
                  ? t("checkout.paymentCardPickup")
                  : t("checkout.paymentCardDeliveryPos"),
              },
              { value: "stripe", label: t("checkout.paymentStripeOnline") },
            ] as const
          ).map((opt) => (
            <label
              key={opt.value}
              className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 text-sm cursor-pointer ${
                paymentMethod === opt.value ? "border-brand bg-brand/5" : "border-border"
              }`}
            >
              <input
                type="radio"
                name="payment"
                checked={paymentMethod === opt.value}
                onChange={() => setPaymentMethod(opt.value)}
                className="accent-[var(--brand)]"
              />
              {opt.label}
            </label>
          ))}
        </div>

        <div className="bg-surface rounded-2xl border border-border p-5 space-y-3">
          <h2 className="font-semibold">{t("checkout.deliveryTimeTitle")}</h2>
          {!shopOpenNow && !closedToday && (
            <p className="text-xs text-brand font-semibold">{t("checkout.closedPickTime")}</p>
          )}
          <label
            className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 text-sm ${
              !shopOpenNow ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
            } ${deliveryTiming === "asap" ? "border-brand bg-brand/5" : "border-border"}`}
          >
            <input
              type="radio"
              name="delivery-timing"
              checked={deliveryTiming === "asap"}
              onChange={() => setDeliveryTiming("asap")}
              className="accent-[var(--brand)]"
              disabled={!shopOpenNow}
            />
            {t("checkout.asapStandard")}
          </label>
          <label
            className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 text-sm cursor-pointer ${
              deliveryTiming === "scheduled" ? "border-brand bg-brand/5" : "border-border"
            }`}
          >
            <input
              type="radio"
              name="delivery-timing"
              checked={deliveryTiming === "scheduled"}
              onChange={() => setDeliveryTiming("scheduled")}
              className="accent-[var(--brand)]"
              disabled={availableSlots.length === 0}
            />
            {t("checkout.pickTime")}
          </label>
          {deliveryTiming === "scheduled" && (
            <select
              className="w-full rounded-xl border border-border px-3.5 py-2.5 text-sm"
              value={selectedSlotKey}
              onChange={(e) => setSelectedSlotKey(e.target.value)}
            >
              {availableSlots.map((s) => (
                <option key={slotKey(s)} value={slotKey(s)}>
                  {s.label}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <aside className="bg-surface rounded-2xl border border-border p-5 h-fit space-y-4">
        <h2 className="font-semibold">{t("checkout.orderSummary")}</h2>
        <ul className="space-y-3 text-sm max-h-80 overflow-y-auto">
          {lines.map((l) => {
            const key = keyOf(l);
            return (
              <li key={key} className="space-y-1.5">
                <div className="flex justify-between gap-2">
                  <span className="text-muted">
                    {l.name}
                    {l.sizeLabel ? ` (${l.sizeLabel})` : ""}
                    {l.extras.length > 0 && (
                      <span className="block text-xs">+ {l.extras.map((e) => e.name).join(", ")}</span>
                    )}
                    {l.removedIngredients && l.removedIngredients.length > 0 && (
                      <span className="block text-brand text-xs">
                        {t("cart.removedIngredients")}: {l.removedIngredients.join(", ")}
                      </span>
                    )}
                  </span>
                  <span className="font-semibold shrink-0">
                    {formatPrice(
                      (l.unitPrice + l.extras.reduce((s, e) => s + e.price, 0)) * l.quantity
                    )}
                  </span>
                </div>
                <div className="inline-flex items-center gap-1 rounded-full bg-black/5 px-1">
                  <button
                    type="button"
                    className="h-8 w-8 grid place-items-center font-bold text-base"
                    onClick={() => updateQuantity(key, l.quantity - 1)}
                    aria-label="−1"
                  >
                    {l.quantity === 1 ? "🗑" : "−"}
                  </button>
                  <span className="min-w-6 text-center font-semibold tabular-nums">{l.quantity}</span>
                  <button
                    type="button"
                    className="h-8 w-8 grid place-items-center font-bold text-base"
                    onClick={() => updateQuantity(key, l.quantity + 1)}
                    aria-label="+1"
                  >
                    +
                  </button>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="flex gap-2">
          <input
            className="flex-1 rounded-xl border border-border px-3 py-2 text-sm"
            placeholder={t("checkout.promoCodePlaceholder")}
            value={promoInput}
            onChange={(e) => setPromoInput(e.target.value)}
          />
          <button
            onClick={applyPromo}
            className="rounded-xl bg-accent-dark text-white px-4 text-sm font-semibold"
          >
            {t("checkout.apply")}
          </button>
        </div>
        {promoError && <p className="text-xs text-brand">{promoError}</p>}
        {promoApplied && (
          <p className="text-xs text-success font-semibold">
            {t("checkout.appliedCode")} {promoApplied.code}: -{formatPrice(promoApplied.discount)}
          </p>
        )}

        <div className="border-t border-border pt-3 space-y-1.5 text-sm">
          <div className="flex justify-between">
            <span className="text-muted">{t("cart.subtotal")}</span>
            <span>{formatPrice(subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">{isPickup ? t("checkout.pickup") : t("checkout.delivery")}</span>
            <span>{deliveryFee === 0 ? (isPickup ? "—" : t("checkout.free")) : formatPrice(deliveryFee)}</span>
          </div>
          {discount > 0 && (
            <div className="flex justify-between text-success">
              <span>{t("checkout.discount")}</span>
              <span>-{formatPrice(discount)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-base pt-1">
            <span>{t("checkout.total")}</span>
            <span>{formatPrice(total)}</span>
          </div>
        </div>

        {!meetsMinimum && (
          <p className="text-xs text-brand">
            {t("checkout.minOrderNotice")} {formatPrice(minimum)}.
          </p>
        )}
        {submitError && <p className="text-xs text-brand font-semibold">{submitError}</p>}

        <button
          onClick={submitOrder}
          disabled={submitting || closedToday || (orderType === "delivery" && !selectedZone)}
          className="w-full bg-brand text-white rounded-xl py-3.5 font-bold hover:bg-brand-dark transition-colors disabled:opacity-60"
        >
          {submitting ? t("checkout.submitting") : t("checkout.submit")}
        </button>
      </aside>
    </div>
  );
}
