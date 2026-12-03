import { useEffect, useRef } from "react";
import { ArrowRight, X } from "lucide-react";
import { Link } from "react-router-dom";
import { PLAN_PRICES_INR } from "../../../../shared/plan-pricing.js";

const formatRupees = (value) => `₹${new Intl.NumberFormat("en-IN").format(value)}`;

export default function UpgradeModal({ feature, onClose }) {
  const closeRef = useRef(null);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    closeRef.current?.focus();
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div className="upgrade-modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="upgrade-modal" role="dialog" aria-modal="true" aria-labelledby="upgrade-modal-title" aria-describedby="upgrade-modal-description">
        <button ref={closeRef} type="button" className="upgrade-modal-close" onClick={onClose} aria-label="Close upgrade plans">
          <X size={20} />
        </button>
        <span className="eyebrow">Practice limit reached</span>
        <h2 id="upgrade-modal-title">Keep practising with Albero Recruitment AI</h2>
        <p id="upgrade-modal-description">
          You've used the practice included in your current plan. Choose a plan to continue with {feature}.
        </p>
        <div className="upgrade-modal-plans">
          <article>
            <strong>Plus</strong>
            <span className="upgrade-modal-price">{formatRupees(PLAN_PRICES_INR.plus[1])} <small>/ month</small></span>
            <span>5 AI mock interviews + 5 skill assessments (20 questions each) and 10 AI paper requests every month, plus all Resume AI tools</span>
          </article>
          <article className="upgrade-modal-plan-featured">
            <strong>Pro</strong>
            <span className="upgrade-modal-price">{formatRupees(PLAN_PRICES_INR.pro[1])} <small>/ month</small></span>
            <span>12 AI mock interviews + 12 skill assessments (20 questions each) and 30 AI paper requests every month, plus all Resume AI tools</span>
          </article>
        </div>
        <p className="upgrade-modal-note">The Free plan includes one AI practice session (an interview or an assessment). Each interview or assessment uses one credit, which covers its AI feedback and retries. Paid credits reset on the 1st of every month. Choose 1, 3, 6 or 12 months on the pricing page — a one-time purchase with no auto-renewal.</p>
        <Link to="/pricing" className="primary-button upgrade-modal-action">
          View plans <ArrowRight size={16} />
        </Link>
      </section>
    </div>
  );
}
