import "./resetPassword.scss";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useState } from "react";
import apiRequest from "../../lib/apiRequest";
import { useToastStore } from "../../lib/toastStore";
import FormAlert from "../../components/formAlert/FormAlert";

function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const navigate = useNavigate();
  const showToast = useToastStore((state) => state.showToast);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!token) {
      setError("This link is missing its reset token. Please request a new one.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords don't match.");
      return;
    }

    setError("");
    setIsLoading(true);
    try {
      await apiRequest.post("/auth/reset-password", { token, password });
      showToast("Password reset successfully! Please sign in.");
      navigate("/login");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to reset password.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="resetPasswordPage">
      <div className="formCard">
        <form onSubmit={handleSubmit} noValidate>
          <h1>Set a new password</h1>

          {!token && (
            <FormAlert>
              This link is missing its reset token.{" "}
              <Link to="/forgot-password">Request a new one</Link>.
            </FormAlert>
          )}

          <div className="fieldGroup">
            <div className="passwordField">
              <input
                name="password"
                type={showPassword ? "text" : "password"}
                required
                placeholder="New password"
                autoComplete="new-password"
                autoFocus
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError("");
                }}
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

          <div className="fieldGroup">
            <input
              name="confirmPassword"
              type={showPassword ? "text" : "password"}
              required
              placeholder="Confirm new password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (error) setError("");
              }}
            />
          </div>

          <FormAlert>{error}</FormAlert>

          <button disabled={isLoading || !token} aria-busy={isLoading}>
            {isLoading ? "Resetting..." : "Reset password"}
          </button>
          <Link to="/login" className="link">
            Back to sign in
          </Link>
        </form>
      </div>
    </div>
  );
}

export default ResetPassword;
