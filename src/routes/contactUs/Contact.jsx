import "./contact.scss";
import { Link } from "react-router-dom";
import { useState } from "react";
import apiRequest from "../../lib/apiRequest";
import { useToastStore } from "../../lib/toastStore";

function Contact() {
  const showToast = useToastStore((state) => state.showToast);
  const [formData, setFormData] = useState({ name: "", email: "", message: "" });
  const [isSending, setIsSending] = useState(false);

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSending) return;

    if (!formData.name.trim() || !formData.email.trim() || !formData.message.trim()) {
      showToast("Please fill in all fields.", "error");
      return;
    }

    setIsSending(true);
    try {
      const res = await apiRequest.post("/contact", formData);
      showToast(res.data.message || "Message sent!", "success");
      setFormData({ name: "", email: "", message: "" });
    } catch (err) {
      showToast(
        err?.response?.data?.message || "Could not send your message. Please try again.",
        "error",
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="register2">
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
          <button type="submit" disabled={isSending}>
            {isSending ? "Sending..." : "Send Message"}
          </button>
          <Link to="/" className="link">
            Go back to Home
          </Link>
        </form>
      </div>
      <div className="imgContainer">
        <img src="/bg2.png" alt="Background" />
      </div>
    </div>
  );
}

export default Contact;
