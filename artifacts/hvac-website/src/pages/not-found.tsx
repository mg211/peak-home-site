import { Link } from "wouter";
import { usePageMeta } from "@/components/PageMeta";

export default function NotFound() {
  usePageMeta("Page not found | Peak Home Services (Demo)");
  return (
    <section className="hero">
      <div className="wrap">
        <p className="kicker">404</p>
        <h1>That page isn't here.</h1>
        <Link href="/" className="btn">Go home</Link>
      </div>
    </section>
  );
}
