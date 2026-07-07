/**
 * Electrical Services Page
 *
 * ─── GTM FORM TRACKING ────────────────────────────────────────────────────
 * Quick form has:
 *   - id="electrical-quick-form"   → GTM Form ID trigger
 *   - class="service-request-form" → GTM Form Class trigger
 *   - data-event="generate_lead"   → GTM Custom Event reference
 *
 * All inputs have proper `name` attributes for GTM Form Variable capture.
 * ──────────────────────────────────────────────────────────────────────────
 */

import { motion } from "framer-motion";
import { Link } from "wouter";
import { Zap, Power, Lightbulb, Plug, ShieldAlert, Battery, ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { trackFormSubmit, trackLeadGenerate } from "@/tracking/events";
import { getAttributionForForm } from "@/tracking/attribution";
import PageMeta from "@/components/PageMeta";

export default function Electrical() {
  return (
    <div className="w-full pb-24">
      <PageMeta
        title="24/7 Electrician Metro Atlanta | Panel Upgrades & EV Chargers"
        description="Licensed electricians in Metro Atlanta for panel upgrades, home rewiring, EV charger installation, generators & more. Safe, code-compliant. Call (800) 555-0147."
        canonical="/electrical"
      />
      {/* Hero */}
      <section className="bg-card py-20 border-b border-border relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-accent/5 to-transparent pointer-events-none" />
        <div className="container relative z-10 text-center max-w-4xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <div className="inline-flex items-center justify-center p-3 bg-accent/10 rounded-full mb-6">
              <Zap className="h-8 w-8 text-accent" />
            </div>
            <h1 className="font-barlow text-5xl md:text-6xl font-black uppercase tracking-tight text-foreground mb-6">
              24/7 Electrician Metro Atlanta — Safe, Code-Compliant, Done Right
            </h1>
            <p className="text-xl text-muted-foreground font-medium">
              Master electricians handling everything from panel upgrades to whole-home rewiring.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Services Grid */}
      <section className="py-20 container mx-auto">
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            { title: "Panel Upgrades", icon: Power, desc: "Modernize your home's electrical capacity for safety and new appliances.", items: ["100A to 200A upgrades", "Breaker replacement", "Code compliance checks"] },
            { title: "Home Rewiring", icon: Zap, desc: "Replace dangerous aluminum or knob-and-tube wiring with modern copper.", items: ["Whole-home rewiring", "Room additions", "Safety inspections"] },
            { title: "EV Chargers", icon: Battery, desc: "Professional installation of Level 2 charging stations for your electric vehicle.", items: ["Tesla wall connectors", "Universal J1772 chargers", "Circuit additions"] },
            { title: "Generator Install", icon: Power, desc: "Never lose power again with a standby whole-home generator.", items: ["Generac installations", "Transfer switches", "Maintenance plans"] },
            { title: "Outlet Repair", icon: Plug, desc: "Fix dead outlets, upgrading to GFCI/AFCI for enhanced safety.", items: ["GFCI/AFCI upgrades", "USB outlet additions", "Switch replacement"] },
            { title: "Surge Protection", icon: ShieldAlert, desc: "Protect your expensive electronics from lightning and grid surges.", items: ["Whole-home protectors", "Panel-mounted units", "Warranty coverage"] },
          ].map((service, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.1 }} transition={{ delay: i * 0.1 }}>
              <Card className="bg-card h-full border-border hover:border-accent/50 transition-colors">
                <CardHeader>
                  <service.icon className="h-10 w-10 text-accent mb-4" />
                  <CardTitle className="font-barlow text-2xl uppercase tracking-wide">{service.title}</CardTitle>
                  <CardDescription className="text-base text-muted-foreground">{service.desc}</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {service.items.map((item, j) => (
                      <li key={j} className="flex items-center gap-2 text-sm text-foreground/80">
                        <CheckCircle2 className="h-4 w-4 text-accent" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Before / After */}
      <section className="bg-muted py-20">
        <div className="container mx-auto">
          <div className="text-center mb-12">
            <h2 className="font-barlow text-4xl font-bold uppercase tracking-tight mb-4">Professional Upgrades</h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">Safety and organization are our top priorities for electrical panels.</p>
          </div>
          <div className="grid md:grid-cols-2 gap-8 max-w-5xl mx-auto">
            <div className="relative rounded-lg overflow-hidden border border-border bg-card">
              <div className="absolute top-4 left-4 bg-background/80 backdrop-blur px-3 py-1 rounded text-sm font-bold border border-border z-10 uppercase tracking-wider">Before</div>
              <img src="/images/electrical-before.png" alt="Old electrical panel" className="w-full h-auto aspect-[3/4] object-cover" />
            </div>
            <div className="relative rounded-lg overflow-hidden border border-border bg-card">
              <div className="absolute top-4 left-4 bg-accent text-accent-foreground px-3 py-1 rounded text-sm font-bold shadow-lg z-10 uppercase tracking-wider">After</div>
              <img src="/images/electrical-after.png" alt="New electrical panel" className="w-full h-auto aspect-[3/4] object-cover" />
            </div>
          </div>
        </div>
      </section>

      {/* Form & FAQ */}
      <section className="py-20 container mx-auto">
        <div className="grid lg:grid-cols-2 gap-16">
          {/* FAQ */}
          <div>
            <h2 className="font-barlow text-4xl font-bold uppercase tracking-tight mb-8">Frequently Asked Questions</h2>
            <Accordion type="single" collapsible className="w-full space-y-4">
              {[
                { q: "How do I know if I need a panel upgrade?", a: "If your home is over 25 years old, you have Federal Pacific or Zinsco panels, your breakers trip frequently, or you're adding major appliances (like an EV charger or hot tub), you likely need an upgrade." },
                { q: "What is GFCI and where is it required?", a: "Ground Fault Circuit Interrupters (GFCI) protect against electrical shock. They are required by code in wet areas like kitchens, bathrooms, garages, and outdoors." },
                { q: "Are your electricians licensed and insured?", a: "Yes, all our electricians are fully licensed, bonded, and insured in the state of Georgia. We pull permits for all required work." },
                { q: "Do you install Tesla Wall Connectors?", a: "Yes, we install all brands of Level 2 EV chargers, including Tesla Wall Connectors, ensuring your home's panel can handle the load." },
                { q: "What causes lights to flicker?", a: "Flickering lights can be caused by a loose bulb, a faulty switch, appliances pulling too much current on startup, or loose connections in your panel. A professional should inspect persistent flickering." }
              ].map((faq, i) => (
                <AccordionItem key={i} value={`item-${i}`} className="bg-card border border-border rounded-lg px-4">
                  <AccordionTrigger className="text-left font-bold hover:text-accent transition-colors">{faq.q}</AccordionTrigger>
                  <AccordionContent className="text-muted-foreground leading-relaxed">{faq.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>

          {/* Quick Contact Form
              ─── GTM: id="electrical-quick-form" | class="service-request-form" ──
              All inputs have name attributes for GTM Form Variable capture.
              ──────────────────────────────────────────────────────────────────── */}
          <div className="bg-card border border-border rounded-xl p-8 shadow-lg">
            <h3 className="font-barlow text-3xl font-bold uppercase tracking-tight mb-2">Request Electrical Service</h3>
            <p className="text-muted-foreground mb-6">Fill out the form below and we'll get back to you within 15 minutes during normal business hours.</p>
            <form
              id="electrical-quick-form"
              className="service-request-form space-y-4"
              data-event="generate_lead"
              onSubmit={(e) => {
                /* Hidden attribution fields are rendered below for GTM Form Variable capture */
                e.preventDefault();
                const formEl = e.currentTarget;
                const attribution = getAttributionForForm();
                const data = {
                  firstName: (formEl.elements.namedItem("firstName") as HTMLInputElement)?.value ?? "",
                  lastName: (formEl.elements.namedItem("lastName") as HTMLInputElement)?.value ?? "",
                  phone: (formEl.elements.namedItem("phone") as HTMLInputElement)?.value ?? "",
                  message: (formEl.elements.namedItem("message") as HTMLTextAreaElement)?.value ?? "",
                  form_location: "electrical_quick",
                  serviceType: "electrical",
                  ...attribution,
                };
                trackFormSubmit("electrical_quick");
                trackLeadGenerate(data);
                (e.currentTarget as HTMLFormElement).reset();
              }}
            >
              {/* Attribution hidden fields — GTM Form Variable reads these by input name */}
              {Object.entries(getAttributionForForm()).map(([key, value]) => (
                <input key={key} type="hidden" name={key} value={value} />
              ))}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium" htmlFor="elec-first-name">First Name</label>
                  <Input id="elec-first-name" name="firstName" placeholder="John" className="bg-background" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium" htmlFor="elec-last-name">Last Name</label>
                  <Input id="elec-last-name" name="lastName" placeholder="Doe" className="bg-background" />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="elec-phone">Phone Number</label>
                <Input id="elec-phone" name="phone" type="tel" placeholder="(404) 555-5555" className="bg-background" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="elec-message">How can we help?</label>
                <Textarea id="elec-message" name="message" placeholder="Describe the electrical issue..." className="bg-background min-h-[120px]" />
              </div>
              {/* GTM: data-event="generate_lead" on submit button */}
              <Button
                type="submit"
                className="w-full h-12 text-lg font-bold bg-accent hover:bg-accent/90 text-accent-foreground"
                id="electrical-form-submit"
                data-event="generate_lead"
              >
                Request Estimate <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
