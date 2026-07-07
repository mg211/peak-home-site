import { Link } from "wouter";
import { Users, ShieldCheck, MapPin, Award } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import PageMeta from "@/components/PageMeta";

export default function About() {
  return (
    <div className="w-full pb-24">
      <PageMeta
        title="About Us | Metro Atlanta's Trusted HVAC & Electrical Team"
        description="Serving Metro Atlanta since 2008. Licensed, bonded & insured HVAC and electrical contractors committed to on-time service and doing it right the first time."
        canonical="/about"
      />

      {/* Hero */}
      <section className="bg-muted py-16 border-b border-border">
        <div className="container text-center max-w-4xl mx-auto">
          <h1 className="font-sans font-extrabold text-4xl md:text-5xl tracking-tight text-foreground mb-6">
            Metro Atlanta's Trusted Team Since 2008
          </h1>
          <p className="text-xl text-muted-foreground font-medium">
            We started with a simple promise: show up on time, do it right the first time, and treat every home like our own.
          </p>
        </div>
      </section>

      {/* Stats Row */}
      <section className="border-b border-border bg-primary text-primary-foreground">
        <div className="container mx-auto py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            <div>
              <div className="font-sans font-extrabold text-4xl md:text-5xl mb-2">15+</div>
              <div className="text-sm font-bold uppercase tracking-wider opacity-80">Years Experience</div>
            </div>
            <div>
              <div className="font-sans font-extrabold text-4xl md:text-5xl mb-2">10k+</div>
              <div className="text-sm font-bold uppercase tracking-wider opacity-80">Jobs Completed</div>
            </div>
            <div>
              <div className="font-sans font-extrabold text-4xl md:text-5xl mb-2">4.9★</div>
              <div className="text-sm font-bold uppercase tracking-wider opacity-80">Google Rating</div>
            </div>
            <div>
              <div className="font-sans font-extrabold text-4xl md:text-5xl mb-2">24/7</div>
              <div className="text-sm font-bold uppercase tracking-wider opacity-80">Availability</div>
            </div>
          </div>
        </div>
      </section>

      {/* Story */}
      <section className="py-16 container max-w-4xl mx-auto">
        <div className="prose lg:prose-xl mx-auto">
          <p className="text-muted-foreground leading-relaxed">
            When Peak Home Services was founded over 15 years ago, we saw a gap in the Metro Atlanta service industry. Too many companies were either massive, impersonal corporate chains that treated customers like numbers, or unreliable "chuck-in-a-truck" operations that left jobs half-finished.
          </p>
          <p className="text-muted-foreground leading-relaxed mt-6">
            We built our company right in the middle: large enough to handle emergency dispatches at 2 AM, but local enough to remember your name. Our technicians are highly trained, drug-tested, and background-checked. When a Peak Home Services van pulls into your driveway, you can rest assured that a true professional is on the job.
          </p>
        </div>
      </section>

      {/* Team */}
      <section className="py-16 bg-muted border-y border-border">
        <div className="container mx-auto">
          <h2 className="font-sans font-extrabold text-3xl tracking-tight text-center mb-12 text-foreground">Meet the Leadership</h2>
          <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {[
              { name: "Alex R.", role: "HVAC Lead", img: "/images/team-alex.png" },
              { name: "Jordan W.", role: "Master Electrician", img: "/images/team-jordan.png" },
              { name: "Casey S.", role: "Customer Service Lead", img: "/images/team-casey.png" },
            ].map((member, i) => (
              <div key={i}>
                <Card className="bg-card border-border overflow-hidden text-center hover:shadow-md transition-shadow">
                  <div className="aspect-square bg-muted">
                    <img src={member.img} alt={member.name} className="w-full h-full object-cover" loading="lazy" width="400" height="400" />
                  </div>
                  <CardContent className="pt-6">
                    <h3 className="font-bold text-xl text-foreground">{member.name}</h3>
                    <p className="text-primary font-medium">{member.role}</p>
                  </CardContent>
                </Card>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Certifications */}
      <section className="py-16 container mx-auto">
        <h2 className="font-sans font-extrabold text-3xl tracking-tight text-center mb-12 text-foreground">Our Certifications</h2>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-6 text-center max-w-5xl mx-auto">
          {[
            { icon: Award, label: "NATE Certified" },
            { icon: ShieldCheck, label: "EPA 608" },
            { icon: Award, label: "GA Licensed Contractor" },
            { icon: ShieldCheck, label: "BBB Accredited" },
            { icon: Award, label: "OSHA Trained" },
          ].map(({ icon: Icon, label }, i) => (
            <div key={i} className={`flex flex-col items-center justify-center p-6 bg-card border border-border rounded hover:border-primary/40 transition-colors ${i === 4 ? 'col-span-2 md:col-span-1' : ''}`}>
              <Icon className="h-10 w-10 text-primary mb-4" />
              <span className="font-bold text-sm text-foreground">{label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Service Area Callout */}
      <section className="py-16 bg-primary text-primary-foreground">
        <div className="container text-center max-w-3xl mx-auto">
          <MapPin className="h-14 w-14 mx-auto mb-6 opacity-80" />
          <h2 className="font-sans font-extrabold text-3xl md:text-4xl tracking-tight mb-6">Proudly Serving Greater Atlanta</h2>
          <p className="text-xl font-medium mb-8 text-primary-foreground/90">
            We dispatch from Duluth and serve Alpharetta, Roswell, Marietta, Sandy Springs, Cumming, Norcross, Lawrenceville, and beyond.
          </p>
        </div>
      </section>
    </div>
  );
}
