import { Link } from "react-router-dom";
import WiredType from "../../components/shared/WiredType.jsx";
import { NOT_FOUND_ART } from "./not-found-art.js";

export default function NotFoundPage({ signedIn = false }) {
  return (
    <main className="page-shell not-found-page proof">
      <section className="wrap not-found-card" aria-labelledby="not-found-title">
        <div className="not-found-copy">
          <h1 id="not-found-title">This page does not exist.</h1>
          <p>The link may be old or mistyped. These are good places to continue:</p>
          <div className="not-found-actions">
            <Link to={signedIn ? "/dashboard" : "/"} className="primary-button">{signedIn ? "Go to dashboard" : "Go to home"}</Link>
            <Link to="/ats-checker" className="secondary-button">Check my resume (ATS)</Link>
          </div>
        </div>
        <WiredType art={NOT_FOUND_ART} className="not-found-figure" />
      </section>
    </main>
  );
}
