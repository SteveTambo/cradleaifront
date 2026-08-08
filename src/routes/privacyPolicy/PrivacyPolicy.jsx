import "./privacyPolicy.scss";
import { Link } from "react-router-dom";

// DRAFT — this is a starting point written to cover what Cradle actually
// does with user data, made as complete as possible for a beta launch
// without a paid legal review. It should be reviewed against Kenya's Data
// Protection Act 2019, South Africa's POPIA, and Nigeria's NDPA 2023 by a
// lawyer once the budget allows. Update "Last updated" whenever the
// content changes.

const LAST_UPDATED = "8 August 2026";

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
          creates an account, wherever you're located, including our users
          in Kenya, South Africa, and Nigeria.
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

          <h3>Financial and wallet information</h3>
          <p>
            If you connect a Solana wallet or purchase $HBX reward points
            with USDC, we process your public wallet address, the amount of
            your purchase, and records of the resulting transaction or
            payment intent. We do not have access to your wallet's private
            keys or seed phrase — those never leave your wallet app.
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
            conversation. If you use our chatbot and ask something it can't
            answer, we log the text of that question so we can review it and
            improve the bot's answers. If you use the live chat/support
            widget in the corner of the site, your name, email, and messages
            are sent to our support platform, Chatwoot, so a human can
            follow up with you.
          </p>

          <h3>Automatically collected information</h3>
          <p>
            Our servers log standard technical data (like IP address and
            browser type) needed to operate the site securely, and we set a
            functional cookie to keep you signed in (see Section 6).
          </p>
        </section>

        <section>
          <h2>2. How We Use Your Information</h2>
          <ul>
            <li>To create and secure your account, and let you sign in</li>
            <li>
              To operate core features: posting and browsing listings,
              messaging other users, and purchasing/tracking $HBX reward
              points
            </li>
            <li>To provide customer support and respond to your questions</li>
            <li>
              To review questions our chatbot couldn't answer, so we can
              improve it
            </li>
            <li>To detect fraud, abuse, and security issues</li>
            <li>To meet our legal and regulatory obligations</li>
          </ul>
        </section>

        <section>
          <h2>3. Who We Share Your Information With</h2>
          <p>
            We don't sell your personal data. We share it only with the
            service providers who help us run Cradle, and only for the
            purposes below:
          </p>
          <ul>
            <li>
              <strong>Chatwoot</strong> (support/live chat) — receives your
              name and email so your conversation history can be linked to
              you across sessions.
            </li>
            <li>
              <strong>Cloudinary</strong> (image hosting) — receives images
              you choose to upload.
            </li>
            <li>
              <strong>Our payment processing service (IVANA)</strong> —
              receives your wallet address and purchase details to verify
              and process $HBX/USDC transactions on the Solana network.
            </li>
            <li>
              <strong>Render</strong> (cloud hosting) — hosts the servers and
              database that store the information described above.
            </li>
          </ul>
          <p>
            We may also disclose information if required by law, or to
            protect the rights, safety, and property of Cradle or our users.
          </p>
          <p>
            We only work with providers who agree to use your data solely to
            provide their service to us, to keep it confidential and secure,
            and to comply with applicable data protection law — we don't
            allow them to use it for their own independent purposes, like
            advertising.
          </p>
        </section>

        <section>
          <h2>4. Cross-Border Data Transfers</h2>
          <p>
            Our hosting and service providers may store or process data
            outside the country you're in. Where that happens, we rely on
            the safeguards and transfer mechanisms recognized under
            applicable data protection law (for example, contractual
            protections with our providers) to protect your information
            wherever it's processed.
          </p>
        </section>

        <section>
          <h2>5. Data Retention</h2>
          <p>
            We keep your account and message data for as long as your
            account is active. If you delete your account, we remove your
            personal data from our active systems, other than information we
            need to keep for legal, security, or accounting reasons. Chat
            transcripts logged for chatbot improvement are kept only as long
            as needed for that review.
          </p>
        </section>

        <section>
          <h2>6. Cookies</h2>
          <p>
            We use one functional cookie that stores your login session
            (JSON Web Token) so you don't have to sign in on every visit.
            This cookie is required for the site to work and isn't used for
            advertising or cross-site tracking.
          </p>
        </section>

        <section>
          <h2>7. Your Rights</h2>
          <p>
            Depending on where you're located, data protection law gives you
            rights over your personal data — including Kenya's Data
            Protection Act 2019 (overseen by the ODPC), South Africa's
            POPIA, and Nigeria's Data Protection Act 2023 (NDPA). Subject to
            applicable law, you generally have the right to:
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
            by <Link to="/contactus">contacting us</Link>. We'll respond
            within the timeframe required by applicable law.
          </p>
        </section>

        <section>
          <h2>8. Children's Privacy</h2>
          <p>
            Cradle is only for people 18 and older (see Section 1 of our{" "}
            <Link to="/terms">Terms of Service</Link>), and we don't
            knowingly collect personal data from anyone younger without a
            parent or guardian's consent. If we learn that we've collected
            data from someone under the required age without that consent,
            we'll delete it. If you believe a minor has an account or has
            shared data with us, please tell us via{" "}
            <Link to="/contactus">Contact Us</Link>.
          </p>
        </section>

        <section>
          <h2>9. Changes to This Policy</h2>
          <p>
            We may update this policy as Cradle changes. If we make material
            changes, we'll update the "Last updated" date above and, where
            required, provide additional notice.
          </p>
        </section>

        <section>
          <h2>10. Contact Us</h2>
          <p>
            Questions about this policy or your data? Reach us via the{" "}
            <Link to="/contactus">Contact Us</Link> page.
          </p>
        </section>

        <p className="legalDisclaimer">
          This policy is provided as a general description of our data
          practices and isn't legal advice. Cradle is currently in beta; as
          it grows we intend to have this policy reviewed by a lawyer
          qualified in each jurisdiction we operate in.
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
