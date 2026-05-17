import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isAllowed } from "@/lib/auth-allowlist";
import { MARKETING_STYLES } from "@/lib/marketing-styles";

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    meta: [
      { title: "Manu Design — The AI Internship" },
      {
        name: "description",
        content:
          "A private design studio for The AI Internship. Cinematic AI-generated marketing assets, on brand, on demand.",
      },
      { property: "og:title", content: "Manu Design — The AI Internship" },
      {
        property: "og:description",
        content: "Private design studio for The AI Internship.",
      },
    ],
  }),
});

const SHOWCASE = MARKETING_STYLES.filter((s) => s.id !== "none").slice(0, 9);

function Landing() {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSignedIn(isAllowed(data.session?.user?.email));
    });
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="font-semibold tracking-tight">Manu Design</div>
        <nav className="flex items-center gap-3 text-sm">
          {signedIn ? (
            <Link
              to="/studio"
              className="rounded-md bg-primary px-3 py-1.5 text-primary-foreground hover:bg-primary/90"
            >
              Open Studio
            </Link>
          ) : (
            <Link
              to="/login"
              className="rounded-md bg-primary px-3 py-1.5 text-primary-foreground hover:bg-primary/90"
            >
              Sign in
            </Link>
          )}
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-6 pt-16 pb-24 text-center">
        <p className="mb-4 text-xs uppercase tracking-[0.25em] text-muted-foreground">
          For The AI Internship
        </p>
        <h1 className="text-5xl font-semibold tracking-tight md:text-7xl">
          Premium AI design,
          <br />
          on brand, on demand.
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-base text-muted-foreground md:text-lg">
          A private studio crafting cinematic marketing imagery and video for The AI
          Internship — built by The AI Internship team.
        </p>
        <div className="mt-10 flex flex-col items-center gap-3">
          <a
            href="mailto:contact@example.com?subject=Manu%20Design%20access"
            className="rounded-md border border-input px-5 py-3 text-sm font-medium hover:bg-accent"
          >
            Contact contact@example.com for access
          </a>
          <p className="text-xs text-muted-foreground">
            Access is invite-only.
          </p>
        </div>
      </main>

      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="mb-8 flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">A taste of the system</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Curated style presets baked into the studio.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {SHOWCASE.map((s, i) => (
            <StyleCard key={s.id} label={s.label} accent={s.accent} hint={s.hint} idx={i} />
          ))}
        </div>
      </section>

      <footer className="mx-auto max-w-6xl px-6 py-10 text-center text-xs text-muted-foreground">
        Built by The AI Internship team · © {new Date().getFullYear()}
      </footer>
    </div>
  );
}

function StyleCard({
  label,
  accent,
  hint,
  idx,
}: {
  label: string;
  accent: string;
  hint: string;
  idx: number;
}) {
  // Deterministic gradient from the accent color so each card feels distinct
  // without requiring real imagery.
  const angle = (idx * 47) % 360;
  const bg = `radial-gradient(120% 90% at ${20 + ((idx * 13) % 60)}% ${
    25 + ((idx * 17) % 50)
  }%, ${accent} 0%, transparent 55%), linear-gradient(${angle}deg, #0a0a0a 0%, #1a1a1a 100%)`;
  return (
    <div className="group relative aspect-[4/5] overflow-hidden rounded-xl border border-border">
      <div className="absolute inset-0 transition-transform duration-700 group-hover:scale-105" style={{ background: bg }} />
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-4 text-left text-white">
        <div className="text-sm font-semibold">{label}</div>
        <div className="mt-1 line-clamp-2 text-xs text-white/70">{hint}</div>
      </div>
    </div>
  );
}
