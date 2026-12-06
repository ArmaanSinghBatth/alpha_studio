import { ArrowLeft } from "lucide-react";
import { useEffect } from "react";
import { Link } from "wouter";

function LegalShell({
  eyebrow,
  title,
  updated,
  active,
  children,
}: {
  eyebrow: string;
  title: string;
  updated: string;
  active: "privacy" | "terms";
  children: React.ReactNode;
}) {
  return (
    <div className="site-shell legal-page">
      <header className="nav">
        <Link href="/" className="wordmark">
          <span>ALPHA</span>
          <small>
            STUDIO <i>BY ASHISH</i>
          </small>
        </Link>
        <div className="nav-actions">
          <Link
            href="/privacy"
            className={active === "privacy" ? "legal-nav-active" : ""}
          >
            Privacy
          </Link>
          <Link
            href="/terms"
            className={active === "terms" ? "legal-nav-active" : ""}
          >
            Terms
          </Link>
          <Link href="/" className="bag-button">
            <ArrowLeft size={14} />
            <span>Storefront</span>
          </Link>
        </div>
      </header>

      <main className="legal-container">
        <Link href="/" className="back-link">
          <ArrowLeft size={14} /> Back to the edit
        </Link>
        <div className="legal-header">
          <p className="eyebrow crimson-label">{eyebrow}</p>
          <h1>{title}</h1>
          <p className="legal-updated">Last updated: {updated}</p>
        </div>
        <div className="legal-body">{children}</div>
      </main>

      <footer className="editorial-footer">
        <div>
          <Link href="/" className="wordmark">
            <span>ALPHA</span>
            <small>
              STUDIO <i>BY ASHISH</i>
            </small>
          </Link>
          <p>
            Premium clothing, footwear, belts, watches, and fragrance—curated in
            Mohali for everyday confidence.
          </p>
        </div>
        <div>
          <p className="eyebrow">Legal</p>
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/terms">Terms &amp; Conditions</Link>
        </div>
        <div>
          <p className="eyebrow">Visit</p>
          <span>First floor, SCF 61, Phase 3B-2, Sector 60, Mohali 160059</span>
          <a href="tel:08550086000">085500 86000</a>
        </div>
        <div className="footer-bottom">
          <span>© 2026 Alpha Studio by Ashish · Batth and Avernore Studios Copyright@2026</span>
          <span>
            <Link href="/privacy">Privacy</Link> · <Link href="/terms">Terms</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}

export function PrivacyPage() {
  useEffect(() => {
    document.title = "Privacy Policy | Alpha Studio by Ashish — Mohali";
    window.scrollTo(0, 0);
  }, []);

  return (
    <LegalShell
      eyebrow="Legal / Privacy"
      title="Privacy Policy."
      updated="December 2026"
      active="privacy"
    >
      <section>
        <h2>1. Information We Collect</h2>
        <p>
          Customers can browse Alpha Studio without creating an account. When
          you submit an online order request, we collect only the details you
          provide: your name, phone / WhatsApp number, delivery address, and the
          selected items and sizes.
        </p>
      </section>

      <section>
        <h2>2. How We Use Your Information</h2>
        <p>
          Your contact and order details are used solely to verify item
          availability, share quality-check (QC) photos or videos on request,
          confirm sizing, and coordinate pan-India shipping or in-store pickup
          from our Mohali boutique.
        </p>
      </section>

      <section>
        <h2>3. Cookies &amp; Local Storage</h2>
        <p>
          We use essential browser storage and cookies to remember your Studio
          Bag selection, cookie preference, and secure admin authentication. We
          do not sell your personal information or run third-party ad tracking
          networks.
        </p>
      </section>

      <section>
        <h2>4. Data Retention &amp; Contact</h2>
        <p>
          Order records are retained securely in our backend solely for order
          fulfillment and customer support. To request deletion or correction of
          an order record, contact Alpha Studio at{" "}
          <a href="tel:08550086000">085500 86000</a> or visit us at First floor,
          SCF 61, Phase 3B-2, Sector 60, Sahibzada Ajit Singh Nagar (Mohali),
          Punjab 160059.
        </p>
      </section>
    </LegalShell>
  );
}

export function TermsPage() {
  useEffect(() => {
    document.title = "Terms & Conditions | Alpha Studio by Ashish — Mohali";
    window.scrollTo(0, 0);
  }, []);

  return (
    <LegalShell
      eyebrow="Legal / Terms"
      title="Terms & Conditions."
      updated="December 2026"
      active="terms"
    >
      <section>
        <h2>1. Curated Boutique Inventory</h2>
        <p>
          Alpha Studio by Ashish curates limited-run clothing, footwear, belts,
          watches, and fragrances in 3B2 Market, Mohali. Because floor inventory
          moves daily, online checkout submits an order request that our studio
          team confirms directly via call or WhatsApp before dispatch.
        </p>
      </section>

      <section>
        <h2>2. Pricing &amp; Payment</h2>
        <p>
          All prices are listed in Indian Rupees (INR / ₹). Payment options—including
          UPI, bank transfer, in-store payment, or eligible Cash on Delivery—are
          confirmed with you at the time of order confirmation.
        </p>
      </section>

      <section>
        <h2>3. Quality Check (QC) &amp; Dispatch</h2>
        <p>
          Every garment, timepiece, and accessory is inspected prior to packing.
          QC videos and exact measurements are available on request before your
          parcel leaves our Mohali store.
        </p>
      </section>

      <section>
        <h2>4. Exchanges &amp; Support</h2>
        <p>
          If a size exchange or return is needed for an unworn item with
          original tags intact, please reach out within 48 hours of delivery on{" "}
          <a href="tel:08550086000">085500 86000</a> or WhatsApp so our stylists
          can assist promptly.
        </p>
      </section>

      <section>
        <h2>5. Intellectual Property</h2>
        <p>
          All editorial copy, photography, branding, and site design belong to
          Alpha Studio by Ashish and Batth and Avernore Studios
          Copyright@2026.
        </p>
      </section>
    </LegalShell>
  );
}
