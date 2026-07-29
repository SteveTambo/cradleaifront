import "./terms.scss";
import { Link } from "react-router-dom";

// DRAFT — starting point covering the mechanics that already exist in the
// product (reward points, USDC purchases, agent chat), not a
// lawyer-reviewed final text. Have this reviewed before relying on it,
// especially the liability, refund, and governing-law sections.

const LAST_UPDATED = "29 July 2026";

function Terms() {
  return (
    <div className="legalPage">
      <div className="legalContainer">
        <h1>Terms of Service</h1>
        <p className="lastUpdated">Last updated: {LAST_UPDATED}</p>

        <p>
          These Terms of Service ("Terms") govern your use of Cradle. By
          creating an account or using the site, you agree to these Terms. If
          you don't agree, please don't use Cradle.
        </p>

        <section>
          <h2>1. Eligibility and Accounts</h2>
          <p>
            You must be able to form a binding contract to use Cradle, and
            you're responsible for keeping your account credentials secure and
            for all activity under your account. Let us know right away if you
            suspect unauthorized access.
          </p>
        </section>

        <section>
          <h2>2. Listings and User Content</h2>
          <p>
            If you post a property listing, you're responsible for making sure
            the information is accurate and that you have the right to list the
            property. Cradle doesn't verify listings and isn't a party to any
            tenancy, sale, or other agreement you enter into with another user.
          </p>
        </section>

        <section>
          <h2>3. Messaging Between Users</h2>
          <p>
            Cradle provides messaging so property owners and prospective tenants
            can communicate directly. We're not a party to, and don't mediate,
            any agreement reached through that messaging. Please don't share
            sensitive personal or payment information in chat beyond what's
            needed to arrange a viewing or transaction.
          </p>
        </section>

        <section>
          <h2>4. Chatbot</h2>
          <p>
            Our support chatbot is provided to help answer common questions.
            It's automated, may be wrong or incomplete, and isn't a substitute
            for professional, legal, or financial advice. For anything
            important, please verify with us directly or with a qualified
            professional.
          </p>
        </section>

        <section>
          <h2>5. Wallets, $HBX Reward Points, and USDC Purchases</h2>
          <p>
            Cradle lets you connect a third-party Solana wallet (for example
            Phantom or Solflare) to hold $HBX reward points and to purchase
            platform tokens using USDC. You're solely responsible for the
            security of your wallet, including your private keys and seed phrase
            — Cradle never has access to them and can't recover a lost wallet on
            your behalf.
          </p>
          <p>
            Purchases of tokens are processed on the Solana blockchain.{" "}
            <strong>
              Once a USDC purchase is confirmed on-chain, it is final and
              non-refundable
            </strong>
            , including in cases of user error such as sending the wrong amount
            or connecting the wrong wallet. Blockchain transactions can't be
            reversed by Cradle but refunds can be made in exceptional
            circumstances. Platform tokens have no guaranteed cash value outside
            of their use within Cradle and may change or be discontinued.
          </p>
        </section>

        <section>
          <h2>6. Acceptable Use</h2>
          <p>You agree not to use Cradle to:</p>
          <ul>
            <li>Post false, misleading, or fraudulent listings</li>
            <li>Harass, defraud, or abuse other users</li>
            <li>
              Attempt to circumvent, disable, or interfere with the platform's
              security or normal operation
            </li>
            <li>Violate any applicable law</li>
          </ul>
        </section>

        <section>
          <h2>7. Termination</h2>
          <p>
            You may stop using Cradle and delete your account at any time. We
            may suspend or terminate accounts that violate these Terms or put
            other users or the platform at risk.
          </p>
        </section>

        <section>
          <h2>8. Disclaimers and Limitation of Liability</h2>
          <p>
            Cradle is provided "as is." To the fullest extent permitted by law,
            we disclaim warranties of any kind and aren't liable for indirect,
            incidental, or consequential damages arising from your use of the
            platform, including losses related to blockchain transactions,
            wallet security, or agreements you enter into with other users.
          </p>
        </section>

        <section>
          <h2>9. Governing Law</h2>
          <p>
            Cradle operates across multiple jurisdictions, including Kenya,
            South Africa, and Nigeria. The governing law and forum for disputes
            will be specified here once confirmed with legal counsel.
          </p>
        </section>

        <section>
          <h2>10. Changes to These Terms</h2>
          <p>
            We may update these Terms from time to time. If we make material
            changes, we'll update the "Last updated" date above and, where
            required, provide additional notice before the changes take effect.
          </p>
        </section>

        <section>
          <h2>11. Contact Us</h2>
          <p>
            Questions about these Terms? Reach us via the{" "}
            <Link to="/contactus">Contact Us</Link> page.
          </p>
        </section>

        <p className="legalDisclaimer">
          These Terms are provided as a general description of how Cradle works
          and aren't legal advice. Please have them reviewed by a qualified
          lawyer before relying on them as binding, especially the governing law
          and liability sections.
        </p>

        <Link to="/" className="link">
          Back to Home
        </Link>
      </div>
    </div>
  );
}

export default Terms;
