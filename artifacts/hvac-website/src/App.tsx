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
      <Route path="/admin" component={Admin} />
      {/* /admin/leads — full leads table (noindex, allowlisted admins only). */}
      <Route path="/admin/leads" component={AdminLeads} />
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