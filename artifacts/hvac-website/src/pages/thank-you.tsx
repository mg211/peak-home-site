/**
 * /thank-you — GA4 Destination Conversion Page
 * ==============================================
 *
 * ─── GA4 CONVERSION TRIGGER ───────────────────────────────────────────────
 * This page is the PRIMARY CONVERSION TRIGGER for GA4 and Google Ads.
 *
 * HOW TO SET IT UP IN GA4:
 * 1. Go to GA4 → Reports → Engagement → Pages and Screens
 * 2. Confirm /thank-you appears in the list after a test submission
 * 3. Go to GA4 → Admin → Events → Create Event
 *    - Event name: "purchase" or "generate_lead"
 *    - Condition: page_location CONTAINS /thank-you
 * 4. Go to GA4 → Admin → Conversions → New Conversion Event
 *    - Enter the event name you created above
 *
 * HOW TO SET IT UP IN GOOGLE ADS:
 * 1. Go to Google Ads → Tools → Conversions → New Conversion Action
 * 2. Choose "Website" → enter your domain
 * 3. Choose "Page load" → enter the /thank-you URL
 * 4. Import into the campaign as a conversion action
 *
 * HOW TO SET IT UP IN GTM:
 * 1. Create a new Trigger → Trigger Type: "Page View"
 *    - Fire on: Some Page Views
 *    - Page Path CONTAINS: /thank-you
 * 2. Create a new Tag (GA4 Event) → Event name: "generate_lead"
 *    - Trigger: the trigger you just created
 * 3. This tag will fire whenever a user lands on /thank-you — i.e., after
 *    submitting the lead form and being redirected here.
 *
 * WHY DESTINATION-BASED CONVERSION?
 * Destination-based conversions (tracking a specific page load) are simpler
 * and more reliable than event-based conversions for most contractor sites.
 * The /thank-you page only loads after a successful form submission, so
 * every page view = one confirmed lead.
 * ──────────────────────────────────────────────────────────────────────────
 */

import { motion } from "framer-motion";
import { Link } from "wouter";
import { CheckCircle2, Phone, AlertTriangle, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trackPhoneClick, trackEmergencyClick } from "@/tracking/events";
import { getAttribution } from "@/tracking/attribution";
import { useEffect } from "react";
import { pushToDataLayer } from "@/tracking/gtm";
import PageMeta from "@/components/PageMeta";
import { DISPLAY_PHONE, TEL_PHONE } from "@/lib/phone";

export default function ThankYou() {
  const attribution = getAttribution();


  useEffect(() => {
    /**
     * GA4 EVENT: generate_lead (fired on page load)
     *
     * ─── GTM SETUP ──────────────────────────────────────────────────────
     * In GTM, create a trigger:
     *   - Trigger Type: Custom Event
     *   - Event Name: generate_lead
     * Then create a GA4 Event Tag firing on that trigger.
     * The thank-you page fires this event automatically on load.
     * ─────────────────────────────────────────────────────────────────────
     */
    pushToDataLayer({
      event: "generate_lead",
      event_category: "lead",
      value: 150,
      currency: "USD",
      // Include attribution context so GA4 can attribute this conversion
      utm_source: attribution?.utm_source ?? undefined,
      utm_medium: attribution?.utm_medium ?? undefined,
      utm_campaign: attribution?.utm_campaign ?? undefined,
      gclid: attribution?.gclid ?? undefined,
    });

    if (import.meta.env.DEV) {
      console.log("[Thank You] GA4 generate_lead event fired");
    }
  }, []);

  return (
    <div className="w-full min-h-[80vh] flex flex-col items-center justify-center pb-24 px-4">
      <PageMeta
        title="Request Received | Rapid Response HVAC & Electrical"
        description="Thank you for contacting Rapid Response HVAC & Electrical. A team member will call you within 15 minutes during business hours."
        canonical="/thank-you"
        noindex
      />
      {/* ── CONFIRMATION SECTION ───────────────────────────────────────────── */}
      {/* GTM NOTE: This section loads on every confirmed lead submission.     */}
      {/* A GTM trigger on page_path CONTAINS "/thank-you" will capture this. */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4 }}
        className="max-w-2xl w-full text-center"
      >
        <div className="inline-flex items-center justify-center w-20 h-20 bg-primary/10 rounded-full mb-6 border border-primary/20">
          <CheckCircle2 className="h-10 w-10 text-primary" />
        </div>

        <h1 className="font-barlow text-4xl md:text-6xl font-black uppercase tracking-tight text-foreground mb-4">
          Request Received!
        </h1>
        <p className="text-xl text-muted-foreground font-medium mb-2">
          Thank you for contacting Rapid Response HVAC & Electrical.
        </p>
        <p className="text-lg text-muted-foreground mb-10">
          A member of our team will call you within <strong className="text-foreground">15 minutes</strong> during business hours.
          For faster service, call us directly:
        </p>

        {/* ── PRIMARY PHONE CTA ──────────────────────────────────────────────
            GTM: data-event="phone_click" targets this button as a Custom Event trigger.
            GA4: Click event on class="phone-cta" can be tracked via GA4 Enhanced Measurement.
            ──────────────────────────────────────────────────────────────── */}
        <Button
          asChild
          size="lg"
          className="h-16 px-10 text-xl font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-[0_0_30px_rgba(var(--primary),0.3)] mb-6 phone-cta"
          id="thankyou-call-btn"
          data-event="phone_click"
          onClick={() => trackPhoneClick("thank_you_page")}
        >
          <a href={`tel:${TEL_PHONE}`}>
            <Phone className="mr-3 h-6 w-6" />
            {DISPLAY_PHONE}
          </a>
        </Button>

        <p className="text-sm text-muted-foreground mb-12">
          Available Mon–Fri 7am–7pm · Sat 8am–5pm · Emergency service 24/7
        </p>

        {/* ── EMERGENCY CTA ──────────────────────────────────────────────────
            GTM: data-event="emergency_click" can trigger a separate GA4 event
            for visitors who escalate to emergency after submitting a form.
            ──────────────────────────────────────────────────────────────── */}
        <div className="bg-destructive/10 border border-destructive/20 rounded-xl p-6 mb-10">
          <div className="flex items-center justify-center gap-2 mb-3">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            <span className="font-bold text-destructive uppercase tracking-wide text-sm">Having an Emergency?</span>
          </div>
          <p className="text-sm text-foreground/80 mb-4">
            If this is an active HVAC or electrical emergency, don't wait — call our 24/7 dispatch line now.
          </p>
          <Button
            asChild
            variant="destructive"
            className="font-bold phone-cta"
            id="thankyou-emergency-btn"
            data-event="emergency_click"
            onClick={() => { trackEmergencyClick("thank_you_emergency"); trackPhoneClick("thank_you_emergency"); }}
          >
            <a href={`tel:${TEL_PHONE}`}>
              <Phone className="mr-2 h-4 w-4" />
              Emergency Line: {DISPLAY_PHONE}
            </a>
          </Button>
        </div>

        {/* Attribution debug — only shown in dev mode */}
        {import.meta.env.DEV && attribution && (
          <div className="text-left bg-card border border-border rounded-lg p-4 mb-8 text-xs text-muted-foreground">
            <p className="font-bold text-foreground mb-2">Dev: Attribution captured with this lead</p>
            <pre>{JSON.stringify(attribution, null, 2)}</pre>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Button asChild variant="outline" className="font-bold">
            <Link href="/">
              Back to Home
            </Link>
          </Button>
          <Button asChild variant="outline" className="font-bold">
            <Link href="/hvac">
              Learn About HVAC Services <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
