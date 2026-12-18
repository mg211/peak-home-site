import { useRef, useState, type FormEvent } from "react";
import { useLocation } from "wouter";
import PhoneLink from "@/components/PhoneLink";
import { usePageMeta } from "@/components/PageMeta";
import { getAttribution } from "@/tracking/attribution";

const FAIL = "Something went wrong — please call (800) 555-0147.";

type Fields = { name: string; phone: string; email: string; service: string; message: string };

function validate(f: Fields): Partial<Fields> {
  const e: Partial<Fields> = {};
  if (f.name.trim().length < 2) e.name = "Please enter your name.";
  if (f.phone.replace(/\D/g, "").length < 10) e.phone = "Please enter a 10-digit phone number.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = "Please enter a valid email.";
  if (!f.service) e.service = "Please choose a service.";
  return e;
}

export default function Contact() {
  usePageMeta("Contact | Peak Home Services (Demo)", "Request a free estimate. Fictional demo business.");
  const [, navigate] = useLocation();
  const [fields, setFields] = useState<Fields>({ name: "", phone: "", email: "", service: "", message: "" });
  const [errors, setErrors] = useState<Partial<Fields>>({});
  const [failed, setFailed] = useState(false);
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false); // blocks double submits

  const set = (k: keyof Fields) => (e: { target: { value: string } }) =>
    setFields((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (sendingRef.current) return;
    const errs = validate(fields);
    setErrors(errs);
    if (Object.keys(errs).length) return;

    sendingRef.current = true;
    setSending(true);
    setFailed(false);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: fields.name.trim(),
          phone: fields.phone.trim(),
          email: fields.email.trim(),
          service: fields.service,
          message: fields.message.trim() || undefined,
          ...(getAttribution() ?? {}),
        }),
      });
      const data = res.ok ? await res.json() : null;
      if (!data?.success || typeof data.lead_id !== "number") throw new Error("failed");
      // The thank-you page reads these once and fires generate_lead.
      sessionStorage.setItem("peak_lead_submitted", String(data.lead_id));
      sessionStorage.setItem("peak_lead_service", fields.service);
      navigate("/thank-you");
    } catch {
      setFailed(true);
      sendingRef.current = false;
      setSending(false);
    }
  }

  return (
    <section className="hero">
      <div className="wrap split">
        <div>
          <p className="kicker">Contact</p>
          <h1>Request a free estimate</h1>
          <p className="lead">Fill out the form and we'll follow up. Prefer to talk? Call <PhoneLink id="contact-page-call" location="contact_page" />.</p>
        </div>
        <form id="lead-form" className="service-request-form panel" onSubmit={onSubmit} noValidate>
          <label>Name
            <input value={fields.name} onChange={set("name")} autoComplete="name" data-testid="input-name" />
            {errors.name && <span className="field-error">{errors.name}</span>}
          </label>
          <label>Phone
            <input type="tel" value={fields.phone} onChange={set("phone")} autoComplete="tel" data-testid="input-phone" />
            {errors.phone && <span className="field-error">{errors.phone}</span>}
          </label>
          <label>Email
            <input type="email" value={fields.email} onChange={set("email")} autoComplete="email" data-testid="input-email" />
            {errors.email && <span className="field-error">{errors.email}</span>}
          </label>
          <label>Service
            <select value={fields.service} onChange={set("service")} data-testid="select-service">
              <option value="">Choose one</option>
              <option value="ac-install">AC installation or replacement</option>
              <option value="electrical-panel-upgrade">Electrical panel upgrade</option>
              <option value="water-heater-replacement">Water heater replacement</option>
              <option value="maintenance-plan">Maintenance plan</option>
              <option value="hvac-repair">Heating or AC repair</option>
              <option value="electrical-repair">Electrical repair</option>
              <option value="other">Not sure / something else</option>
            </select>
            {errors.service && <span className="field-error">{errors.service}</span>}
          </label>
          <label>Message (optional)
            <textarea rows={4} value={fields.message} onChange={set("message")} data-testid="input-message" />
          </label>
          {failed && <p className="form-error" role="alert" data-testid="text-form-error">{FAIL}</p>}
          <button type="submit" className="btn" disabled={sending} id="lead-form-submit" data-testid="button-submit">
            {sending ? "Sending..." : "Send request"}
          </button>
        </form>
      </div>
    </section>
  );
}
