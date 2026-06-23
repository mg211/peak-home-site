/**
 * Contact Page — Primary Lead Form
 *
 * ─── GTM FORM TRACKING ────────────────────────────────────────────────────
 * The lead form has:
 *   - id="lead-form"              → GTM Form ID trigger
 *   - class="service-request-form" → GTM Form Class trigger
 *
 * GTM Trigger setup (Form Submission):
 *   - Trigger Type: Form Submission
 *   - Fire on: Some Forms
 *   - Condition: Form ID EQUALS "lead-form"
 *
 * On successful submission:
 *   1. GA4 generate_lead event fires via events.ts → gtm.ts → dataLayer
 *   2. Server-side event fires via POST /api/track-lead with attribution
 *   3. User is redirected to /thank-you — the GA4 destination conversion page
 *
 * ─── ATTRIBUTION FLOW ────────────────────────────────────────────────────
 * attribution.ts captures UTM params / gclid on first visit.
 * getAttributionForForm() returns those values to include in POST /track-lead.
 * This ensures attribution data travels with every lead — even if cookies
 * or JavaScript tracking is partially blocked.
 * ─────────────────────────────────────────────────────────────────────────
 */

import { motion } from "framer-motion";
import { Phone, Mail, MapPin, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLocation } from "wouter";
import { trackFormSubmit, postLeadToServer, trackPhoneClick } from "@/tracking/events";
import { getAttributionForForm } from "@/tracking/attribution";
import PageMeta from "@/components/PageMeta";
import { DISPLAY_PHONE, TEL_PHONE } from "@/lib/phone";

const formSchema = z.object({
  name: z.string().min(2, "Name is required"),
  email: z.string().email("Invalid email address"),
  phone: z.string().min(10, "Valid phone number required"),
  serviceType: z.string().min(1, "Please select a service type"),
  serviceNeeded: z.string().min(1, "Please specify what you need"),
  contactMethod: z.string(),
  message: z.string().optional(),
});

export default function Contact() {
  const [, navigate] = useLocation();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      serviceType: "",
      serviceNeeded: "",
      contactMethod: "phone",
      message: "",
    },
  });

  function onSubmit(values: z.infer<typeof formSchema>) {
    // ── Step 1: Fire form_submit event (for form funnel analytics only) ───
    // This fires "form_submit" to the GTM dataLayer — NOT "generate_lead".
    // "generate_lead" is exclusively fired on /thank-you (destination-based).
    // This avoids double-counting the conversion in GA4 and Google Ads.
    trackFormSubmit("contact_full");

    // ── Step 2: POST lead data to the backend server-side ────────────────
    // postLeadToServer() sends the lead + attribution to /api/track-lead
    // WITHOUT pushing "generate_lead" to the dataLayer. The /thank-you page
    // is the sole authoritative "generate_lead" trigger for GA4.
    const attribution = getAttributionForForm();
    postLeadToServer({
      name: values.name,
      email: values.email,
      phone: values.phone,
      serviceType: values.serviceType,
      serviceNeeded: values.serviceNeeded,
      message: values.message ?? "",
      form_location: "contact_full",
      ...attribution,
    });

    // ── Step 3: Redirect to /thank-you ───────────────────────────────────
    // This page load fires "generate_lead" on mount (see thank-you.tsx).
    // GTM Trigger: Page View → Page Path CONTAINS "/thank-you"
    form.reset();
    navigate("/thank-you");
  }

  return (
    <div className="w-full pb-24">
      <PageMeta
        title="Free HVAC & Electrical Estimate | Contact Rapid Response Atlanta"
        description="Get a free HVAC or electrical estimate from Rapid Response in Metro Atlanta. We respond within 15 minutes during business hours. Call or fill out our form — (404) 580-3535."
        canonical="/contact"
      />
      {/* Hero */}
      <section className="bg-card py-20 border-b border-border">
        <div className="container text-center max-w-4xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <h1 className="font-barlow text-5xl md:text-6xl font-black uppercase tracking-tight text-foreground mb-6">
              Contact & Free Estimates
            </h1>
            <p className="text-xl text-muted-foreground font-medium">
              Ready to get your home back to comfortable? Reach out and we'll dispatch a tech or provide an estimate.
            </p>
          </motion.div>
        </div>
      </section>

      <section className="py-20 container mx-auto">
        <div className="grid lg:grid-cols-5 gap-12">
          {/* Left Col: Info */}
          <div className="lg:col-span-2 space-y-8">
            <div>
              <h2 className="font-barlow text-3xl font-bold uppercase tracking-tight mb-6">Get In Touch</h2>
              <div className="space-y-6">
                <div className="flex items-start gap-4">
                  <div className="bg-primary/20 p-3 rounded-lg text-primary mt-1">
                    <Phone className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">Phone</h3>
                    <p className="text-muted-foreground mb-1">Call us 24/7 for immediate service.</p>
                    {/* GTM: id="contact-page-call-btn" | class="phone-cta" | data-event="phone_click" */}
                    <a
                      href={`tel:${TEL_PHONE}`}
                      id="contact-page-call-btn"
                      className="phone-cta text-primary font-bold hover:underline text-xl"
                      data-event="phone_click"
                      onClick={() => trackPhoneClick("contact_info")}
                    >
                      {DISPLAY_PHONE}
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="bg-primary/20 p-3 rounded-lg text-primary mt-1">
                    <Mail className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">Email</h3>
                    <p className="text-muted-foreground mb-1">For general inquiries and estimates.</p>
                    <a href="mailto:info@rapidresponseatl.com" className="font-medium text-foreground hover:text-primary">info@rapidresponseatl.com</a>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="bg-primary/20 p-3 rounded-lg text-primary mt-1">
                    <MapPin className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">Headquarters</h3>
                    <p className="text-muted-foreground">
                      1250 Peachtree Industrial Blvd<br />
                      Suite 400<br />
                      Duluth, GA 30097
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="bg-primary/20 p-3 rounded-lg text-primary mt-1">
                    <Clock className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">Hours of Operation</h3>
                    <ul className="text-muted-foreground space-y-1 mt-2 w-full max-w-[13rem]">
                      <li className="flex justify-between"><span>Mon - Fri:</span> <span>7:00 AM - 7:00 PM</span></li>
                      <li className="flex justify-between"><span>Saturday:</span> <span>8:00 AM - 5:00 PM</span></li>
                      <li className="flex justify-between text-primary font-bold mt-2"><span>Emergency:</span> <span>24/7</span></li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-lg overflow-hidden border border-border h-64 bg-muted">
              <img src="/images/service-map.png" alt="Service Area Map" className="w-full h-full object-cover" />
            </div>
          </div>

          {/* Right Col: Form */}
          <div className="lg:col-span-3">
            <Card className="bg-card border-border shadow-xl">
              <CardContent className="p-8">
                <h2 className="font-barlow text-3xl font-bold uppercase tracking-tight mb-2">Request an Estimate</h2>
                <p className="text-muted-foreground mb-8">Fill out the form below. We respond to all requests within 15 minutes during regular hours.</p>

                {/*
                  ─── LEAD FORM ─────────────────────────────────────────────
                  id="lead-form"              → GTM Form ID trigger
                  class="service-request-form" → GTM Form Class trigger
                  data-event="generate_lead"  → GTM Custom Event reference

                  GTM Tag: Fire GA4 Event "generate_lead" on Form Submission
                  where Form ID equals "lead-form".
                  ─────────────────────────────────────────────────────────
                */}
                <Form {...form}>
                  <form
                    id="lead-form"
                    className="service-request-form space-y-6"
                    data-event="generate_lead"
                    onSubmit={form.handleSubmit(onSubmit)}
                  >
                    {/*
                      ─── ATTRIBUTION HIDDEN FIELDS ─────────────────────────
                      These fields are injected into the form DOM so GTM's
                      built-in Form Variable ({{Form Field}}) can read them,
                      and so attribution survives a full HTML form POST if the
                      JavaScript tracking layer fails.

                      GTM setup: Form Trigger → read {{Form Field}} with the
                      input name (e.g. "utm_source") as the variable key.
                      ──────────────────────────────────────────────────────
                    */}
                    {Object.entries(getAttributionForForm()).map(([key, value]) => (
                      <input key={key} type="hidden" name={key} value={value} />
                    ))}
                    <div className="grid md:grid-cols-2 gap-6">
                      <FormField
                        control={form.control}
                        name="name"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Full Name *</FormLabel>
                            <FormControl>
                              <Input placeholder="John Doe" className="bg-background" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="phone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Phone Number *</FormLabel>
                            <FormControl>
                              <Input placeholder="(404) 555-5555" className="bg-background" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email Address *</FormLabel>
                          <FormControl>
                            <Input placeholder="john@example.com" className="bg-background" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="grid md:grid-cols-2 gap-6">
                      <FormField
                        control={form.control}
                        name="serviceType"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Service Type *</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger className="bg-background">
                                  <SelectValue placeholder="Select service..." />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="hvac">HVAC / Climate</SelectItem>
                                <SelectItem value="electrical">Electrical</SelectItem>
                                <SelectItem value="both">Both</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="contactMethod"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Preferred Contact Method</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger className="bg-background">
                                  <SelectValue placeholder="Select method..." />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="phone">Phone Call</SelectItem>
                                <SelectItem value="text">Text Message</SelectItem>
                                <SelectItem value="email">Email</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <FormField
                      control={form.control}
                      name="serviceNeeded"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>What do you need help with? *</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g. Need a new AC unit, panel upgrade..." className="bg-background" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="message"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Additional Details (Optional)</FormLabel>
                          <FormControl>
                            <Textarea placeholder="Any specific issues or symptoms?" className="bg-background min-h-[100px]" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/*
                      GTM: data-event="generate_lead" on the submit button.
                      This button fires the server-side /track-lead call AND
                      redirects to /thank-you for GA4 destination conversion.
                    */}
                    <Button
                      type="submit"
                      className="w-full h-14 text-lg font-bold bg-primary hover:bg-primary/90 text-primary-foreground"
                      id="lead-form-submit"
                      data-testid="button-submit-contact"
                      data-event="generate_lead"
                    >
                      Submit Request — Get Free Estimate
                    </Button>
                  </form>
                </Form>

                <div className="mt-8 p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-center">
                  <p className="text-destructive font-bold mb-1">Emergency?</p>
                  <p className="text-sm text-foreground mb-2">Don't wait for an email. Call our 24/7 dispatch.</p>
                  {/* GTM: id="contact-emergency-call-btn" | class="phone-cta" | data-event="phone_click" */}
                  <a
                    href={`tel:${TEL_PHONE}`}
                    id="contact-emergency-call-btn"
                    className="phone-cta text-destructive font-bold text-lg hover:underline"
                    data-event="phone_click"
                    onClick={() => trackPhoneClick("contact_emergency")}
                  >
                    {DISPLAY_PHONE}
                  </a>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>
    </div>
  );
}
