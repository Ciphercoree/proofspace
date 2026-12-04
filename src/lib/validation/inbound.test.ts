import { describe, expect, it } from "vitest";
import { contactSchema, earlyAccessSchema, fieldErrors, inboundSchema } from "./inbound";

const contact = {
  kind: "contact",
  name: "Ada",
  email: "ADA@Example.com ",
  topic: "employer",
  message: "We would like to publish an internship.",
  website: "",
};
const early = { kind: "early_access", name: "Ada", email: "ada@example.com", role: "developer", consent: true, website: "" };

describe("contact schema", () => {
  it("accepts a valid message and normalises the email", () => {
    const r = contactSchema.parse(contact);
    expect(r.email).toBe("ada@example.com");
    expect(r.organization).toBe("");
  });
  it("rejects short messages, bad emails and unknown topics", () => {
    const r = contactSchema.safeParse({ ...contact, message: "hi", email: "nope", topic: "spam" });
    expect(r.success).toBe(false);
    const errs = fieldErrors(r.error!);
    expect(Object.keys(errs).sort()).toEqual(["email", "message", "topic"]);
  });
  it("rejects a filled honeypot", () => {
    expect(contactSchema.safeParse({ ...contact, website: "http://spam" }).success).toBe(false);
  });
  it("trims whitespace-only names to empty and rejects them", () => {
    expect(contactSchema.safeParse({ ...contact, name: "   " }).success).toBe(false);
  });
});

describe("early access schema", () => {
  it("accepts a valid sign-up and defaults the plan to free", () => {
    expect(earlyAccessSchema.parse(early).plan).toBe("free");
  });
  it("requires explicit consent", () => {
    const r = earlyAccessSchema.safeParse({ ...early, consent: false });
    expect(r.success).toBe(false);
    expect(fieldErrors(r.error!).consent).toMatch(/confirm/);
  });
  it("rejects roles outside the list", () => {
    expect(earlyAccessSchema.safeParse({ ...early, role: "admin" }).success).toBe(false);
  });
});

describe("inbound union", () => {
  it("routes by kind and rejects unknown kinds", () => {
    expect(inboundSchema.parse(early).kind).toBe("early_access");
    expect(inboundSchema.safeParse({ ...early, kind: "admin" }).success).toBe(false);
  });
});
