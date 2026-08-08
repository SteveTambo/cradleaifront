import "./terms.scss";
import { Link } from "react-router-dom";

// DRAFT — starting point covering the mechanics that already exist in the
// product (reward points, USDC purchases, agent chat). Written to be as
// complete and internally consistent as possible for a beta launch without
// a paid legal review; it should still be reviewed by a lawyer once the
// budget allows, especially Sections 5, 8, and 9.

const LAST_UPDATED = "8 August 2026";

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
            You must be at least 18 years old, and able to form a binding
            contract, to use Cradle — this app involves connecting a
            third-party crypto wallet and purchasing digital tokens, which
            we don't offer to minors under any circumstances. By using
            Cradle, you represent that you meet this age requirement. You're
            responsible for keeping your account credentials secure and for
            all activity under your account. Let us know right away if you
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
            <strong>$HBX is a closed-loop utility/loyalty token</strong>,
            redeemable only for perks within Cradle (for example listing
            boosts or fee discounts). It is not a security, a stablecoin, an
            investment product, or legal tender, is not backed by any asset
            or currency, and we don't market it as an investment or expect
            it to appreciate in value. Nothing in Cradle is financial,
            investment, tax, or legal advice, and Cradle is not a licensed
            financial institution, exchange, custodian, broker, or money
            transmitter in any jurisdiction. If crypto assets are regulated
            or restricted where you live, it's your responsibility to
            confirm you're permitted to acquire and use $HBX before doing
            so.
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
          <h3>How payments are verified</h3>
          <p>
            Every USDC purchase is independently checked against the Solana
            blockchain itself before tokens are credited — Cradle doesn't
            just trust what your wallet or browser reports. Each on-chain
            transaction can only ever be used once, and payments are
            screened against sanctions/watch-list data before being
            accepted.
          </p>
          <p>
            This is based on an internal engineering security review carried
            out by Habix Group, not an independent third-party audit.
            Because Cradle is in beta, we intentionally keep exposure
            limited (for example, purchase and wallet caps) while an outside
            audit is planned as usage grows. If you believe you've found a
            security issue, please report it via{" "}
            <Link to="/contactus">Contact Us</Link> rather than testing it
            against live accounts.
          </p>
        </section>

        <section>
          <h2>6. Third-Party Services</h2>
          <p>
            Cradle relies on third-party providers to operate — for example
            image hosting, live chat/support, cloud hosting, and payment
            processing for $HBX/USDC purchases (see our{" "}
            <Link to="/privacy-policy">Privacy Policy</Link> for the current
            list). We select providers that agree to handle your data
            securely and only for the purpose we've engaged them for, and we
            require them to comply with applicable data protection law. That
            said, we don't control these providers directly and aren't
            liable for their independent acts or failures outside our
            reasonable control.
          </p>
        </section>

        <section>
          <h2>7. Acceptable Use</h2>
          <p>You agree not to use Cradle to:</p>
          <ul>
            <li>Post false, misleading, or fraudulent listings</li>
            <li>Harass, defraud, or abuse other users</li>
            <li>
              Post or share content that is illegal, hateful, sexually
              explicit, or that infringes someone else's intellectual
              property or privacy rights
            </li>
            <li>
              Attempt to circumvent, disable, or interfere with the platform's
              security or normal operation
            </li>
            <li>Violate any applicable law</li>
          </ul>
          <p>
            If you come across a listing, message, or other content that
            breaks these rules, please report it via the{" "}
            <Link to="/contactus">Contact Us</Link> page so we can review and
            remove it.
          </p>
        </section>

        <section>
          <h2>8. Termination</h2>
          <p>
            You may stop using Cradle and delete your account at any time. We
            may suspend or terminate accounts that violate these Terms or put
            other users or the platform at risk.
          </p>
        </section>

        <section>
          <h2>9. Disclaimers and Limitation of Liability</h2>
          <p>
            Cradle is provided "as is." To the fullest extent permitted by law,
            we disclaim warranties of any kind and aren't liable for indirect,
            incidental, or consequential damages arising from your use of the
            platform, including losses related to blockchain transactions,
            wallet security, or agreements you enter into with other users.
          </p>
        </section>

        <section>
          <h2>10. Governing Law</h2>
          <p>
            Cradle operates across multiple jurisdictions, including Kenya,
            South Africa, and Nigeria. Unless a different rule is required by
            your local consumer-protection law, these Terms are governed by
            the laws of Kenya, without regard to conflict-of-law rules, and
            any dispute not resolved informally will be brought in the courts
            of Kenya. If you're located somewhere that gives you the right to
            bring a claim in your local courts or under your local law
            regardless of this clause, this section doesn't take that right
            away.
          </p>
        </section>

        <section>
          <h2>11. Changes to These Terms</h2>
          <p>
            We may update these Terms from time to time. If we make material
            changes, we'll update the "Last updated" date above and, where
            required, provide additional notice before the changes take effect.
          </p>
        </section>

        <section>
          <h2>12. Contact Us</h2>
          <p>
            Questions about these Terms? Reach us via the{" "}
            <Link to="/contactus">Contact Us</Link> page.
          </p>
        </section>

        <p className="legalDisclaimer">
          These Terms are provided as a general description of how Cradle
          works and aren't legal advice. Cradle is currently in beta; as it
          grows we intend to have these Terms reviewed by a qualified
          lawyer, particularly the governing law, liability, and token
          sections.
        </p>

        <p>
          See also our <Link to="/eula">End User License Agreement</Link> and{" "}
          <Link to="/copyright">Copyright Notice</Link>.
        </p>

        <Link to="/" className="link">
          Back to Home
        </Link>
      </div>
    </div>
  );
}

export default Terms;
