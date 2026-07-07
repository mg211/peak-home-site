/**
 * Emergency Page
 *
 * ─── GTM PHONE TRACKING ───────────────────────────────────────────────────
 * Phone number: (800) 555-0147 | tel:+18005550147
 * All phone CTAs have class="phone-cta" | data-event="phone_click" | unique id.
 *
 * Emergency events also fire data-event="emergency_click" for separate
 * GTM trigger targeting of high-urgency interactions.
 * ──────────────────────────────────────────────────────────────────────────
 */

import { AlertTriangle, Phone, Shield, Clock, Banknote, ShieldAlert, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { trackEmergencyClick, trackPhoneClick } from "@/tracking/events";
import PageMeta from "@/components/PageMeta";
import { DISPLAY_PHONE, TEL_PHONE } from "@/lib/phone";

export default function Emergency() {
  return (
    <div className="w-full bg-background">
      <PageMeta
        title="Emergency HVAC & Electrical Repair Atlanta | 45-Min Dispatch"
        description="HVAC or electrical emergency in Metro Atlanta? Peak Home Services dispatches in 45 minutes, 24/7/365. No extra off-hours fees. Licensed & insured. Call (800) 555-0147."
        canonical="/emergency"
      />

      {/* Urgency Hero */}
      <section className="relative py-20 border-b border-destructive/30 bg-destructive/5">
        <div className="container text-center max-w-4xl mx-auto">
          <div className="inline-flex items-center justify-center p-4 bg-destructive/10 rounded mb-6 border border-destructive/30">
            <AlertTriangle className="h-10 w-10 text-destructive" />
          </div>
          <h1 className="font-sans font-extrabold text-4xl md:text-6xl tracking-tight text-foreground mb-6">
            HVAC or Electrical Emergency?<br />
            <span className="text-destructive">We're On The Way.</span>
          </h1>
          <p className="text-xl md:text-2xl text-muted-foreground font-medium mb-12">
            Dispatching now across Metro Atlanta. Average response time: 45 minutes.
          </p>

          {/* GTM: id="emergency-call-btn" | class="phone-cta" | data-event="phone_click" + "emergency_click" */}
          <Button
            asChild
            size="lg"
            className="h-20 w-full md:w-auto md:px-16 text-2xl font-black bg-destructive hover:bg-destructive/90 text-white transition-colors phone-cta"
            data-event="emergency_click"
            onClick={() => { trackEmergencyClick("hero_call"); trackPhoneClick("emergency_hero"); }}
          >
            <a href={`tel:${TEL_PHONE}`} id="emergency-call-btn" data-testid="button-emergency-call" data-event="phone_click">
              <Phone className="mr-4 h-7 w-7" />
              CALL NOW: {DISPLAY_PHONE}
            </a>
          </Button>
        </div>
      </section>

      {/* Trust Reassurance Row */}
      <section className="bg-muted border-b border-border py-8">
        <div className="container mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            <div className="flex flex-col items-center justify-center gap-2">
              <Clock className="h-7 w-7 text-destructive" />
              <span className="text-foreground font-bold text-sm uppercase tracking-wider">Fast Dispatch</span>
            </div>
            <div className="flex flex-col items-center justify-center gap-2">
              <Banknote className="h-7 w-7 text-destructive" />
              <span className="text-foreground font-bold text-sm uppercase tracking-wider">Flat Rate Pricing</span>
            </div>
            <div className="flex flex-col items-center justify-center gap-2">
              <Shield className="h-7 w-7 text-destructive" />
              <span className="text-foreground font-bold text-sm uppercase tracking-wider">Licensed & Insured</span>
            </div>
            <div className="flex flex-col items-center justify-center gap-2">
              <CheckCircle2 className="h-7 w-7 text-destructive" />
              <span className="text-foreground font-bold text-sm uppercase tracking-wider">Fully Stocked Trucks</span>
            </div>
          </div>
        </div>
      </section>

      {/* Safety Checklist */}
      <section className="py-16 container max-w-4xl mx-auto">
        <h2 className="font-sans font-extrabold text-3xl tracking-tight text-center text-foreground mb-12">What to do right now</h2>

        <div className="grid md:grid-cols-2 gap-8">
          <div className="p-8 rounded border border-destructive/30 bg-destructive/5">
            <div className="flex items-center gap-3 mb-6">
              <ShieldAlert className="h-8 w-8 text-destructive" />
              <h3 className="text-2xl font-bold text-foreground uppercase tracking-tight">Electrical Emergency</h3>
            </div>
            <ul className="space-y-4 text-foreground/80">
              <li className="flex gap-3"><span className="font-bold text-destructive">1.</span>If there is sparking, smoke, or fire, evacuate and call 911.</li>
              <li className="flex gap-3"><span className="font-bold text-destructive">2.</span>If safe to do so, turn off the main breaker at your electrical panel.</li>
              <li className="flex gap-3"><span className="font-bold text-destructive">3.</span>Do not touch any exposed wires or stand in water near outlets.</li>
              <li className="flex gap-3"><span className="font-bold text-destructive">4.</span>Call our emergency dispatch immediately.</li>
            </ul>
          </div>

          <div className="p-8 rounded border border-accent/30 bg-accent/5">
            <div className="flex items-center gap-3 mb-6">
              <AlertTriangle className="h-8 w-8 text-accent" />
              <h3 className="text-2xl font-bold text-foreground uppercase tracking-tight">HVAC Emergency</h3>
            </div>
            <ul className="space-y-4 text-foreground/80">
              <li className="flex gap-3"><span className="font-bold text-accent">1.</span>If you smell gas, leave the house immediately and call the gas company.</li>
              <li className="flex gap-3"><span className="font-bold text-accent">2.</span>Turn off your thermostat to prevent further damage to the unit.</li>
              <li className="flex gap-3"><span className="font-bold text-accent">3.</span>Check your breaker panel to see if a switch has tripped.</li>
              <li className="flex gap-3"><span className="font-bold text-accent">4.</span>Call our emergency dispatch immediately.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* 24/7 Guarantee Section */}
      <section className="py-16 bg-muted border-y border-border" data-testid="section-247-guarantee">
        <div className="container max-w-4xl mx-auto">
          <div className="bg-background border border-border rounded p-10 md:p-16 text-center shadow-md">
            <div className="inline-flex items-center justify-center p-4 bg-primary/10 rounded mb-6 border border-primary/20">
              <Clock className="h-10 w-10 text-primary" />
            </div>
            <h2 className="font-sans font-extrabold text-3xl md:text-4xl tracking-tight text-foreground mb-4">
              Our 24/7 Service Guarantee
            </h2>
            <p className="text-xl text-muted-foreground font-medium mb-10 max-w-2xl mx-auto">
              We don't stop taking calls when the sun goes down. HVAC and electrical emergencies don't follow business hours — and neither do we. Guaranteed technician dispatch any hour, any day, 365 days a year.
            </p>
            <div className="grid md:grid-cols-3 gap-6 mb-10 text-left">
              {[
                { icon: Clock, label: "Midnight to 6am", detail: "Full team on standby. Average dispatch: 45 min." },
                { icon: Shield, label: "Weekends & Holidays", detail: "No extra fees for off-hours emergency service." },
                { icon: CheckCircle2, label: "100% Response Rate", detail: "Every emergency call is answered and dispatched — no voicemail." },
              ].map(({ icon: Icon, label, detail }, i) => (
                <div key={i} className="flex items-start gap-4 bg-muted rounded p-5 border border-border">
                  <Icon className="h-6 w-6 text-primary shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-foreground text-sm uppercase tracking-wide mb-1">{label}</p>
                    <p className="text-muted-foreground text-sm">{detail}</p>
                  </div>
                </div>
              ))}
            </div>
            {/* GTM: id="emergency-guarantee-call-btn" | class="phone-cta" | data-event="phone_click" */}
            <Button
              asChild
              size="lg"
              className="h-14 px-10 text-xl font-black bg-destructive hover:bg-destructive/90 text-white transition-colors phone-cta"
              data-testid="button-guarantee-call"
              data-event="emergency_click"
              onClick={() => { trackEmergencyClick("guarantee_cta"); trackPhoneClick("emergency_guarantee"); }}
            >
              <a href={`tel:${TEL_PHONE}`} id="emergency-guarantee-call-btn" data-event="phone_click">
                <Phone className="mr-3 h-6 w-6" />
                Call Now — We're Ready: {DISPLAY_PHONE}
              </a>
            </Button>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-16 container max-w-3xl mx-auto">
        <h2 className="font-sans font-extrabold text-3xl tracking-tight text-center text-foreground mb-10">What counts as an emergency?</h2>
        <Accordion type="single" collapsible className="w-full space-y-4">
          {[
            { q: "Is a broken AC in summer an emergency?", a: "Yes. In Georgia heat, a broken AC can quickly lead to dangerous indoor temperatures, especially for the elderly, children, or pets. We prioritize complete cooling failures." },
            { q: "What electrical issues are emergencies?", a: "Sparking outlets, a burning smell near switches or the panel, completely lost power to half the house, or a buzzing panel are serious fire hazards and require immediate attention." },
            { q: "Do you charge extra for emergency calls?", a: "We believe in transparent pricing. Our dispatch fee remains flat, and we present all repair costs upfront before beginning work, regardless of the hour." },
            { q: "How fast can you get here?", a: "Our average emergency response time in Metro Atlanta is 45-60 minutes, depending on your exact location and traffic conditions." }
          ].map((faq, i) => (
            <AccordionItem key={i} value={`item-${i}`} className="bg-card border border-border rounded px-4">
              <AccordionTrigger className="text-left font-bold hover:text-destructive transition-colors text-foreground">{faq.q}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed">{faq.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>
    </div>
  );
}
