import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useEffect } from "react";
import NotFound from "@/pages/not-found";

import { Layout } from "@/components/layout";
import Home from "@/pages/home";
import HVAC from "@/pages/hvac";
import Electrical from "@/pages/electrical";
import Financing from "@/pages/financing";
import About from "@/pages/about";
import Contact from "@/pages/contact";
import Emergency from "@/pages/emergency";
import ThankYou from "@/pages/thank-you";
import AdminLeads from "@/pages/admin-leads";
import Admin from "@/pages/admin";

// Canonical demo trail slug. Server-side hard-coded mapping in
// artifacts/api-server/src/scripts/seed-demo-trail.ts.
const DEMO_TRAIL_SLUG = "demo-abc123";
const DEMO_TRAIL_VISITOR_ID = "d3a51bea-1111-4ddd-9999-7770ab0c0001";
const DEMO_BANNER =
  "Public demo — synthetic data only. The real /admin is auth-gated. Append ?trail=demo-abc123 to pin one visitor's full journey.";

function readTrailParam(): string | null {
  if (typeof window === "undefined") return null;
  const trail = new URLSearchParams(window.location.search).get("trail");
  return trail && trail.length > 0 && trail.length < 64 ? trail : null;
}

function DemoAdmin() {
  const trail = readTrailParam();
  const leadsHref = trail
    ? `/demo/admin/leads?trail=${encodeURIComponent(trail)}`
    : "/demo/admin/leads";
  return (
    <Admin
      apiBase="/api/demo/admin"
      requireAuth={false}
      trail={trail}
      bannerText={DEMO_BANNER}
      leadsHref={leadsHref}
    />
  );
}

function DemoAdminLeads() {
  const trail = readTrailParam();
  return (
    <AdminLeads
      apiBase="/api/demo/admin"
      requireAuth={false}
      trail={trail}
      bannerText={DEMO_BANNER}
      hideSeedButton
      highlightVisitorId={trail === DEMO_TRAIL_SLUG ? DEMO_TRAIL_VISITOR_ID : null}
    />
  );
}

// ─── Attribution & Tracking Initialization ───────────────────────────────────
// Import the attribution capture function. This reads UTM params and click IDs
// from the URL on first visit and stores them in sessionStorage for the session.
import { captureAttribution } from "@/tracking/attribution";
import { trackPageView } from "@/tracking/events";
import { useSessionTracking } from "@/tracking/session-tracking";

const queryClient = new QueryClient();

/**
 * TrackingInit — captures attribution on mount and fires a virtual page_view
 * event on every SPA route change.
 *
 * WHY TRACK PAGE VIEWS IN REACT?
 * React is a Single-Page Application (SPA). The browser never does a real
 * page load when you navigate between routes — only the JavaScript changes.
 * GA4's automatic page_view tracking misses SPA navigations, so we manually
 * push a page_view to the dataLayer whenever the wouter location changes.
 */
function TrackingInit() {
  const [location] = useLocation();
  useSessionTracking();

  useEffect(() => {
    // Capture UTM params / click IDs on first render (first page load).
    // After first capture, subsequent calls return the stored session data.
    captureAttribution();
  }, []); // Run once on mount

  useEffect(() => {
    // Fire a virtual page_view event on every route change.
    // GTM picks this up and re-fires the GA4 pageview tag.
    trackPageView(location, document.title);
  }, [location]); // Re-run whenever the route changes

  return null; // This component renders nothing — it's a side-effect only
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/hvac" component={HVAC} />
      <Route path="/electrical" component={Electrical} />
      <Route path="/financing" component={Financing} />
      <Route path="/about" component={About} />
      <Route path="/contact" component={Contact} />
      <Route path="/emergency" component={Emergency} />
      {/* /thank-you — GA4 destination conversion page. Loads after lead form submission. */}
      <Route path="/thank-you" component={ThankYou} />
      {/* /admin — lead-intelligence dashboard (noindex, allowlisted admins only). */}
      <Route path="/admin">{() => <Admin />}</Route>
      {/* /admin/leads — full leads table (noindex, allowlisted admins only). */}
      <Route path="/admin/leads">{() => <AdminLeads />}</Route>
      {/* /demo/admin — public demo, no auth, hard-filtered to is_test=true. */}
      <Route path="/demo/admin">{() => <DemoAdmin />}</Route>
      <Route path="/demo/admin/leads">{() => <DemoAdminLeads />}</Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <TrackingInit />
          <Layout>
            <Router />
          </Layout>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;