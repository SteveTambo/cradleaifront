import "./contact.scss";
import { Link } from "react-router-dom";

function Contact() {
  return (
    <div className="register2">
      <div className="formContainer">
        <form>
          <h1>Contact Us</h1>
          <input name="name" type="text" placeholder="Your Name" />
          <input name="email" type="email" placeholder="Your Email" />
          <textarea name="message" placeholder="Your Message"></textarea>
          <button type="submit">Send Message</button>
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
