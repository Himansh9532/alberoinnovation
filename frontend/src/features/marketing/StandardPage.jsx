import { Link } from "react-router-dom";
import SitePhoto from "../../components/shared/SitePhoto.jsx";

export function SectionHeading({ title, description, id }) {
  return (
    <div className="section-heading">
      <h2 id={id}>{title}</h2>
      {description && <p>{description}</p>}
    </div>
  );
}

/**
 * Shared page frame for landing / hub pages: hero (copy + optional illustration), content, optional
 * page-specific closing CTA (`cta = { title, copy, to, label }`).
 */
export function StandardPage({ title, description, illustration, illustrationAlt = "", photo, photoAlt = "", startTo = "/register", startLabel = "Create free account", secondary, cta, children }) {
  return (
    <main className="page-shell standard-page">
      <div className="proof">
        <section className={`wrap mk-page-hero${illustration ? "" : " no-art"}`}>
          <div className="mk-page-hero-copy">
            <h1>{title}</h1>
            {description && <p className="mk-lead">{description}</p>}
            <div className="mk-actions">
              <Link to={startTo} className="primary-button">{startLabel}</Link>
              {secondary && <Link to={secondary.to} className="secondary-button">{secondary.label}</Link>}
            </div>
          </div>
          {illustration && (
            <SitePhoto name={photo} alt={photoAlt} fallback={illustration} fallbackAlt={illustrationAlt} lazy={false} />
          )}
        </section>
      </div>

      <div className="wrap mk-page-content">
        {children}
      </div>

      {cta && (
        <div className="mk-close">
          <section className="wrap mk-cta" aria-labelledby="page-cta-title">
            <div>
              <h2 id="page-cta-title">{cta.title}</h2>
              {cta.copy && <p>{cta.copy}</p>}
            </div>
            <Link to={cta.to || startTo} className="primary-button">{cta.label || startLabel}</Link>
          </section>
        </div>
      )}
    </main>
  );
}
