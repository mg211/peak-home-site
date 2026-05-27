/**
 * Shared Notion Leads Schema — Single Source of Truth
 * =====================================================
 *
 * Imported by both the bootstrap script (which creates the database) and
 * the runtime mapper (which writes rows) so the two can't drift apart.
 *
 * Kept as plain ESM (.js + .d.ts) so the .mjs bootstrap script can
 * `import` from it without a TS loader.
 */

export const LEAD_DB_TITLE = "Rapid Response Leads";

export const LEAD_PROP = {
  name: "Name",
  phone: "Phone",
  email: "Email",
  service: "Service",
  message: "Message",
  pageUrl: "Page URL",
  utmSource: "UTM Source",
  utmMedium: "UTM Medium",
  utmCampaign: "UTM Campaign",
  gclid: "GCLID",
  fbclid: "FBCLID",
  leadType: "Lead Type",
  landingPage: "Landing Page",
  createdAt: "Created At",
};

export const LEAD_DB_PROPERTIES = {
  [LEAD_PROP.name]: { title: {} },
  [LEAD_PROP.phone]: { phone_number: {} },
  [LEAD_PROP.email]: { email: {} },
  [LEAD_PROP.service]: {
    select: {
      options: [
        { name: "hvac", color: "blue" },
        { name: "electrical", color: "yellow" },
        { name: "emergency", color: "red" },
        { name: "other", color: "gray" },
      ],
    },
  },
  [LEAD_PROP.message]: { rich_text: {} },
  [LEAD_PROP.pageUrl]: { url: {} },
  [LEAD_PROP.utmSource]: {
    select: {
      options: [
        { name: "google", color: "blue" },
        { name: "facebook", color: "purple" },
        { name: "direct", color: "gray" },
        { name: "organic", color: "green" },
      ],
    },
  },
  [LEAD_PROP.utmMedium]: {
    select: {
      options: [
        { name: "cpc", color: "orange" },
        { name: "organic", color: "green" },
        { name: "email", color: "pink" },
        { name: "social", color: "purple" },
        { name: "referral", color: "yellow" },
      ],
    },
  },
  [LEAD_PROP.utmCampaign]: { rich_text: {} },
  [LEAD_PROP.gclid]: { rich_text: {} },
  [LEAD_PROP.fbclid]: { rich_text: {} },
  [LEAD_PROP.leadType]: {
    select: {
      options: [
        { name: "form_submit", color: "blue" },
        { name: "phone_click", color: "green" },
        { name: "emergency_click", color: "red" },
      ],
    },
  },
  [LEAD_PROP.landingPage]: { url: {} },
  [LEAD_PROP.createdAt]: { date: {} },
};
