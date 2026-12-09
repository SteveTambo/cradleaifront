import "./contact.scss";
import { Link } from "react-router-dom";
import { useState } from "react";
import apiRequest from "../../lib/apiRequest";
import { useToastStore } from "../../lib/toastStore";
import FormAlert from "../../components/formAlert/FormAlert";
import SocialLinks from "../../components/socialLinks/SocialLinks";

function Contact() {
  const showToast = useToastStore((state) => state.showToast);
  const [formData, setFormData] = useState({ name: "", email: "", message: "" });
  const [isSending, setIsSending] = useState(false);
  // Inline, next to the form — same reasoning as login/register's
  // FormAlert: a toast for "please fill in all fields" or a failed send
  // appears in the corner while the user's attention is on the form
  // itself, so it's easy to miss. Success still uses showToast below;
  // that's a fire-and-forget confirmation, not something the user needs
  // to notice while looking at a specific field.
  const [error, setError] = useState("");

  const handleChange = (e) => {
    if (error) setError("");
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSending) return;

    if (!formData.name.trim() || !formData.email.trim() || !formData.message.trim()) {
      setError("Please fill in all fields.");
      return;
    }

    setError("");
    setIsSending(true);
    try {
      const res = await apiRequest.post("/contact", formData);
      showToast(res.data.message || "Message sent!", "success");
      setFormData({ name: "", email: "", message: "" });
    } catch (err) {
      setError(
        err?.response?.data?.message || "Could not send your message. Please try again.",
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="contactPage">
      <div className="authShell">
      <div className="formContainer">
        <form onSubmit={handleSubmit}>
          <h1>Contact Us</h1>
          <input
            name="name"
            type="text"
            placeholder="Your Name"
            value={formData.name}
            onChange={handleChange}
          />
          <input
            name="email"
            type="email"
            placeholder="Your Email"
            value={formData.email}
            onChange={handleChange}
          />
          <textarea
            name="message"
            placeholder="Your Message"
            value={formData.message}
            onChange={handleChange}
          ></textarea>
          <FormAlert>{error}</FormAlert>
          <button type="submit" disabled={isSending}>
            {isSending ? "Sending..." : "Send Message"}
          </button>
          <Link to="/" className="link">
            Go back to Home
          </Link>
        </form>
        <div className="socialLinksSection">
          <span className="socialLinksLabel">Follow us</span>
          <SocialLinks />
        </div>
      </div>
      <div className="imgContainer">
        <img src="/bg2.png" alt="Background" />
      </div>
      </div>
    </div>
  );
}

export default Contact;
