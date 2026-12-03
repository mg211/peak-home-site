import { useEffect } from "react";
import { Switch, Route, Redirect, Router as WouterRouter, useLocation } from "wouter";
import { Layout } from "@/components/layout";
import Home from "@/pages/home";
import Services from "@/pages/services";
import Contact from "@/pages/contact";
import ThankYou from "@/pages/thank-you";
import AdminLeads from "@/pages/admin-leads";
import NotFound from "@/pages/not-found";
import { getAttribution } from "@/tracking/attribution";
import { trackPageView } from "@/tracking/events";

// Save UTM / click IDs from the first URL before any navigation drops them.
getAttribution();

// Fires one page_view per route change. Runs after the page's own effect
// has set document.title (child effects run first). The ref-free "last path"
// check stops React StrictMode's double effect from sending duplicates.
let lastTracked = "";
function TrackingInit() {
  const [location] = useLocation();
  useEffect(() => {
    if (location === lastTracked) return;
    lastTracked = location;
    trackPageView(location, document.title);
  }, [location]);
  return null;
}

function App() {
  return (
    <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
      <Layout>
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/services" component={Services} />
          <Route path="/hvac"><Redirect to="/services" replace /></Route>
          <Route path="/electrical"><Redirect to="/services" replace /></Route>
          <Route path="/contact" component={Contact} />
          <Route path="/thank-you" component={ThankYou} />
          <Route path="/admin/leads" component={AdminLeads} />
          <Route component={NotFound} />
        </Switch>
      </Layout>
      <TrackingInit />
    </WouterRouter>
  );
}

export default App;
