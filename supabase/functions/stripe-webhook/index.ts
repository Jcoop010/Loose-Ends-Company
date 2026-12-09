import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function verifyStripeSignature(rawBody: string, header: string, secret: string): Promise<boolean> {
  const parts = header.split(",").map((part) => part.trim());
  const timestamp = parts.find((part) => part.startsWith("t="))?.slice(2);
  const signatures = parts.filter((part) => part.startsWith("v1=")).map((part) => part.slice(3));
  if (!timestamp || !signatures.length || !/^\d+$/.test(timestamp)) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const signed = new TextEncoder().encode(timestamp + "." + rawBody);
  const expected = new Uint8Array(await crypto.subtle.sign("HMAC", key, signed));
  const expectedHex = Array.from(expected).map((b) => b.toString(16).padStart(2, "0")).join("");
  return signatures.some((signature) => {
    if (signature.length !== expectedHex.length) return false;
    let diff = 0;
    for (let i = 0; i < signature.length; i++) diff |= signature.charCodeAt(i) ^ expectedHex.charCodeAt(i);
    return diff === 0;
  });
}

function metadataWorkspaceId(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== "object") return null;
  const value = (metadata as { workspace_id?: unknown }).workspace_id;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

// Stripe API 2026-08 (dahlia) moved billing period timestamps onto each subscription item.
function subscriptionPeriodValue(subscription: any, field: "current_period_start" | "current_period_end"): unknown {
  const items = subscription?.items?.data;
  if (Array.isArray(items)) {
    for (const item of items) {
      const value = item?.[field];
      if (value !== undefined && value !== null) return value;
    }
  }
  return subscription?.[field];
}

type DbPlanKey = "starter" | "growth" | "scale" | "revenue_recovery";
type LooseEndsTierKey =
  | "single_shop_monthly"
  | "founding_10_annual"
  | "bookkeeping_partner_monthly"
  | "deep_recovery_sprint"
  | "pilot_249"
  | "starter"
  | "growth"
  | "scale";

interface ResolvedBillingTier {
  tier: LooseEndsTierKey;
  dbPlanKey: DbPlanKey;
}

function resolveLooseEndsTier(options: {
  priceId?: unknown;
  metadataPlanKey?: unknown;
  metadataTier?: unknown;
  amountTotal?: unknown;
  mode?: unknown;
}): ResolvedBillingTier {
  const envSingleShop = Deno.env.get("STRIPE_PRICE_ID_SINGLE_SHOP_MONTHLY")?.trim();
  const envRevenueRecovery = Deno.env.get("STRIPE_PRICE_ID_REVENUE_RECOVERY")?.trim() || "price_1URCPvIS04s94hSMFJ9azsC8";
  const envFoundingAnnual = Deno.env.get("STRIPE_PRICE_ID_FOUNDING_10_ANNUAL")?.trim();
  const envBookkeepingPartner = Deno.env.get("STRIPE_PRICE_ID_BOOKKEEPING_PARTNER")?.trim();
  const envDeepSprint = Deno.env.get("STRIPE_PRICE_ID_DEEP_RECOVERY_SPRINT")?.trim();
  const envPilot249 = Deno.env.get("STRIPE_PRICE_ID_PILOT_249")?.trim() || "price_1UknbqIS04s94hSMQqDrPO4q";

  const priceId = typeof options.priceId === "string" ? options.priceId.trim() : "";
  if (priceId) {
    if (envFoundingAnnual && priceId === envFoundingAnnual) {
      return { tier: "founding_10_annual", dbPlanKey: "scale" };
    }
    if (envBookkeepingPartner && priceId === envBookkeepingPartner) {
      return { tier: "bookkeeping_partner_monthly", dbPlanKey: "growth" };
    }
    if (envDeepSprint && priceId === envDeepSprint) {
      return { tier: "deep_recovery_sprint", dbPlanKey: "revenue_recovery" };
    }
    if (priceId === envPilot249) {
      return { tier: "pilot_249", dbPlanKey: "revenue_recovery" };
    }
    if ((envSingleShop && priceId === envSingleShop) || priceId === envRevenueRecovery) {
      return { tier: "single_shop_monthly", dbPlanKey: "revenue_recovery" };
    }
  }

  const rawKey =
    (typeof options.metadataTier === "string" && options.metadataTier.trim()) ||
    (typeof options.metadataPlanKey === "string" && options.metadataPlanKey.trim()) ||
    "";
  const normalized = rawKey.toLowerCase();
  if (normalized === "founding_10_annual" || normalized === "scale") {
    return { tier: normalized === "scale" ? "scale" : "founding_10_annual", dbPlanKey: "scale" };
  }
  if (normalized === "bookkeeping_partner_monthly" || normalized === "growth") {
    return { tier: normalized === "growth" ? "growth" : "bookkeeping_partner_monthly", dbPlanKey: "growth" };
  }
  if (normalized === "deep_recovery_sprint") {
    return { tier: "deep_recovery_sprint", dbPlanKey: "revenue_recovery" };
  }
  if (normalized === "starter") {
    return { tier: "starter", dbPlanKey: "starter" };
  }
  if (normalized === "single_shop_monthly" || normalized === "revenue_recovery") {
    return { tier: "single_shop_monthly", dbPlanKey: "revenue_recovery" };
  }
  if (options.mode === "payment" && options.amountTotal === 150000) {
    return { tier: "deep_recovery_sprint", dbPlanKey: "revenue_recovery" };
  }
  throw new Error(
    `Unmapped Stripe price${priceId ? ` (${priceId})` : ""} with no recognized plan metadata; refusing to default to single_shop_monthly.`,
  );
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "POST required" }, 405);
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  const stripeSecret = Deno.env.get("STRIPE_SECRET_KEY");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secret || !stripeSecret || !supabaseUrl || !serviceKey) return json({ error: "Webhook is not configured." }, 503);
  const rawBody = await req.text();
  const signature = req.headers.get("Stripe-Signature") || "";
  if (!await verifyStripeSignature(rawBody, signature, secret)) return json({ error: "Invalid webhook signature." }, 400);
  let event: any;
  try { event = JSON.parse(rawBody); } catch { return json({ error: "Invalid JSON." }, 400); }
  if (!event || typeof event.id !== "string" || !event.id.startsWith("evt_") ||
      typeof event.type !== "string" || !event.type ||
      !event.data || !event.data.object || typeof event.data.object !== "object") {
    return json({ error: "Invalid Stripe event." }, 400);
  }
  // Never let a valid test-mode webhook mutate live-mode entitlements (or vice versa).
  // Stripe credentials are environment-specific, independent of signature validity.
  if (typeof event.livemode !== "boolean" ||
      (!stripeSecret.startsWith("sk_live_") && !stripeSecret.startsWith("sk_test_") &&
       !stripeSecret.startsWith("rk_live_") && !stripeSecret.startsWith("rk_test_")) ||
      ((stripeSecret.startsWith("sk_live_") || stripeSecret.startsWith("rk_live_")) && !event.livemode) ||
      ((stripeSecret.startsWith("sk_test_") || stripeSecret.startsWith("rk_test_")) && event.livemode)) {
    return json({ error: "Stripe event mode does not match billing configuration." }, 400);
  }
  if (typeof event.created !== "number" || !Number.isSafeInteger(event.created) ||
      event.created < 0 || event.created > 8640000000) {
    return json({ error: "Invalid Stripe event creation timestamp." }, 400);
  }
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  const claimToken = crypto.randomUUID();
  const { data: claim, error: claimError } = await admin.rpc("claim_stripe_webhook_event", {
    p_event_id: event.id, p_event_type: event.type, p_livemode: event.livemode,
    p_token: claimToken, p_lease_seconds: 900,
  });
  if (claimError) {
    console.error("Could not claim Stripe event", claimError);
    return json({ error: "Could not record event." }, 500);
  }
  if (claim === "processed") return json({ received: true, duplicate: true });
  if (claim === "busy") return json({ error: "Webhook event is being processed." }, 503);
  if (claim !== "claimed") return json({ error: "Unexpected webhook claim state." }, 500);

  const completeAndSkip = async (reason: string, extra: Record<string, unknown> = {}) => {
    const { data: skipped, error: skipError } = await admin.rpc("finish_stripe_webhook_event", {
      p_event_id: event.id, p_token: claimToken, p_error: null,
    });
    if (skipError || skipped !== true) {
      throw new Error("Stripe webhook processing lease expired before completion");
    }
    return json({ received: true, skipped: true, reason, ...extra }, 200);
  };

  try {
    const obj = event.data?.object || {};
    const eventType = String(event.type || "");
    const subscription = eventType.startsWith("customer.subscription.") ? obj : null;
    const checkout = eventType === "checkout.session.completed" ? obj : null;
    const invoice = eventType.startsWith("invoice.") ? obj : null;
    const customerId = typeof obj.customer === "string" ? obj.customer : obj.customer?.id;
    const subscriptionId = subscription?.id ||
      (typeof obj.subscription === "string" ? obj.subscription : obj.subscription?.id) ||
      (checkout && typeof checkout.subscription === "string" ? checkout.subscription : null) ||
      (invoice?.parent?.subscription_details?.subscription || null);
    // Fail closed on malformed provider IDs before any billing mapping or Stripe API read.
    if (subscriptionId && (typeof subscriptionId !== "string" || !/^sub_[a-zA-Z0-9]+$/.test(subscriptionId))) {
      throw new Error("Invalid Stripe subscription identifier");
    }
    // Relevant subscription lifecycle notifications must carry an unambiguous ID;
    // a missing ID must never be resolved from customer metadata alone.
    if (eventType.startsWith("customer.subscription.") && !subscriptionId) {
      throw new Error("Stripe subscription event is missing its subscription identifier");
    }
    // Never create or overwrite a paid entitlement from a checkout missing a subscription.
    if (checkout?.mode === "subscription" && !subscriptionId) {
      console.warn("Skipping subscription checkout missing subscription identifier", event.id);
      return await completeAndSkip("missing_subscription_id");
    }
    const isRefundEvent = eventType === "charge.refunded" || eventType === "charge.refund.updated";
    const subscriptionInvoice = Boolean(invoice && subscriptionId);
    const relevant = (eventType === "checkout.session.completed" && obj.mode === "subscription") ||
      ["customer.subscription.created", "customer.subscription.updated", "customer.subscription.deleted", "customer.subscription.paused", "customer.subscription.resumed"].includes(eventType) ||
      (subscriptionInvoice && (
        eventType === "invoice.payment_succeeded" || eventType === "invoice.paid" ||
        eventType === "invoice.payment_failed" || eventType === "invoice.payment_action_required"
      ));
    // Checkout workspace references must agree; never silently prefer metadata
    // over a conflicting client_reference_id when assigning paid access.
    if (checkout?.mode === "subscription" && obj.metadata?.workspace_id &&
        checkout.client_reference_id && obj.metadata.workspace_id !== checkout.client_reference_id) {
      throw new Error("Stripe checkout workspace references disagree");
    }
    let workspaceId = metadataWorkspaceId(obj.metadata) ||
      (typeof checkout?.client_reference_id === "string" && checkout.client_reference_id.trim()
        ? checkout.client_reference_id.trim()
        : null) ||
      metadataWorkspaceId(invoice?.parent?.subscription_details?.metadata) ||
      metadataWorkspaceId(subscription?.metadata) ||
      null;
    if (relevant && !workspaceId && customerId) {
      const { data: row, error: mappingError } = await admin.from("workspace_subscriptions").select("workspace_id")
        .eq("provider_customer_id", customerId).maybeSingle();
      if (mappingError) throw mappingError;
      workspaceId = row?.workspace_id || null;
    }
    if (relevant && !workspaceId && subscriptionId) {
      const { data: row, error: mappingError } = await admin.from("workspace_subscriptions").select("workspace_id")
        .eq("provider_subscription_id", subscriptionId).maybeSingle();
      if (mappingError) throw mappingError;
      workspaceId = row?.workspace_id || null;
    }
    if (relevant && !workspaceId && subscriptionId) {
      const response = await fetch("https://api.stripe.com/v1/subscriptions/" + encodeURIComponent(subscriptionId), {
        headers: { Authorization: "Bearer " + stripeSecret },
        signal: AbortSignal.timeout(12000),
      });
      const body = await response.json().catch(() => null);
      if (response.ok) workspaceId = metadataWorkspaceId(body?.metadata);
    }
    if (relevant && !workspaceId && typeof customerId === "string" && /^cus_[a-zA-Z0-9]+$/.test(customerId)) {
      const response = await fetch("https://api.stripe.com/v1/customers/" + encodeURIComponent(customerId), {
        headers: { Authorization: "Bearer " + stripeSecret },
        signal: AbortSignal.timeout(12000),
      });
      const body = await response.json().catch(() => null);
      if (response.ok) workspaceId = metadataWorkspaceId(body?.metadata);
    }
    // A valid Stripe signature does not authorize changing another workspace's billing row.
    // Reject conflicts between event metadata and established provider identifiers.
    if (relevant && workspaceId && (customerId || subscriptionId)) {
      for (const [column, providerId] of [["provider_customer_id", customerId], ["provider_subscription_id", subscriptionId]] as const) {
        if (!providerId) continue;
        const { data: mapped, error: mappingError } = await admin.from("workspace_subscriptions")
          .select("workspace_id").eq(column, providerId).maybeSingle();
        if (mappingError) throw mappingError;
        if (mapped && mapped.workspace_id !== workspaceId) throw new Error("Stripe provider identifier belongs to a different workspace");
      }
    }
    if (relevant && !workspaceId) {
      console.error("Skipping Stripe event before a workspace mapping exists", event.id, eventType);
      return await completeAndSkip("unmapped_workspace");
    }
    if (workspaceId && relevant) {
      // Reconcile against Stripe's current state: webhook snapshots can arrive out of order.
      let liveSubscription: any = null;
      if (subscriptionId) {
        const response = await fetch("https://api.stripe.com/v1/subscriptions/" + encodeURIComponent(subscriptionId), {
          headers: { Authorization: "Bearer " + stripeSecret },
          signal: AbortSignal.timeout(12000),
        });
        const body = await response.json().catch(() => null);
        if (!response.ok) {
          // Stripe may no longer return a deleted subscription. A signed deletion
          // event is only allowed to move entitlement state to canceled, never active.
          if (response.status === 404 && eventType === "customer.subscription.deleted") {
            liveSubscription = { ...subscription, status: "canceled" };
          } else if (response.status === 404 && (invoice || checkout)) {
            console.warn("Skipping late invoice/checkout event for deleted Stripe subscription", event.id, eventType, subscriptionId);
            return await completeAndSkip("subscription_deleted_404");
          } else {
            throw new Error(body?.error?.message || "Could not retrieve subscription from Stripe");
          }
        } else {
          liveSubscription = body;
        }
      }
      const allowedStatuses = new Set(["trialing", "active", "past_due", "canceled", "unpaid", "incomplete", "incomplete_expired", "paused"]);
      const status = liveSubscription?.status;
      if (typeof status !== "string" || !allowedStatuses.has(status)) {
        throw new Error("Invalid current Stripe subscription status");
      }
      const periodDate = (value: unknown): string | null => {
        if (value === undefined || value === null) return null;
        if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 ||
            value > 8640000000) throw new Error("Invalid Stripe subscription period timestamp");
        return new Date(value * 1000).toISOString();
      };
      const periodStart = periodDate(subscriptionPeriodValue(liveSubscription, "current_period_start"));
      const periodEnd = periodDate(subscriptionPeriodValue(liveSubscription, "current_period_end"));
      const cancellationValue = liveSubscription?.cancel_at_period_end;
      if (cancellationValue !== undefined && cancellationValue !== null && typeof cancellationValue !== "boolean") {
        throw new Error("Invalid Stripe cancellation flag");
      }
      const cancelAtPeriodEnd = cancellationValue ?? false;
      // Never write an entitlement using a mismatched provider response.
      // A stale/malformed API response must not redirect billing identities.
      if (!liveSubscription || typeof liveSubscription.id !== "string" || liveSubscription.id !== subscriptionId) {
        throw new Error("Stripe subscription response identifier mismatch");
      }
      const liveCustomerId = typeof liveSubscription.customer === "string"
        ? liveSubscription.customer : liveSubscription.customer?.id;
      if (typeof liveCustomerId !== "string" || !liveCustomerId.startsWith("cus_")) {
        throw new Error("Stripe subscription response is missing a valid customer identifier");
      }
      if (customerId && customerId !== liveCustomerId) {
        throw new Error("Stripe subscription customer identifier mismatch");
      }
      // The event may omit its customer ID. In that case its earlier mapping
      // checks never covered the customer returned by Stripe's live API.
      // Resolve that live customer before allowing a workspace entitlement write.
      const { data: liveCustomerMapping, error: liveCustomerMappingError } = await admin
        .from("workspace_subscriptions").select("workspace_id")
        .eq("provider_customer_id", liveCustomerId).maybeSingle();
      if (liveCustomerMappingError) throw liveCustomerMappingError;
      if (liveCustomerMapping && liveCustomerMapping.workspace_id !== workspaceId) {
        throw new Error("Stripe live customer belongs to a different workspace");
      }
      // A subscription's authenticated Stripe metadata must not contradict the
      // workspace selected from the signed event or existing provider mappings.
      const liveWorkspaceId = liveSubscription.metadata?.workspace_id;
      if (liveWorkspaceId && liveWorkspaceId !== workspaceId) {
        throw new Error("Stripe live subscription belongs to a different workspace");
      }
      // Only trusted subscription metadata may select a plan. Do not accept
      // arbitrary plan keys copied from stale checkout or event payloads.
      const livePlanKey = liveSubscription.metadata?.plan_key;
      if (livePlanKey !== undefined && (typeof livePlanKey !== "string" || !/^[a-z][a-z0-9_]{0,63}$/.test(livePlanKey))) {
        throw new Error("Invalid Stripe subscription plan key");
      }
      // Stripe subscription state is authoritative for the plan. An event's
      // historical metadata must not overwrite current plan information.
      if (!livePlanKey && (obj.metadata?.plan_key || checkout?.metadata?.plan_key)) {
        throw new Error("Stripe subscription plan metadata is missing from current provider state");
      }
      const providerSubscriptionId = liveSubscription.id;
      const providerCustomerId = liveCustomerId;
      const livePriceId = liveSubscription?.items?.data?.[0]?.price?.id;
      const resolvedTier = resolveLooseEndsTier({
        priceId: livePriceId,
        metadataPlanKey: liveSubscription?.metadata?.plan_key || obj.metadata?.plan_key || checkout?.metadata?.plan_key,
        metadataTier: liveSubscription?.metadata?.tier || obj.metadata?.tier || checkout?.metadata?.tier,
        mode: "subscription",
      });
      const planKey = resolvedTier.dbPlanKey;
      // The live Stripe lookup is authoritative. A delayed deletion webhook must
      // not cancel a subscription that Stripe currently reports as active.
      // The 404 fallback above already sets canceled when the subscription is gone.
      // Do not turn a currently active subscription past_due solely because a
      // delayed invoice failure event arrived after recovery. The live Stripe
      // subscription status is the source of truth for entitlement state.
      // The database checks this worker's lease and commits entitlement +
      // event completion atomically. A stale worker cannot write after takeover.
      const { data: applied, error: upsertError } = await admin.rpc("apply_stripe_subscription_event", {
        p_event_id: event.id, p_token: claimToken, p_workspace_id: workspaceId,
        p_customer_id: providerCustomerId, p_subscription_id: providerSubscriptionId,
        p_plan_key: planKey, p_status: status, p_period_start: periodStart,
        p_period_end: periodEnd, p_cancel_at_period_end: cancelAtPeriodEnd,
        p_event_created: event.created,
      });
      if (upsertError) {
        throw new Error("Stripe entitlement update failed: " + upsertError.message);
      }
      if (applied !== true) {
        throw new Error("Stripe processing lease expired before entitlement update");
      }
      return json({ received: true, tier: resolvedTier.tier });
    }
    if (isRefundEvent) {
      let refundWorkspaceId: string | null =
        typeof obj.metadata?.workspace_id === "string" && obj.metadata.workspace_id.trim()
          ? obj.metadata.workspace_id.trim()
          : null;
      if (!refundWorkspaceId && customerId) {
        const { data: custSub, error: custSubErr } = await admin
          .from("workspace_subscriptions")
          .select("workspace_id")
          .eq("provider_customer_id", customerId)
          .maybeSingle();
        if (custSubErr) throw custSubErr;
        refundWorkspaceId = (custSub as { workspace_id?: string | null } | null)?.workspace_id ?? null;
      }
      const refundList = Array.isArray(obj.refunds?.data) ? (obj.refunds.data as Array<Record<string, unknown>>) : [];
      const firstRefund = refundList[0] ?? {};
      const rawChargeId =
        typeof obj.charge === "string"
          ? obj.charge
          : typeof obj.id === "string" && obj.id.startsWith("ch_")
            ? obj.id
            : null;
      const rawRefundId =
        typeof obj.id === "string" && obj.id.startsWith("re_")
          ? obj.id
          : typeof firstRefund.id === "string"
            ? firstRefund.id
            : null;
      const rawRefundedCents =
        typeof obj.amount_refunded === "number"
          ? obj.amount_refunded
          : typeof obj.amount === "number"
            ? obj.amount
            : 0;
      const amountRefundedCents =
        Number.isSafeInteger(rawRefundedCents) && rawRefundedCents >= 0 ? rawRefundedCents : 0;
      const currency =
        typeof obj.currency === "string" && obj.currency.trim()
          ? obj.currency.trim().toLowerCase()
          : "usd";
      const refundStatus =
        typeof obj.status === "string" && obj.status.trim()
          ? obj.status.trim()
          : eventType === "charge.refunded"
            ? "succeeded"
            : "updated";

      const refundReason =
        typeof firstRefund.reason === "string"
          ? firstRefund.reason
          : typeof obj.reason === "string"
            ? obj.reason
            : null;
      const resolvedChargeId =
        rawChargeId || (typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : event.id);

      const { error: refundErr } = await admin.from("stripe_refund_events").upsert(
        {
          stripe_event_id: event.id,
          workspace_id: refundWorkspaceId,
          provider_customer_id: customerId ?? null,
          charge_id: resolvedChargeId,
          refund_id: rawRefundId,
          amount_refunded_cents: amountRefundedCents,
          currency,
          reason: refundReason,
          refund_status: refundStatus,
        },
        { onConflict: "stripe_event_id" },
      );
      if (refundErr) throw refundErr;
    }
    const INVOICE_UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const metaInvoiceId = typeof obj.metadata?.invoice_id === "string" ? obj.metadata.invoice_id.trim() : "";
    const metaWorkspaceId = typeof obj.metadata?.workspace_id === "string" ? obj.metadata.workspace_id.trim() : "";
    const isInvoicePaymentEvent =
      !relevant &&
      !isRefundEvent &&
      INVOICE_UUID_PATTERN.test(metaInvoiceId) &&
      INVOICE_UUID_PATTERN.test(metaWorkspaceId) &&
      ((eventType === "checkout.session.completed" && obj.mode === "payment" && obj.payment_status === "paid") ||
        eventType === "payment_intent.succeeded");

    if (isInvoicePaymentEvent) {
      const rawAmountCents =
        typeof obj.amount_total === "number"
          ? obj.amount_total
          : typeof obj.amount_received === "number"
            ? obj.amount_received
            : typeof obj.amount === "number"
              ? obj.amount
              : 0;
      if (!Number.isSafeInteger(rawAmountCents) || rawAmountCents <= 0) {
        throw new Error("Stripe invoice payment event has invalid integer cent amount");
      }
      const rawPaymentIntentId =
        typeof obj.payment_intent === "string"
          ? obj.payment_intent
          : typeof obj.id === "string" && obj.id.startsWith("pi_")
            ? obj.id
            : null;
      const paymentMethodTypes = Array.isArray(obj.payment_method_types) ? obj.payment_method_types : [];
      const chargeMethodType =
        typeof obj.latest_charge?.payment_method_details?.type === "string"
          ? obj.latest_charge.payment_method_details.type
          : typeof obj.payment_method_details?.type === "string"
            ? obj.payment_method_details.type
            : null;
      const isAchPayment =
        chargeMethodType === "us_bank_account" ||
        (paymentMethodTypes.includes("us_bank_account") && !paymentMethodTypes.includes("card"));
      const paymentMethod = isAchPayment ? "stripe_ach" : "stripe_card";
      const rawPaymentType =
        typeof obj.metadata?.payment_type === "string" ? obj.metadata.payment_type.trim() : "final";
      const paymentType = ["deposit", "partial", "final", "credit_memo"].includes(rawPaymentType)
        ? rawPaymentType
        : "final";
      const invoiceIdempotencyKey = rawPaymentIntentId
        ? "stripe:" + rawPaymentIntentId
        : "stripe_evt:" + event.id;

      const { error: invoicePayErr } = await admin.rpc("record_invoice_payment_atomic", {
        p_workspace_id: metaWorkspaceId,
        p_invoice_id: metaInvoiceId,
        p_amount_cents: rawAmountCents,
        p_payment_type: paymentType,
        p_payment_method: paymentMethod,
        p_stripe_payment_intent_id: rawPaymentIntentId,
        p_notes: `Stripe ${eventType} (${event.id})`,
        p_idempotency_key: invoiceIdempotencyKey,
        p_actor_user_id: null,
      });
      if (invoicePayErr) throw invoicePayErr;
    }
    let resolvedPaymentTier: LooseEndsTierKey | undefined;
    if (!relevant && !isRefundEvent && !isInvoicePaymentEvent && checkout?.mode === "payment" && checkout.payment_status === "paid") {
      const paymentPriceId = checkout?.line_items?.data?.[0]?.price?.id ?? obj.metadata?.price_id;
      resolvedPaymentTier = resolveLooseEndsTier({
        priceId: paymentPriceId,
        metadataPlanKey: obj.metadata?.plan_key,
        metadataTier: obj.metadata?.tier,
        amountTotal: obj.amount_total,
        mode: "payment",
      }).tier;
    }
    const { data: completed, error: completionError } = await admin.rpc("finish_stripe_webhook_event", {
      p_event_id: event.id, p_token: claimToken, p_error: null,
    });
    if (completionError || completed !== true) throw new Error("Stripe webhook processing lease expired before completion");
    return json({ received: true, ...(resolvedPaymentTier ? { tier: resolvedPaymentTier } : {}) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Processing failed";
    console.error("Stripe webhook processing failed", event.id, message);
    const { error: finishError } = await admin.rpc("finish_stripe_webhook_event", {
      p_event_id: event.id, p_token: claimToken, p_error: message,
    });
    if (finishError) console.error("Could not record Stripe webhook failure", finishError);
    return json({ error: "Webhook processing failed." }, 500);
  }
});
