import { useState } from "react";
import "./contact.css";
import { apiUrl } from "../../services/api-client.js";
import { readJsonResponse } from "../auth/services/http-response.js";

// Single source for contact details: the tel: link is derived from the displayed number.
const CONTACT_EMAIL = "info@alberoacademy.com";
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
    <main className="page-shell contact-page proof">
      <section className="contact-hero wrap">
        <div className="contact-intro">
          <h1>We'd love to hear from you.</h1>
          <p>Have a question, feedback, or an idea to share? Reach out to our team and we'll be glad to help.</p>
          <dl className="contact-details">
            <div><dt>Email us</dt><dd><a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></dd></div>
            <div><dt>Call us</dt><dd><a href={`tel:${CONTACT_PHONE_TEL}`}>{CONTACT_PHONE_DISPLAY}</a></dd></div>
            <div><dt>Our location</dt><dd>Noida, Uttar Pradesh, India</dd></div>
          </dl>
        </div>

        <div className="contact-form-side">
          <section className="contact-form-card crop" aria-labelledby="contact-form-title">
            <div className="contact-form-heading">
              <h2 id="contact-form-title">Send us a message</h2>
              <p>Share a few details and our team will get back to you.</p>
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
                {submitState.status === "sending" ? "Sending..." : "Send message"}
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
