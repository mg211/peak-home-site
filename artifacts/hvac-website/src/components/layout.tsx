import { Link, useLocation } from "wouter";
import { Phone, Zap, Flame, Menu, X } from "lucide-react";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { trackPhoneClick, trackEmergencyClick } from "@/tracking/events";
import { DISPLAY_PHONE, TEL_PHONE } from "@/lib/phone";

/**
 * PHONE NUMBER: (404) 580-3535 | tel:+14045803535
 *
 * ─── GTM TARGETING GUIDE ──────────────────────────────────────────────────
 * All phone CTAs in this layout use:
 *   - class="phone-cta"       → GTM Click Class trigger
 *   - data-event="phone_click" → GTM Custom Event or Click trigger
 *   - Unique id attributes    → GTM Click ID trigger for specific buttons
 *
 * GTM Trigger setup (Click trigger):
 *   - Trigger Type: All Elements
 *   - Fire on: Some Clicks
 *   - Condition: Click Classes CONTAINS "phone-cta"
 *   OR
 *   - Condition: Click ID EQUALS "header-call-btn"
 * ──────────────────────────────────────────────────────────────────────────
 */

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location]);

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background text-foreground font-sans dark selection:bg-primary/30">

      {/* ── EMERGENCY BANNER ────────────────────────────────────────────────
          GTM: Click on this banner triggers trackEmergencyClick.
          data-event="emergency_click" on the div for GTM Click trigger.
          The <a> inside has class="phone-cta" for click class targeting.
      ────────────────────────────────────────────────────────────────────── */}
      <div
        className="bg-destructive text-destructive-foreground text-center py-2 px-4 text-sm font-semibold tracking-wide uppercase leading-tight cursor-pointer"
        data-event="emergency_click"
        onClick={() => trackEmergencyClick("emergency_banner")}
      >
        24/7 Emergency Service — Heating, Cooling &amp; Electrical
        <span className="hidden sm:inline"> | </span>
        <br className="sm:hidden" />
        {/* GTM: id="emergency-banner-call" | class="phone-cta" | data-event="phone_click" */}
        <a
          href={`tel:${TEL_PHONE}`}
          id="emergency-banner-call"
          className="phone-cta underline underline-offset-2"
          data-event="phone_click"
        >
          Call Now: {DISPLAY_PHONE}
        </a>
      </div>

      {/* ── HEADER ──────────────────────────────────────────────────────────
          GTM: The call button has id="header-call-btn" and class="phone-cta".
          Use Click ID trigger in GTM for precise targeting of this button.
      ────────────────────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-2 group" data-testid="link-home">
            <div className="bg-primary/10 p-2 rounded-lg group-hover:bg-primary/20 transition-colors">
              <Zap className="h-5 w-5 text-primary" />
            </div>
            <div className="flex flex-col">
              <span className="font-barlow font-bold text-xl leading-none tracking-wide text-foreground">RAPID RESPONSE</span>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">HVAC & Electrical</span>
            </div>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            <Link href="/" className={`transition-colors hover:text-primary ${location === '/' ? 'text-primary' : 'text-foreground/80'}`} data-testid="nav-home">Home</Link>
            <Link href="/hvac" className={`transition-colors hover:text-primary ${location === '/hvac' ? 'text-primary' : 'text-foreground/80'}`} data-testid="nav-hvac">HVAC Services</Link>
            <Link href="/electrical" className={`transition-colors hover:text-primary ${location === '/electrical' ? 'text-primary' : 'text-foreground/80'}`} data-testid="nav-electrical">Electrical Services</Link>
            <Link href="/financing" className={`transition-colors hover:text-primary ${location === '/financing' ? 'text-primary' : 'text-foreground/80'}`} data-testid="nav-financing">Financing</Link>
            <Link href="/about" className={`transition-colors hover:text-primary ${location === '/about' ? 'text-primary' : 'text-foreground/80'}`} data-testid="nav-about">About</Link>
            <Link href="/contact" className={`transition-colors hover:text-primary ${location === '/contact' ? 'text-primary' : 'text-foreground/80'}`} data-testid="nav-contact">Contact</Link>
          </nav>

          <div className="flex items-center gap-4">
            {/* GTM: id="header-call-btn" | class="phone-cta" | data-event="phone_click" */}
            <Button
              asChild
              className="hidden md:flex bg-primary hover:bg-primary/90 text-primary-foreground font-bold shadow-[0_0_20px_rgba(var(--primary),0.3)] hover:shadow-[0_0_25px_rgba(var(--primary),0.5)] transition-all phone-cta"
              data-testid="button-call-header"
              onClick={() => trackPhoneClick("header_button")}
            >
              <a href={`tel:${TEL_PHONE}`} id="header-call-btn" data-event="phone_click">
                <Phone className="mr-2 h-4 w-4" />
                {DISPLAY_PHONE}
              </a>
            </Button>
            <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} data-testid="button-mobile-menu">
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </Button>
          </div>
        </div>

        {/* Mobile Nav */}
        {mobileMenuOpen && (
          <div className="md:hidden border-b border-border bg-card">
            <nav className="flex flex-col p-4 gap-4 text-sm font-medium">
              <Link href="/" className="block p-2 hover:bg-muted rounded-md" data-testid="nav-mobile-home">Home</Link>
              <Link href="/hvac" className="block p-2 hover:bg-muted rounded-md" data-testid="nav-mobile-hvac">HVAC Services</Link>
              <Link href="/electrical" className="block p-2 hover:bg-muted rounded-md" data-testid="nav-mobile-electrical">Electrical Services</Link>
              <Link href="/financing" className="block p-2 hover:bg-muted rounded-md" data-testid="nav-mobile-financing">Financing</Link>
              <Link href="/about" className="block p-2 hover:bg-muted rounded-md" data-testid="nav-mobile-about">About</Link>
              <Link href="/contact" className="block p-2 hover:bg-muted rounded-md" data-testid="nav-mobile-contact">Contact</Link>
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1 flex flex-col">
        {children}
      </main>

      {/* ── FOOTER ──────────────────────────────────────────────────────────
          GTM: Footer phone link has id="footer-call-btn" | class="phone-cta"
      ────────────────────────────────────────────────────────────────────── */}
      <footer className="bg-card border-t border-border pt-16 pb-8">
        <div className="container mx-auto px-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-12">
          <div className="flex flex-col gap-4">
            <Link href="/" className="flex items-center gap-2 group mb-2">
              <Zap className="h-6 w-6 text-primary" />
              <div className="flex flex-col">
                <span className="font-barlow font-bold text-xl leading-none text-foreground">RAPID RESPONSE</span>
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">HVAC & Electrical</span>
              </div>
            </Link>
            <p className="text-muted-foreground text-sm">Metro Atlanta's Most Trusted HVAC & Electrical Team.</p>
            <div className="flex flex-col gap-2 mt-4 text-sm text-foreground/80">
              <p>1250 Peachtree Industrial Blvd<br/>Suite 400<br/>Duluth, GA 30097</p>
              {/* GTM: id="footer-call-btn" | class="phone-cta" | data-event="phone_click" */}
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-primary"/>
                <a
                  href={`tel:${TEL_PHONE}`}
                  id="footer-call-btn"
                  className="phone-cta hover:text-primary transition-colors"
                  data-event="phone_click"
                  onClick={() => trackPhoneClick("footer")}
                >
                  {DISPLAY_PHONE}
                </a>
              </p>
              <p>info@rapidresponseatl.com</p>
            </div>
          </div>

          <div>
            <h3 className="font-barlow font-bold text-lg mb-4 text-foreground">Services</h3>
            <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
              <li><Link href="/hvac" className="hover:text-primary transition-colors">HVAC Repair & Install</Link></li>
              <li><Link href="/electrical" className="hover:text-primary transition-colors">Electrical Services</Link></li>
              <li><Link href="/hvac" className="hover:text-primary transition-colors">Preventive Maintenance</Link></li>
              <li><Link href="/electrical" className="hover:text-primary transition-colors">Panel Upgrades</Link></li>
              <li><Link href="/emergency" className="hover:text-destructive transition-colors">24/7 Emergency Service</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-barlow font-bold text-lg mb-4 text-foreground">Company</h3>
            <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
              <li><Link href="/about" className="hover:text-primary transition-colors">About Us</Link></li>
              <li><Link href="/financing" className="hover:text-primary transition-colors">Financing</Link></li>
              <li><Link href="/contact" className="hover:text-primary transition-colors">Contact</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-barlow font-bold text-lg mb-4 text-foreground">Service Areas</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Alpharetta, Roswell, Marietta, Sandy Springs, Duluth, Cumming, Norcross, Lawrenceville, and surrounding Metro Atlanta areas.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <span className="text-xs bg-muted px-2 py-1 rounded text-muted-foreground border border-border/50">Licensed & Insured</span>
              <span className="text-xs bg-muted px-2 py-1 rounded text-muted-foreground border border-border/50">BBB Accredited</span>
              <span className="text-xs bg-muted px-2 py-1 rounded text-muted-foreground border border-border/50">Google 4.9★ (1,200+ Reviews)</span>
              <span className="text-xs bg-muted px-2 py-1 rounded text-muted-foreground border border-border/50">NATE Certified</span>
            </div>
          </div>
        </div>
        <div className="container mx-auto px-4 border-t border-border/50 pt-8 text-center text-sm text-muted-foreground">
          <p>&copy; {new Date().getFullYear()} Rapid Response HVAC & Electrical LLC. All rights reserved.</p>
        </div>
      </footer>

      {/* ── STICKY MOBILE CALL BUTTON ────────────────────────────────────────
          GTM: id="mobile-sticky-btn" | class="phone-cta" | data-event="phone_click"
          This is the highest-converting CTA on mobile for contractor sites.
          Set up a GTM Click ID trigger on "mobile-sticky-btn" and fire a GA4
          event tag for phone_click to track mobile call intent separately.
      ────────────────────────────────────────────────────────────────────── */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 p-4 bg-background/80 backdrop-blur border-t border-border z-50">
        <Button
          asChild
          className="w-full bg-[#f97316] hover:bg-[#ea580c] text-white font-bold h-14 text-lg shadow-lg phone-cta"
          data-testid="button-mobile-call-sticky"
          onClick={() => trackPhoneClick("mobile_sticky")}
        >
          <a href={`tel:${TEL_PHONE}`} id="mobile-sticky-btn" data-event="phone_click">
            📞 Call Now — {DISPLAY_PHONE}
          </a>
        </Button>
      </div>
      <div className="md:hidden h-[88px]" />
    </div>
  );
}
