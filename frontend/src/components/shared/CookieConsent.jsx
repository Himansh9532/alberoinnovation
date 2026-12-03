import { useState } from "react";
import { Link } from "react-router-dom";
import { X } from "lucide-react";

// The site sets no optional/analytics cookies, so there is nothing to consent to.
// This is a one-time, dismissible notice about essential browser storage.
const NOTICE_KEY = "skillai-storage-notice";

function wasDismissed() {
  try {
    return window.localStorage.getItem(NOTICE_KEY) === "dismissed";
  } catch {
    return false;
  }
}

export default function CookieConsent() {
  const [visible, setVisible] = useState(() => !wasDismissed());

  if (!visible) return null;

  const dismiss = () => {
    try {
      window.localStorage.setItem(NOTICE_KEY, "dismissed");
    } catch {
      // If storage is blocked the notice simply hides for this visit.
    }
    setVisible(false);
  };

  return (
    <aside className="storage-notice" aria-label="Browser storage notice">
      <p>
        We use only essential browser storage to keep you signed in and save your work — no ads or tracking cookies.{" "}
        <Link to="/privacy">Privacy policy</Link>
      </p>
      <button type="button" onClick={dismiss} aria-label="Dismiss storage notice">
        <X size={16} aria-hidden="true" />
      </button>
    </aside>
  );
}
