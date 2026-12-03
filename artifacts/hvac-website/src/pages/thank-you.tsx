import { useEffect } from "react";
import { Link } from "wouter";
import PhoneLink from "@/components/PhoneLink";
import { usePageMeta } from "@/components/PageMeta";
import { trackLeadGenerate } from "@/tracking/events";
import { getAttribution } from "@/tracking/attribution";

export default function ThankYou() {
  usePageMeta("Thank you | Peak Home Services (Demo)");

  useEffect(() => {
    // Only fire generate_lead if the contact form just succeeded.
    const token = sessionStorage.getItem("peak_lead_submitted");
    const service = sessionStorage.getItem("peak_lead_service") ?? "";
    if (!token) return;
    trackLeadGenerate({ lead_id: Number(token), service, ...(getAttribution() ?? {}) });
    sessionStorage.removeItem("peak_lead_submitted");
    sessionStorage.removeItem("peak_lead_service");
  }, []);

  return (
    <section className="hero">
      <div className="wrap">
        <p className="kicker">Request received</p>
        <h1>Thanks — we've got it.</h1>
        <p className="lead">We'll be in touch soon. If it's urgent, call <PhoneLink id="thank-you-call" location="thank_you" />.</p>
        <Link href="/" className="btn ghost">Back to home</Link>
      </div>
    </section>
  );
}
