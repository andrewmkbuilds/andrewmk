import { useEffect } from "react";
import type { QueryClient } from "@tanstack/react-query";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  HeadContent,
  Outlet,
  Scripts,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { ScrollToTop } from "@/components/ScrollToTop";
import NotFound from "@/pages/NotFound";
import { reportLovableError } from "@/lib/lovable-error-reporting";
import { AUTHOR, personJsonLd, websiteJsonLd } from "@/data/seo";

import appCss from "../styles.css?url";

// Sitewide identity graph: one Person node and one WebSite node, both carrying
// stable @ids that every page-level schema block references.
const personLd = JSON.stringify(personJsonLd());
const websiteLd = JSON.stringify(websiteJsonLd());

// Google tag (GA4). Declared on the root route, so it is emitted exactly once on
// every page — including the prerendered deploy build. This is the stock gtag.js
// snippet: the inline half only queues commands into `dataLayer`, so it does not
// depend on the async library having arrived yet.
const GA_MEASUREMENT_ID = "G-S26JLKHBRS";
const gtagLoader = [
  "window.dataLayer=window.dataLayer||[];",
  "function gtag(){dataLayer.push(arguments);}",
  "gtag('js',new Date());",
  `gtag('config',${JSON.stringify(GA_MEASUREMENT_ID)});`,
].join("");

// Impact.com affiliate tracking. Declared on the root route so the snippet sits
// in the <head> exactly once (the homepage included) and Impact's Add Website
// verification can find it. The inline half only registers the global queue and
// the two calls; the tracker library itself loads async from Impact's CDN.
const IMPACT_TRACKING_SCRIPT =
  "(function(i,m,p,a,c,t){c.ire_o=p;c[p]=c[p]||function(){(c[p].a=c[p].a||[]).push(arguments)};t=a.createElement(m);var z=a.getElementsByTagName(m)[0];t.async=1;t.src=i;z.parentNode.insertBefore(t,z)})('https://utt.impactcdn.com/P-A6598655-8583-4c49-9219-a8af2515e1871.js','script','impactStat',document,window);impactStat('transformLinks');impactStat('trackImpression');";

// Impact's CDN refuses the tag request from the sandbox (403), which Chrome
// reports as a blocked script, so the tag is skipped only in preview mode.
// Production builds — the ones Impact's "Add Website" check loads — ship it.
const impactTrackingEnabled = (() => {
  try {
    return process.env["BASE44_PREVIEW_MODE"] !== "1";
  } catch {
    return true;
  }
})();

// Inject the public Supabase config (URL + publishable key) from server-side
// process.env into the browser at runtime, so the client works even when the
// VITE_ build-time variables aren't set (e.g. in a preview sandbox).
const supabaseBootstrap = (() => {
  try {
    const url = process.env["SUPABASE_URL"] || "";
    const publishableKey = process.env["SUPABASE_PUBLISHABLE_KEY"] || "";
    if (!url || !publishableKey) return "";
    return `window.__SUPABASE_CONFIG__=${JSON.stringify({ url, publishableKey })};`;
  } catch {
    return "";
  }
})();

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
  {
    head: () => ({
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1.0" },
        // Matches the room the site renders in and the manifest's theme colour,
        // so the browser chrome on mobile continues the page surface.
        { name: "theme-color", content: "#080D19" },
        {
          title: "Andrew Mathews Kalathil | 14-Year-Old Developer & AI Builder",
        },
        {
          name: "description",
          content:
            "Meet Andrew Mathews Kalathil, a 14-year-old student developer from Dubai building full-stack applications, AI tools, automation systems and technology projects.",
        },
        { name: "author", content: AUTHOR },
        {
          name: "google-site-verification",
          content: "N0LjBnLEMo8ZqJ1lwaVLoswy8UkfIXMwgdfk35YEY-s",
        },
        {
          name: "Google-Site-Verification",
          content: "uEoWQOpt1nytKyk_9WlQU6iTrvkXo7Peuln1-OrCufs",
        },
      ],
      links: [
        // Brand marks come from img.logo.dev when a publishable token is
        // configured (src/components/ui/BrandLogo.tsx). The ribbon and social
        // rows request them immediately, so opening the connection with the
        // document saves a DNS + TLS round trip on the first mark. Read from the
        // env directly: importing `logoDevEnabled` would pull the whole brand
        // registry into the entry chunk.
        ...(import.meta.env["VITE_LOGO_DEV_TOKEN"]
          ? [{ rel: "preconnect", href: "https://img.logo.dev" }]
          : []),
        // Fonts are self-hosted (src/styles/fonts.css). Preloading the two faces
        // that set the first screen — the Sora display headline and the Inter
        // body text — starts them with the stylesheet instead of after it, so
        // the LCP text does not wait for a second round trip. `crossOrigin` is
        // required on font preloads even for same-origin files.
        {
          rel: "preload",
          href: "/fonts/sora-latin.woff2",
          as: "font",
          type: "font/woff2",
          crossOrigin: "anonymous",
        },
        {
          rel: "preload",
          href: "/fonts/inter-latin.woff2",
          as: "font",
          type: "font/woff2",
          crossOrigin: "anonymous",
        },
        { rel: "stylesheet", href: appCss },
        { rel: "icon", type: "image/png", href: "/favicon.png" },
        {
          rel: "apple-touch-icon",
          sizes: "192x192",
          href: "/icons/icon-192.png",
        },
        { rel: "manifest", href: "/site.webmanifest" },
      ],
      scripts: [
        // First in <head>: the tag library, then the inline config that queues it.
        {
          async: true,
          src: `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`,
        },
        { type: "text/javascript", children: gtagLoader },
        ...(impactTrackingEnabled
          ? [{ type: "text/javascript", children: IMPACT_TRACKING_SCRIPT }]
          : []),
        ...(supabaseBootstrap
          ? [{ type: "text/javascript", children: supabaseBootstrap }]
          : []),
        { type: "application/ld+json", children: personLd },
        { type: "application/ld+json", children: websiteLd },
      ],
    }),
    shellComponent: RootShell,
    component: RootComponent,
    notFoundComponent: NotFound,
    errorComponent: RootErrorComponent,
  },
);

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <ScrollToTop />
        <Outlet />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

function RootErrorComponent({ error, reset }: ErrorComponentProps) {
  const router = useRouter();

  console.error(error);

  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-md text-center">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
          Error
        </p>
        <h1 className="mt-4 text-3xl font-bold text-foreground">
          This page didn't load
        </h1>
        <p className="mt-3 text-muted-foreground">
          Something went wrong on our end. You can try again or head back home.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button
            className="font-mono"
            onClick={() => {
              router.invalidate();
              reset();
            }}
          >
            Try again
          </Button>
          <Button asChild variant="outline" className="font-mono">
            <a href="/">Go home</a>
          </Button>
        </div>
      </div>
    </div>
  );
}
