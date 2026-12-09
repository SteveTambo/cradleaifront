import "./login.scss";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import apiRequest from "../../lib/apiRequest";
import { useContext } from "react";
import { AuthContext } from "../../context/AuthContext";
import { useToastStore } from "../../lib/toastStore";
import FormAlert from "../../components/formAlert/FormAlert";

function Login() {
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [otpChallenge, setOtpChallenge] = useState(null);
  const [otpCode, setOtpCode] = useState("");
  const [loginCredentials, setLoginCredentials] = useState(null);

  const { updateUser } = useContext(AuthContext);
  const showToast = useToastStore((state) => state.showToast);

  const navigate = useNavigate();
  const location = useLocation();
  // Set by RequireAuth's redirect (see layout.jsx) when the user was
  // bounced here from a page they needed to be logged in for — e.g. a
  // specific listing shared/ad link. Falls back to home for a direct
  // visit to /login, which has no such state.
  const from = location.state?.from;
  const redirectTo = from ? `${from.pathname}${from.search || ""}` : "/";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");
    const formData = new FormData(e.target);

    try {
      let res;
      if (otpChallenge) {
        res = await apiRequest.post("/auth/login/verify-otp", {
          challengeId: otpChallenge.challengeId,
          code: otpCode,
        });
      } else {
        const credentials = {
          identifier: formData.get("identifier"),
          password: formData.get("password"),
        };
        setLoginCredentials(credentials);
        res = await apiRequest.post("/auth/login", credentials);
        if (res.data?.requiresOtp) {
          setOtpChallenge(res.data);
          setOtpCode("");
          return;
        }
      }

      updateUser(res.data);
      showToast("Signed in successfully!");
      navigate(redirectTo);
    } catch (err) {
      const message = err.response?.data?.message || "Unable to sign in.";
      // FormAlert below already shows this right next to the fields it's
      // about — the showToast that used to fire alongside it just said
      // the same thing a second time, off in the corner.
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!loginCredentials || isLoading) return;
    setIsLoading(true);
    setError("");
    try {
      const res = await apiRequest.post("/auth/login", loginCredentials);
      setOtpChallenge(res.data);
      setOtpCode("");
      showToast("A new sign-in code has been sent.");
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't send a new sign-in code.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleChangeLogin = () => {
    setOtpChallenge(null);
    setOtpCode("");
    setLoginCredentials(null);
    setError("");
  };

  return (
    <div className={`login ${isLoading ? "isSubmitting" : ""}`}>
      <div className="authShell">
      <div className="formContainer">
        <form onSubmit={handleSubmit} noValidate>
          <h1>{otpChallenge ? "Check your email." : "Welcome back."}</h1>
          {otpChallenge ? (
            <div className="authOtpStep">
              <p>Enter the six digit sign-in code sent to <strong>{otpChallenge.destinationHint}</strong>.</p>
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
                <button type="button" className="authTextButton" onClick={handleChangeLogin} disabled={isLoading}>
                  Use a different account
                </button>
              </div>
            </div>
          ) : <>
          <div className="fieldGroup">
            <input
              name="identifier"
              required
              type="text"
              placeholder="Username or email"
              autoComplete="username"
              autoFocus
              aria-invalid={!!error}
              onChange={() => error && setError("")}
            />
          </div>

          <div className="fieldGroup">
            <div className="passwordField">
              <input
                name="password"
                type={showPassword ? "text" : "password"}
                required
                placeholder="Password"
                autoComplete="current-password"
                aria-invalid={!!error}
                onChange={() => error && setError("")}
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
          </div>

          <Link to="/forgot-password" className="link forgotPasswordLink">
            Forgot your password?
          </Link>
          </>}

          <FormAlert>{error}</FormAlert>

          <button disabled={isLoading || (otpChallenge && otpCode.length !== 6)} aria-busy={isLoading}>
            {isLoading && <span className="spinner" aria-hidden="true" />}
            {isLoading ? otpChallenge ? "Verifying..." : "Signing in..." : otpChallenge ? "Verify and sign in" : "Login"}
          </button>
          <Link to="/register" className="link">
            {"Don't"} have an account?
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

export default Login;
