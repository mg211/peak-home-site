// Keep the first landing page and campaign for this browser tab's session.
const STORAGE_KEY = "peak_attribution";
const campaignFields = [
  "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term",
  "gclid", "fbclid",
] as const;

export type Attribution = Partial<Record<typeof campaignFields[number], string>> & {
  landing_page: string;
  referrer: string;
  is_test?: boolean;
};

export function getAttribution(): Attribution {
  const params = new URLSearchParams(window.location.search);
  const isTestParam = params.get("test") === "1";

  const saved = sessionStorage.getItem(STORAGE_KEY);
  if (saved) {
    const parsed = JSON.parse(saved) as Attribution;
    if (isTestParam && !parsed.is_test) {
      parsed.is_test = true;
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
    }
    return parsed;
  }

  const attribution: Attribution = {
    landing_page: window.location.pathname + window.location.search,
    referrer: document.referrer,
  };
  for (const field of campaignFields) {
    const value = params.get(field);
    if (value) attribution[field] = value;
  }
  if (isTestParam) attribution.is_test = true;
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(attribution));
  return attribution;
}
