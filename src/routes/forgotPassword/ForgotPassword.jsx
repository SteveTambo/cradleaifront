import "./forgotPassword.scss";
import { Link } from "react-router-dom";
import { useState } from "react";
import apiRequest from "../../lib/apiRequest";
import FormAlert from "../../components/formAlert/FormAlert";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      await apiRequest.post("/auth/forgot-password", { email });
      // The backend always returns the same generic success response
      // whether or not the account exists (see auth.controller.js's
      // forgotPassword) so this page can never leak that either -- showing
      // anything other than that same message here would defeat the point.
      setSubmitted(true);
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="forgotPasswordPage">
      <div className="formCard">
        <form onSubmit={handleSubmit} noValidate>
          <h1>Reset your password</h1>

          {submitted ? (
            <>
              <FormAlert type="success">
                If an account exists for that email, a reset link is on its
                way. Check your inbox.
              </FormAlert>
              <Link to="/login" className="link">
                Back to sign in
              </Link>
            </>
          ) : (
            <>
              <p className="subtitle">
                Enter the email on your account and we'll send you a link to
                reset your password.
              </p>
              <div className="fieldGroup">
                <input
                  name="email"
                  type="email"
                  required
                  placeholder="Email"
                  autoComplete="email"
                  autoFocus
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError("");
                  }}
                />
              </div>
              <FormAlert>{error}</FormAlert>
              <button disabled={isLoading} aria-busy={isLoading}>
                {isLoading ? "Sending..." : "Send reset link"}
              </button>
              <Link to="/login" className="link">
                Back to sign in
              </Link>
            </>
          )}
        </form>
      </div>
    </div>
  );
}

export default ForgotPassword;
