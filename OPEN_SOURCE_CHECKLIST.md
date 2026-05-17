# Open Source Prep Checklist

Run through this **before** flipping the repo to public.

## 1. Audit git history for leaked secrets

```bash
# Search every commit for likely secret patterns
git log -p --all | grep -iE "(fal_[a-z0-9]{20,}|sk-[a-z0-9]{20,}|service_role|eyJhbGciOi[A-Za-z0-9_-]{40,}|MAVEY_API_KEY *= *['\"]?[A-Za-z0-9]{16,})"

# Also grep blob contents directly
git rev-list --all | xargs -I{} git grep -nE "fal_|sk-live|service_role" {} 2>/dev/null
```

If anything matches:
- **Rotate the key immediately** (FAL dashboard, Supabase project settings, regenerate `MAVEY_API_KEY`).
- Optionally rewrite history with `git filter-repo --replace-text` — but rotating is usually enough and far less disruptive.

## 2. Confirm `.gitignore`

`.env`, `.env.local`, `.env.*.local` must be ignored. `.env.example` is safe to commit.

```bash
grep -E "^\.env" .gitignore
```

## 3. Strip the live backend

The current repo points at **your** Supabase project. Before publishing:
- Move `supabase/migrations/` ✓ already shipped — schema is fine.
- Do **not** ship a database dump or `assets.json` rows that contain customer prompts/PII.
- The `generation_logs` table contains user prompts, IPs, and User-Agents. Truncate or exclude from any seed data.

## 4. Swap brand defaults (optional but recommended)

The repo currently defaults to `the/ AI INTERNSHIP` brand copy in compose templates and the demo landing page. Either:
- Leave it as a "real example" and document how to override (recommended — proof it works), or
- Replace with neutral "Acme Studio" placeholders.

## 5. Add license

Pick one:
- **MIT** — most adoption, anyone can fork & resell.
- **AGPL-3.0** — forces hosted forks to open-source their changes (better if you fear an AWS-style fork).
- **Elastic License 2.0** — prevents commercial SaaS resale.

```bash
curl -o LICENSE https://raw.githubusercontent.com/spdx/license-list-data/main/text/MIT.txt
```

## 6. Add `README.md`, `.env.example`, `CONTRIBUTING.md`

`README.md` and `.env.example` are in this PR. Add a short `CONTRIBUTING.md` if you want PRs.

## 7. Lock down `MAVEY_API_KEY`

After publishing, anyone who saw your old key in any chat/screenshot can hit your API. **Rotate it** in Lovable Cloud → Secrets, redeploy.

## 8. Disable preview-link sharing in the public repo's README

Don't include `id-preview--*.lovable.app` URLs — those expose your editor instance.

## 9. Final smoke test

```bash
# Clone fresh, install, run with only .env.example values filled in
git clone <repo> /tmp/test-clone && cd /tmp/test-clone
cp .env.example .env  # fill in test keys
bun install && bun run dev
```
