"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireMember } from "@/lib/auth/dal";
import { priceId, type Interval } from "@/lib/billing/config";
import { stripe } from "@/lib/billing/stripe";
import { ACTIVE_STATUSES } from "@/lib/billing/sync";
import { getStudio, getTeam } from "@/lib/data/studio";
import { rateLimit } from "@/lib/rate-limit";
import { site } from "@/lib/site";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { FormState } from "@/lib/validation/common";

/**
 * Checkout and the billing portal. Stripe hosts every payment screen, so card
 * details never touch PROOFSPACE. Subscriptions are recorded only when Stripe's
 * signed webhook confirms them.
 */

type Subject = { user_id: string } | { org_id: string };

async function customerFor(subject: Subject) {
  const client = stripe();
  const admin = supabaseAdmin();
  if (!client || !admin) return null;
  const key = "user_id" in subject ? "user_id" : "org_id";
  const value = "user_id" in subject ? subject.user_id : subject.org_id;
  const { data } = await admin.from("billing_customers").select("stripe_customer_id").eq(key, value).maybeSingle();
  if (data) return data.stripe_customer_id as string;
  const customer = await client.customers.create({ metadata: { [key]: value } });
  await admin.from("billing_customers").insert({ stripe_customer_id: customer.id, [key]: value });
  return customer.id;
}

async function hasActive(subject: Subject) {
  const admin = supabaseAdmin();
  if (!admin) return false;
  const key = "user_id" in subject ? "user_id" : "org_id";
  const value = "user_id" in subject ? subject.user_id : subject.org_id;
  const { data } = await admin.from("subscriptions").select("status").eq(key, value).in("status", ACTIVE_STATUSES).limit(1);
  return Boolean(data?.length);
}

const interval = z.enum(["month", "year"]);

export async function startProCheckout(_: FormState, fd: FormData): Promise<FormState> {
  const { user } = await requireMember("/dashboard/billing");
  const client = stripe();
  const parsed = interval.safeParse(fd.get("interval"));
  const price = parsed.success ? priceId("pro", parsed.data as Interval) : null;
  if (!client || !price) return { message: "Upgrades aren’t available yet." };
  if (!rateLimit(`checkout:${user.id}`, 10, 60 * 60_000).ok) return { message: "Too many attempts. Try again later." };
  const subject = { user_id: user.id };
  if (await hasActive(subject)) return { message: "You already have Pro. Manage it from the billing portal." };
  const customer = await customerFor(subject);
  if (!customer) return { message: "Upgrades aren’t available yet." };
  const session = await client.checkout.sessions.create({
    mode: "subscription",
    customer,
    client_reference_id: user.id,
    line_items: [{ price, quantity: 1 }],
    subscription_data: { metadata: subject },
    success_url: `${site.url}/dashboard/billing?checkout=success`,
    cancel_url: `${site.url}/dashboard/billing?checkout=cancelled`,
  });
  if (!session.url) return { message: "We couldn’t start checkout. Please try again." };
  redirect(session.url);
}

export async function startStudioCheckout(_: FormState, fd: FormData): Promise<FormState> {
  const { member } = await getStudio("/studio/billing");
  if (!member || member.role !== "owner") return { message: "Only organisation owners can manage billing." };
  const client = stripe();
  const parsed = z.object({ interval, seats: z.coerce.number().int().min(1).max(50) }).safeParse({ interval: fd.get("interval"), seats: fd.get("seats") });
  if (!parsed.success) return { message: "Choose between 1 and 50 seats.", fields: { seats: "1–50" } };
  const price = priceId("studio", parsed.data.interval);
  if (!client || !price) return { message: "Studio subscriptions aren’t available yet." };
  const used = (await getTeam(member.org.id)).filter((t) => t.role !== "invited").length;
  if (parsed.data.seats < used) return { message: `Your team already uses ${used} seats.`, fields: { seats: `At least ${used}.` } };
  const subject = { org_id: member.org.id };
  if (await hasActive(subject)) return { message: "Your organisation already has Studio. Manage it from the billing portal." };
  const customer = await customerFor(subject);
  if (!customer) return { message: "Studio subscriptions aren’t available yet." };
  const session = await client.checkout.sessions.create({
    mode: "subscription",
    customer,
    client_reference_id: member.org.id,
    line_items: [{ price, quantity: parsed.data.seats }],
    subscription_data: { metadata: subject },
    success_url: `${site.url}/studio/billing?checkout=success`,
    cancel_url: `${site.url}/studio/billing?checkout=cancelled`,
  });
  if (!session.url) return { message: "We couldn’t start checkout. Please try again." };
  redirect(session.url);
}

export async function openBillingPortal(fd: FormData) {
  const client = stripe();
  const admin = supabaseAdmin();
  if (!client || !admin) return;
  let subject: Subject;
  let back: string;
  if (fd.get("for") === "org") {
    const { member } = await getStudio("/studio/billing");
    if (!member || member.role !== "owner") return;
    subject = { org_id: member.org.id };
    back = "/studio/billing";
  } else {
    const { user } = await requireMember("/dashboard/billing");
    subject = { user_id: user.id };
    back = "/dashboard/billing";
  }
  const key = "user_id" in subject ? "user_id" : "org_id";
  const value = "user_id" in subject ? subject.user_id : subject.org_id;
  const { data } = await admin.from("billing_customers").select("stripe_customer_id").eq(key, value).maybeSingle();
  if (!data) return;
  const session = await client.billingPortal.sessions.create({ customer: data.stripe_customer_id, return_url: `${site.url}${back}` });
  redirect(session.url);
}
