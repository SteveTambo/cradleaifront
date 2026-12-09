import "./copyrightNotice.scss";
import { Link } from "react-router-dom";

// DRAFT — written to give Cradle a standalone copyright_url, as app
// stores (including the Solana dApp Store) typically ask for one in
// publishing. Not a lawyer-reviewed final text.

const LAST_UPDATED = "8 August 2026";

function CopyrightNotice() {
  return (
    <div className="legalPage">
      <div className="legalContainer">
        <h1>Copyright Notice</h1>
        <p className="lastUpdated">Last updated: {LAST_UPDATED}</p>

        <section>
          <h2>1. Our Copyright</h2>
          <p>
            © 2026 Cradle. All rights reserved. The Cradle name, logo, and
            the App's design, layout, and underlying code are the property
            of Cradle or its licensors and are protected by copyright and
            other intellectual property laws. Except as allowed under our{" "}
            <Link to="/eula">End User License Agreement</Link>, nothing on
            the App may be copied, reproduced, or distributed without
            permission.
          </p>
        </section>

        <section>
          <h2>2. User-Submitted Content</h2>
          <p>
            When you post a listing, photo, message, or other content on
            Cradle, you keep ownership of it. By posting it, you give
            Cradle a non-exclusive, worldwide, royalty-free license to
            host, store, display, and distribute that content as needed to
            operate the App — for example, showing your listing photos to
            other users. This license ends when you delete the content or
            your account, except to the extent copies reasonably persist in
            backups for a limited period.
          </p>
          <p>
            You're responsible for making sure you actually own or have
            permission to post any content you upload, and that it doesn't
            infringe anyone else's copyright or other rights.
          </p>
        </section>

        <section>
          <h2>3. Reporting Copyright Infringement</h2>
          <p>
            If you believe content on Cradle infringes your copyright,
            please contact us via the{" "}
            <Link to="/contactus">Contact Us</Link> page with: (a) a
            description of the copyrighted work you claim has been
            infringed; (b) the specific listing, image, or content you're
            reporting, ideally with a link; (c) your contact information;
            and (d) a statement that you have a good-faith belief the use
            isn't authorized by the copyright owner, its agent, or the law.
            We'll review reports and remove infringing content where
            appropriate.
          </p>
        </section>

        <section>
          <h2>4. Third-Party Trademarks</h2>
          <p>
            Any third-party names, logos, or trademarks referenced on
            Cradle (for example wallet providers) belong to their
            respective owners and are used only to describe compatibility
            or integration, not to claim endorsement by those owners.
          </p>
        </section>

        <section>
          <h2>5. Contact Us</h2>
          <p>
            Questions about this notice? Reach us via the{" "}
            <Link to="/contactus">Contact Us</Link> page.
          </p>
        </section>

        <p className="legalDisclaimer">
          This notice is provided as a general description of how copyright
          works on Cradle and isn't legal advice. Cradle is currently in
          beta; as it grows we intend to have this document reviewed by a
          qualified lawyer.
        </p>

        <Link to="/" className="link">
          Back to Home
        </Link>
      </div>
    </div>
  );
}

export default CopyrightNotice;
