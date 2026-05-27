/**
 * Outreach email templates.
 *
 * Three angles: ads-led, reviews-led, tracking-led. Each is a tiny
 * Mustache-style template with {{merge_field}} interpolation — no
 * runtime dependency on Handlebars.
 */

import type { Audit, Business } from "@workspace/db";

export type TemplateKey = "ads_led" | "reviews_led" | "tracking_led";

export const TEMPLATES: Record<
  TemplateKey,
  { label: string; subject: string; body: string }
> = {
  ads_led: {
    label: "Lead with ads",
    subject: "Quick observation about {{business_name}}'s paid footprint",
    body: `Hi {{owner_first_name}},

I run paid media for home service companies in Metro Atlanta and was looking at {{business_name}}'s setup this week. A few things stood out:

1. {{talking_point_1}}
2. {{talking_point_2}}
3. {{talking_point_3}}

I put together a free 1-page visibility review — no pitch, just observations. Happy to send it over if useful.

{{sender_first_name}}
{{sender_phone}}`,
  },
  reviews_led: {
    label: "Lead with reviews",
    subject: "{{business_name}} — a thought on your Google reviews",
    body: `Hi {{owner_first_name}},

Noticed {{business_name}} is sitting at {{rating}}★ with {{review_count}} reviews on Google. That's actually a great spot to be — small lift, big swing.

A few things I'd look at first:

1. {{talking_point_1}}
2. {{talking_point_2}}
3. {{talking_point_3}}

If a 1-page review with concrete next steps would be useful, just say the word.

{{sender_first_name}}
{{sender_phone}}`,
  },
  tracking_led: {
    label: "Lead with tracking",
    subject: "Quick attribution gap I noticed on {{business_name}}",
    body: `Hi {{owner_first_name}},

I audit home service marketing stacks in Atlanta as part of an incubation program I run. Looked at {{business_name}}'s tracking setup and spotted a few things worth flagging:

1. {{talking_point_1}}
2. {{talking_point_2}}
3. {{talking_point_3}}

Happy to share the full 1-pager — it's free and there's no pitch attached.

{{sender_first_name}}
{{sender_phone}}`,
  },
};

export function renderTemplate(
  templateKey: TemplateKey,
  business: Business,
  audit: Audit | null,
  vars: Partial<Record<string, string>> = {},
): { subject: string; body: string } {
  const tpl = TEMPLATES[templateKey];
  const points = (audit?.talking_points as string[] | null) ?? [];
  const merge: Record<string, string> = {
    business_name: business.name,
    owner_first_name: vars.owner_first_name ?? "there",
    sender_first_name: vars.sender_first_name ?? "Matt",
    sender_phone: vars.sender_phone ?? "(404) 580-3535",
    rating: business.rating ? Number(business.rating).toFixed(1) : "—",
    review_count: business.review_count?.toString() ?? "—",
    talking_point_1: points[0] ?? "—",
    talking_point_2: points[1] ?? "—",
    talking_point_3: points[2] ?? "—",
  };

  const interpolate = (str: string) =>
    str.replace(/\{\{(\w+)\}\}/g, (_, k: string) => merge[k] ?? "");

  return {
    subject: interpolate(tpl.subject),
    body: interpolate(tpl.body),
  };
}
