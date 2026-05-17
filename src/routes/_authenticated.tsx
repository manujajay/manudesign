import { createFileRoute, Outlet, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isAllowed } from "@/lib/auth-allowlist";

export const Route = createFileRoute("/_authenticated")({
  component: AuthLayout,
});

function AuthLayout() {
  const navigate = useNavigate();
  const [state, setState] = useState<"loading" | "ok" | "denied">("loading");
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const check = (session: { user?: { email?: string | null } } | null) => {
      if (cancelled) return;
      const e = session?.user?.email ?? null;
      setEmail(e);
      if (!session) {
        navigate({ to: "/login" });
        return;
      }
      setState(isAllowed(e) ? "ok" : "denied");
    };
    const { data: sub } = supabase.auth.onAuthStateChange((_evt, session) => check(session));
    supabase.auth.getSession().then(({ data }) => check(data.session));
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [navigate]);

  if (state === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        Checking access…
      </div>
    );
  }

  if (state === "denied") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-6">
        <div className="max-w-md text-center space-y-4">
          <h1 className="text-2xl font-semibold">Access restricted</h1>
          <p className="text-sm text-muted-foreground">
            {email ? <><span className="font-mono">{email}</span> isn't on the access list.</> : "Your account isn't on the access list."}{" "}
            Reach out to Manu if you need access.
          </p>
          <div className="flex justify-center gap-2">
            <button
              onClick={async () => {
                await supabase.auth.signOut();
                navigate({ to: "/login" });
              }}
              className="rounded-md border border-input px-4 py-2 text-sm hover:bg-accent"
            >
              Sign out
            </button>
            <Link to="/" className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground hover:bg-primary/90">
              Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <Outlet />;
}
