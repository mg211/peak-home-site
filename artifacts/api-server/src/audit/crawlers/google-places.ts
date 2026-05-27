/**
 * Google Places (New) crawler.
 *
 * - searchNearby: returns up to 20 businesses for a city + vertical query.
 * - getPlaceDetails: full details with reviews for one place_id.
 *
 * Uses the v1 Places API (https://places.googleapis.com). Requires
 * GOOGLE_PLACES_API_KEY. Field masks are explicit so we don't pay for
 * fields we don't use.
 */

import { logger } from "../../lib/logger";
import type { GooglePlacesResult, Vertical } from "../types";

const VERTICAL_QUERY: Record<Vertical, string> = {
  hvac: "HVAC contractor",
  roofing: "roofing contractor",
  electrical: "electrician",
  plumbing: "plumber",
  pest: "pest control",
  landscaping: "landscaping company",
  garage_door: "garage door repair",
  locksmith: "locksmith",
  painting: "painting contractor",
  flooring: "flooring contractor",
  handyman: "handyman service",
  junk_removal: "junk removal service",
};

function getApiKey(): string | null {
  const key = process.env["GOOGLE_PLACES_API_KEY"];
  return key && key.length > 0 ? key : null;
}

export async function searchNearby(
  city: string,
  vertical: Vertical,
  state = "GA",
  limit = 20,
): Promise<GooglePlacesResult[]> {
  const apiKey = getApiKey();
  if (!apiKey) {
    logger.warn("[GooglePlaces] GOOGLE_PLACES_API_KEY not set — returning []");
    return [];
  }

  const query = `${VERTICAL_QUERY[vertical]} in ${city}, ${state}`;
  const url = "https://places.googleapis.com/v1/places:searchText";

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask":
          "places.id,places.displayName,places.formattedAddress,places.rating,places.userRatingCount,places.websiteUri,places.nationalPhoneNumber,places.internationalPhoneNumber,places.location",
      },
      body: JSON.stringify({
        textQuery: query,
        pageSize: Math.min(limit, 20),
        regionCode: "US",
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      logger.error(
        { status: response.status, body: text, query },
        "[GooglePlaces] searchText failed",
      );
      return [];
    }

    const data = (await response.json()) as {
      places?: Array<{
        id?: string;
        displayName?: { text?: string };
        formattedAddress?: string;
        rating?: number;
        userRatingCount?: number;
        websiteUri?: string;
        nationalPhoneNumber?: string;
        internationalPhoneNumber?: string;
        location?: { latitude?: number; longitude?: number };
      }>;
    };

    const places = data.places ?? [];
    return places
      .filter((p) => p.id && p.displayName?.text)
      .map((p) => ({
        place_id: p.id!,
        name: p.displayName!.text!,
        formatted_address: p.formattedAddress,
        rating: p.rating,
        user_ratings_total: p.userRatingCount,
        website: p.websiteUri,
        formatted_phone_number: p.nationalPhoneNumber,
        international_phone_number: p.internationalPhoneNumber,
        geometry:
          p.location?.latitude && p.location.longitude
            ? {
                location: {
                  lat: p.location.latitude,
                  lng: p.location.longitude,
                },
              }
            : undefined,
      }));
  } catch (err) {
    logger.error({ err, query }, "[GooglePlaces] searchText error");
    return [];
  }
}

export async function getPlaceDetails(
  placeId: string,
): Promise<GooglePlacesResult | null> {
  const apiKey = getApiKey();
  if (!apiKey) return null;

  try {
    const url = `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`;
    const response = await fetch(url, {
      headers: {
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask":
          "id,displayName,formattedAddress,rating,userRatingCount,websiteUri,nationalPhoneNumber,internationalPhoneNumber,location,reviews",
      },
    });

    if (!response.ok) {
      const text = await response.text();
      logger.error(
        { status: response.status, body: text, placeId },
        "[GooglePlaces] details failed",
      );
      return null;
    }

    const p = (await response.json()) as {
      id?: string;
      displayName?: { text?: string };
      formattedAddress?: string;
      rating?: number;
      userRatingCount?: number;
      websiteUri?: string;
      nationalPhoneNumber?: string;
      internationalPhoneNumber?: string;
      location?: { latitude?: number; longitude?: number };
      reviews?: Array<{
        authorAttribution?: { displayName?: string };
        rating?: number;
        text?: { text?: string };
        publishTime?: string;
      }>;
    };

    if (!p.id || !p.displayName?.text) return null;

    return {
      place_id: p.id,
      name: p.displayName.text,
      formatted_address: p.formattedAddress,
      rating: p.rating,
      user_ratings_total: p.userRatingCount,
      website: p.websiteUri,
      formatted_phone_number: p.nationalPhoneNumber,
      international_phone_number: p.internationalPhoneNumber,
      geometry:
        p.location?.latitude && p.location.longitude
          ? {
              location: {
                lat: p.location.latitude,
                lng: p.location.longitude,
              },
            }
          : undefined,
      reviews: (p.reviews ?? []).map((r) => ({
        author_name: r.authorAttribution?.displayName,
        rating: r.rating,
        text: r.text?.text,
        time: r.publishTime ? Date.parse(r.publishTime) / 1000 : undefined,
      })),
    };
  } catch (err) {
    logger.error({ err, placeId }, "[GooglePlaces] details error");
    return null;
  }
}
