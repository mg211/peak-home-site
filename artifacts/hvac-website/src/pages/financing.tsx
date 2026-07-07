import { Link } from "wouter";
import { CreditCard, CheckCircle2, Clock, CalendarDays, DollarSign, ArrowRight, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { trackFinancingClick } from "@/tracking/events";
import PageMeta from "@/components/PageMeta";

export default function Financing() {
  return (
    <div className="w-full pb-24">
      <PageMeta
        title="HVAC & Electrical Financing Atlanta | 0% APR Available"
        description="Flexible financing for HVAC & electrical projects in Metro Atlanta. GreenSky partner — 0% APR available for qualified buyers. Apply online in seconds, approval in minutes."
        canonical="/financing"
      />

      {/* Hero */}
      <section className="bg-muted py-16 border-b border-border">
        <div className="container text-center max-w-4xl mx-auto">
          <h1 className="font-sans font-extrabold text-4xl md:text-5xl tracking-tight text-foreground mb-6">
            Flexible Financing for Every Budget
          </h1>
          <p className="text-xl text-muted-foreground font-medium mb-10">
            Don't let cost stop your comfort. We partner with top lenders to provide simple, affordable payment plans.
          </p>
          {/* Financing Partner Badge */}
          <div className="inline-flex flex-col sm:flex-row items-center gap-4 bg-background border border-border rounded px-6 py-4 shadow-md w-full sm:w-auto max-w-sm sm:max-w-none mx-auto" data-testid="badge-financing-partner">
            <div className="bg-primary/10 rounded p-3 border border-primary/20">
              <CreditCard className="h-8 w-8 text-primary" />
            </div>
            <div className="text-center sm:text-left">
              <p className="text-xs uppercase tracking-widest text-muted-foreground font-semibold mb-0.5">Official Financing Partner</p>
              <p className="font-sans font-bold text-2xl text-foreground tracking-wide">GreenSky</p>
              <p className="text-xs text-muted-foreground">Financing</p>
            </div>
            <div className="sm:ml-4 sm:pl-4 sm:border-l border-t sm:border-t-0 border-border pt-4 sm:pt-0 w-full sm:w-auto text-center sm:text-left">
              <p className="text-xs text-muted-foreground mb-1">Rates from</p>
              <p className="font-sans font-extrabold text-2xl text-primary">0% APR</p>
              <p className="text-xs text-muted-foreground">for qualified buyers*</p>
            </div>
          </div>
        </div>
      </section>

      {/* Plan Cards */}
      <section className="py-16 container mx-auto">
        <div className="grid md:grid-cols-3 gap-8">
          {[
            { title: "6-Month No Interest", desc: "Pay off your balance in 6 months with 0% interest.", icon: Clock, highlight: true },
            { title: "12-Month Low Rate", desc: "Manageable monthly payments with a low fixed APR.", icon: CalendarDays, highlight: false },
            { title: "18-Month Extended", desc: "Our lowest monthly payment option for larger projects.", icon: DollarSign, highlight: false },
          ].map((plan, i) => (
            <div key={i}>
              <Card className={`bg-card h-full border ${plan.highlight ? 'border-primary ring-1 ring-primary/30 shadow-md' : 'border-border hover:border-primary/40 hover:shadow-md'} transition-all`}>
                {plan.highlight && (
                  <div className="bg-primary text-primary-foreground text-center text-sm font-bold py-1.5 uppercase tracking-wider rounded-t">
                    Most Popular
                  </div>
                )}
                <CardHeader>
                  <plan.icon className="h-10 w-10 text-primary mb-4" />
                  <CardTitle className="font-sans font-bold text-2xl text-foreground">{plan.title}</CardTitle>
                  <CardDescription className="text-base text-foreground/70">{plan.desc}</CardDescription>
                </CardHeader>
                <CardContent>
                  {/* GTM: data-event="financing_click" | class="financing-cta" for GTM Click Class trigger */}
                  <Button
                    className="w-full mt-4 financing-cta"
                    variant={plan.highlight ? "default" : "outline"}
                    id={`financing-plan-btn-${i}`}
                    data-testid={`button-finance-plan-${i}`}
                    data-event="financing_click"
                    onClick={() => trackFinancingClick(`plan_card_${i}`)}
                  >
                    Apply for this Plan
                  </Button>
                </CardContent>
              </Card>
            </div>
          ))}
        </div>
        <p className="text-center text-muted-foreground mt-8 text-sm">
          Financing provided by GreenSky Financing. Subject to credit approval.
        </p>
      </section>

      {/* How it works */}
      <section className="bg-muted py-16 border-y border-border">
        <div className="container max-w-5xl mx-auto">
          <h2 className="font-sans font-extrabold text-3xl tracking-tight text-center mb-12 text-foreground">How It Works</h2>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="text-center relative">
              <div className="bg-primary/10 w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-6 border border-primary/20">
                <span className="font-sans font-bold text-xl text-primary">1</span>
              </div>
              <h3 className="font-bold text-xl mb-3 text-foreground">Apply Online</h3>
              <p className="text-muted-foreground">Fill out a quick, secure application online or with your technician.</p>
              <ArrowRight className="hidden md:block absolute top-7 -right-4 h-7 w-7 text-border" />
            </div>
            <div className="text-center relative">
              <div className="bg-primary/10 w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-6 border border-primary/20">
                <span className="font-sans font-bold text-xl text-primary">2</span>
              </div>
              <h3 className="font-bold text-xl mb-3 text-foreground">Get a Decision</h3>
              <p className="text-muted-foreground">Receive your credit decision in seconds without affecting your credit score to check.</p>
              <ArrowRight className="hidden md:block absolute top-7 -right-4 h-7 w-7 text-border" />
            </div>
            <div className="text-center">
              <div className="bg-primary/10 w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-6 border border-primary/20">
                <span className="font-sans font-bold text-xl text-primary">3</span>
              </div>
              <h3 className="font-bold text-xl mb-3 text-foreground">Schedule Service</h3>
              <p className="text-muted-foreground">Once approved, we'll schedule your installation or repair immediately.</p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ & CTA */}
      <section className="py-16 container max-w-4xl mx-auto">
        <h2 className="font-sans font-extrabold text-3xl tracking-tight text-center mb-8 text-foreground">Financing FAQs</h2>
        <Accordion type="single" collapsible className="w-full space-y-4 mb-16">
          {[
            { q: "Does applying affect my credit score?", a: "Checking your options uses a 'soft pull' which does not affect your credit score. A hard pull only occurs when you actually accept a loan offer." },
            { q: "Can I pay off my loan early?", a: "Yes! All of our financing options come with zero prepayment penalties. You can pay off your balance at any time." },
            { q: "What projects can be financed?", a: "Any project over $500 can be financed, including new HVAC systems, full panel upgrades, rewiring, and major repairs." },
            { q: "How fast is the approval process?", a: "Most customers receive a credit decision within seconds of submitting their application." },
            { q: "Do I need perfect credit?", a: "No, our lending partners offer options for a wide range of credit profiles." },
            { q: "Who is the lender?", a: "We partner with GreenSky Financing, one of the nation's leading providers of home improvement loans." }
          ].map((faq, i) => (
            <AccordionItem key={i} value={`item-${i}`} className="bg-card border border-border rounded px-4">
              <AccordionTrigger className="text-left font-bold hover:text-primary transition-colors">{faq.q}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed">{faq.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>

        <div className="text-center bg-muted border border-border p-12 rounded">
          <h2 className="font-sans font-extrabold text-3xl tracking-tight mb-4 text-foreground">Ready to Apply?</h2>
          <p className="text-xl text-muted-foreground mb-8">Get pre-approved in seconds and get your project started.</p>
          {/* GTM: id="financing-apply-btn" | class="financing-cta" | data-event="financing_click" */}
          <Button
            size="lg"
            className="w-full sm:w-auto h-14 px-10 text-xl font-bold bg-primary hover:bg-primary/90 text-primary-foreground financing-cta transition-colors"
            id="financing-apply-btn"
            data-testid="button-finance-apply-large"
            data-event="financing_click"
            onClick={() => trackFinancingClick("financing_page_cta")}
          >
            Apply for Financing Now
          </Button>
        </div>
      </section>
    </div>
  );
}
