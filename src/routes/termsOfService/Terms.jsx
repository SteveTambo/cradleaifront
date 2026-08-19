import "./terms.scss";
import { Link } from "react-router-dom";

const LAST_UPDATED = "19 August 2026";

function Terms() {
  return (
    <div className="legalPage">
      <div className="legalContainer">
        <h1>Terms of Service</h1>
        <p className="lastUpdated">Last updated: {LAST_UPDATED}</p>

        <p>
          These Terms of Service ("Terms") govern your use of Cradle. By
          creating an account or using the platform, you agree to these Terms.
          If you do not agree, please do not use Cradle.
        </p>

        <section>
          <h2>1. Eligibility and Accounts</h2>
          <p>
            You must be at least 18 years old and able to form a binding
            contract to use Cradle. You are responsible for keeping your account
            credentials secure and for activity carried out through your
            account. Please contact us promptly if you suspect unauthorized
            access.
          </p>
        </section>

        <section>
          <h2>2. Listings and User Content</h2>
          <p>
            If you post a property listing, you are responsible for making sure
            the information is accurate and that you have the right to list the
            property. Cradle does not verify listings and is not a party to any
            tenancy, sale, or other agreement you enter into with another user.
          </p>
        </section>

        <section>
          <h2>3. Messaging Between Users</h2>
          <p>
            Cradle provides messaging so property owners and prospective tenants
            can communicate directly. We are not a party to, and do not mediate,
            any agreement reached through that messaging. Please do not share
            sensitive personal or payment information in chat beyond what is
            needed to arrange a viewing or transaction.
          </p>
        </section>

        <section>
          <h2>4. Chatbot</h2>
          <p>
            Our support chatbot helps answer common questions. It is automated
            and may be wrong, incomplete, or out of date. It is not a substitute
            for professional, legal, tax, or other specialist advice. For
            important matters, verify information with us or an appropriately
            qualified professional.
          </p>
        </section>

        <section>
          <h2>5. Platform Tokens and Payments</h2>
          <p>
            Cradle offers platform tokens that users can purchase using USDC on
            the Solana network. These tokens are intended for use within Cradle
            for platform features, benefits, or other functionality that we make
            available from time to time.
          </p>
          <p>
            Platform tokens are utility tokens for use with Cradle's platform
            features. They are not offered as an investment, do not represent
            shares or ownership in Cradle, and do not provide a right to
            financial returns. Cradle does not operate an exchange or provide
            investment, brokerage, custody, or other financial advisory
            services.
          </p>
          <p>
            When a supported wallet is used for a purchase, the transaction is
            carried out on the Solana blockchain network and will be visible
            through public blockchain records. You are responsible for using
            your wallet securely and for reviewing the transaction details
            before approving it. Cradle does not receive or store private wallet
            keys or secret recovery information.
          </p>
          <p>
            Before you approve a token purchase, Cradle displays the base token
            price, applicable VAT, any payment processing charge, and the total
            amount payable. The current VAT rate displayed for applicable
            purchases is 16%, and the current payment processing charge is 1%
            of the base token purchase price. These amounts are included in the
            total shown to you before you approve the transaction.
          </p>
          <p>
            Taxes and fees may change where required by applicable law or where
            our payment processing costs change. If a rate changes, the updated
            amount will be shown in the purchase flow before you approve the
            transaction.
          </p>
          <p>
            Purchases are processed according to the instructions and total
            amount shown at the time of purchase. Except where required by
            applicable law or expressly stated by Cradle, completed purchases
            are not refundable.
          </p>
        </section>

        <section>
          <h2>6. Third-Party Services</h2>
          <p>
            Cradle relies on third-party providers to operate features such as
            image hosting and cloud hosting. Those providers may have their own
            terms and privacy policies. We do not control third-party services
            and are not responsible for their independent acts or failures
            outside our reasonable control.
          </p>
        </section>

        <section>
          <h2>7. Acceptable Use</h2>
          <p>You agree not to use Cradle to:</p>
          <ul>
            <li>Post false, misleading, or fraudulent listings</li>
            <li>Harass, defraud, or abuse other users</li>
            <li>
              Post or share content that is illegal, hateful, sexually explicit,
              or that infringes someone else's intellectual property or privacy
              rights
            </li>
            <li>
              Attempt to circumvent, disable, or interfere with the platform's
              security or normal operation
            </li>
            <li>Violate any applicable law</li>
          </ul>
          <p>
            If you find a listing, message, or other content that breaks these
            rules, please report it through the{" "}
            <Link to="/contactus">Contact Us</Link> page so we can review it.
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
            Cradle is provided "as is" to the fullest extent permitted by law.
            We disclaim warranties of any kind and are not liable for indirect,
            incidental, or consequential damages arising from your use of the
            platform, including losses caused by third-party services, payment
            processing, access credentials, or agreements you enter into with
            other users.
          </p>
          <p>
            Nothing in these Terms excludes or limits a right or remedy that
            cannot lawfully be excluded or limited under applicable law.
          </p>
        </section>

        <section>
          <h2>10. Governing Law</h2>
          <p>
            Unless a different rule is required by applicable consumer
            protection law, these Terms are governed by the laws of Kenya,
            without regard to conflict-of-law rules, and disputes not resolved
            informally will be brought in the courts of Kenya. If the law where
            you live gives you rights that cannot be displaced by this clause,
            those rights remain unaffected.
          </p>
        </section>

        <section>
          <h2>11. Changes to These Terms</h2>
          <p>
            We may update these Terms from time to time. If we make material
            changes, we will update the "Last updated" date above and, where
            required, provide additional notice before the changes take effect.
          </p>
        </section>

        <section>
          <h2>12. Contact Us</h2>
          <p>
            Questions about these Terms? Reach us through the{" "}
            <Link to="/contactus">Contact Us</Link> page.
          </p>
        </section>

        <p className="legalDisclaimer">
          These Terms describe how Cradle operates and are not legal advice.
          Cradle is currently in beta and may update these Terms as the platform
          develops.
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
