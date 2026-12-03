/**
 * GTM (Google Tag Manager) Layer Wrapper
 * =======================================
 *
 * WHAT IS GOOGLE TAG MANAGER?
 * Google Tag Manager is a tag management system that lets you add and update
 * marketing tags (snippets of code) on your website without editing code.
 * It acts as a container that holds analytics tags and fires them based
 * on rules called "triggers."
 *
 * HOW GTM ARCHITECTURE WORKS:
 * 1. The GTM container snippet is added to <head> and <body> of index.html.
 * 2. The snippet initializes `window.dataLayer` — a JavaScript array that acts
 *    as a message bus between your website and GTM.
 * 3. Your code pushes events to `window.dataLayer` using `dataLayer.push({...})`.
 * 4. GTM listens for those pushes and fires the appropriate tags (GA4, Pixel, etc.).
 * 5. Tags can send data to external platforms (Google Analytics, Meta, etc.).
 *
 * THE DATA LAYER:
 * The dataLayer is just a plain JavaScript array on the window object.
 * Each item pushed is an object with at minimum an `event` key.
 * Example: window.dataLayer.push({ event: 'phone_click', phone_number: '...' })
 *
 * The site's GTM container ID is GTM-W7FQJSCX.
 * The head and body snippets in index.html load this container.
 */

/**
 * The shape of a dataLayer event.
 * Every event must have an `event` string. All other properties are custom
 * dimensions/metrics that you define in GTM → Variables → Data Layer Variable.
 */
export interface DataLayerEvent {
  event: string;
  [key: string]: string | number | boolean | undefined | null;
}

/**
 * Push an event to the GTM dataLayer.
 *
 * GTM listens for these pushes and fires matching tags. If GTM is not loaded
 * (e.g., in development without the snippet), this is a no-op — the array
 * is initialized below so pushes never throw.
 *
 * @param event - The event object to push. Must include an `event` key.
 *
 * @example
 * pushToDataLayer({ event: 'phone_click', phone_number: '7705550199' });
 */
export function pushToDataLayer(event: DataLayerEvent): void {
  // GTM initializes window.dataLayer; we initialize it here as a fallback
  // so we can push events even before the GTM snippet loads.
  if (!Array.isArray(window.dataLayer)) {
    window.dataLayer = [];
  }

  window.dataLayer.push(event);

  // In development, log all dataLayer pushes for debugging.
  // Remove or gate this behind an env variable in production.
  if (import.meta.env.DEV) {
    console.groupCollapsed(`[GTM DataLayer] event: "${event.event}"`);
    console.table(event);
    console.groupEnd();
  }
}

// Extend the Window interface so TypeScript knows about dataLayer.
declare global {
  interface Window {
    dataLayer: DataLayerEvent[];
  }
}
