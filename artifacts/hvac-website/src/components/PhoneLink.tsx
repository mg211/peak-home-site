import type { ReactNode } from "react";
import { trackPhoneClick } from "@/tracking/events";
import { DISPLAY_PHONE, TEL_PHONE } from "@/lib/phone";

// Every tel: link on the site goes through this component, so every call
// click fires phone_click with a location and has class "phone-cta" + unique id.
export default function PhoneLink({ id, location, className = "", children }: {
  id: string; location: string; className?: string; children?: ReactNode;
}) {
  return (
    <a href={`tel:${TEL_PHONE}`} id={id} className={`phone-cta ${className}`.trim()}
      onClick={() => trackPhoneClick(location)}>
      {children ?? DISPLAY_PHONE}
    </a>
  );
}
