import "./eula.scss";
import { Link } from "react-router-dom";

// DRAFT — written to give Cradle a standalone license_url distinct from
// the Terms of Service, as app stores (including the Solana dApp Store)
// typically ask for one. Not a lawyer-reviewed final text; have it
// reviewed once the budget allows, same as the Terms and Privacy Policy.

const LAST_UPDATED = "8 August 2026";

function Eula() {
  return (
    <div className="legalPage">
      <div className="legalContainer">
        <h1>End User License Agreement</h1>
        <p className="lastUpdated">Last updated: {LAST_UPDATED}</p>

        <p>
          This End User License Agreement ("EULA") is between you and
          Cradle and governs your use of the Cradle mobile and web
          application ("App"). It works alongside, and doesn't replace, our{" "}
          <Link to="/terms">Terms of Service</Link> and{" "}
          <Link to="/privacy-policy">Privacy Policy</Link> — where this EULA
          is silent on something, those documents apply.
        </p>

        <section>
          <h2>1. License Grant</h2>
          <p>
            Subject to your compliance with this EULA and our Terms of
            Service, Cradle grants you a limited, non-exclusive,
            non-transferable, revocable license to download, install, and
            use the App on a device you own or control, for your own
            personal, non-commercial use.
          </p>
        </section>

        <section>
          <h2>2. Restrictions</h2>
          <p>You agree not to:</p>
          <ul>
            <li>
              Copy, modify, or create derivative works of the App, except as
              allowed by applicable law;
            </li>
            <li>
              Reverse engineer, decompile, or disassemble the App, except as
              allowed by applicable law;
            </li>
            <li>Rent, lease, sell, sublicense, or otherwise transfer the App;</li>
            <li>
              Remove or obscure any proprietary notices on the App; or
            </li>
            <li>
              Use the App in any way that violates our Terms of Service or
              applicable law.
            </li>
          </ul>
        </section>

        <section>
          <h2>3. Ownership</h2>
          <p>
            The App, including its design, code, and branding, is owned by
            Cradle or its licensors and is protected by intellectual
            property laws. This EULA gives you a license to use the App —
            it doesn't transfer any ownership rights to you. See our{" "}
            <Link to="/copyright">Copyright Notice</Link> for how we handle
            copyright in listings and other content on the platform.
          </p>
        </section>

        <section>
          <h2>4. Third-Party Components and Services</h2>
          <p>
            The App may include open-source or third-party software
            components, each subject to its own license terms, and may
            connect to third-party services (for example a Solana wallet
            app, our image host, or our support platform) that have their
            own terms and privacy policies. Your use of those third-party
            services is governed by their terms, not this EULA.
          </p>
        </section>

        <section>
          <h2>5. Updates</h2>
          <p>
            We may release updates to the App from time to time, including
            to add features, fix bugs, or maintain security. Depending on
            how you installed the App, some updates may install
            automatically.
          </p>
        </section>

        <section>
          <h2>6. Termination</h2>
          <p>
            This license is effective until terminated. It terminates
            automatically if you fail to comply with any term here or in
            our Terms of Service. Upon termination, you must stop using the
            App and, if applicable, delete it from your device.
          </p>
        </section>

        <section>
          <h2>7. Disclaimer and Limitation of Liability</h2>
          <p>
            The App is provided "as is," without warranties of any kind to
            the fullest extent permitted by law. See Section 9 of our{" "}
            <Link to="/terms">Terms of Service</Link> for our full
            disclaimers and limitation of liability, which apply equally to
            this EULA.
          </p>
        </section>

        <section>
          <h2>8. Governing Law</h2>
          <p>
            This EULA is governed by the same law as our{" "}
            <Link to="/terms">Terms of Service</Link> (see Section 10
            there).
          </p>
        </section>

        <section>
          <h2>9. Contact Us</h2>
          <p>
            Questions about this EULA? Reach us via the{" "}
            <Link to="/contactus">Contact Us</Link> page.
          </p>
        </section>

        <p className="legalDisclaimer">
          This EULA is provided as a general description of the license we
          grant you to use the App and isn't legal advice. Cradle is
          currently in beta; as it grows we intend to have this document
          reviewed by a qualified lawyer.
        </p>

        <Link to="/" className="link">
          Back to Home
        </Link>
      </div>
    </div>
  );
}

export default Eula;
