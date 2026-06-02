import { useState } from "react";
import { Phone, Shield, Award, Clock, Star, CheckCircle, ChevronDown } from "lucide-react";

export function APSStyle() {
  const [service, setService] = useState("");

  return (
    <div className="min-h-screen font-sans bg-white" style={{ fontFamily: "Arial, sans-serif" }}>

      {/* Announcement Bar */}
      <div className="bg-red-700 text-white text-center py-2 text-sm font-semibold tracking-wide">
        <button className="border border-white/60 rounded px-4 py-0.5 hover:bg-white/10 transition">
          ⚡ 24/7 EMERGENCY HVAC & ELECTRICAL — CALL NOW
        </button>
      </div>

      {/* Navigation */}
      <nav className="bg-white border-b border-gray-100 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-red-700 rounded-lg flex items-center justify-center">
              <span className="text-white font-black text-lg">RR</span>
            </div>
            <div>
              <div className="font-black text-gray-900 text-base leading-tight">RAPID RESPONSE</div>
              <div className="text-xs text-gray-500 tracking-widest uppercase">HVAC &amp; Electrical</div>
            </div>
          </div>

          {/* Nav Links */}
          <div className="hidden md:flex items-center gap-6 text-sm font-semibold text-gray-700">
            <a href="#" className="flex items-center gap-1 hover:text-red-700">Services <ChevronDown className="w-3 h-3" /></a>
            <a href="#" className="hover:text-red-700">About Us</a>
            <a href="#" className="hover:text-red-700">Our Work</a>
            <a href="#" className="hover:text-red-700">Service Area</a>
            <a href="#" className="hover:text-red-700">Financing</a>
          </div>

          {/* CTA + Phone */}
          <div className="flex items-center gap-4">
            <a href="#" className="hidden md:block bg-red-700 hover:bg-red-800 text-white font-bold text-sm px-4 py-2 rounded border-2 border-red-700 transition">
              GET A FREE QUOTE
            </a>
            <a href="tel:+14045803535" className="flex items-center gap-2 text-gray-900 font-black text-xl hover:text-red-700 transition">
              <Phone className="w-5 h-5 text-red-700" />
              (404) 580-3535
            </a>
          </div>
        </div>
      </nav>

      {/* Hero — Split Layout */}
      <section
        className="relative min-h-[620px] flex items-center"
        style={{
          background: "linear-gradient(rgba(15,23,42,0.72) 0%, rgba(15,23,42,0.62) 100%), url('https://images.unsplash.com/photo-1621905251918-48416bd8575a?w=1600&q=80') center/cover no-repeat"
        }}
      >
        <div className="max-w-7xl mx-auto px-6 py-16 w-full grid md:grid-cols-2 gap-12 items-center">

          {/* Left — Headline */}
          <div className="text-white">
            <h1 className="text-5xl font-black leading-tight mb-4" style={{ fontFamily: "Arial Black, Arial, sans-serif" }}>
              Metro Atlanta's<br />
              <span className="text-red-500">Trusted HVAC</span><br />
              &amp; Electrical Experts
            </h1>
            <p className="text-lg text-white/80 mb-6">
              Serving Atlanta, Alpharetta, Roswell, Marietta,<br />Sandy Springs &amp; all of Metro Atlanta
            </p>
            {/* Trust badges */}
            <div className="grid grid-cols-2 gap-3 mt-6">
              {[
                { icon: <Clock className="w-5 h-5" />, label: "24/7 Emergency Service" },
                { icon: <Star className="w-5 h-5" />, label: "4.9★ Google (1,200+ reviews)" },
                { icon: <Shield className="w-5 h-5" />, label: "Licensed & Insured" },
                { icon: <Award className="w-5 h-5" />, label: "NATE Certified Techs" },
              ].map((b, i) => (
                <div key={i} className="flex items-center gap-2 text-sm text-white/90 font-medium">
                  <span className="text-red-400">{b.icon}</span>
                  {b.label}
                </div>
              ))}
            </div>
          </div>

          {/* Right — Lead Form Card */}
          <div className="bg-white rounded-xl shadow-2xl p-7">
            <h2 className="text-2xl font-black text-red-700 text-center mb-5" style={{ fontFamily: "Arial Black, Arial, sans-serif" }}>
              Request Your Free Estimate
            </h2>

            <form className="space-y-3">
              {/* Service + Name */}
              <div className="grid grid-cols-2 gap-3">
                <div className="relative">
                  <select
                    value={service}
                    onChange={e => setService(e.target.value)}
                    className="w-full border border-gray-300 rounded px-3 py-2.5 text-sm text-gray-500 appearance-none focus:outline-none focus:border-red-500"
                  >
                    <option value="">Select Service...</option>
                    <option>AC Repair</option>
                    <option>AC Installation</option>
                    <option>Heating Repair</option>
                    <option>Electrical Panel Upgrade</option>
                    <option>EV Charger Installation</option>
                    <option>Emergency Service</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-3 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
                <input type="text" placeholder="Name..." className="w-full border border-gray-300 rounded px-3 py-2.5 text-sm focus:outline-none focus:border-red-500" />
              </div>

              {/* Email + Phone */}
              <div className="grid grid-cols-2 gap-3">
                <input type="email" placeholder="Email..." className="w-full border border-gray-300 rounded px-3 py-2.5 text-sm focus:outline-none focus:border-red-500" />
                <input type="tel" placeholder="Phone..." className="w-full border border-gray-300 rounded px-3 py-2.5 text-sm focus:outline-none focus:border-red-500" />
              </div>

              {/* Street Address */}
              <input type="text" placeholder="Street Address" className="w-full border border-gray-300 rounded px-3 py-2.5 text-sm focus:outline-none focus:border-red-500" />

              {/* City + State */}
              <div className="grid grid-cols-2 gap-3">
                <input type="text" placeholder="City" className="w-full border border-gray-300 rounded px-3 py-2.5 text-sm focus:outline-none focus:border-red-500" />
                <div className="relative">
                  <select className="w-full border border-gray-300 rounded px-3 py-2.5 text-sm text-gray-500 appearance-none focus:outline-none focus:border-red-500">
                    <option>Georgia</option>
                    <option>Alabama</option>
                    <option>Tennessee</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-3 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
              </div>

              {/* Message */}
              <textarea
                rows={3}
                placeholder="Tell us more about how we can help you..."
                className="w-full border border-gray-300 rounded px-3 py-2.5 text-sm focus:outline-none focus:border-red-500 resize-none"
              />

              {/* Consent */}
              <p className="text-xs text-gray-400 leading-snug">
                By providing your information you agree to opt into receiving SMS messaging. Message and data rates may apply. Consent is not a condition of purchase.
              </p>

              {/* Submit */}
              <button
                type="submit"
                className="w-full bg-red-700 hover:bg-red-800 text-white font-black py-3 rounded text-base tracking-wide transition"
              >
                Submit
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Trust Strip */}
      <section className="bg-gray-50 border-t border-b border-gray-200 py-6">
        <div className="max-w-5xl mx-auto px-6">
          <p className="text-center text-xl font-black text-gray-800" style={{ fontFamily: "Arial Black, Arial, sans-serif" }}>
            Trusted HVAC &amp; Electrical Experts Since 2008
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-8 text-sm font-semibold text-gray-600">
            {["NATE Certified", "BBB A+ Rated", "Licensed & Insured", "Free Estimates", "Financing Available", "Same-Day Service"].map(t => (
              <span key={t} className="flex items-center gap-1.5">
                <CheckCircle className="w-4 h-4 text-red-600" /> {t}
              </span>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
