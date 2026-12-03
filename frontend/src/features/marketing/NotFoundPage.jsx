import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

export default function NotFoundPage({ signedIn = false }) {
  return (
    <main className="page-shell not-found-page">
      <section className="wrap not-found-card" aria-labelledby="not-found-title">
        <img
          className="mk-illustration not-found-art"
          src="/illustrations/not-found.webp"
          alt="A puzzled student holding a map next to a signpost with blank arrows"
          width={720}
          height={480}
          decoding="async"
        />
        <span className="eyebrow">404</span>
        <h1 id="not-found-title">This page does not exist.</h1>
        <p>The link may be old or mistyped. These are good places to continue:</p>
        <div className="not-found-actions">
          <Link to={signedIn ? "/dashboard" : "/"} className="primary-button">{signedIn ? "Go to dashboard" : "Go to home"} <ArrowRight size={16} /></Link>
          <Link to="/ats-checker" className="secondary-button">Check my resume (ATS)</Link>
        </div>
      </section>
    </main>
  );
}
