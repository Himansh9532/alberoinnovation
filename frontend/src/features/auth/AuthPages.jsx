import { useEffect, useId, useState } from "react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { authenticateLocalAccount, DEMO_ACCOUNTS_ENABLED, loadDemoAccounts, registerLocalAccount } from "./services/localAccounts";
import { isFirebaseConfigured, registerWithEmailPassword, sendPasswordReset, signInWithEmailPassword, signInWithSocialProvider } from "./services/firebaseAuth";
import { friendlyAuthError } from "./services/auth-errors.js";
import { getPasswordStrength, MIN_PASSWORD_LENGTH } from "./services/password-strength.js";
import "./auth.css";

export function SocialAuthButtons({ mode, onLogin, onError, disabled = false }) {
  const [activeProvider, setActiveProvider] = useState("");
  // Social sign-in needs Firebase; hide the buttons entirely when it isn't configured.
  if (!isFirebaseConfigured()) return null;
  const providers = [
    { id: "google", label: "Google", icon: <GoogleMark /> },
    { id: "microsoft", label: "Microsoft", icon: <MicrosoftMark /> },
    { id: "apple", label: "Apple", icon: <AppleMark /> },
  ];

  const handleProviderClick = async (provider) => {
    setActiveProvider(provider.id);
    onError("");
    try {
      const user = await signInWithSocialProvider(provider.id);
      onLogin(user);
    } catch (error) {
      if (error.code !== "auth/popup-closed-by-user" && error.code !== "auth/cancelled-popup-request") {
        onError(friendlyAuthError(error, `${provider.label} sign-in could not be completed. Please try again.`));
      }
    } finally {
      setActiveProvider("");
    }
  };

  return (
    <div className="social-auth">
      <div className="social-auth-divider"><span>or {mode === "register" ? "sign up" : "continue"} with</span></div>
      <div className="social-auth-buttons">
        {providers.map((provider) => (
          <button
            key={provider.id}
            type="button"
            className="social-auth-button"
            onClick={() => handleProviderClick(provider)}
            disabled={disabled || Boolean(activeProvider)}
          >
            <span className="social-auth-icon" aria-hidden="true">{provider.icon}</span>
            <span>{activeProvider === provider.id ? "Connecting..." : provider.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" transform="translate(2 2) scale(.92)" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.73 7.18l7.66 5.94c4.47-4.13 7.11-10.2 7.11-17.59Z" transform="translate(2 2) scale(.92)" />
      <path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78l7.97-6.19Z" transform="translate(2 2) scale(.92)" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.81l-7.66-5.94c-2.13 1.43-4.86 2.27-8.24 2.27-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" transform="translate(2 2) scale(.92)" />
    </svg>
  );
}

export function MicrosoftMark() {
  return (
    <svg viewBox="0 0 24 24" focusable="false">
      <path fill="#f35325" d="M1 1h10v10H1z" />
      <path fill="#81bc06" d="M13 1h10v10H13z" />
      <path fill="#05a6f0" d="M1 13h10v10H1z" />
      <path fill="#ffba08" d="M13 13h10v10H13z" />
    </svg>
  );
}

export function AppleMark() {
  return (
    <svg viewBox="0 0 24 24" focusable="false">
      <path fill="currentColor" d="M16.37 12.15c.02 2.17 1.9 2.89 1.92 2.9-.02.05-.3 1.03-.98 2.04-.59.87-1.21 1.74-2.18 1.76-.95.02-1.26-.57-2.35-.57s-1.44.55-2.33.59c-.93.03-1.64-.94-2.23-1.81-1.2-1.74-2.12-4.91-.89-7.05.61-1.06 1.7-1.73 2.89-1.75.91-.02 1.77.63 2.33.63.56 0 1.61-.78 2.72-.67.46.02 1.77.18 2.61 1.42-.07.04-1.56.91-1.54 2.51ZM14.58 5.9c.49-.59.82-1.41.73-2.23-.71.03-1.57.47-2.08 1.06-.46.53-.86 1.37-.75 2.17.79.06 1.61-.4 2.1-1Z" />
    </svg>
  );
}


function PasswordVisibilityToggle({ visible, onToggle, controls }) {
  return (
    <button type="button" className="auth-password-toggle" onClick={onToggle} aria-label={visible ? "Hide password" : "Show password"} aria-pressed={visible} aria-controls={controls}>
      {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
    </button>
  );
}

function ForgotPassword({ email, onEmailChange }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState({ status: "idle", message: "" });
  const ids = useId();

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!email.trim()) {
      setState({ status: "error", message: "Enter your email address first." });
      return;
    }
    setState({ status: "sending", message: "" });
    try {
      await sendPasswordReset(email);
      setState({ status: "sent", message: "If an account exists for this email, we've sent a password reset link. Check your inbox and spam folder." });
    } catch (error) {
      setState({ status: "error", message: friendlyAuthError(error, "We couldn't send the reset email. Please try again.") });
    }
  };

  if (!open) {
    return <button type="button" className="text-link auth-forgot-link" onClick={() => setOpen(true)}>Forgot password?</button>;
  }

  return (
    <form className="auth-forgot" onSubmit={handleSubmit} aria-labelledby={`${ids}-title`}>
      <h2 id={`${ids}-title`}>Reset your password</h2>
      <p>We'll email you a link to set a new password.</p>
      <label className="field" htmlFor={`${ids}-email`}>
        <span>Email address</span>
        <input id={`${ids}-email`} className="auth-input" type="email" autoComplete="email" value={email} onChange={(event) => onEmailChange(event.target.value)} aria-describedby={state.message ? `${ids}-status` : undefined} required />
      </label>
      {state.message && <p id={`${ids}-status`} className={state.status === "error" ? "auth-error" : "auth-success"} role={state.status === "error" ? "alert" : "status"}>{state.message}</p>}
      <div className="auth-forgot-actions">
        <button type="submit" className="secondary-button" disabled={state.status === "sending"}>{state.status === "sending" ? "Sending..." : "Send reset link"}</button>
        <button type="button" className="text-link" onClick={() => { setOpen(false); setState({ status: "idle", message: "" }); }}>Cancel</button>
      </div>
    </form>
  );
}

export function LoginPage({ onLogin }) {
  const location = useLocation();
  const [formValues, setFormValues] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState([]);
  const firebaseEnabled = isFirebaseConfigured();
  const errorId = "login-error";

  useEffect(() => {
    if (firebaseEnabled || !DEMO_ACCOUNTS_ENABLED) return undefined;
    let cancelled = false;
    void loadDemoAccounts().then((accounts) => {
      if (!cancelled) setDemoAccounts(accounts);
    });
    return () => {
      cancelled = true;
    };
  }, [firebaseEnabled]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormValues((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      const user = firebaseEnabled
        ? await signInWithEmailPassword(formValues.email, formValues.password)
        : await authenticateLocalAccount(formValues.email, formValues.password);
      if (!user) {
        setError("Email or password is incorrect. Check your details and try again.");
        return;
      }
      onLogin(user);
    } catch (loginError) {
      setError(friendlyAuthError(loginError));
    } finally {
      setIsSubmitting(false);
    }
  };

  const describedBy = error ? errorId : undefined;

  return (
    <main className="page-shell auth-page">
      <div className="wrap auth-layout">
        <section className="auth-card" aria-labelledby="login-title">
          <div className="auth-heading">
            <span className="eyebrow">Welcome back</span>
            <h1 id="login-title">Sign in to Albero Recruitment AI</h1>
            <p className="auth-copy">Continue to your resume, interview practice, assessments, and career dashboard.</p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            <label className="field" htmlFor="login-email">
              <span>Email address</span>
              <input id="login-email" className="auth-input" type="email" name="email" autoComplete="username" inputMode="email" value={formValues.email} onChange={handleChange} placeholder="you@example.com" aria-invalid={error ? true : undefined} aria-describedby={describedBy} required />
            </label>
            <label className="field" htmlFor="login-password">
              <span>Password</span>
              <span className="auth-password-control">
                <input id="login-password" className="auth-input" type={showPassword ? "text" : "password"} name="password" autoComplete="current-password" value={formValues.password} onChange={handleChange} placeholder="Enter your password" aria-invalid={error ? true : undefined} aria-describedby={describedBy} required />
                <PasswordVisibilityToggle visible={showPassword} onToggle={() => setShowPassword((value) => !value)} controls="login-password" />
              </span>
            </label>
            {error && <div id={errorId} className="auth-error" role="alert">{error}</div>}
            <button type="submit" className="primary-button auth-submit" disabled={isSubmitting}>{isSubmitting ? "Signing in..." : "Sign in"} {!isSubmitting && <ArrowRight size={16} aria-hidden="true" />}</button>
          </form>

          {firebaseEnabled && <ForgotPassword email={formValues.email} onEmailChange={(email) => setFormValues((current) => ({ ...current, email }))} />}

          <SocialAuthButtons mode="login" onLogin={onLogin} onError={setError} disabled={isSubmitting} />

          {demoAccounts.length > 0 && (
            <div className="demo-box">
              <div className="demo-heading"><strong>Try a demo account</strong><span>Select to fill the sign-in fields</span></div>
              <div className="demo-grid">
                {demoAccounts.map(({ label, email, password }) => (
                  <button key={label} type="button" className="demo-chip" onClick={() => setFormValues({ email, password })}>
                    <strong>{label}</strong>
                    <span>{email}</span>
                    <span>Password: {password}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="auth-cta">Need an account? <Link to="/register" state={location.state?.from ? { from: location.state.from } : undefined}>Create one</Link></p>
        </section>
      </div>
    </main>
  );
}

export function RegisterPage({ onLogin }) {
  const location = useLocation();
  const [formValues, setFormValues] = useState({ name: "", email: "", password: "", confirmPassword: "" });
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const strength = getPasswordStrength(formValues.password);
  const errorId = "register-error";

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormValues((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (formValues.password !== formValues.confirmPassword) {
      setError("Passwords do not match. Please check both password fields.");
      return;
    }
    setIsSubmitting(true);
    try {
      const user = isFirebaseConfigured()
        ? await registerWithEmailPassword(formValues)
        : await registerLocalAccount(formValues);
      onLogin(user);
    } catch (registerError) {
      setError(friendlyAuthError(registerError, "Your account could not be created. Please try again."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const errorRef = error ? ` ${errorId}` : "";

  return (
    <main className="page-shell auth-page">
      <div className="wrap auth-layout">
        <section className="auth-card" aria-labelledby="register-title">
          <div className="auth-heading">
            <span className="eyebrow">Create account</span>
            <h1 id="register-title">Start your Albero Recruitment AI journey</h1>
            <p className="auth-copy">Free to start. No card needed.</p>
          </div>
          <form className="auth-form" onSubmit={handleSubmit}>
            <label className="field" htmlFor="register-name"><span>Full name</span><input id="register-name" className="auth-input" type="text" name="name" autoComplete="name" value={formValues.name} onChange={handleChange} placeholder="Your full name" required /></label>
            <label className="field" htmlFor="register-email"><span>Email</span><input id="register-email" className="auth-input" type="email" name="email" autoComplete="email" inputMode="email" value={formValues.email} onChange={handleChange} placeholder="you@example.com" aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined} required /></label>
            <label className="field" htmlFor="register-password">
              <span>Password</span>
              <span className="auth-password-control">
                <input id="register-password" className="auth-input" type={showPassword ? "text" : "password"} name="password" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} value={formValues.password} onChange={handleChange} placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`} aria-describedby={`register-password-hint${errorRef}`} required />
                <PasswordVisibilityToggle visible={showPassword} onToggle={() => setShowPassword((value) => !value)} controls="register-password register-confirm-password" />
              </span>
            </label>
            <div id="register-password-hint" className="auth-strength" data-score={strength.score} aria-live="polite">
              <span className="auth-strength-bar" aria-hidden="true"><span /></span>
              <span>{strength.label ? <strong>{strength.label}. </strong> : null}{strength.hint}</span>
            </div>
            <label className="field" htmlFor="register-confirm-password"><span>Confirm password</span><input id="register-confirm-password" className="auth-input" type={showPassword ? "text" : "password"} name="confirmPassword" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} value={formValues.confirmPassword} onChange={handleChange} placeholder="Enter your password again" aria-invalid={error && formValues.password !== formValues.confirmPassword ? true : undefined} aria-describedby={error ? errorId : undefined} required /></label>
            {error && <div id={errorId} className="auth-error" role="alert">{error}</div>}
            <button type="submit" className="primary-button auth-submit" disabled={isSubmitting}>{isSubmitting ? "Creating account..." : "Create account"} {!isSubmitting && <ArrowRight size={16} aria-hidden="true" />}</button>
          </form>
          <SocialAuthButtons mode="register" onLogin={onLogin} onError={setError} disabled={isSubmitting} />
          <p className="auth-legal-note">By creating an account you agree to our <Link to="/terms">Terms of Service</Link> and <Link to="/privacy">Privacy Policy</Link>.</p>
          <p className="auth-cta">Already have an account? <Link to="/login" state={location.state?.from ? { from: location.state.from } : undefined}>Sign in</Link></p>
        </section>
      </div>
    </main>
  );
}

export function AccountDataConsentPage({ user, error, isSavingProfile, onAccept, onDecline }) {
  const [accepted, setAccepted] = useState(false);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (accepted && !isSavingProfile) void onAccept();
  };

  return (
    <main className="page-shell auth-page">
      <div className="wrap auth-layout">
        <section className="auth-card" aria-labelledby="data-consent-title">
          <div className="auth-heading">
            <span className="eyebrow">Privacy and data use</span>
            <h1 id="data-consent-title">Before you continue</h1>
            <p className="auth-copy">{user?.name ? `Welcome, ${user.name}. ` : ""}Albero Recruitment AI uses your name and email to provide your account and personalise your workspace. If you save a resume while signed in with a full account, its text is stored with your account so you can open it on another device.</p>
          </div>
          <div className="account-data-consent-details">
            <p>Your account data is not shown to other users. The admin dashboard shows account activity and resume storage size, not resume contents.</p>
            <p>The ATS Resume Checker runs in your browser. Text is sent to an AI provider only when you choose an AI feature (such as resume review or a mock interview), to generate the result you asked for.</p>
            <p>Read the full <Link to="/privacy">Privacy Policy</Link>.</p>
          </div>
          <form className="auth-form" onSubmit={handleSubmit}>
            <label className="account-data-consent-check" htmlFor="data-consent-check">
              <input id="data-consent-check" type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} aria-describedby={error ? "consent-error" : undefined} required />
              <span>I understand and agree to this use of my account data and any text I choose to submit to AI features.</span>
            </label>
            {error && <div id="consent-error" className="auth-error" role="alert">{friendlyAuthError({ message: error }, "Your account could not be saved. Please try again.")}</div>}
            <button type="submit" className="primary-button auth-submit" disabled={!accepted || isSavingProfile}>{isSavingProfile ? "Saving account..." : "Accept and continue"} {!isSavingProfile && <ArrowRight size={16} aria-hidden="true" />}</button>
          </form>
          <button type="button" className="text-link account-data-consent-decline" onClick={onDecline} disabled={isSavingProfile}>Decline and sign out</button>
        </section>
      </div>
    </main>
  );
}
