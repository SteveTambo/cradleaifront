import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import apiRequest from "../../lib/apiRequest";
import "./whatIsCradle.scss";

// What the page says things cost. These are the server's current defaults
// (cradleaiback's lib/rewardConfig.js), used so the page renders complete on
// the first frame — but they're env-configurable there, so the real values
// are fetched below and these are only ever a starting point. Being quietly
// wrong about prices is the one thing this page can't afford.
const TOKEN_DEFAULTS = {
  signup: 20,
  post: 10,
  conversation: 10,
  referral: 20,
};

function useTokenCosts() {
  const [tokens, setTokens] = useState(TOKEN_DEFAULTS);

  useEffect(() => {
    let cancelled = false;

    apiRequest
      .get("/rewards/config")
      .then(({ data }) => {
        if (cancelled || !data) return;
        // Field by field: a malformed or partial response should leave the
        // defaults standing rather than blank out a number mid-sentence.
        setTokens((prev) => ({
          signup: Number.isFinite(data.signupBonus) ? data.signupBonus : prev.signup,
          post: Number.isFinite(data.postCost) ? data.postCost : prev.post,
          conversation: Number.isFinite(data.messageUnlockCost)
            ? data.messageUnlockCost
            : prev.conversation,
          referral: Number.isFinite(data.referralReward)
            ? data.referralReward
            : prev.referral,
        }));
      })
      // An unreachable API on a page about the product isn't worth an error
      // state — the defaults are already on screen and are right almost
      // every time.
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  return tokens;
}

// Reveals are driven by IntersectionObserver rather than a scroll handler:
// one callback when an element crosses into view, nothing running on every
// frame of a scroll. The observer disconnects after the first reveal, so a
// long page doesn't accumulate live observers as it's scrolled.
//
// It resolves to visible immediately when IntersectionObserver is missing,
// so the page can never end up permanently blank on an older WebView.
function useReveal(options = {}) {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      setShown(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setShown(true);
        observer.disconnect();
      },
      // A little way into the viewport, so things animate as they arrive
      // rather than after they're already sitting in the middle of it.
      { rootMargin: "0px 0px -12% 0px", threshold: 0.12, ...options },
    );

    observer.observe(node);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return [ref, shown];
}

// Wraps anything that should arrive as it's scrolled to. `delay` staggers
// siblings; the animation itself is CSS, and index.scss's reduced-motion
// rule flattens it for anyone who asks for that.
function Reveal({ children, className = "", delay = 0, as: Tag = "div" }) {
  const [ref, shown] = useReveal();
  return (
    <Tag
      ref={ref}
      className={`wicReveal ${shown ? "isVisible" : ""} ${className}`.trim()}
      style={delay ? { "--wic-delay": `${delay}ms` } : undefined}
    >
      {children}
    </Tag>
  );
}

// The app's own furniture, redrawn at mock scale: a phone-shaped frame with
// a status bar. Everything inside is HTML and CSS rather than screenshots —
// it stays sharp on any display, weighs nothing to download, and can't go
// stale the next time the real screens change.
function Phone({ children, className = "", label }) {
  return (
    <div className={`wicPhone ${className}`.trim()} role="img" aria-label={label}>
      <div className="wicPhoneScreen">
        <div className="wicPhoneBar" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        {children}
      </div>
    </div>
  );
}

function SparkleGlyph({ className = "" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3.5l1.7 4.3 4.3 1.7-4.3 1.7L12 15.5l-1.7-4.3L6 9.5l4.3-1.7z" />
      <path d="M18 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" />
    </svg>
  );
}

function WhatIsCradle() {
  const TOKENS = useTokenCosts();

  // The chat mock only starts "typing" once it's actually on screen —
  // otherwise the whole exchange plays out while it's still three sections
  // below the fold and there's nothing to see by the time it's reached.
  const [chatRef, chatShown] = useReveal({ threshold: 0.3 });

  return (
    <div className="whatIsCradle">
      {/* ---------------------------------------------------------- Hero */}
      <section className="wicHero">
        <div className="wicAurora" aria-hidden="true">
          <span className="wicAuroraBlob wicAuroraBlob--cyan" />
          <span className="wicAuroraBlob wicAuroraBlob--purple" />
          <span className="wicAuroraBlob wicAuroraBlob--gold" />
        </div>

        <div className="wicHeroInner">
          <Reveal className="wicEyebrow" delay={0}>
            <SparkleGlyph className="wicEyebrowIcon" />
            <span>What is Cradle</span>
          </Reveal>

          <h1 className="wicHeroTitle">
            <Reveal as="span" className="wicLine" delay={80}>
              Find where
            </Reveal>
            <Reveal as="span" className="wicLine wicLine--accent" delay={180}>
              you'll live next.
            </Reveal>
          </h1>

          <Reveal className="wicHeroLead" delay={300}>
            <p>
              Cradle is a rental discovery platform for Africa — real homes,
              real owners, and an assistant that actually knows the place.
              Built on Solana, so the money side is as quick as the search.
            </p>
          </Reveal>

          <Reveal className="wicHeroActions" delay={420}>
            <Link to="/list" className="wicBtn wicBtn--primary">
              Browse listings
            </Link>
            <a href="#discover" className="wicBtn wicBtn--ghost">
              Take the tour
            </a>
          </Reveal>
        </div>

        <Reveal className="wicHeroStage" delay={200}>
          <Phone
            className="wicPhone--hero"
            label="The Cradle app showing a search for two-bedroom homes in Nairobi"
          >
            <div className="wicMockSearch">
              <div className="wicMockToggle">
                <span className="isOn">Furnished</span>
                <span>Unfurnished</span>
              </div>
              <div className="wicMockField">
                <i className="wicDot wicDot--purple" />
                <div>
                  <label>LOCATION</label>
                  <p className="wicTypeOut">Nairobi</p>
                </div>
              </div>
              <div className="wicMockField">
                <i className="wicDot wicDot--purple" />
                <div>
                  <label>PRICE RANGE</label>
                  <p>Min — Max</p>
                </div>
              </div>
              <div className="wicMockCta">Search</div>
            </div>
            <div className="wicMockCards">
              <div className="wicMockCard wicFloat" style={{ "--wic-float": "0s" }}>
                <span className="wicMockThumb" />
                <div>
                  <strong>Bright 2-bed</strong>
                  <em>Kilimani · 65,000 KES</em>
                </div>
              </div>
              <div className="wicMockCard wicFloat" style={{ "--wic-float": "1.4s" }}>
                <span className="wicMockThumb wicMockThumb--alt" />
                <div>
                  <strong>Garden apartment</strong>
                  <em>Westlands · 80,000 KES</em>
                </div>
              </div>
            </div>
          </Phone>
        </Reveal>

        <div className="wicScrollHint" aria-hidden="true">
          <span />
        </div>
      </section>

      {/* ------------------------------------------------------ Discovery */}
      <section className="wicSection wicSection--discover" id="discover">
        <div className="wicSectionHead">
          <Reveal className="wicKicker">Discovery</Reveal>
          <Reveal as="h2" className="wicTitle" delay={80}>
            Every home worth seeing, <span>in one place.</span>
          </Reveal>
          <Reveal className="wicLead" delay={160}>
            <p>
              Filter by city, suburb, price and bedrooms. Open a listing for
              photos, the exact location on a map, and what the owner expects
              on utilities, pets and proof of income. Then message them
              directly — no agents in the middle.
            </p>
          </Reveal>
        </div>

        <div className="wicFeatureGrid">
          {[
            {
              title: "Search that narrows",
              body: "City, suburb, price range, bedrooms — combine them and the map keeps up with the list.",
              tone: "cyan",
            },
            {
              title: "Listings with the detail",
              body: "Photo galleries, the location pinned on a map, and the policies that decide whether a place is worth a viewing.",
              tone: "purple",
            },
            {
              title: "Talk to the owner",
              body: "Message whoever holds the keys, in the app. Ask about the 14th, arrange a viewing, get a straight answer.",
              tone: "gold",
            },
          ].map((card, i) => (
            <Reveal
              key={card.title}
              className={`wicCard wicCard--${card.tone}`}
              delay={i * 90}
            >
              <h3>{card.title}</h3>
              <p>{card.body}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* --------------------------------------------------------- Solana */}
      <section className="wicSection wicSection--solana">
        <div className="wicSolanaGrid">
          <div className="wicSectionHead wicSectionHead--left">
            <Reveal className="wicKicker">On Solana</Reveal>
            <Reveal as="h2" className="wicTitle" delay={80}>
              Your wallet, <span>your account.</span>
            </Reveal>
            <Reveal className="wicLead" delay={160}>
              <p>
                Cradle runs on tokens. They're what it costs to put a listing
                up or open a conversation with an owner — enough friction to
                keep the noise out, small enough to be nothing to a real
                renter.
              </p>
            </Reveal>
            <Reveal className="wicLead" delay={220}>
              <p>
                You top them up with USDC from a Solana wallet you already
                have. Connect Phantom or Solflare on the web, or your Mobile
                Wallet on Android, approve the transfer, and the tokens land
                in your balance.
              </p>
            </Reveal>

            <Reveal className="wicWalletRow" delay={300}>
              <span className="wicWalletChip">Phantom</span>
              <span className="wicWalletChip">Solflare</span>
              <span className="wicWalletChip">Mobile Wallet</span>
            </Reveal>
          </div>

          <Reveal className="wicFlow" delay={120}>
            <ol className="wicFlowList">
              <li className="wicFlowStep">
                <span className="wicFlowDot" aria-hidden="true" />
                <div>
                  <strong>Join</strong>
                  <p>{TOKENS.signup} tokens land in your balance on the house.</p>
                </div>
              </li>
              <li className="wicFlowStep">
                <span className="wicFlowDot" aria-hidden="true" />
                <div>
                  <strong>Spend</strong>
                  <p>
                    {TOKENS.post} to publish a listing, {TOKENS.conversation} to
                    open a new conversation. Replies after that are free.
                  </p>
                </div>
              </li>
              <li className="wicFlowStep">
                <span className="wicFlowDot" aria-hidden="true" />
                <div>
                  <strong>Top up</strong>
                  <p>USDC from your Solana wallet, settled on-chain.</p>
                </div>
              </li>
              <li className="wicFlowStep">
                <span className="wicFlowDot" aria-hidden="true" />
                <div>
                  <strong>Or invite</strong>
                  <p>
                    {TOKENS.referral} tokens each, once the person you invited
                    uses the app.
                  </p>
                </div>
              </li>
              <span className="wicFlowLine" aria-hidden="true" />
            </ol>
          </Reveal>
        </div>

        <Reveal className="wicNote" delay={200}>
          <p>
            Listings and messages live in Cradle, not on a public ledger — the
            chain is where payment happens, not where your address is
            broadcast.
          </p>
        </Reveal>
      </section>

      {/* ------------------------------------------------------- Deposits */}
      <section className="wicSection wicSection--deposit">
        <div className="wicSolanaGrid">
          <div className="wicSectionHead wicSectionHead--left">
            <Reveal className="wicKicker">Deposits</Reveal>
            <Reveal as="h2" className="wicTitle" delay={80}>
              Secure the place. <span>Keep the proof.</span>
            </Reveal>
            <Reveal className="wicLead" delay={160}>
              <p>
                Found the one? Pay the deposit right from the listing — USDC
                from your Solana wallet, straight to the owner's own payment
                account. No bank details passed around in chat, no screenshot
                standing in for a receipt.
              </p>
            </Reveal>
            <Reveal className="wicLead" delay={220}>
              <p>
                The deposit, VAT and processing fee are all on screen before
                you approve, and a PDF proof of payment is yours to download
                the moment it's confirmed.
              </p>
            </Reveal>
          </div>

          <Reveal className="wicDepositStage" delay={120}>
            <Phone label="The Pay Deposit dialog on a Cradle listing, with a downloadable proof of payment">
              <div className="wicMockDeposit">
                <div className="wicMockDepositHead">
                  <span className="wicMockCoin">$</span>
                  <strong>Pay Deposit</strong>
                </div>
                <p className="wicMockDepositTo">
                  Paid to <b>kilimani_homes</b> · Bright 2-bed
                </p>
                <div className="wicMockField">
                  <div>
                    <label>DEPOSIT (USDC)</label>
                    <p>250.00</p>
                  </div>
                </div>
                <div className="wicMockBreakdown">
                  <span>Deposit<b>$250.00</b></span>
                  <span>VAT 16%<b>$40.00</b></span>
                  <span>Processing 1%<b>$2.50</b></span>
                  <span className="isTotal">Total payable<b>$292.50 USDC</b></span>
                </div>
                <div className="wicMockCta">Pay Deposit</div>
              </div>
              <div className="wicMockReceipt wicFloat" style={{ "--wic-float": "0.6s" }}>
                <span className="wicMockPdf">PDF</span>
                <div>
                  <strong>Proof of payment</strong>
                  <em>Verified on Solana</em>
                </div>
              </div>
            </Phone>
          </Reveal>
        </div>

        <div className="wicFeatureGrid">
          {[
            {
              title: "Pay from the listing",
              body: "Tap Pay Deposit, enter the amount and approve in your wallet. Every fee is shown before you confirm.",
              tone: "gold",
            },
            {
              title: "Straight to the owner",
              body: "It settles to the owner's own payment account, and only counts once it's verified on-chain.",
              tone: "purple",
            },
            {
              title: "Proof you can keep",
              body: "A PDF receipt with the amount, the listing, the owner and the Solana transaction behind it.",
              tone: "cyan",
            },
          ].map((card, i) => (
            <Reveal
              key={card.title}
              className={`wicCard wicCard--${card.tone}`}
              delay={i * 90}
            >
              <h3>{card.title}</h3>
              <p>{card.body}</p>
            </Reveal>
          ))}
        </div>

        <Reveal className="wicNote wicNote--owner" delay={200}>
          <p>
            Own a listing? Add your payment account's tenant API key under{" "}
            <Link to="/profile/payments">Profile → Setup Payments</Link> and
            the Pay Deposit button shows up on your listings.
          </p>
        </Reveal>
      </section>

      {/* ----------------------------------------------------------- Urus */}
      <section className="wicSection wicSection--urus">
        <div className="wicSectionHead">
          <Reveal className="wicKicker wicKicker--urus">
            <SparkleGlyph className="wicEyebrowIcon" />
            Urus
          </Reveal>
          <Reveal as="h2" className="wicTitle" delay={80}>
            Ask for it <span>in a sentence.</span>
          </Reveal>
          <Reveal className="wicLead" delay={160}>
            <p>
              Urus is the assistant sitting at the bottom of every screen. Ask
              it for two-bed places in Kilimani under 80k and it comes back
              with the listings. Ask it how to change your profile photo and it
              takes you to the page that does it.
            </p>
          </Reveal>
        </div>

        <div className="wicUrusStage" ref={chatRef}>
          <Reveal className="wicUrusPanel">
            <div className={`wicChat ${chatShown ? "isPlaying" : ""}`}>
              <div className="wicChatHead">
                <span className="wicChatAvatar">
                  <img src="/logo.png" alt="" />
                </span>
                <span className="wicChatName">
                  URUS <em>AI</em>
                </span>
              </div>

              <div className="wicBubble wicBubble--you wicChatStep" style={{ "--wic-step": "0.15s" }}>
                2 bed in Kilimani under 80k?
              </div>
              <div className="wicBubble wicChatStep" style={{ "--wic-step": "0.7s" }}>
                Here are three that match — the closest is 65,000 in Kilimani.
                <span className="wicBubbleBtn">Open Filtered Listings ➔</span>
              </div>
              <div className="wicBubble wicBubble--you wicChatStep" style={{ "--wic-step": "1.35s" }}>
                how do I change my profile picture?
              </div>
              <div className="wicBubble wicChatStep" style={{ "--wic-step": "1.95s" }}>
                Tap Upload Photo on the Update Profile page, then Update to
                save.
                <span className="wicBubbleBtn">Update Profile ➔</span>
              </div>

              <div className="wicAskBar" aria-hidden="true">
                <SparkleGlyph className="wicAskIcon" />
                <span>Ask Urus anything</span>
                <i />
              </div>
            </div>
          </Reveal>

          <div className="wicUrusPoints">
            {[
              {
                title: "It knows the listings",
                body: "Areas, budgets, bedrooms, what's still available — answered from the same data the search runs on.",
              },
              {
                title: "It knows the app",
                body: "Where your referral code lives, what posting costs, how to reset a password. With a link straight to the page.",
              },
              {
                title: "It works for owners",
                body: "Tell it to change a listing's price or mark it unavailable. It reads the change back and waits for your yes before touching anything.",
              },
            ].map((point, i) => (
              <Reveal key={point.title} className="wicPoint" delay={i * 90}>
                <h3>{point.title}</h3>
                <p>{point.body}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ CTA */}
      <section className="wicSection wicCta">
        <Reveal as="h2" className="wicTitle wicTitle--cta">
          Somewhere to live is <span>a few taps away.</span>
        </Reveal>
        <Reveal className="wicCtaActions" delay={120}>
          <Link to="/list" className="wicBtn wicBtn--primary">
            Browse listings
          </Link>
          <Link to="/register" className="wicBtn wicBtn--ghost">
            Create an account
          </Link>
        </Reveal>
      </section>
    </div>
  );
}

export default WhatIsCradle;
