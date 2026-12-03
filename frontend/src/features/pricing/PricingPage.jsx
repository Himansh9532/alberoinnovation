import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { Link } from "react-router-dom";
import { getFirebaseIdToken } from "../auth/services/firebaseAuth";
import { readJsonResponse } from "../auth/services/http-response.js";
import { apiRequest } from "../../services/api-client.js";
import { PLAN_BILLING_TERMS, PLAN_PRICES_INR } from "../../../../shared/plan-pricing.js";
import "./pricing.css";

const CONTACT_EMAIL = "Business@alberotechnologies.com";
const CHECKOUT_UNAVAILABLE = "Checkout couldn't start right now. Please try again in a few minutes.";

function loadRazorpayCheckoutScript() {
  if (window.Razorpay) return Promise.resolve();
  const scriptId = "razorpay-checkout-script";
  const loadError = () => new Error("The payment window couldn't load. Check your connection and try again.");
  const existingScript = document.getElementById(scriptId);
  if (existingScript) {
    return new Promise((resolve, reject) => {
      existingScript.addEventListener("load", resolve, { once: true });
      existingScript.addEventListener("error", () => reject(loadError()), { once: true });
    });
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.id = scriptId;
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = resolve;
    script.onerror = () => reject(loadError());
    document.body.appendChild(script);
  });
}

// Mirrors PLAN_LIMITS in backend/src/modules/billing/billing-api.js — keep in sync.
const PLANS = [
  {
    id: "free",
    name: "Free",
    description: "Everything you need to start preparing for placements.",
    features: [
      "ATS Resume Checker — unlimited, runs in your browser",
      "Resume builder and saved resumes",
      "AI resume review, job match and tailoring (sign-in required)",
      "1 AI mock interview or skill assessment, with AI feedback (one-time)",
      "Research paper search, saved searches and personal library",
      "Research planner, Career Explorer and learning resources",
    ],
  },
  {
    id: "plus",
    name: "Plus",
    description: "For steady weekly practice before placement season.",
    featured: true,
    features: [
      "Everything in Free",
      "5 AI mock interviews per month",
      "5 skill assessments per month (up to 20 questions each)",
      "AI feedback report for every interview and assessment",
      "10 AI research paper requests per month",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    description: "For intensive preparation with more than twice the Plus limits.",
    features: [
      "Everything in Free",
      "12 AI mock interviews per month (Plus: 5)",
      "12 skill assessments per month (Plus: 5), up to 20 questions each",
      "AI feedback report for every interview and assessment",
      "30 AI research paper requests per month (Plus: 10)",
    ],
  },
];

const FAQS = [
  {
    question: "Is this a subscription?",
    answer: "No. Plus and Pro are one-time payments for the term you choose (1, 3, 6 or 12 months). Nothing renews automatically and we never charge you again without you choosing to buy.",
  },
  {
    question: "How do the monthly limits work?",
    answer: "Your interview, assessment and AI paper limits reset on the 1st of every month, including on 3, 6 and 12-month plans. Unused practice does not carry over to the next month.",
  },
  {
    question: "What happens when my plan expires?",
    answer: "Your account moves back to the Free plan automatically. Your account and saved resumes stay. You can buy a new term at any time.",
  },
  {
    question: "Can I extend or switch my plan?",
    answer: "Yes. If you buy while a plan is still active, the new term is added after your current expiry date, and your account uses the plan you just bought.",
  },
  {
    question: "How can I pay?",
    answer: "Payments are processed securely by Razorpay. You can pay with the methods shown in the Razorpay checkout, such as UPI and debit or credit cards. We never see or store your card details.",
  },
  {
    question: "Will I get a receipt?",
    answer: "Yes. After your payment is verified, a payment receipt is emailed to your account email address. It is a payment receipt, not a GST tax invoice.",
  },
  {
    question: "Can I get a refund?",
    answer: "For refunds or any billing question, contact us with your Razorpay payment ID and we'll help.",
    contact: true,
  },
];

function formatUsageMonth(month) {
  const [year, monthNumber] = String(month || "").split("-").map(Number);
  if (!year || !monthNumber) return "this month";
  return new Date(Date.UTC(year, monthNumber - 1, 1)).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
}

function termLabel(months) {
  return PLAN_BILLING_TERMS.find((term) => term.months === months)?.label || `${months} months`;
}

export default function PricingPage({ user, onLogout }) {
  const [checkoutPlan, setCheckoutPlan] = useState("");
  // Inline notice shown on the card the user clicked: { planId, tone: "info"|"error"|"success", text, action }.
  const [notice, setNotice] = useState(null);
  const [usage, setUsage] = useState(null);
  const [usageError, setUsageError] = useState("");
  const [refreshUsage, setRefreshUsage] = useState(0);
  const [billingMonths, setBillingMonths] = useState(1);
  const noticeRef = useRef(null);
  const isFullAccount = user?.authProvider === "firebase";
  const currentPlanId = user ? (isFullAccount ? usage?.plan || null : "free") : null;

  useEffect(() => {
    if (!isFullAccount) {
      setUsage(null);
      setUsageError("");
      return undefined;
    }
    let cancelled = false;
    const loadUsage = async () => {
      setUsageError("");
      try {
        const response = await apiRequest("/api/billing/usage");
        const result = await readJsonResponse(response);
        if (!response.ok || !result?.plan) throw new Error();
        if (!cancelled) setUsage(result);
      } catch {
        if (!cancelled) setUsageError("We couldn't load your plan details right now. Please refresh to try again.");
      }
    };
    void loadUsage();
    return () => {
      cancelled = true;
    };
  }, [isFullAccount, user?.id, refreshUsage]);

  useEffect(() => {
    if (notice) noticeRef.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [notice]);

  const showNotice = (planId, tone, text, action) => setNotice({ planId, tone, text, action });

  const startCheckout = async (planId, months) => {
    const planName = planId === "plus" ? "Plus" : "Pro";
    if (!user) {
      showNotice(planId, "info", `Sign in or create a free account to buy ${planName}.`, "signin");
      return;
    }
    if (!isFullAccount) {
      showNotice(planId, "info", "Paid plans need a full account. Sign in with email or Google to continue.", "signout");
      return;
    }
    if (!["plus", "pro"].includes(planId) || ![1, 3, 6, 12].includes(months)) {
      showNotice(planId, "error", "Choose a valid plan and duration.");
      return;
    }

    setCheckoutPlan(`${planId}-${months}`);
    showNotice(planId, "info", "Opening secure checkout…");
    try {
      const token = await getFirebaseIdToken();
      const orderResponse = await apiRequest("/api/billing/order", {
        method: "POST",
        token,
        body: JSON.stringify({ plan: planId, months }),
      });
      const order = await readJsonResponse(orderResponse);
      if (!orderResponse.ok || !order?.orderId) {
        throw new Error(order?.code === "CUSTOMER_EMAIL_REQUIRED" ? order.error : CHECKOUT_UNAVAILABLE);
      }

      await loadRazorpayCheckoutScript();
      if (!window.Razorpay) throw new Error("The payment window couldn't load. Please refresh and try again.");

      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "Albero Recruitment AI",
        description: `${planName} plan · ${termLabel(months)}`,
        order_id: order.orderId,
        prefill: { email: user.email || undefined, name: user.name || undefined },
        handler: async (payment) => {
          showNotice(planId, "info", "Payment received. Verifying it securely…");
          try {
            const verificationResponse = await apiRequest("/api/billing/verify-payment", {
              method: "POST",
              token,
              body: JSON.stringify(payment),
            });
            const verification = await readJsonResponse(verificationResponse);
            if (!verificationResponse.ok || !verification) throw new Error("We couldn't confirm your payment yet.");
            const receiptStatus = verification.receiptEmailSent
              ? "Your payment receipt has been emailed to you."
              : verification.receiptEmailPending
                ? "Your payment receipt email is on its way; check your inbox shortly."
                : `Your receipt couldn't be emailed yet — contact us at ${CONTACT_EMAIL} if you need it.`;
            showNotice(planId, "success", `${planName} is active for ${termLabel(months)}. Thank you! ${receiptStatus}`, "dashboard");
            setRefreshUsage((current) => current + 1);
          } catch (error) {
            showNotice(planId, "error", `${error.message || "We couldn't confirm your payment yet."} If money was debited, contact us at ${CONTACT_EMAIL} with your payment ID: ${payment.razorpay_payment_id || "unavailable"}.`);
          } finally {
            setCheckoutPlan("");
          }
        },
        modal: {
          ondismiss: () => {
            setCheckoutPlan("");
            setNotice((current) => (current?.planId === planId && current.tone === "info" ? null : current));
          },
        },
        theme: { color: "#0049F5" },
      });
      checkout.on("payment.failed", () => {
        showNotice(planId, "error", "Payment didn't go through. No plan was activated — you can try again or use a different payment method.");
        setCheckoutPlan("");
      });
      checkout.open();
    } catch (error) {
      const message = error?.code === "AUTH_REQUIRED" ? "Please sign in again to continue to checkout." : error?.message || CHECKOUT_UNAVAILABLE;
      showNotice(planId, "error", message, error?.code === "AUTH_REQUIRED" ? "signin" : undefined);
      setCheckoutPlan("");
    }
  };

  const renderNoticeAction = (action) => {
    if (action === "signin") return <Link to="/login" state={{ from: "/pricing" }}>Sign in</Link>;
    if (action === "signout") return <button type="button" className="text-link" onClick={onLogout}>Sign out and sign in again</button>;
    if (action === "dashboard") return <Link to="/dashboard">Go to dashboard</Link>;
    return null;
  };

  const renderAction = (plan) => {
    if (plan.id === "free") {
      if (!user) {
        return <Link to="/register" className="secondary-button pricing-plan-action">Get started free <ArrowRight size={16} aria-hidden="true" /></Link>;
      }
      return (
        <>
          {currentPlanId === "free" && <span className="pricing-current-badge">Current plan</span>}
          <Link to="/dashboard" className="secondary-button pricing-plan-action">Go to dashboard <ArrowRight size={16} aria-hidden="true" /></Link>
        </>
      );
    }
    const busy = checkoutPlan === `${plan.id}-${billingMonths}`;
    const isCurrent = currentPlanId === plan.id;
    const label = busy ? "Opening checkout..." : isCurrent ? `Extend ${plan.name}` : `Choose ${plan.name}`;
    return (
      <>
        {isCurrent && <span className="pricing-current-badge">Current plan</span>}
        <button type="button" className={plan.featured ? "primary-button pricing-plan-action" : "secondary-button pricing-plan-action"} onClick={() => startCheckout(plan.id, billingMonths)} disabled={Boolean(checkoutPlan)} aria-describedby={notice?.planId === plan.id ? `pricing-notice-${plan.id}` : undefined}>
          {label} <ArrowRight size={16} aria-hidden="true" />
        </button>
      </>
    );
  };

  return (
    <main className="page-shell pricing-page">
      <section className="pricing-hero wrap">
        <span className="eyebrow">Simple, transparent pricing</span>
        <h1>Choose the support that fits your next step.</h1>
        <p>Start free with the ATS Resume Checker and resume tools. Upgrade for more AI mock interviews, skill assessments and research help. Paid plans are one-time payments in rupees and never auto-renew.</p>
      </section>
      <section className="wrap pricing-term-picker" aria-label="Choose plan duration">
        <span id="pricing-term-label">Choose your plan duration</span>
        <div role="group" aria-labelledby="pricing-term-label">
          {PLAN_BILLING_TERMS.map((term) => (
            <button key={term.months} type="button" className={billingMonths === term.months ? "active" : ""} aria-pressed={billingMonths === term.months} onClick={() => setBillingMonths(term.months)}>
              {term.label}{term.savings && <small>{term.savings}</small>}
            </button>
          ))}
        </div>
      </section>
      <section className="wrap pricing-plan-grid" aria-label={`${termLabel(billingMonths)} Albero Recruitment AI plans`}>
        {PLANS.map((plan) => {
          const price = plan.id === "free" ? 0 : PLAN_PRICES_INR[plan.id][billingMonths];
          return (
            <article key={plan.id} className={`pricing-plan-card${plan.featured ? " featured" : ""}${currentPlanId === plan.id ? " current" : ""}`} aria-labelledby={`pricing-plan-${plan.id}`}>
              {plan.featured && <span className="pricing-popular">Most popular</span>}
              <h2 id={`pricing-plan-${plan.id}`}>{plan.name}</h2>
              <p className="pricing-plan-description">{plan.description}</p>
              <p className="pricing-plan-price">
                <strong>₹{price.toLocaleString("en-IN")}</strong>
                <span>{plan.id === "free" ? "forever" : `for ${termLabel(billingMonths)}`}</span>
              </p>
              {plan.id !== "free" && <p className="pricing-monthly-equivalent">≈ ₹{Math.round(price / billingMonths).toLocaleString("en-IN")} per month · one-time payment</p>}
              {renderAction(plan)}
              {notice?.planId === plan.id && (
                <div ref={noticeRef} id={`pricing-notice-${plan.id}`} className={`pricing-card-notice pricing-card-notice--${notice.tone}`} role={notice.tone === "error" ? "alert" : "status"} aria-live="polite">
                  <span>{notice.text}</span>
                  {renderNoticeAction(notice.action)}
                </div>
              )}
              <ul className="pricing-feature-list">
                {plan.features.map((feature) => (
                  <li key={feature}><Check size={16} aria-hidden="true" />{feature}</li>
                ))}
              </ul>
            </article>
          );
        })}
      </section>
      {isFullAccount && (
        <section className="wrap pricing-current-plan" aria-live="polite" aria-label="Your plan">
          {usage ? (
            <>
              <strong>Current plan: {usage.plan[0].toUpperCase() + usage.plan.slice(1)}</strong>
              {usage.plan === "free" ? (
                <span>Free practice session: {usage.freeUsed ? "used" : "available"} (one AI mock interview or skill assessment)</span>
              ) : (
                <span>{formatUsageMonth(usage.month)}: {usage.usage.interviews.used}/{usage.usage.interviews.limit} interviews · {usage.usage.assessments.used}/{usage.usage.assessments.limit} assessments · {usage.usage.research.used}/{usage.usage.research.limit} AI paper requests</span>
              )}
              {usage.expiresAt && <span>Valid until {new Date(usage.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</span>}
            </>
          ) : <span>{usageError || "Loading your current plan..."}</span>}
        </section>
      )}
      <section className="wrap pricing-faq" aria-labelledby="pricing-faq-title">
        <h2 id="pricing-faq-title">Pricing questions</h2>
        {FAQS.map((faq) => (
          <details key={faq.question}>
            <summary>{faq.question}</summary>
            <p>
              {faq.answer}
              {faq.contact && <> <Link to="/contact">Contact us</Link> or email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</>}
            </p>
          </details>
        ))}
      </section>
      <p className="wrap pricing-disclaimer">Prices are in Indian rupees (₹). Paid plans are one-time purchases and do not auto-renew. Monthly limits reset on the 1st of every month. The Free plan includes one AI practice session per account (an interview or an assessment).</p>
    </main>
  );
}
