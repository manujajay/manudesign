export const ALLOWED_EMAILS = [
  "contact@example.com",
  "owner@example.com",
  "admin@example.com",
  "member@example.com",
  "owner@example.com",
];

export function isAllowed(email?: string | null): boolean {
  if (!email) return false;
  return ALLOWED_EMAILS.includes(email.toLowerCase().trim());
}
