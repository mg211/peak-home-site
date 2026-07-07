/**
 * HVAC Services Page
 *
 * ─── GTM FORM TRACKING ────────────────────────────────────────────────────
 * Quick form has:
 *   - id="hvac-quick-form"         → GTM Form ID trigger
 *   - class="service-request-form" → GTM Form Class trigger
 *   - data-event="generate_lead"   → GTM Custom Event reference
 *
 * All inputs have proper `name` attributes so form data is captured
 * correctly in GTM's Form Variable ({{Form Field}} → input name).
 * ──────────────────────────────────────────────────────────────────────────
 */

import { motion } from "framer-motion";
import { Link } from "wouter";
import { Thermometer, Wind, Zap, Settings, ShieldCheck, Drill, ArrowRight, CheckCircle2, Flame } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { trackFormSubmit, trackLeadGenerate } from "@/tracking/events";
import { getAttributionForForm } from "@/tracking/attribution";
import PageMeta from "@/components/PageMeta";

export default function HVAC() {
  return (
    <div className="w-full pb-24">
      <PageMeta
        title="Emergency HVAC Repair Atlanta | Same Day AC & Heating Service"
        description="Same-day HVAC repair, AC installation, heating & air quality service across Metro Atlanta. Licensed technicians, 24/7 emergency dispatch. Call (800) 555-0147."
        canonical="/hvac"
      />
      {/* Hero */}
      <section className="bg-card py-20 border-b border-border">
        <div className="container text-center max-w-4xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <h1 className="font-barlow text-5xl md:text-6xl font-black uppercase tracking-tight text-foreground mb-6">
              Emergency HVAC Repair Atlanta — Climate Control Experts
            </h1>
            <p className="text-xl text-muted-foreground font-medium">
              From emergency repairs to complete system replacements, we keep your home comfortable year-round.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Services Grid */}
      <section className="py-20 container mx-auto">
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            { title: "AC Repair", icon: Thermometer, desc: "Fast, reliable air conditioning repair when you need it most. 24/7 emergency service available.", items: ["Compressor repair", "Refrigerant leak detection", "Coil cleaning"] },
            { title: "AC Installation", icon: Wind, desc: "High-efficiency cooling systems expertly sized and installed for your home.", items: ["System sizing & design", "Energy-efficient models", "Ductless mini-splits"] },
            { title: "Heating Systems", icon: Flame, desc: "Furnace and heat pump repair, maintenance, and installation.", items: ["Gas & electric furnaces", "Heat pump service", "Thermostat calibration"] },
            { title: "Air Quality", icon: ShieldCheck, desc: "Breathe easier with whole-home air purification and humidity control.", items: ["UV air purifiers", "Whole-home humidifiers", "Air filter upgrades"] },
            { title: "Preventive Maintenance", icon: Settings, desc: "Keep your system running efficiently and extend its lifespan with regular tune-ups.", items: ["Spring/Fall tune-ups", "Priority scheduling", "Repair discounts"] },
            { title: "Ductwork", icon: Drill, desc: "Improve efficiency and air flow with expert duct repair and installation.", items: ["Duct sealing", "Custom duct design", "Insulation upgrades"] },
          ].map((service, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.1 }} transition={{ delay: i * 0.1 }}>
              <Card className="bg-card h-full border-border hover:border-primary/50 transition-colors">
                <CardHeader>
                  <service.icon className="h-10 w-10 text-primary mb-4" />
                  <CardTitle className="font-barlow text-2xl uppercase tracking-wide">{service.title}</CardTitle>
                  <CardDescription className="text-base text-muted-foreground">{service.desc}</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {service.items.map((item, j) => (
                      <li key={j} className="flex items-center gap-2 text-sm text-foreground/80">
                        <CheckCircle2 className="h-4 w-4 text-primary" />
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
            <h2 className="font-barlow text-4xl font-bold uppercase tracking-tight mb-4">Our Work Speaks for Itself</h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">See the difference a professional Peak Home Services installation makes.</p>
          </div>
          <div className="grid md:grid-cols-2 gap-8 max-w-5xl mx-auto">
            <div className="relative rounded-lg overflow-hidden border border-border bg-card">
              <div className="absolute top-4 left-4 bg-background/80 backdrop-blur px-3 py-1 rounded text-sm font-bold border border-border z-10 uppercase tracking-wider">Before</div>
              <img src="/images/hvac-before.png" alt="Old HVAC unit" className="w-full h-auto aspect-video object-cover" />
            </div>
            <div className="relative rounded-lg overflow-hidden border border-border bg-card">
              <div className="absolute top-4 left-4 bg-primary text-primary-foreground px-3 py-1 rounded text-sm font-bold shadow-lg z-10 uppercase tracking-wider">After</div>
              <img src="/images/hvac-after.png" alt="New HVAC unit" className="w-full h-auto aspect-video object-cover" />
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
                { q: "How often should I have my HVAC system serviced?", a: "We recommend servicing your system twice a year — once in the spring for your AC, and once in the fall for your heating system." },
                { q: "What are the signs I need a new AC unit?", a: "If your system is over 10-15 years old, needs frequent repairs, struggles to keep your home cool, or causes your energy bills to spike, it might be time for a replacement." },
                { q: "Do you offer emergency service?", a: "Yes! We have technicians on call 24/7 for heating and cooling emergencies in the Metro Atlanta area." },
                { q: "How can I improve my home's indoor air quality?", a: "Upgrading your air filters, installing a whole-home purifier or UV light system, and regular duct maintenance are great ways to improve indoor air quality." },
                { q: "Do you offer financing?", a: "Yes, we offer flexible financing options to fit various budgets, including 0% APR options for qualified buyers." }
              ].map((faq, i) => (
                <AccordionItem key={i} value={`item-${i}`} className="bg-card border border-border rounded-lg px-4">
                  <AccordionTrigger className="text-left font-bold hover:text-primary transition-colors">{faq.q}</AccordionTrigger>
                  <AccordionContent className="text-muted-foreground leading-relaxed">{faq.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>

          {/* Quick Contact Form
              ─── GTM: id="hvac-quick-form" | class="service-request-form" ──────
              All inputs have name attributes for GTM Form Variable capture.
              GTM can read {{Form Field}} using the input name as the key.
              ─────────────────────────────────────────────────────────────────── */}
          <div className="bg-card border border-border rounded-xl p-8 shadow-lg">
            <h3 className="font-barlow text-3xl font-bold uppercase tracking-tight mb-2">Request HVAC Service</h3>
            <p className="text-muted-foreground mb-6">Fill out the form below and we'll get back to you within 15 minutes during normal business hours.</p>
            <form
              id="hvac-quick-form"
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
                  form_location: "hvac_quick",
                  serviceType: "hvac",
                  ...attribution,
                };
                trackFormSubmit("hvac_quick");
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
                  <label className="text-sm font-medium" htmlFor="hvac-first-name">First Name</label>
                  <Input id="hvac-first-name" name="firstName" placeholder="John" className="bg-background" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium" htmlFor="hvac-last-name">Last Name</label>
                  <Input id="hvac-last-name" name="lastName" placeholder="Doe" className="bg-background" />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="hvac-phone">Phone Number</label>
                <Input id="hvac-phone" name="phone" type="tel" placeholder="(404) 555-5555" className="bg-background" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="hvac-message">How can we help?</label>
                <Textarea id="hvac-message" name="message" placeholder="Describe the issue you're experiencing..." className="bg-background min-h-[120px]" />
              </div>
              {/* GTM: data-event="generate_lead" on submit button */}
              <Button
                type="submit"
                className="w-full h-12 text-lg font-bold bg-primary hover:bg-primary/90 text-primary-foreground"
                id="hvac-form-submit"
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
