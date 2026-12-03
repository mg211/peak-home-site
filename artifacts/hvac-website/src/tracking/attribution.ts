// Keep the first landing page and campaign for this browser tab's session.
const STORAGE_KEY = "peak_attribution";
const campaignFields = [
  "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term",
  "gclid", "fbclid",
] as const;

export type Attribution = Partial<Record<typeof campaignFields[number], string>> & {
  landing_page: string;
  referrer: string;
};

export function getAttribution(): Attribution {
  const saved = sessionStorage.getItem(STORAGE_KEY);
  if (saved) return JSON.parse(saved) as Attribution;

  const attribution: Attribution = {
    landing_page: window.location.pathname + window.location.search,
    referrer: document.referrer,
  };
  const params = new URLSearchParams(window.location.search);
  for (const field of campaignFields) {
    const value = params.get(field);
    if (value) attribution[field] = value;
  }
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(attribution));
  return attribution;
}
