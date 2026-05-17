// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, cloudflare (build-only),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... } }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import wasm from "vite-plugin-wasm";

// Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
// @cloudflare/vite-plugin builds from this — wrangler.jsonc main alone is insufficient.
export default defineConfig({
  tanstackStart: {
    server: { entry: "server" },
    // Extend the default client import-protection so any *.server.{ts,tsx,js,jsx}
    // module (e.g. rasterize.server.ts which pulls in a .wasm) can't leak into
    // the client bundle via routeTree-discovered server routes.
    importProtection: {
      behavior: "error",
      client: {
        files: ["**/server/**", "**/*.server.{ts,tsx,js,jsx}"],
        specifiers: ["server-only"],
      },
    },
  },
  vite: {
    // vite-plugin-wasm lets the Worker bundle the resvg-wasm binary as a
    // WebAssembly.Module (handles wasm-bindgen's "wbg" imports). Only needed
    // in the SSR/Worker graph — client never reaches the .wasm thanks to the
    // import-protection above.
    plugins: [wasm()],
  },
});
