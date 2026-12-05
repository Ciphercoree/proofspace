/** Which email preference each notification kind falls under. */
export type EmailCategory = "messages" | "applications" | "invitations" | "verification" | "community";

export const KIND_CATEGORY: Record<string, EmailCategory> = {
  message: "messages",
  application_received: "applications",
  application_status: "applications",
  application_withdrawn: "applications",
  opportunity_invite: "invitations",
  team_invite: "invitations",
  project_invite: "invitations",
  credential_offer: "invitations",
  verification: "verification",
  follow: "community",
  comment: "community",
};

export const CATEGORY_LABEL: Record<EmailCategory, { label: string; hint: string }> = {
  messages: { label: "Messages", hint: "New messages about an application." },
  applications: { label: "Applications", hint: "Status changes, and new applications to your organisation." },
  invitations: { label: "Invitations", hint: "Invitations to apply, to join a team or a project, and credential offers." },
  verification: { label: "Verification", hint: "Decisions on repository checks, human reviews and credentials." },
  community: { label: "Follows and comments", hint: "Someone followed you or commented on your work. Off by default." },
};

export type EmailSettings = {
  email_enabled: boolean;
  email_messages: boolean;
  email_applications: boolean;
  email_invitations: boolean;
  email_verification: boolean;
  email_community: boolean;
};

export const DEFAULT_SETTINGS: EmailSettings = {
  email_enabled: true, email_messages: true, email_applications: true, email_invitations: true, email_verification: true, email_community: false,
};

/** Whether a notification should be emailed, given the person's settings. */
export function wantsEmail(kind: string, s: EmailSettings | null | undefined): boolean {
  const settings = s ?? DEFAULT_SETTINGS;
  const cat = KIND_CATEGORY[kind];
  if (!cat || !settings.email_enabled) return false;
  return settings[`email_${cat}`];
}
