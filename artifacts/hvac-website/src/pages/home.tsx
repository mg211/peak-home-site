import { Link } from "wouter";
import PhoneLink from "@/components/PhoneLink";
import { usePageMeta } from "@/components/PageMeta";

export default function Home() {
  usePageMeta("Peak Home Services | HVAC & Electrical in Metro Atlanta (Demo)",
    "Heating, cooling and electrical help for Metro Atlanta homes. Fictional demo business.");
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <p className="kicker">Heating · Cooling · Electrical</p>
          <h1>Comfortable rooms. Steady power.</h1>
          <p className="lead">Peak Home Services fixes air conditioners, furnaces and home wiring across Metro Atlanta. Tell us what's going on and we'll get back to you.</p>
          <div className="btn-row">
            <Link href="/contact" className="btn" id="home-estimate-btn">Request a free estimate</Link>
            <PhoneLink id="home-hero-call" location="home_hero" className="btn ghost">Call (800) 555-0147</PhoneLink>
          </div>
        </div>
      </section>
      <section className="block">
        <div className="wrap split">
          <div>
            <h2>HVAC</h2>
            <p>AC and heat pump repair, furnace tune-ups, and new system installs.</p>
          </div>
          <div>
            <h2>Electrical</h2>
            <p>Panel upgrades, new outlets and circuits, lighting, and EV chargers.</p>
          </div>
        </div>
        <div className="wrap"><Link href="/services">See all services</Link></div>
      </section>
      <section className="block">
        <div className="wrap">
          <h2>How it works</h2>
          <ol className="list">
            <li>Send a request or give us a call.</li>
            <li>We follow up to schedule a visit.</li>
            <li>A technician explains the fix and the price before starting.</li>
          </ol>
        </div>
      </section>
    </>
  );
}
