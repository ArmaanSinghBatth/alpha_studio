import { Cookie, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "wouter";

const CONSENT_KEY = "alpha-studio-cookie-consent";

export function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CONSENT_KEY);
      if (!saved) {
        setVisible(true);
      }
    } catch {
      setVisible(true);
    }
  }, []);

  const choose = (value: "accepted" | "essential") => {
    try {
      localStorage.setItem(
        CONSENT_KEY,
        JSON.stringify({ status: value, updatedAt: new Date().toISOString() })
      );
    } catch {
      // Ignore storage errors in restricted browsing modes
    }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <aside
      className="cookie-popup"
      role="dialog"
      aria-label="Cookie preferences"
    >
      <div className="cookie-popup-head">
        <span className="cookie-popup-badge">
          <Cookie size={14} /> Cookies &amp; Privacy
        </span>
        <button
          type="button"
          className="cookie-popup-close"
          aria-label="Dismiss cookie notice"
          onClick={() => choose("essential")}
        >
          <X size={15} />
        </button>
      </div>
      <p>
        Alpha Studio uses essential cookies and local storage to keep your
        Studio Bag, catalog preferences, and site security working smoothly.
        Read our <Link href="/privacy">Privacy Policy</Link> and{" "}
        <Link href="/terms">Terms &amp; Conditions</Link>.
      </p>
      <div className="cookie-popup-actions">
        <button
          type="button"
          className="button button-dark"
          onClick={() => choose("accepted")}
        >
          Accept cookies
        </button>
        <button
          type="button"
          className="cookie-essential-btn"
          onClick={() => choose("essential")}
        >
          Essential only
        </button>
      </div>
    </aside>
  );
}
