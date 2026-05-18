export const ALLOWED_EMAILS = [
  "contact@example.com",
  "owner@example.com",
  "admin@example.com",
  "member@example.com",
  "owner@example.com",
];

export const ADMIN_EMAILS = ["owner@example.com"];

function norm(email?: string | null): string {
  return (email ?? "").toLowerCase().trim();
}

export function isAllowed(email?: string | null): boolean {
  const e = norm(email);
  return !!e && ALLOWED_EMAILS.includes(e);
}

export function isAdmin(email?: string | null): boolean {
  const e = norm(email);
  return !!e && ADMIN_EMAILS.includes(e);
}
