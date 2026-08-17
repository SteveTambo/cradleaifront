import "./eula.scss";
import { Link } from "react-router-dom";

const LAST_UPDATED = "17 August 2026";

function Eula() {
  return (
    <div className="legalPage">
      <div className="legalContainer">
        <h1>End User License Agreement</h1>
        <p className="lastUpdated">Last updated: {LAST_UPDATED}</p>

        <p>
          This End User License Agreement ("EULA") is between you and
          Cradle and governs your use of the Cradle mobile and web
          application ("App"). It works alongside, and does not replace, our{" "}
          <Link to="/terms">Terms of Service</Link> and{" "}
          <Link to="/privacy-policy">Privacy Policy</Link>. Where this EULA
          is silent, those documents apply.
        </p>

        <section>
          <h2>1. License Grant</h2>
          <p>
            Subject to your compliance with this EULA and our Terms of
            Service, Cradle grants you a limited, non-exclusive,
            non-transferable, revocable license to download, install, and
            use the App on a device you own or control for your own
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
              Remove or obscure proprietary notices on the App; or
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
            Cradle or its licensors and is protected by intellectual property
            laws. This EULA gives you a license to use the App; it does not
            transfer ownership rights to you. See our{" "}
            <Link to="/copyright">Copyright Notice</Link> for information
            about copyright in listings and other platform content.
          </p>
        </section>

        <section>
          <h2>4. Third-Party Components and Services</h2>
          <p>
            The App may include open-source or third-party software components,
            each subject to its own license terms. The App may also connect to
            third-party services, such as compatible wallet applications,
            hosting providers, image services, or support platforms. Your use
            of those third-party services is governed by their own terms and
            privacy policies, not this EULA.
          </p>
        </section>

        <section>
          <h2>5. Platform Features and Purchases</h2>
          <p>
            Cradle may offer platform tokens that users can purchase using
            supported payment methods, including USDC on the Solana network.
            Platform tokens are intended for functionality within Cradle and
            do not grant ownership of Cradle or a right to participate in its
            revenues or assets.
          </p>
          <p>
            Platform tokens are utility functionality for the Cradle platform.
            They are not offered as an investment and are not a share,
            ownership interest, deposit, or promise of financial return.
            Cradle does not operate a digital-asset exchange and does not
            provide investment, brokerage, custody, or financial advisory
            services.
          </p>
          <p>
            Where a compatible third-party wallet is used, the blockchain
            transaction is approved by you through that wallet. Cradle does
            not receive or store your private wallet keys or secret recovery
            information. Purchases and available platform functionality are
            subject to the purchase information shown in the App and our{" "}
            <Link to="/terms">Terms of Service</Link>.
          </p>
        </section>

        <section>
          <h2>6. Updates</h2>
          <p>
            We may release updates to the App from time to time, including to
            add features, fix bugs, improve compatibility, or maintain
            security. Depending on how you installed the App, some updates may
            install automatically.
          </p>
        </section>

        <section>
          <h2>7. Termination</h2>
          <p>
            This license is effective until terminated. It terminates
            automatically if you fail to comply with any term here or in our
            Terms of Service. Upon termination, you must stop using the App
            and, if applicable, delete it from your device.
          </p>
        </section>

        <section>
          <h2>8. Disclaimer and Limitation of Liability</h2>
          <p>
            The App is provided "as is," without warranties of any kind to the
            fullest extent permitted by law. See Section 9 of our{" "}
            <Link to="/terms">Terms of Service</Link> for our disclaimers and
            limitation of liability, which apply equally to this EULA.
          </p>
        </section>

        <section>
          <h2>9. Governing Law</h2>
          <p>
            This EULA is governed by the same law as our{" "}
            <Link to="/terms">Terms of Service</Link>.
          </p>
        </section>

        <section>
          <h2>10. Contact Us</h2>
          <p>
            Questions about this EULA? Reach us through the{" "}
            <Link to="/contactus">Contact Us</Link> page.
          </p>
        </section>

        <p className="legalDisclaimer">
          This EULA describes the license we grant you to use the App and is
          not legal advice. Cradle is currently in beta and may update this
          document as the platform develops.
        </p>

        <Link to="/" className="link">
          Back to Home
        </Link>
      </div>
    </div>
  );
}

export default Eula;
