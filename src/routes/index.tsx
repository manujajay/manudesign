import { createFileRoute, Link } from "@tanstack/react-router";
import editorialChromatic from "@/assets/showcase/editorial-chromatic.jpg";
import warmAnalogFilm from "@/assets/showcase/warm-analog-film.jpg";
import appleMinimal from "@/assets/showcase/apple-minimal.jpg";
import nikeBold from "@/assets/showcase/nike-bold.jpg";
import aesopJacquemus from "@/assets/showcase/aesop-jacquemus.jpg";
import bartlettEditorial from "@/assets/showcase/bartlett-editorial.jpg";

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    meta: [
      { title: "Manu Design — Open-source AI design workflow engine" },
      {
        name: "description",
        content:
          "Open-source AI design workflow engine for teams. Generate beautiful, editable, on-brand images, videos, and marketing assets. Brand-aware. Text-overlay-native. Export-ready.",
      },
      { property: "og:title", content: "Manu Design — Open-source AI design workflow engine" },
      {
        property: "og:description",
        content:
          "Open-source AI design workflow engine for teams. Generate beautiful, editable, on-brand images, videos, and marketing assets. Brand-aware. Text-overlay-native. Export-ready.",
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
];

function Landing() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="font-semibold tracking-tight">Manu Design</div>
        <nav className="flex items-center gap-3 text-sm">
          <a
            href="https://github.com/manujajay/manudesign"
            target="_blank"
            rel="noreferrer"
            className="rounded-md border border-input px-3 py-1.5 hover:bg-accent"
          >
            GitHub
          </a>
          <Link
            to="/studio"
            className="rounded-md bg-primary px-3 py-1.5 text-primary-foreground hover:bg-primary/90"
          >
            Open Studio
          </Link>
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-6 pt-16 pb-24 text-center">
        <p className="mb-4 text-xs uppercase tracking-[0.25em] text-muted-foreground">
          Open-source · MIT · Bring your own fal.ai key
        </p>
        <h1 className="text-5xl font-semibold tracking-tight md:text-7xl">
          AI design workflows,
          <br />
          on brand, on demand.
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-base text-muted-foreground md:text-lg">
          The open-source workflow engine for generating beautiful, editable,
          on-brand business assets — social posts, ads, pitch visuals,
          thumbnails, short-form video — with brand-aware style presets and
          a built-in text-overlay editor. No account, no cloud, just your
          fal.ai key.
        </p>
        <div className="mt-10 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <Link
            to="/studio"
            className="rounded-md bg-primary px-5 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Open Studio
          </Link>
          <a
            href="https://github.com/manujajay/manudesign#quick-start"
            target="_blank"
            rel="noreferrer"
            className="rounded-md border border-input px-5 py-3 text-sm font-medium hover:bg-accent"
          >
            Setup in 60 seconds
          </a>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          Star us on{" "}
          <a
            href="https://github.com/manujajay/manudesign"
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2"
          >
            GitHub
          </a>{" "}
          if you find it useful.
        </p>
      </main>

      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="mb-8 flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">A taste of the system</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Curated style presets baked into the studio. Add your own in
              <code className="ml-1 rounded bg-muted px-1 py-0.5 text-xs">
                src/lib/marketing-styles.ts
              </code>
              .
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
        MIT licensed · © {new Date().getFullYear()}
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
