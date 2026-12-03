import { pgTable, serial, text, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const leadsTable = pgTable("leads", {
  id: serial("id").primaryKey(),
  name: text("name"),
  phone: text("phone"),
  email: text("email"),
  service: text("service"),
  message: text("message"),
  utm_source: text("utm_source"),
  utm_medium: text("utm_medium"),
  utm_campaign: text("utm_campaign"),
  utm_content: text("utm_content"),
  utm_term: text("utm_term"),
  gclid: text("gclid"),
  fbclid: text("fbclid"),
  landing_page: text("landing_page"),
  referrer: text("referrer"),
  is_test: boolean("is_test").notNull().default(false),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertLeadSchema = createInsertSchema(leadsTable, {
  name: z.string().trim().min(2),
  phone: z.string().trim().refine(
    (phone) => phone.replace(/\D/g, "").length >= 10,
    "Phone must contain at least 10 digits",
  ),
  email: z.email(),
  service: z.string().trim().min(1),
}).omit({ id: true, created_at: true });

export type InsertLead = z.infer<typeof insertLeadSchema>;
export type Lead = typeof leadsTable.$inferSelect;
