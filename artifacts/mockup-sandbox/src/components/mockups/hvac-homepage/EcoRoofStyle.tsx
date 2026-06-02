import { useState } from "react";
import { Phone, Calendar, Star, CheckCircle, ChevronDown, Zap } from "lucide-react";

export function EcoRoofStyle() {
  const [service, setService] = useState("");

  return (
    <div className="min-h-screen font-sans bg-white" style={{ fontFamily: "Arial, sans-serif" }}>

      {/* Top Utility Bar */}
      <div className="bg-gray-900 text-white">
        <div className="max-w-7xl mx-auto px-6 py-2 flex items-center justify-end gap-3 text-sm">
          <a href="#" className="bg-orange-500 hover:bg-orange-600 text-white font-bold px-3 py-1 rounded flex items-center gap-1.5 transition">
            <Zap className="w-3.5 h-3.5" /> Emergency Service
          </a>
          <a href="#" className="border border-white/30 text-white hover:bg-white/10 font-medium px-3 py-1 rounded flex items-center gap-1.5 transition">
            <Calendar className="w-3.5 h-3.5" /> Flexible Financing
          </a>
          <a href="tel:+14045803535" className="border border-white/30 text-white hover:bg-white/10 font-medium px-3 py-1 rounded flex items-center gap-1.5 transition">
            <Phone className="w-3.5 h-3.5" /> Call Now
          </a>
        </div>
      </div>

      {/* Navigation */}
      <nav className="bg-white shadow-sm border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
          {/* Logo + Google Badge */}
          <div className="flex items-center gap-5">
            <div className="flex items-center gap-2">
              <div className="w-11 h-11 rounded-lg bg-blue-600 flex items-center justify-center">
                <span className="text-white font-black text-base">RR</span>
              </div>
              <div>
                <div className="font-black text-gray-900 text-sm leading-none">RAPID RESPONSE</div>
                <div className="text-xs text-gray-400 tracking-wider">HVAC &amp; ELECTRICAL</div>
              </div>
            </div>
            {/* Google Rating inline */}
            <div className="hidden md:flex items-center gap-2 pl-4 border-l border-gray-200">
              <img src="https://upload.wikimedia.org/wikipedia/commons/c/c1/Google_%22G%22_logo.svg" alt="Google" className="w-5 h-5" />
              <div>
                <div className="flex items-center gap-0.5">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-yellow-400 text-yellow-400" />
                  ))}
                  <span className="ml-1 font-bold text-sm text-gray-800">4.9</span>
                </div>
                <div className="text-xs text-gray-500">1,200+ Reviews</div>
              </div>
            </div>
          </div>

          {/* Nav Links */}
          <div className="hidden md:flex items-center gap-6 text-sm font-semibold text-gray-700">
            <a href="#" className="text-blue-600 font-bold">HOME</a>
            <a href="#" className="hover:text-blue-600 flex items-center gap-1">ABOUT <ChevronDown className="w-3 h-3" /></a>
            <a href="#" className="hover:text-blue-600 flex items-center gap-1">SERVICES <ChevronDown className="w-3 h-3" /></a>
            <a href="#" className="hover:text-blue-600">SERVICE AREA</a>
            <a href="#" className="hover:text-blue-600">BLOG</a>
            <a href="#" className="hover:text-blue-600">CONTACT</a>
          </div>
        </div>
      </nav>

      {/* Hero — Split Layout */}
      <section
        className="relative min-h-[640px] flex items-center"
        style={{
          background: "linear-gradient(rgba(15,23,42,0.80) 0%, rgba(15,23,42,0.70) 100%), url('https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=1600&q=80') center/cover no-repeat"
        }}
      >
        <div className="max-w-7xl mx-auto px-6 py-16 w-full grid md:grid-cols-2 gap-16 items-center">

          {/* Left — Headline */}
          <div>
            <p className="text-blue-400 font-bold text-sm uppercase tracking-widest mb-4">Metro Atlanta's #1 Rated</p>
            <h1 className="text-5xl font-black text-white leading-tight mb-6" style={{ fontFamily: "Arial Black, Arial, sans-serif" }}>
              Expert HVAC &<br />
              <span className="text-blue-400">Electrical Services</span><br />
              Done Right
            </h1>
            <p className="text-white/75 text-lg mb-8">
              Licensed. Insured. Available 24/7 for emergencies.<br />Same-day appointments across all of Metro Atlanta.
            </p>
            <a
              href="#"
              className="inline-flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white font-black text-lg px-8 py-4 rounded-lg shadow-xl transition"
            >
              <Phone className="w-5 h-5" /> Get a Free Quote Today!
            </a>
            <div className="mt-6 flex flex-wrap gap-4 text-sm text-white/70 font-medium">
              {["24/7 Emergency", "Same-Day Service", "NATE Certified", "Free Estimates"].map(t => (
                <span key={t} className="flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4 text-blue-400" /> {t}
                </span>
              ))}
            </div>
          </div>

          {/* Right — Form Card */}
          <div
            className="rounded-2xl p-7 shadow-2xl"
            style={{ background: "linear-gradient(135deg, #1d4ed8 0%, #0ea5e9 100%)" }}
          >
            <div className="w-16 h-1 bg-white/40 rounded mb-4" />
            <h2 className="text-2xl font-black text-white mb-6" style={{ fontFamily: "Arial Black, Arial, sans-serif" }}>
              Schedule A Free Estimate
            </h2>

            <form className="space-y-3">
              {/* Name + Email */}
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Name"
                  className="w-full bg-white/20 border border-white/30 text-white placeholder-white/60 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-white"
                />
                <input
                  type="email"
                  placeholder="Email"
                  className="w-full bg-white/20 border border-white/30 text-white placeholder-white/60 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-white"
                />
              </div>

              {/* Phone + Service */}
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="tel"
                  placeholder="Phone"
                  className="w-full bg-white/20 border border-white/30 text-white placeholder-white/60 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-white"
                />
                <div className="relative">
                  <select
                    value={service}
                    onChange={e => setService(e.target.value)}
                    className="w-full bg-white/20 border border-white/30 text-white placeholder-white/60 rounded-lg px-3 py-2.5 text-sm appearance-none focus:outline-none focus:border-white"
                  >
                    <option value="" className="text-gray-900">Services Required</option>
                    <option className="text-gray-900">AC Repair</option>
                    <option className="text-gray-900">AC Installation</option>
                    <option className="text-gray-900">Heating Repair</option>
                    <option className="text-gray-900">Electrical Panel Upgrade</option>
                    <option className="text-gray-900">EV Charger Installation</option>
                    <option className="text-gray-900">Emergency Service</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-3 w-4 h-4 text-white/60 pointer-events-none" />
                </div>
              </div>

              {/* Address */}
              <input
                type="text"
                placeholder="Address"
                className="w-full bg-white/20 border border-white/30 text-white placeholder-white/60 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-white"
              />

              {/* City + ZIP */}
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="City"
                  className="w-full bg-white/20 border border-white/30 text-white placeholder-white/60 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-white"
                />
                <input
                  type="text"
                  placeholder="ZIP Code"
                  className="w-full bg-white/20 border border-white/30 text-white placeholder-white/60 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-white"
                />
              </div>

              {/* Description */}
              <textarea
                rows={3}
                placeholder="Please leave a short description"
                className="w-full bg-white/20 border border-white/30 text-white placeholder-white/60 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-white resize-none"
              />

              {/* Submit */}
              <button
                type="submit"
                className="bg-orange-500 hover:bg-orange-600 text-white font-black py-3 px-6 rounded-lg text-base transition shadow-lg"
              >
                Send Message
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Trust Strip */}
      <section className="bg-gray-50 border-t border-gray-200 py-5">
        <div className="max-w-5xl mx-auto px-6 flex flex-wrap justify-center gap-8 text-sm font-semibold text-gray-600">
          {["NATE Certified", "BBB A+ Rated", "Licensed & Insured", "Free Estimates", "0% APR Financing", "Same-Day Service"].map(t => (
            <span key={t} className="flex items-center gap-1.5">
              <CheckCircle className="w-4 h-4 text-blue-600" /> {t}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
