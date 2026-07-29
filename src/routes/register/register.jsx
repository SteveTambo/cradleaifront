import "./register.scss";
import { Link, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import apiRequest from "../../lib/apiRequest";
import { useToastStore } from "../../lib/toastStore";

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

  const emailTimeout = useRef(null);
  const usernameTimeout = useRef(null);

  const navigate = useNavigate();
  const showToast = useToastStore((state) => state.showToast);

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
      } catch (err) {
        // Fail open — don't block someone from registering just because the
        // availability check itself couldn't be reached.
        setEmailStatus("idle");
        setEmailMessage("");
      }
    }, CHECK_DEBOUNCE_MS);
  };

  const handleEmailChange = (e) => {
    const value = e.target.value.trim();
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
      } catch (err) {
        setUsernameStatus("idle");
        setUsernameMessage("");
      }
    }, CHECK_DEBOUNCE_MS);
  };

  const handleUsernameChange = (e) => {
    const value = e.target.value.trim();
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

    const username = formData.get("username");
    const email = formData.get("email");
    const password = formData.get("password");

    try {
      const res = await apiRequest.post("/auth/register", {
        username,
        email,
        password,
      });

      showToast("Account created! Please sign in.");
      navigate("/login");
    } catch (err) {
      const message = err.response?.data?.message || "Failed to create user!";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const isCheckPending =
    emailStatus === "checking" || usernameStatus === "checking";
  const hasTakenField =
    emailStatus === "taken" || usernameStatus === "taken";

  return (
    <div className="register2">
      <div className="formContainer">
        <form onSubmit={handleSubmit} noValidate>
          <h1>Create an account.</h1>

          <div className="fieldGroup">
            <input
              name="username"
              type="text"
              placeholder="Username"
              autoComplete="username"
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
                required
                minLength={6}
              />
              <button
                type="button"
                className="togglePassword"
                onClick={() => setShowPassword((v) => !v)}
                tabIndex={-1}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            <div className="fieldStatus">
              <small className="fieldHint">At least 6 characters.</small>
            </div>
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
          {error && <span>{error}</span>}
          <Link to="/login" className="link">
            {"Don't"} you have an account?
          </Link>
        </form>
      </div>
      <div className="imgContainer">
        <img src="/bg2.png" alt="" />
      </div>
    </div>
  );
}

export default Register;
