import type Stripe from "stripe";
import { billingMode, planForPrice } from "@/lib/billing/config";
import { stripe } from "@/lib/billing/stripe";
import { subscriptionRow } from "@/lib/billing/sync";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * Stripe → PROOFSPACE. The only writer of subscriptions. Every request must
 * carry a valid Stripe signature; anything else is rejected before it is read.
 */
export async function POST(req: Request) {
  const client = stripe();
  const admin = supabaseAdmin();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!client || !admin || !secret) return new Response("Billing is not configured.", { status: 503 });

  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = await client.webhooks.constructEventAsync(body, req.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return new Response("Invalid signature.", { status: 400 });
  }
  // A test-mode deployment never acts on live events, and vice versa.
  if (event.livemode !== (billingMode() === "live")) return Response.json({ ignored: "mode mismatch" });

  let sub: Stripe.Subscription | null = null;
  if (event.type === "customer.subscription.created" || event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
    // Re-fetch so the stored state is the latest, whatever order events arrive in.
    sub = await client.subscriptions.retrieve(event.data.object.id).catch(() => event.data.object as Stripe.Subscription);
  } else if (event.type === "checkout.session.completed" && event.data.object.subscription) {
    const id = typeof event.data.object.subscription === "string" ? event.data.object.subscription : event.data.object.subscription.id;
    sub = await client.subscriptions.retrieve(id);
  } else {
    return Response.json({ ignored: event.type });
  }

  const row = subscriptionRow(sub, planForPrice);
  if (!row) return Response.json({ ignored: "not a PROOFSPACE plan" });
  const { error } = await admin.from("subscriptions").upsert(row, { onConflict: "stripe_subscription_id" });
  if (error) return new Response("Could not record the subscription.", { status: 500 }); // Stripe retries
  return Response.json({ received: true });
}
