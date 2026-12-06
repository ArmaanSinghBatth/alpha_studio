import { ArrowLeft, ArrowUpRight, ShoppingBag } from "lucide-react";
import { useEffect } from "react";
import { Link } from "wouter";

const NOT_FOUND_PATH = "/404";

export default function NotFound() {
  useEffect(() => {
    document.title = "404 — Page Not Found | Alpha Studio by Ashish";
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex";
    document.head.appendChild(robots);

    if (window.location.pathname.replace(/\/$/, "") !== NOT_FOUND_PATH) {
      window.history.replaceState(null, "", NOT_FOUND_PATH);
    }

    return () => robots.remove();
  }, []);

  return (
    <div className="site-shell not-found-page">
      <header className="nav">
        <Link href="/" className="wordmark">
          <span>ALPHA</span>
          <small>
            STUDIO <i>BY ASHISH</i>
          </small>
        </Link>
        <div className="nav-actions">
          <Link href="/category/all" className="bag-button">
            <ShoppingBag size={15} />
            <span>Catalog</span>
          </Link>
        </div>
      </header>

      <main className="not-found-stage">
        <span className="not-found-code" aria-hidden="true">
          404
        </span>
        <p className="eyebrow crimson-label">AS / Off the rack</p>
        <h1>
          This piece has left
          <br />
          <em>the floor.</em>
        </h1>
        <p className="not-found-copy">
          The page or article link you opened is unavailable or moved. Explore
          our current edit in Mohali—shirts, jackets, denim, footwear, belts,
          watches, and private-blend fragrances.
        </p>
        <div className="not-found-actions">
          <Link href="/" className="button button-dark">
            <ArrowLeft size={15} /> Return to storefront
          </Link>
          <Link href="/category/all" className="button button-light not-found-outline">
            Browse full catalog <ArrowUpRight size={15} />
          </Link>
        </div>
      </main>

      <footer className="not-found-footer">
        <span>© 2026 Alpha Studio by Ashish · 3B2 Market, Mohali</span>
        <span>Batth and Avernore Studios Copyright@2026</span>
      </footer>
    </div>
  );
}
