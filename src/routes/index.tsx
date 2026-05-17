import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isAllowed } from "@/lib/auth-allowlist";
import editorialChromatic from "@/assets/showcase/editorial-chromatic.jpg";
import warmAnalogFilm from "@/assets/showcase/warm-analog-film.jpg";
import appleMinimal from "@/assets/showcase/apple-minimal.jpg";
import nikeBold from "@/assets/showcase/nike-bold.jpg";
import aesopJacquemus from "@/assets/showcase/aesop-jacquemus.jpg";
import bartlettEditorial from "@/assets/showcase/bartlett-editorial.jpg";
import mobileEditingClub from "@/assets/showcase/mobile-editing-club.jpg";
import jordiColinSamir from "@/assets/showcase/jordi-colin-samir.jpg";
import tiktokNative from "@/assets/showcase/tiktok-native.jpg";
import hormoziYellow from "@/assets/showcase/hormozi-yellow.jpg";
import garyVeeHustle from "@/assets/showcase/gary-vee-hustle.jpg";
import liquidDeath from "@/assets/showcase/liquid-death.jpg";
import mrbeastThumbnail from "@/assets/showcase/mrbeast-thumbnail.jpg";
import linearVercelSaas from "@/assets/showcase/linear-vercel-saas.jpg";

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

const SHOWCASE: { label: string; hint: string; src: string }[] = [
  { label: "Editorial Chromatic", hint: "Magazine cinema · saturated yet refined", src: editorialChromatic },
  { label: "Warm Analog Film", hint: "Portra 400 · soft amber sun", src: warmAnalogFilm },
  { label: "Bartlett Editorial", hint: "Founder portrait, tungsten chiaroscuro", src: bartlettEditorial },
  { label: "Aesop · Jacquemus", hint: "Plaster, sun, daily ritual", src: aesopJacquemus },
  { label: "Apple Minimal", hint: "Quiet product, perfect light", src: appleMinimal },
  { label: "Nike Bold", hint: "Heroic athlete, hard rim light", src: nikeBold },
  { label: "Liquid Death", hint: "Heavy metal product theatre", src: liquidDeath },
  { label: "Linear · Vercel SaaS", hint: "Premium developer product glow", src: linearVercelSaas },
  { label: "Mobile Editing Club", hint: "Creator pop, ring-light energy", src: mobileEditingClub },
  { label: "Jordi · Colin · Samir", hint: "Tech-doc duo thumbnail", src: jordiColinSamir },
  { label: "TikTok Native", hint: "Intimate handheld 9:16 vibe", src: tiktokNative },
  { label: "Hormozi Yellow", hint: "Bald, black tee, hard rim", src: hormoziYellow },
  { label: "Gary Vee Hustle", hint: "Mid-rant, red-lit warehouse", src: garyVeeHustle },
  { label: "MrBeast Thumbnail", hint: "Wide-eyed, money pile, viral", src: mrbeastThumbnail },
];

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
          {SHOWCASE.map((s) => (
            <StyleCard key={s.label} label={s.label} hint={s.hint} src={s.src} />
          ))}
        </div>
      </section>

      <footer className="mx-auto max-w-6xl px-6 py-10 text-center text-xs text-muted-foreground">
        Built by The AI Internship team · © {new Date().getFullYear()}
      </footer>
    </div>
  );
}

function StyleCard({ label, hint, src }: { label: string; hint: string; src: string }) {
  return (
    <div className="group relative aspect-[4/5] overflow-hidden rounded-xl border border-border bg-black">
      <img
        src={src}
        alt={label}
        loading="lazy"
        width={832}
        height={1024}
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-4 text-left text-white">
        <div className="text-sm font-semibold">{label}</div>
        <div className="mt-1 line-clamp-2 text-xs text-white/70">{hint}</div>
      </div>
    </div>
  );
}
