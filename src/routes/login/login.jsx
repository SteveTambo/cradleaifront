import "./login.scss";
import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import apiRequest from "../../lib/apiRequest";
import { useContext } from "react";
import { AuthContext } from "../../context/AuthContext";
import { useToastStore } from "../../lib/toastStore";

function Login() {
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const { updateUser } = useContext(AuthContext);
  const showToast = useToastStore((state) => state.showToast);

  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");
    const formData = new FormData(e.target);

    const username = formData.get("username");
    const password = formData.get("password");

    try {
      const res = await apiRequest.post("/auth/login", {
        username,
        password,
      });

      updateUser(res.data);
      showToast("Signed in successfully!");
      navigate("/");
    } catch (err) {
      const message = err.response?.data?.message || "Unable to sign in.";
      setError(message);
      showToast(message, "error");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={`login ${isLoading ? "isSubmitting" : ""}`}>
      <div className="formContainer">
        <form onSubmit={handleSubmit}>
          <h1>Welcome back.</h1>
          <input
            name="username"
            required
            minLength={3}
            maLength={20}
            type="text"
            placeholder="Username"
          />
          <input
            name="password"
            type="password"
            required
            placeholder="Password"
          />
          <button disabled={isLoading} aria-busy={isLoading}>
            {isLoading ? "Signing in..." : "Login"}
          </button>
          {error && <span>{error}</span>}
          <Link to="/register" className="link">
            {"Don't"} have an account?
          </Link>
        </form>
      </div>
      <div className="imgContainer">
        <img src="/bg2.png" alt="" />
      </div>
    </div>
  );
}

export default Login;
