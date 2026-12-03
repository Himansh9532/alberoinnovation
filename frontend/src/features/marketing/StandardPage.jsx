import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

export function SectionHeading({ eyebrow, title, description, id }) {
  return (
    <div className="section-heading">
      {eyebrow && <span className="eyebrow">{eyebrow}</span>}
      <h2 id={id}>{title}</h2>
      {description && <p>{description}</p>}
    </div>
  );
}

/**
 * Shared page frame for landing / hub pages: hero (copy + optional illustration), content, optional
 * page-specific closing CTA (`cta = { title, copy, to, label }`).
 */
export function StandardPage({ eyebrow, title, description, illustration, illustrationAlt = "", startTo = "/register", startLabel = "Get started", secondary, cta, children }) {
  return (
    <main className="page-shell standard-page">
      <section className={`wrap mk-page-hero${illustration ? "" : " no-art"}`}>
        <div className="mk-page-hero-copy">
          {eyebrow && <span className="eyebrow">{eyebrow}</span>}
          <h1>{title}</h1>
          {description && <p className="mk-lead">{description}</p>}
          <div className="mk-actions">
            <Link to={startTo} className="primary-button">{startLabel} <ArrowRight size={16} aria-hidden="true" /></Link>
            {secondary && <Link to={secondary.to} className="secondary-button">{secondary.label}</Link>}
          </div>
        </div>
        {illustration && (
          <div className="mk-page-hero-art">
            <img src={illustration} alt={illustrationAlt} width={1040} height={693} decoding="async" />
          </div>
        )}
      </section>

      <div className="wrap mk-page-content">
        {children}
      </div>

      {cta && (
        <section className="wrap mk-cta" aria-labelledby="page-cta-title">
          <div>
            <h2 id="page-cta-title">{cta.title}</h2>
            {cta.copy && <p>{cta.copy}</p>}
          </div>
          <Link to={cta.to || startTo} className="primary-button">{cta.label || startLabel} <ArrowRight size={16} aria-hidden="true" /></Link>
        </section>
      )}
    </main>
  );
}
