import { useEffect } from "react";

// Sets the browser tab title and meta description for a page.
export function usePageMeta(title: string, description = "") {
  useEffect(() => {
    document.title = title;
    document.querySelector('meta[name="description"]')?.setAttribute("content", description);
  }, [title, description]);
}
