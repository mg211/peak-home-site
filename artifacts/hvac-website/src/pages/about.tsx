import { motion } from "framer-motion";
import { Link } from "wouter";
import { Users, Target, ShieldCheck, MapPin, Award } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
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
      <section className="bg-card py-20 border-b border-border">
        <div className="container text-center max-w-4xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <h1 className="font-barlow text-5xl md:text-6xl font-black uppercase tracking-tight text-foreground mb-6">
              Metro Atlanta's Trusted Team Since 2008
            </h1>
            <p className="text-xl text-muted-foreground font-medium">
              We started with a simple promise: show up on time, do it right the first time, and treat every home like our own.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Stats Row */}
      <section className="border-b border-border bg-muted">
        <div className="container mx-auto py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            <div>
              <div className="font-barlow text-4xl md:text-5xl font-black text-primary mb-2">15+</div>
              <div className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Years Experience</div>
            </div>
            <div>
              <div className="font-barlow text-4xl md:text-5xl font-black text-primary mb-2">10k+</div>
              <div className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Jobs Completed</div>
            </div>
            <div>
              <div className="font-barlow text-4xl md:text-5xl font-black text-primary mb-2">4.9★</div>
              <div className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Google Rating</div>
            </div>
            <div>
              <div className="font-barlow text-4xl md:text-5xl font-black text-primary mb-2">24/7</div>
              <div className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Availability</div>
            </div>
          </div>
        </div>
      </section>

      {/* Story */}
      <section className="py-20 container max-w-4xl mx-auto">
        <div className="prose prose-invert lg:prose-xl mx-auto">
          <p className="text-muted-foreground leading-relaxed">
            When Peak Home Services was founded over 15 years ago, we saw a gap in the Metro Atlanta service industry. Too many companies were either massive, impersonal corporate chains that treated customers like numbers, or unreliable "chuck-in-a-truck" operations that left jobs half-finished.
          </p>
          <p className="text-muted-foreground leading-relaxed mt-6">
            We built our company right in the middle: large enough to handle emergency dispatches at 2 AM, but local enough to remember your name. Our technicians are highly trained, drug-tested, and background-checked. When a Peak Home Services van pulls into your driveway, you can rest assured that a true professional is on the job.
          </p>
        </div>
      </section>

      {/* Team */}
      <section className="py-20 bg-muted border-y border-border">
        <div className="container mx-auto">
          <h2 className="font-barlow text-4xl font-bold uppercase tracking-tight text-center mb-12">Meet the Leadership</h2>
          <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {[
              { name: "Alex R.", role: "HVAC Lead", img: "/images/team-alex.png" },
              { name: "Jordan W.", role: "Master Electrician", img: "/images/team-jordan.png" },
              { name: "Casey S.", role: "Customer Service Lead", img: "/images/team-casey.png" },
            ].map((member, i) => (
              <motion.div key={i} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.1 }} transition={{ delay: i * 0.1 }}>
                <Card className="bg-card border-border overflow-hidden text-center">
                  <div className="aspect-square bg-muted">
                    <img src={member.img} alt={member.name} className="w-full h-full object-cover" loading="lazy" width="400" height="400" />
                  </div>
                  <CardContent className="pt-6">
                    <h3 className="font-bold text-xl">{member.name}</h3>
                    <p className="text-primary font-medium">{member.role}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Certifications */}
      <section className="py-20 container mx-auto">
        <h2 className="font-barlow text-4xl font-bold uppercase tracking-tight text-center mb-12">Our Certifications</h2>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-6 text-center max-w-5xl mx-auto">
          <div className="flex flex-col items-center justify-center p-6 bg-card border border-border rounded-lg">
            <Award className="h-10 w-10 text-primary mb-4" />
            <span className="font-bold text-sm">NATE Certified</span>
          </div>
          <div className="flex flex-col items-center justify-center p-6 bg-card border border-border rounded-lg">
            <ShieldCheck className="h-10 w-10 text-primary mb-4" />
            <span className="font-bold text-sm">EPA 608</span>
          </div>
          <div className="flex flex-col items-center justify-center p-6 bg-card border border-border rounded-lg">
            <Award className="h-10 w-10 text-primary mb-4" />
            <span className="font-bold text-sm">GA Licensed Contractor</span>
          </div>
          <div className="flex flex-col items-center justify-center p-6 bg-card border border-border rounded-lg">
            <ShieldCheck className="h-10 w-10 text-primary mb-4" />
            <span className="font-bold text-sm">BBB Accredited</span>
          </div>
          <div className="flex flex-col items-center justify-center p-6 bg-card border border-border rounded-lg col-span-2 md:col-span-1">
            <Award className="h-10 w-10 text-primary mb-4" />
            <span className="font-bold text-sm">OSHA Trained</span>
          </div>
        </div>
      </section>
      
      {/* Service Area Callout */}
      <section className="py-20 bg-primary text-primary-foreground relative overflow-hidden">
         <div className="container relative z-10 text-center max-w-3xl mx-auto">
            <MapPin className="h-16 w-16 mx-auto mb-6 opacity-80" />
            <h2 className="font-barlow text-4xl md:text-5xl font-black uppercase tracking-tight mb-6">Proudly Serving Greater Atlanta</h2>
            <p className="text-xl font-medium mb-8 text-primary-foreground/90">
              We dispatch from Duluth and serve Alpharetta, Roswell, Marietta, Sandy Springs, Cumming, Norcross, Lawrenceville, and beyond.
            </p>
         </div>
      </section>
    </div>
  );
}