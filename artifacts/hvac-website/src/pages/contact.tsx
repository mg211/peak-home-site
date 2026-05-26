import { motion } from "framer-motion";
import { Phone, Mail, MapPin, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { trackFormSubmit, trackLeadGenerate, trackPhoneClick } from "@/tracking/events";

const formSchema = z.object({
  name: z.string().min(2, "Name is required"),
  email: z.string().email("Invalid email address"),
  phone: z.string().min(10, "Valid phone number required"),
  serviceType: z.string().min(1, "Please select a service type"),
  serviceNeeded: z.string().min(1, "Please specify what you need"),
  contactMethod: z.string(),
  message: z.string().optional(),
});

export default function Contact() {
  const { toast } = useToast();
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      serviceType: "",
      serviceNeeded: "",
      contactMethod: "phone",
      message: "",
    },
  });

  function onSubmit(values: z.infer<typeof formSchema>) {
    trackFormSubmit("contact_full");
    trackLeadGenerate({
      name: values.name,
      email: values.email,
      phone: values.phone,
      serviceType: values.serviceType,
      serviceNeeded: values.serviceNeeded,
      message: values.message ?? "",
      form_location: "contact_full",
    });
    toast({
      title: "Request Received",
      description: "We'll be in touch shortly to schedule your service.",
    });
    form.reset();
  }

  return (
    <div className="w-full pb-24">
      {/* Hero */}
      <section className="bg-card py-20 border-b border-border">
        <div className="container text-center max-w-4xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <h1 className="font-barlow text-5xl md:text-6xl font-black uppercase tracking-tight text-foreground mb-6">
              Contact & Free Estimates
            </h1>
            <p className="text-xl text-muted-foreground font-medium">
              Ready to get your home back to comfortable? Reach out and we'll dispatch a tech or provide an estimate.
            </p>
          </motion.div>
        </div>
      </section>

      <section className="py-20 container">
        <div className="grid lg:grid-cols-5 gap-12">
          {/* Left Col: Info */}
          <div className="lg:col-span-2 space-y-8">
            <div>
              <h2 className="font-barlow text-3xl font-bold uppercase tracking-tight mb-6">Get In Touch</h2>
              <div className="space-y-6">
                <div className="flex items-start gap-4">
                  <div className="bg-primary/20 p-3 rounded-lg text-primary mt-1">
                    <Phone className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">Phone</h3>
                    <p className="text-muted-foreground mb-1">Call us 24/7 for immediate service.</p>
                    <a href="tel:7705550199" className="text-primary font-bold hover:underline text-xl">(770) 555-0199</a>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="bg-primary/20 p-3 rounded-lg text-primary mt-1">
                    <Mail className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">Email</h3>
                    <p className="text-muted-foreground mb-1">For general inquiries and estimates.</p>
                    <a href="mailto:info@rapidresponseatl.com" className="font-medium text-foreground hover:text-primary">info@rapidresponseatl.com</a>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="bg-primary/20 p-3 rounded-lg text-primary mt-1">
                    <MapPin className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">Headquarters</h3>
                    <p className="text-muted-foreground">
                      1250 Peachtree Industrial Blvd<br />
                      Suite 400<br />
                      Duluth, GA 30097
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="bg-primary/20 p-3 rounded-lg text-primary mt-1">
                    <Clock className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">Hours of Operation</h3>
                    <ul className="text-muted-foreground space-y-1 mt-2 w-full max-w-[13rem]">
                      <li className="flex justify-between"><span>Mon - Fri:</span> <span>7:00 AM - 7:00 PM</span></li>
                      <li className="flex justify-between"><span>Saturday:</span> <span>8:00 AM - 5:00 PM</span></li>
                      <li className="flex justify-between text-primary font-bold mt-2"><span>Emergency:</span> <span>24/7</span></li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-lg overflow-hidden border border-border h-64 bg-muted">
              {/* Map Placeholder */}
              <img src="/images/service-map.png" alt="Service Area Map" className="w-full h-full object-cover" />
            </div>
          </div>

          {/* Right Col: Form */}
          <div className="lg:col-span-3">
            <Card className="bg-card border-border shadow-xl">
              <CardContent className="p-8">
                <h2 className="font-barlow text-3xl font-bold uppercase tracking-tight mb-2">Request an Estimate</h2>
                <p className="text-muted-foreground mb-8">Fill out the form below. We respond to all requests within 15 minutes during regular hours.</p>

                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                    <div className="grid md:grid-cols-2 gap-6">
                      <FormField
                        control={form.control}
                        name="name"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Full Name *</FormLabel>
                            <FormControl>
                              <Input placeholder="John Doe" className="bg-background" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="phone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Phone Number *</FormLabel>
                            <FormControl>
                              <Input placeholder="(555) 555-5555" className="bg-background" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email Address *</FormLabel>
                          <FormControl>
                            <Input placeholder="john@example.com" className="bg-background" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="grid md:grid-cols-2 gap-6">
                      <FormField
                        control={form.control}
                        name="serviceType"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Service Type *</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger className="bg-background">
                                  <SelectValue placeholder="Select service..." />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="hvac">HVAC / Climate</SelectItem>
                                <SelectItem value="electrical">Electrical</SelectItem>
                                <SelectItem value="both">Both</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="contactMethod"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Preferred Contact Method</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger className="bg-background">
                                  <SelectValue placeholder="Select method..." />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="phone">Phone Call</SelectItem>
                                <SelectItem value="text">Text Message</SelectItem>
                                <SelectItem value="email">Email</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <FormField
                      control={form.control}
                      name="serviceNeeded"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>What do you need help with? *</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g. Need a new AC unit, panel upgrade..." className="bg-background" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="message"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Additional Details (Optional)</FormLabel>
                          <FormControl>
                            <Textarea placeholder="Any specific issues or symptoms?" className="bg-background min-h-[100px]" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <Button type="submit" className="w-full h-14 text-lg font-bold bg-primary hover:bg-primary/90 text-primary-foreground" data-testid="button-submit-contact">
                      Submit Request
                    </Button>
                  </form>
                </Form>

                <div className="mt-8 p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-center">
                  <p className="text-destructive font-bold mb-1">Emergency?</p>
                  <p className="text-sm text-foreground mb-2">Don't wait for an email. Call our 24/7 dispatch.</p>
                  <a href="tel:7705550199" className="text-destructive font-bold text-lg hover:underline">(770) 555-0199</a>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>
    </div>
  );
}