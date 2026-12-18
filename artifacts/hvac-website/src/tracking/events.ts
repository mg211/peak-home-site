import { pushToDataLayer } from "./gtm";
import type { Attribution } from "./attribution";

export function trackPageView(path: string, title: string): void {
  pushToDataLayer({ event: "page_view", page_path: path, page_title: title });
}

export function trackPhoneClick(location: string): void {
  pushToDataLayer({ event: "phone_click", click_location: location });
}

// Called only on the thank-you page with a one-time, server-confirmed lead ID.
export function trackLeadGenerate(data: Attribution & { lead_id: number; service?: string }): void {
  const event = {
    event: "generate_lead", lead_id: data.lead_id, value: 150, currency: "USD",
    service: data.service, utm_source: data.utm_source, utm_medium: data.utm_medium,
    utm_campaign: data.utm_campaign, gclid: data.gclid,
    ...(data.is_test ? { test_lead: true } : {}),
  };
  pushToDataLayer(Object.fromEntries(
    Object.entries(event).filter(([, value]) => value != null),
  ) as typeof event);
}
