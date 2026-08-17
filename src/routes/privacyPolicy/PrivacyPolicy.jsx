import "./privacyPolicy.scss";
import { Link } from "react-router-dom";

const LAST_UPDATED = "17 August 2026";

function PrivacyPolicy() {
  return (
    <div className="legalPage">
      <div className="legalContainer">
        <h1>Privacy Policy</h1>
        <p className="lastUpdated">Last updated: {LAST_UPDATED}</p>

        <p>
          This Privacy Policy explains what personal data Cradle ("Cradle",
          "we", "us") collects when you use our property listing platform,
          why we collect it, who we share it with, and the choices and
          rights you have. It applies to everyone who visits our site or
          creates an account, wherever you're located.
        </p>

        <section>
          <h2>1. Information We Collect</h2>
          <h3>Account information</h3>
          <p>
            When you register, we collect your username, email address, and
            password (stored as a hash, never in plain text). If you update
            your profile, we also store your display name and any avatar
            image you upload.
          </p>

          <h3>Optional payment and transaction information</h3>
          <p>
            If you choose to purchase platform tokens using a supported payment
            method, including USDC on the Solana network, we may process the
            public wallet address, blockchain transaction signature, purchase
            amount, and records needed to confirm the purchase and provide the
            requested platform functionality. We do not receive or store
            private wallet keys or secret recovery information.
          </p>

          <h3>Uploaded images</h3>
          <p>
            Photos you upload for your profile or for a property listing are
            sent to and stored by our image hosting provider, Cloudinary.
          </p>

          <h3>Messages and support conversations</h3>
          <p>
            We store messages you exchange with other users — for example,
            between a property owner and a prospective tenant — for as long
            as your account is active, so both sides can refer back to the
            conversation. If you use our chatbot and ask something it cannot
            answer, we log the text of that question so we can review it and
            improve the bot's answers. If you use the live chat/support
            widget, your name, email, and messages are sent to our support
            platform, Chatwoot, so a human can follow up with you.
          </p>

          <h3>Automatically collected information</h3>
          <p>
            Our servers log standard technical data (such as IP address and
            browser type) needed to operate the site securely, and we set a
            functional cookie to keep you signed in.
          </p>
        </section>

        <section>
          <h2>2. How We Use Your Information</h2>
          <ul>
            <li>To create and secure your account, and let you sign in</li>
            <li>
              To operate core features: posting and browsing listings,
              messaging other users, and providing optional platform
              purchases
            </li>
            <li>To provide customer support and respond to your questions</li>
            <li>
              To review questions our chatbot could not answer, so we can
              improve it
            </li>
            <li>To detect fraud, abuse, and security issues</li>
            <li>To meet our legal and regulatory obligations</li>
          </ul>
        </section>

        <section>
          <h2>3. Who We Share Your Information With</h2>
          <p>
            We do not sell your personal data. We share it only with service
            providers who help us run Cradle, and only for the purposes below:
          </p>
          <ul>
            <li>
              <strong>Chatwoot</strong> (support/live chat) — receives your
              name and email so your conversation history can be linked to
              you across sessions.
            </li>
            <li>
              <strong>Cloudinary</strong> (image hosting) — receives images you
              choose to upload.
            </li>
            <li>
              <strong>Blockchain and payment infrastructure providers</strong>
              — may process the public wallet and transaction information
              needed to confirm an optional platform-token purchase made using
              supported payment methods such as USDC on Solana.
            </li>
            <li>
              <strong>Render</strong> (cloud hosting) — hosts the servers and
              database that store the information described above.
            </li>
          </ul>
          <p>
            We may also disclose information if required by law, or to protect
            the rights, safety, and property of Cradle or our users.
          </p>
          <p>
            We require service providers handling personal data for Cradle to
            use it for the services they provide to us, keep it appropriately
            protected, and comply with applicable data protection law.
          </p>
        </section>

        <section>
          <h2>4. Cross-Border Data Transfers</h2>
          <p>
            Our hosting and service providers may store or process data
            outside the country you're in. Where that happens, we rely on
            safeguards and transfer mechanisms recognized under applicable
            data protection law to protect your information wherever it is
            processed.
          </p>
        </section>

        <section>
          <h2>5. Data Retention</h2>
          <p>
            We keep your account and message data for as long as your account
            is active. If you delete your account, we remove your personal
            data from our active systems, other than information we need to
            keep for legal, security, or accounting reasons. Chat transcripts
            logged for chatbot improvement are kept only as long as needed
            for that review.
          </p>
        </section>

        <section>
          <h2>6. Cookies</h2>
          <p>
            We use one functional cookie that stores your login session
            (JSON Web Token) so you do not have to sign in on every visit.
            This cookie is required for the site to work and is not used for
            advertising or cross-site tracking.
          </p>
        </section>

        <section>
          <h2>7. Your Rights</h2>
          <p>
            Depending on where you are located, data protection law may give
            you rights over your personal data. Subject to applicable law,
            you generally have the right to:
          </p>
          <ul>
            <li>Know what personal data we hold about you and why</li>
            <li>Access and request a copy of your data</li>
            <li>Correct inaccurate or incomplete data</li>
            <li>
              Request deletion of your account and associated personal data
            </li>
            <li>Object to or restrict certain processing</li>
            <li>Withdraw consent where processing is based on consent</li>
          </ul>
          <p>
            You can request account deletion from your profile settings, or
            by <Link to="/contactus">contacting us</Link>. We will respond
            within the timeframe required by applicable law.
          </p>
        </section>

        <section>
          <h2>8. Children's Privacy</h2>
          <p>
            Cradle is only for people 18 and older (see Section 1 of our{" "}
            <Link to="/terms">Terms of Service</Link>). If we learn that we
            have collected data from someone under the required age without
            appropriate consent, we will delete it. If you believe a minor has
            an account or has shared data with us, please tell us via{" "}
            <Link to="/contactus">Contact Us</Link>.
          </p>
        </section>

        <section>
          <h2>9. Changes to This Policy</h2>
          <p>
            We may update this policy as Cradle changes. If we make material
            changes, we will update the "Last updated" date above and, where
            required, provide additional notice.
          </p>
        </section>

        <section>
          <h2>10. Contact Us</h2>
          <p>
            Questions about this policy or your data? Reach us through the{" "}
            <Link to="/contactus">Contact Us</Link> page.
          </p>
        </section>

        <p className="legalDisclaimer">
          This policy describes our data practices and is not legal advice.
          Cradle is currently in beta and may update this policy as the
          platform develops.
        </p>

        <p>
          See also our <Link to="/terms">Terms of Service</Link>,{" "}
          <Link to="/eula">End User License Agreement</Link>, and{" "}
          <Link to="/copyright">Copyright Notice</Link>.
        </p>

        <Link to="/" className="link">
          Back to Home
        </Link>
      </div>
    </div>
  );
}

export default PrivacyPolicy;
