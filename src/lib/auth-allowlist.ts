// Email allow-list and admin gate, driven by env vars so each deployment
// can configure its own access policy without code changes.
//
//   VITE_ALLOWED_EMAILS — comma-separated. Empty/unset = allow everyone.
//   VITE_ADMIN_EMAILS   — comma-separated list of admin accounts.

function parseList(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

const ALLOWED_EMAILS = parseList(import.meta.env.VITE_ALLOWED_EMAILS);
const ADMIN_EMAILS = parseList(import.meta.env.VITE_ADMIN_EMAILS);

function norm(email?: string | null): string {
  return (email ?? "").toLowerCase().trim();
}

export function isAllowed(email?: string | null): boolean {
  const e = norm(email);
  if (!e) return false;
  if (ALLOWED_EMAILS.length === 0) return true;
  return ALLOWED_EMAILS.includes(e);
}

export function isAdmin(email?: string | null): boolean {
  const e = norm(email);
  if (!e) return false;
  return ADMIN_EMAILS.includes(e);
}
