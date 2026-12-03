import { useState } from "react";
import "./contact.css";
import { ArrowRight, ArrowUpRight, Mail, MapPin, Phone, Send } from "lucide-react";
import { apiUrl } from "../../services/api-client.js";
import { readJsonResponse } from "../auth/services/http-response.js";

// Single source for contact details: the tel: link is derived from the displayed number.
const CONTACT_EMAIL = "Business@alberotechnologies.com";
const CONTACT_PHONE_DISPLAY = "+91 93156 44357";
const CONTACT_PHONE_TEL = `+${CONTACT_PHONE_DISPLAY.replace(/\D/g, "")}`;

export default function ContactPage() {
  const [submitState, setSubmitState] = useState({ status: "idle", message: "" });

  const handleSubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const payload = {
      name: String(values.get("name") || "").trim(),
      email: String(values.get("email") || "").trim(),
      topic: String(values.get("topic") || ""),
      message: String(values.get("message") || "").trim(),
    };
    setSubmitState({ status: "sending", message: "" });

    try {
      const response = await fetch(apiUrl("/api/contact"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await readJsonResponse(response);
      if (!response.ok || result?.savedToDatabase !== true) {
        throw new Error(response.status === 429 || response.status === 400 ? result?.error || "" : "");
      }
      form.reset();
      setSubmitState({ status: "success", message: "Thanks! Your message has been sent. We'll reply by email." });
    } catch (error) {
      setSubmitState({
        status: "error",
        message: error.message || "We couldn't send your message right now.",
      });
    }
  };

  return (
    <main className="page-shell contact-page">
      <section className="contact-hero wrap">
        <div className="contact-intro">
          <span className="eyebrow">Contact us</span>
          <h1>We'd love to hear from you.</h1>
          <p>Have a question, feedback, or an idea to share? Reach out to our team and we'll be glad to help.</p>
          <div className="contact-details" aria-label="Contact details">
            <a className="contact-detail-card" href={`mailto:${CONTACT_EMAIL}`}>
              <span className="contact-detail-icon"><Mail size={19} aria-hidden="true" /></span>
              <span><small>Email us</small><strong>{CONTACT_EMAIL}</strong></span>
              <ArrowUpRight size={17} aria-hidden="true" />
            </a>
            <a className="contact-detail-card" href={`tel:${CONTACT_PHONE_TEL}`}>
              <span className="contact-detail-icon"><Phone size={19} aria-hidden="true" /></span>
              <span><small>Call us</small><strong>{CONTACT_PHONE_DISPLAY}</strong></span>
              <ArrowUpRight size={17} aria-hidden="true" />
            </a>
            <div className="contact-detail-card">
              <span className="contact-detail-icon"><MapPin size={19} aria-hidden="true" /></span>
              <span><small>Our location</small><strong>Noida, Uttar Pradesh, India</strong></span>
            </div>
          </div>
        </div>

        <div className="contact-form-side">
          <section className="contact-form-card" aria-labelledby="contact-form-title">
            <div className="contact-form-heading">
              <span className="contact-form-mark"><Send size={18} aria-hidden="true" /></span>
              <div><h2 id="contact-form-title">Send us a message</h2><p>Share a few details and our team will get back to you.</p></div>
            </div>
            <form className="contact-form" onSubmit={handleSubmit}>
              <div className="contact-form-row">
                <label className="field"><span>Your name</span><input className="auth-input" name="name" autoComplete="name" placeholder="e.g. Alex Kumar" required /></label>
                <label className="field"><span>Email address</span><input className="auth-input" type="email" name="email" autoComplete="email" placeholder="you@example.com" required /></label>
              </div>
              <label className="field"><span>What can we help with?</span>
                <select className="auth-input" name="topic" defaultValue="General enquiry">
                  <option>General enquiry</option>
                  <option>Technical support</option>
                  <option>Feedback or suggestion</option>
                  <option>Partnership enquiry</option>
                  <option>Billing question</option>
                </select>
              </label>
              <label className="field"><span>Your message</span><textarea className="auth-input contact-message-input" name="message" rows="5" placeholder="Tell us how we can help..." required /></label>
              <button type="submit" className="primary-button contact-submit" disabled={submitState.status === "sending"}>
                {submitState.status === "sending" ? "Sending..." : "Send message"} <ArrowRight size={17} aria-hidden="true" />
              </button>
              <p className="contact-form-fallback">Prefer email? Write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
              {submitState.message && (
                <p className={`contact-form-note contact-form-note--${submitState.status}`} role={submitState.status === "error" ? "alert" : "status"}>
                  {submitState.message}
                  {submitState.status === "error" && <> You can email us directly at <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</>}
                </p>
              )}
            </form>
          </section>
        </div>
      </section>
    </main>
  );
}
