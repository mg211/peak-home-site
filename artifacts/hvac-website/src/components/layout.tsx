import type { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import PhoneLink from "@/components/PhoneLink";
import { DISPLAY_PHONE } from "@/lib/phone";

const NAV = [["/", "Home"], ["/services", "Services"], ["/contact", "Contact"]];

export function Layout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return (
    <div className="app">
      <div className="demo-banner" data-testid="demo-banner">
        Demo site — Peak Home Services is a fictional company built to practice marketing tracking. Not a real business.
      </div>
      <div className="phone-bar">
        Questions? Call <PhoneLink id="top-bar-call" location="top_bar" />
      </div>
      <header className="site">
        <div className="wrap">
          <Link href="/" className="logo">Peak <span>Home</span> Services</Link>
          <nav className="main">
            {NAV.map(([href, label]) => (
              <Link key={href} href={href} className={location === href ? "active" : ""}>{label}</Link>
            ))}
          </nav>
          <PhoneLink id="header-call-btn" location="header" className="btn header-call" />
        </div>
      </header>
      <main>{children}</main>
      <footer className="site">
        <div className="wrap">
          <p>Peak Home Services (fictional) · Metro Atlanta, GA · <PhoneLink id="footer-call-btn" location="footer" /></p>
          <p>A practice site for learning marketing tracking. No real services are offered.</p>
        </div>
      </footer>
      <div className="sticky-call">
        <PhoneLink id="mobile-sticky-btn" location="mobile_sticky" className="btn">Call {DISPLAY_PHONE}</PhoneLink>
      </div>
    </div>
  );
}
