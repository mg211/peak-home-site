import { Link } from "wouter";
import { usePageMeta } from "@/components/PageMeta";

export default function Services() {
  usePageMeta("Services | Peak Home Services (Demo)", "HVAC and electrical services for Metro Atlanta homes. Fictional demo business.");
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <p className="kicker">Services</p>
          <h1>What we work on</h1>
          <p className="lead">Two trades, one visit. Here's the short list.</p>
        </div>
      </section>
      <section className="block">
        <div className="wrap split">
          <div className="panel">
            <h2>HVAC</h2>
            <ul className="list">
              <li>Air conditioner and heat pump repair</li>
              <li>Furnace repair and seasonal tune-ups</li>
              <li>New system replacement</li>
              <li>Thermostat installation</li>
            </ul>
          </div>
          <div className="panel">
            <h2>Electrical</h2>
            <ul className="list">
              <li>Panel upgrades and breaker repair</li>
              <li>New outlets, circuits and GFCI protection</li>
              <li>Indoor and outdoor lighting</li>
              <li>EV charger installation</li>
            </ul>
          </div>
        </div>
      </section>
      <section className="block">
        <div className="wrap">
          <Link href="/contact" className="btn" id="services-estimate-btn">Request a free estimate</Link>
        </div>
      </section>
    </>
  );
}
