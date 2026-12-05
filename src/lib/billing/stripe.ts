import "server-only";
import Stripe from "stripe";
import { billingMode } from "./config";

let client: Stripe | null = null;

/** The Stripe client, or null when billing is off. Server-only: the secret key never reaches the browser. */
export function stripe(): Stripe | null {
  if (billingMode() === "off") return null;
  client ??= new Stripe(process.env.STRIPE_SECRET_KEY!);
  return client;
}
