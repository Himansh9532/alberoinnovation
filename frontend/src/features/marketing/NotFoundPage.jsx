import { Link } from "react-router-dom";
import Construction from "../../components/shared/Construction.jsx";

export default function NotFoundPage({ signedIn = false }) {
  return (
    <main className="page-shell not-found-page proof">
      <section className="wrap not-found-card" aria-labelledby="not-found-title">
        <Construction>404</Construction>
        <h1 id="not-found-title">This page does not exist.</h1>
        <p>The link may be old or mistyped. These are good places to continue:</p>
        <div className="not-found-actions">
          <Link to={signedIn ? "/dashboard" : "/"} className="primary-button">{signedIn ? "Go to dashboard" : "Go to home"}</Link>
          <Link to="/ats-checker" className="secondary-button">Check my resume (ATS)</Link>
        </div>
      </section>
    </main>
  );
}
