import { motion } from "framer-motion";
import { Link } from "wouter";
import { Shield, Clock, Award, Star, CreditCard, Thermometer, Zap, CheckCircle2, ChevronRight, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { trackPhoneClick, trackFinancingClick } from "@/tracking/events";
import PageMeta from "@/components/PageMeta";
import { DISPLAY_PHONE, TEL_PHONE } from "@/lib/phone";

const localBusinessSchema = {
  "@context": "https://schema.org",
  "@type": "HomeAndConstructionBusiness",
  "name": "Peak Home Services",
  "url": "https://www.peakhomeservices.com",
  "telephone": TEL_PHONE,
  "email": "info@peakhomeservices.com",
  "description": "Metro Atlanta's 24/7 HVAC repair, AC installation, heating, and licensed electrical services. Fast dispatch, flat-rate pricing, licensed & insured.",
  "foundingDate": "2008",
  "areaServed": {
    "@type": "GeoCircle",
    "geoMidpoint": { "@type": "GeoCoordinates", "latitude": 33.7490, "longitude": -84.3880 },
    "geoRadius": "50000"
  },
  "address": {
    "@type": "PostalAddress",
    "streetAddress": "456 Commerce Drive Suite 200",
    "addressLocality": "Atlanta",
    "addressRegion": "GA",
    "postalCode": "30301",
    "addressCountry": "US"
  },
  "openingHoursSpecification": [
    { "@type": "OpeningHoursSpecification", "dayOfWeek": ["Monday","Tuesday","Wednesday","Thursday","Friday"], "opens": "07:00", "closes": "19:00" },
    { "@type": "OpeningHoursSpecification", "dayOfWeek": ["Saturday"], "opens": "08:00", "closes": "17:00" }
  ],
  "sameAs": [],
  "aggregateRating": {
    "@type": "AggregateRating",
    "ratingValue": "4.9",
    "reviewCount": "1200",
    "bestRating": "5",
    "worstRating": "1"
  },
  "hasOfferCatalog": {
    "@type": "OfferCatalog",
    "name": "HVAC & Electrical Services",
    "itemListElement": [
      { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "AC Repair" } },
      { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "AC Installation" } },
      { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "Heating System Repair" } },
      { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "Electrical Panel Upgrade" } },
      { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "EV Charger Installation" } },
      { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "Emergency HVAC Service" } }
    ]
  }
};

/**
 * Home Page
 *
 * ─── GTM PHONE TRACKING POINTS ────────────────────────────────────────────
 * Every phone CTA has:
 *   - class="phone-cta"        → GTM Click Class trigger
 *   - data-event="phone_click" → GTM Custom Event trigger
 *   - Unique id attribute      → GTM Click ID trigger
 *
 * Phone number: (800) 555-0147 | tel:+18005550147
 * ──────────────────────────────────────────────────────────────────────────
 */

export default function Home() {
  return (
    <div className="w-full">
      <PageMeta
        title="Peak Home Services | Metro Atlanta's #1 HVAC Team | (800) 555-0147"
        description="Metro Atlanta's #1 rated HVAC & electrical company. 24/7 emergency service, same-day AC repair, panel upgrades & more. Licensed & insured. Fast dispatch. Call (800) 555-0147."
        canonical="/"
        schema={localBusinessSchema}
      />
      {/* Hero Section */}
      <section className="relative min-h-[90vh] flex items-center pt-20 pb-32 overflow-hidden bg-background">
        <div className="absolute inset-0 z-0">
          <div className="hidden md:block absolute inset-0 bg-background/80 mix-blend-multiply z-10" />
          <img src="/images/hero-bg.png" alt="HVAC Technician" className="w-full h-full object-cover opacity-60" />
          <div className="hidden md:block absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px] z-10" />
          <div className="absolute inset-0 bg-radial-[circle_at_center,transparent_0%,hsl(var(--background))_100%] z-10" />
        </div>

        <div className="container mx-auto relative z-20">
          <div className="max-w-3xl mx-auto text-center">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <h1 className="font-barlow text-5xl md:text-7xl font-black text-foreground uppercase tracking-tight leading-[0.9]">
                Metro Atlanta's #1<br />
                <span className="text-primary">HVAC & Electrical</span><br />
                Experts
              </h1>
              <p className="mt-6 text-xl md:text-2xl text-muted-foreground font-medium max-w-2xl mx-auto">
                Licensed. Insured. Available 24/7 for Emergencies.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="mt-10 flex flex-col sm:flex-row gap-4 justify-center"
            >
              {/* GTM: id="hero-call-btn" | class="phone-cta" | data-event="phone_click" */}
              <Button
                asChild
                size="lg"
                className="w-full sm:w-auto h-14 px-8 text-lg font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-[0_0_30px_rgba(var(--primary),0.3)] hover:shadow-[0_0_40px_rgba(var(--primary),0.5)] transition-all phone-cta"
                onClick={() => trackPhoneClick("hero_cta")}
              >
                <a href={`tel:${TEL_PHONE}`} id="hero-call-btn" data-testid="button-hero-call" data-event="phone_click">
                  <Phone className="mr-2 h-5 w-5" />
                  Call {DISPLAY_PHONE}
                </a>
              </Button>
              <Button asChild size="lg" variant="outline" className="w-full sm:w-auto h-14 px-8 text-lg font-bold border-primary/50 hover:bg-primary/10 transition-colors">
                <Link href="/contact" data-testid="button-hero-estimate">
                  Request Free Estimate
                </Link>
              </Button>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.4 }}
              className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-sm font-medium text-foreground/80"
            >
              <div className="flex items-center gap-1">
                <Star className="h-4 w-4 text-[#fbbf24] fill-[#fbbf24]" />
                <span>4.9/5 Google (1,200+ reviews)</span>
              </div>
              <div className="flex items-center gap-1">
                <Award className="h-4 w-4 text-primary" />
                <span>NATE Certified</span>
              </div>
              <div className="flex items-center gap-1">
                <Shield className="h-4 w-4 text-primary" />
                <span>Licensed & Insured</span>
              </div>
              <div className="flex items-center gap-1">
                <CheckCircle2 className="h-4 w-4 text-primary" />
                <span>BBB A+</span>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Trust Badges Row */}
      <section className="bg-card border-y border-border/50 py-8 relative z-30 -mt-10 mx-4 rounded-lg shadow-xl">
        <div className="container mx-auto">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-6 text-center px-4 md:px-0">
          <div className="flex flex-col items-center justify-center gap-2 px-2">
            <Clock className="h-8 w-8 text-primary" />
            <span className="text-sm font-semibold">24/7 Emergency<br/>Service</span>
          </div>
          <div className="flex flex-col items-center justify-center gap-2 px-2">
            <Award className="h-8 w-8 text-primary" />
            <span className="text-sm font-semibold">100% Satisfaction<br/>Guarantee</span>
          </div>
          <div className="flex flex-col items-center justify-center gap-2 px-2">
            <Shield className="h-8 w-8 text-primary" />
            <span className="text-sm font-semibold">Licensed &<br/>Insured</span>
          </div>
          <div className="flex flex-col items-center justify-center gap-2 px-2">
            <Star className="h-8 w-8 text-primary" />
            <span className="text-sm font-semibold">Free<br/>Estimates</span>
          </div>
          <div className="flex flex-col items-center justify-center gap-2 px-2 col-span-2 sm:col-span-1">
            <CreditCard className="h-8 w-8 text-primary" />
            <span className="text-sm font-semibold">Financing<br/>Available</span>
          </div>
        </div>
        </div>
      </section>

      {/* Services Grid */}
      <section className="py-24 container mx-auto px-4">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          className="text-center mb-16"
        >
          <h2 className="font-barlow text-4xl md:text-5xl font-bold uppercase tracking-tight">Our Services</h2>
          <div className="h-1 w-20 bg-primary mx-auto mt-6" />
        </motion.div>

        <div className="grid md:grid-cols-2 gap-8">
          {/* HVAC Card */}
          <motion.div
            initial={{ opacity: 0, x: -12 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.1 }}
          >
            <Card className="h-full bg-card hover:bg-card/80 transition-colors border-border overflow-hidden group">
              <div className="h-2 w-full bg-primary" />
              <CardHeader>
                <div className="bg-primary/10 w-16 h-16 rounded-xl flex items-center justify-center mb-4 group-hover:bg-primary/20 transition-colors">
                  <Thermometer className="h-8 w-8 text-primary" />
                </div>
                <CardTitle className="font-barlow text-3xl uppercase tracking-wide text-foreground">HVAC Services</CardTitle>
                <CardDescription className="text-base">Comprehensive heating and cooling solutions for ultimate comfort.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-6">
                <ul className="space-y-3">
                  {["AC Repair & Installation", "Heating Systems", "Air Quality & Purification", "Preventive Maintenance", "Ductwork & Insulation", "Smart Thermostat Installation"].map((item, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <CheckCircle2 className="h-5 w-5 text-primary shrink-0" />
                      <span className="text-muted-foreground">{item}</span>
                    </li>
                  ))}
                </ul>
                <Button asChild className="w-full mt-auto group/btn" data-event="service_click">
                  <Link href="/hvac" data-testid="button-home-hvac-learn">
                    Explore HVAC Services <ChevronRight className="ml-2 h-4 w-4 group-hover/btn:translate-x-1 transition-transform" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </motion.div>

          {/* Electrical Card */}
          <motion.div
            initial={{ opacity: 0, x: 12 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.1 }}
          >
            <Card className="h-full bg-card hover:bg-card/80 transition-colors border-border overflow-hidden group">
              <div className="h-2 w-full bg-accent" />
              <CardHeader>
                <div className="bg-accent/10 w-16 h-16 rounded-xl flex items-center justify-center mb-4 group-hover:bg-accent/20 transition-colors">
                  <Zap className="h-8 w-8 text-accent" />
                </div>
                <CardTitle className="font-barlow text-3xl uppercase tracking-wide text-foreground">Electrical Services</CardTitle>
                <CardDescription className="text-base">Safe, code-compliant electrical work for your peace of mind.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-6">
                <ul className="space-y-3">
                  {["Panel Upgrades", "Whole-Home Rewiring", "EV Charger Installation", "Generator Installation", "Outlet & Switch Repair", "Surge Protection"].map((item, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <CheckCircle2 className="h-5 w-5 text-accent shrink-0" />
                      <span className="text-muted-foreground">{item}</span>
                    </li>
                  ))}
                </ul>
                <Button asChild className="w-full mt-auto bg-accent hover:bg-accent/90 text-accent-foreground group/btn" data-event="service_click">
                  <Link href="/electrical" data-testid="button-home-electrical-learn">
                    Explore Electrical Services <ChevronRight className="ml-2 h-4 w-4 group-hover/btn:translate-x-1 transition-transform" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </section>

      {/* Financing Banner */}
      <section className="bg-primary text-primary-foreground py-20 relative overflow-hidden">
        <div className="absolute inset-0 bg-[linear-gradient(45deg,transparent_25%,rgba(255,255,255,0.1)_50%,transparent_75%)] bg-[length:250px_250px] md:animate-[slide_10s_linear_infinite]" />
        <div className="container relative z-10 text-center max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 bg-primary-foreground/10 px-4 py-2 rounded-full text-sm font-bold mb-8 border border-primary-foreground/20 backdrop-blur">
            <Star className="h-4 w-4 text-accent" />
            0% APR Available — Up to 18 Months*
          </div>
          <h2 className="font-barlow text-4xl md:text-6xl font-black uppercase tracking-tight mb-6">Don't Let Cost Stop Comfort</h2>
          <p className="text-xl md:text-2xl font-medium mb-10 text-primary-foreground/90">
            We offer flexible financing options to fit any budget. Apply in minutes.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            {/* GTM: data-event="financing_click" for GTM Custom Event trigger */}
            <Button asChild size="lg" className="w-full sm:w-auto h-14 px-8 text-lg font-bold bg-background text-foreground hover:bg-background/90 shadow-xl" data-event="financing_click" onClick={() => trackFinancingClick("home_banner_explore")}>
              <Link href="/financing" data-testid="button-home-finance-explore">
                Explore Financing
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="w-full sm:w-auto h-14 px-8 text-lg font-bold border-background text-background hover:bg-background/10" data-event="financing_click" onClick={() => trackFinancingClick("home_banner_apply")}>
              <Link href="/financing" data-testid="button-home-finance-apply">
                Apply Now
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-24 container mx-auto px-4 bg-background">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          className="text-center mb-16"
        >
          <h2 className="font-barlow text-4xl md:text-5xl font-bold uppercase tracking-tight">What Metro Atlanta Homeowners Say</h2>
          <div className="h-1 w-20 bg-primary mx-auto mt-6" />
        </motion.div>

        <div className="grid md:grid-cols-3 gap-6">
          {[
            { name: "Marcus T.", location: "Alpharetta", text: "AC went out Friday night. Peak Home Services had someone here by 10pm and we were cool by midnight. Incredible service.", initials: "MT" },
            { name: "Jennifer L.", location: "Roswell", text: "They upgraded our entire panel, installed a whole-home generator, and were cleaner than any contractor we've ever had. Worth every penny.", initials: "JL" },
            { name: "David K.", location: "Marietta", text: "Fair pricing, no surprises, showed up on time. First time I've used an HVAC company and not felt ripped off. They're our company for life.", initials: "DK" }
          ].map((review, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ delay: i * 0.1 }}
            >
              <Card className="h-full bg-card border-border">
                <CardContent className="p-6 flex flex-col h-full">
                  <div className="flex gap-1 mb-4">
                    {[...Array(5)].map((_, j) => <Star key={j} className="h-5 w-5 fill-primary text-primary" />)}
                  </div>
                  <p className="text-foreground/90 flex-1 italic">"{review.text}"</p>
                  <div className="mt-6 flex items-center gap-4">
                    <div className="h-10 w-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold">
                      {review.initials}
                    </div>
                    <div>
                      <p className="font-bold text-sm text-foreground">{review.name}</p>
                      <p className="text-xs text-muted-foreground">{review.location}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        <div className="mt-12 text-center">
          <div className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-card border border-border">
            <img src="https://upload.wikimedia.org/wikipedia/commons/c/c1/Google_%22G%22_logo.svg" alt="Google" className="h-5 w-5" loading="lazy" />
            <span className="font-bold text-foreground">4.9</span>
            <div className="flex gap-0.5">
              {[...Array(5)].map((_, j) => <Star key={j} className="h-4 w-4 fill-primary text-primary" />)}
            </div>
            <span className="text-muted-foreground text-sm font-medium">1,200+ Reviews</span>
          </div>
        </div>
      </section>

      {/* Service Area Map Section */}
      <section className="py-24 bg-muted border-y border-border">
        <div className="container mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.1 }}
            className="text-center mb-12"
          >
            <h2 className="font-barlow text-4xl md:text-5xl font-bold uppercase tracking-tight">Serving All of Metro Atlanta</h2>
            <div className="h-1 w-20 bg-primary mx-auto mt-6 mb-6" />
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              From Alpharetta to Peachtree City, we cover the entire greater Atlanta area — same-day and emergency service available.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, x: -12 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              className="relative rounded-2xl overflow-hidden border border-border shadow-xl aspect-[4/3]"
            >
              <img
                src="/images/service-map.png"
                alt="Metro Atlanta service area map"
                className="w-full h-full object-cover"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-background/80 via-transparent to-transparent" />
              <div className="absolute bottom-4 left-4 right-4">
                <div className="bg-card/90 backdrop-blur border border-border rounded-xl p-4">
                  <p className="font-barlow font-bold text-lg uppercase tracking-wide text-foreground">Metro Atlanta Coverage</p>
                  <p className="text-sm text-muted-foreground mt-1">30+ cities across the greater Atlanta area</p>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 12 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.1 }}
            >
              <h3 className="font-barlow text-2xl font-bold uppercase tracking-wide mb-6 text-foreground text-center md:text-left">Cities We Serve</h3>
              <div className="flex flex-wrap gap-2" data-testid="service-area-cities">
                {[
                  "Alpharetta", "Roswell", "Marietta", "Sandy Springs",
                  "Duluth", "Cumming", "Norcross", "Lawrenceville",
                  "Suwanee", "Johns Creek", "Kennesaw", "Acworth",
                  "Decatur", "Smyrna", "Chamblee", "Peachtree City",
                  "Woodstock", "Canton", "Buford", "Gainesville"
                ].map((city) => (
                  <span
                    key={city}
                    className="px-3 py-1.5 bg-card border border-border rounded-full text-sm font-medium text-foreground/80 hover:border-primary hover:text-primary transition-colors"
                  >
                    {city}
                  </span>
                ))}
              </div>
              <div className="mt-8 p-5 bg-card border border-primary/30 rounded-xl">
                <p className="text-sm font-medium text-foreground/80">
                  <span className="text-primary font-bold">Don't see your city?</span> We likely still service your area. Call us at{" "}
                  {/* GTM: id="service-area-call-btn" | class="phone-cta" | data-event="phone_click" */}
                  <a
                    href={`tel:${TEL_PHONE}`}
                    id="service-area-call-btn"
                    className="phone-cta text-primary font-bold hover:underline"
                    data-testid="link-service-area-call"
                    data-event="phone_click"
                    onClick={() => trackPhoneClick("service_area")}
                  >
                    {DISPLAY_PHONE}
                  </a>{" "}
                  to confirm coverage.
                </p>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="relative py-24 bg-card overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-background via-card to-primary/20 z-0" />
        <div className="container relative z-10 text-center max-w-3xl mx-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true, amount: 0.1 }}
          >
            <h2 className="font-barlow text-5xl md:text-6xl font-black uppercase tracking-tight mb-6">Ready to Get Started?<br/>We're Ready Too.</h2>
            <p className="text-xl md:text-2xl text-muted-foreground font-medium mb-10">
              Same-day appointments available. Emergency service 24/7.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              {/* GTM: id="final-cta-call-btn" | class="phone-cta" | data-event="phone_click" */}
              <Button
                asChild
                size="lg"
                className="w-full sm:w-auto h-16 px-10 text-xl font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-[0_0_30px_rgba(var(--primary),0.3)] phone-cta"
                onClick={() => trackPhoneClick("final_cta")}
              >
                <a href={`tel:${TEL_PHONE}`} id="final-cta-call-btn" data-testid="button-final-cta-call" data-event="phone_click">
                  Call {DISPLAY_PHONE}
                </a>
              </Button>
              <Button asChild size="lg" variant="outline" className="w-full sm:w-auto h-16 px-10 text-xl font-bold border-primary text-foreground hover:bg-primary/10">
                <Link href="/contact" data-testid="button-final-cta-estimate">
                  Request Estimate
                </Link>
              </Button>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  );
}
