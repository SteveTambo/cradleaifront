import "./register.scss";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import apiRequest from "../../lib/apiRequest";
import { useToastStore } from "../../lib/toastStore";
import FormAlert from "../../components/formAlert/FormAlert";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CHECK_DEBOUNCE_MS = 500;

function Register() {
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  // "idle" | "checking" | "available" | "taken" | "invalid"
  const [emailStatus, setEmailStatus] = useState("idle");
  const [emailMessage, setEmailMessage] = useState("");
  const [usernameStatus, setUsernameStatus] = useState("idle");
  const [usernameMessage, setUsernameMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otpChallenge, setOtpChallenge] = useState(null);
  const [otpCode, setOtpCode] = useState("");
  const [signupDraft, setSignupDraft] = useState(null);

  const emailTimeout = useRef(null);
  const usernameTimeout = useRef(null);
  // Tracks the last value actually processed by handleEmailChange/
  // handleUsernameChange, so a blur with an unchanged value (e.g. tabbing
  // from Email straight into Password, which every user does) doesn't
  // restart the availability check and briefly re-disable Register even
  // though the field was already validated. onBlur stays wired to the same
  // handler (it's the safety net for autofill, which doesn't always fire
  // onChange) -- this just makes it a no-op when there's nothing new to check.
  const lastEmailValue = useRef("");
  const lastUsernameValue = useRef("");

  const navigate = useNavigate();
  const showToast = useToastStore((state) => state.showToast);
  const [searchParams] = useSearchParams();
  // Pre-filled when the link was opened via a referral share (?ref=CODE),
  // but always left editable -- someone who was just told a code out loud
  // by a friend needs somewhere to type it too.
  const [referralCode, setReferralCode] = useState(
    () => searchParams.get("ref")?.trim().toUpperCase() || "",
  );

  // Clear any pending debounce timers if the user navigates away mid-check.
  useEffect(() => {
    return () => {
      clearTimeout(emailTimeout.current);
      clearTimeout(usernameTimeout.current);
    };
  }, []);

  const runEmailCheck = (value) => {
    clearTimeout(emailTimeout.current);
    emailTimeout.current = setTimeout(async () => {
      try {
        const res = await apiRequest.get("/auth/check", {
          params: { email: value },
        });
        if (res.data.exists) {
          setEmailStatus("taken");
          setEmailMessage("This email is already registered.");
        } else {
          setEmailStatus("available");
          setEmailMessage("");
        }
      } catch {
        // Fail open — don't block someone from registering just because the
        // availability check itself couldn't be reached.
        setEmailStatus("idle");
        setEmailMessage("");
      }
    }, CHECK_DEBOUNCE_MS);
  };

  const handleEmailChange = (e) => {
    const value = e.target.value.trim();
    if (value === lastEmailValue.current) return;
    lastEmailValue.current = value;
    clearTimeout(emailTimeout.current);

    if (!value) {
      setEmailStatus("idle");
      setEmailMessage("");
      return;
    }
    if (!EMAIL_REGEX.test(value)) {
      setEmailStatus("invalid");
      setEmailMessage("Enter a valid email address.");
      return;
    }
    setEmailStatus("checking");
    setEmailMessage("");
    runEmailCheck(value);
  };

  const runUsernameCheck = (value) => {
    clearTimeout(usernameTimeout.current);
    usernameTimeout.current = setTimeout(async () => {
      try {
        const res = await apiRequest.get("/auth/check", {
          params: { username: value },
        });
        if (res.data.exists) {
          setUsernameStatus("taken");
          setUsernameMessage("This username is already taken.");
        } else {
          setUsernameStatus("available");
          setUsernameMessage("");
        }
      } catch {
        setUsernameStatus("idle");
        setUsernameMessage("");
      }
    }, CHECK_DEBOUNCE_MS);
  };

  const handleUsernameChange = (e) => {
    const value = e.target.value.trim();
    if (value === lastUsernameValue.current) return;
    lastUsernameValue.current = value;
    clearTimeout(usernameTimeout.current);

    if (!value) {
      setUsernameStatus("idle");
      setUsernameMessage("");
      return;
    }
    if (value.length < 3) {
      setUsernameStatus("invalid");
      setUsernameMessage("Username must be at least 3 characters.");
      return;
    }
    setUsernameStatus("checking");
    setUsernameMessage("");
    runUsernameCheck(value);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!agreedToTerms) {
      setError("Please agree to the Privacy Policy and Terms of Service.");
      return;
    }

    // Don't let a known-duplicate slip through just because the button
    // wasn't re-disabled in time (e.g. fast typing + fast submit).
    if (emailStatus === "taken") {
      setError("This email is already registered.");
      return;
    }
    if (usernameStatus === "taken") {
      setError("This username is already taken.");
      return;
    }

    setError("");
    setIsLoading(true);
    const formData = new FormData(e.target);

    try {
      if (otpChallenge) {
        await apiRequest.post("/auth/register/verify-otp", {
          challengeId: otpChallenge.challengeId,
          code: otpCode,
        });
        showToast("Email verified and account created! Please sign in.");
        navigate("/login");
      } else {
        const draft = {
          username: formData.get("username"),
          email: formData.get("email"),
          password: formData.get("password"),
          referralCode: referralCode.trim() || undefined,
        };
        setSignupDraft(draft);
        const response = await apiRequest.post("/auth/register", draft);
        if (response.data?.requiresOtp) {
          setOtpChallenge(response.data);
          setOtpCode("");
          return;
        }
        showToast("Account created! Please sign in.");
        navigate("/login");
      }
    } catch (err) {
      const message = err.response?.data?.message || "Failed to create user!";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!signupDraft || isLoading) return;
    setIsLoading(true);
    setError("");
    try {
      const response = await apiRequest.post("/auth/register", signupDraft);
      setOtpChallenge(response.data);
      setOtpCode("");
      showToast("A new verification code has been sent.");
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't send a new verification code.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleEditSignup = () => {
    setOtpChallenge(null);
    setOtpCode("");
    setError("");
  };

  const isCheckPending =
    emailStatus === "checking" || usernameStatus === "checking";
  const hasTakenField =
    emailStatus === "taken" || usernameStatus === "taken";

  return (
    <div className="register2">
      <div className="authShell">
      <div className="formContainer">
        <form onSubmit={handleSubmit} noValidate>
          <h1>{otpChallenge ? "Verify your email." : "Create an account."}</h1>
          {otpChallenge ? (
            <div className="authOtpStep">
              <p>Enter the six digit code sent to <strong>{otpChallenge.destinationHint}</strong> to finish creating your account.</p>
              <input
                className="authOtpInput"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                aria-label="Email verification code"
                aria-invalid={!!error}
                placeholder="6 digit code"
                value={otpCode}
                onChange={(event) => { setOtpCode(event.target.value.replace(/\D/g, "").slice(0, 6)); if (error) setError(""); }}
                autoFocus
              />
              <div className="authOtpActions">
                <button type="button" className="authTextButton" onClick={handleResendOtp} disabled={isLoading}>
                  Send a new code
                </button>
                <button type="button" className="authTextButton" onClick={handleEditSignup} disabled={isLoading}>
                  Edit signup details
                </button>
              </div>
            </div>
          ) : <>

          <div className="fieldGroup">
            <input
              name="username"
              type="text"
              placeholder="Username"
              autoComplete="username"
              defaultValue={signupDraft?.username || ""}
              autoFocus
              required
              minLength={3}
              maxLength={20}
              onChange={handleUsernameChange}
              onBlur={handleUsernameChange}
              aria-invalid={usernameStatus === "taken" || usernameStatus === "invalid"}
              className={usernameStatus}
            />
            <div className="fieldStatus" aria-live="polite">
              {usernameStatus === "checking" && (
                <small className="fieldHint checking">Checking availability…</small>
              )}
              {usernameStatus === "available" && (
                <small className="fieldHint success">✓ Username available</small>
              )}
              {(usernameStatus === "taken" || usernameStatus === "invalid") && (
                <span className="fieldError">{usernameMessage}</span>
              )}
            </div>
          </div>

          <div className="fieldGroup">
            <input
              name="email"
              type="email"
              placeholder="Email"
              autoComplete="email"
              defaultValue={signupDraft?.email || ""}
              required
              onChange={handleEmailChange}
              onBlur={handleEmailChange}
              aria-invalid={emailStatus === "taken" || emailStatus === "invalid"}
              className={emailStatus}
            />
            <div className="fieldStatus" aria-live="polite">
              {emailStatus === "checking" && (
                <small className="fieldHint checking">Checking availability…</small>
              )}
              {emailStatus === "available" && (
                <small className="fieldHint success">✓ Email available</small>
              )}
              {(emailStatus === "taken" || emailStatus === "invalid") && (
                <span className="fieldError">{emailMessage}</span>
              )}
            </div>
          </div>

          <div className="fieldGroup">
            <div className="passwordField">
              <input
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="Password"
                autoComplete="new-password"
                defaultValue={signupDraft?.password || ""}
                required
                minLength={8}
              />
              <button
                type="button"
                className="togglePassword"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                tabIndex={-1}
              >
                {showPassword ? (
                  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path
                      d="M3 3l18 18M10.58 10.58a2 2 0 002.83 2.83M9.36 5.36A9.72 9.72 0 0112 5c5.5 0 9 5 9 7 0 .77-.55 2.15-1.64 3.55M6.6 6.6C3.9 8.16 2 11 2 12c0 2 3.5 7 10 7 1.32 0 2.52-.21 3.57-.57"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path
                      d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinejoin="round"
                    />
                    <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.6" />
                  </svg>
                )}
              </button>
            </div>
            <div className="fieldStatus">
              <small className="fieldHint">At least 8 characters.</small>
            </div>
          </div>

          <div className="fieldGroup">
            <input
              name="referralCode"
              type="text"
              placeholder="Referral code (optional)"
              value={referralCode}
              onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
              maxLength={20}
            />
            {referralCode && (
              <div className="fieldStatus">
                <small className="fieldHint success">
                  ✓ You and your friend both get bonus tokens once you send
                  your first message, listing, or review.
                </small>
              </div>
            )}
          </div>

          <label className="consentCheckbox">
            <input
              type="checkbox"
              checked={agreedToTerms}
              onChange={(e) => setAgreedToTerms(e.target.checked)}
              required
            />
            <span>
              I agree to Cradle's{" "}
              <Link to="/privacy-policy" target="_blank" rel="noopener noreferrer">
                Privacy Policy
              </Link>{" "}
              and{" "}
              <Link to="/terms" target="_blank" rel="noopener noreferrer">
                Terms of Service
              </Link>
              .
            </span>
          </label>
          <button
            disabled={isLoading || !agreedToTerms || isCheckPending || hasTakenField}
            aria-busy={isLoading}
          >
            {isLoading ? "Creating account..." : "Register"}
          </button>
          </>}
          <FormAlert>{error}</FormAlert>
          <Link to="/login" className="link">
            {"Don't"} you have an account?
          </Link>
        </form>
      </div>
      <div className="imgContainer">
        <img src="/bg2.png" alt="" />
      </div>
      </div>
    </div>
  );
}

export default Register;
