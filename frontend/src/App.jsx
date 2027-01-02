import { lazy, Suspense, useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { Navigate, Route, Routes, useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { isFirebaseConfigured, signOutFirebaseUser } from "./features/auth/services/firebaseAuth";
import { apiRequest } from "./services/api-client.js";
import { readJsonResponse } from "./features/auth/services/http-response.js";
import { SEO_PAGES, SEO_SITE_URL } from "../../shared/seo-pages.js";
import { AppShell, Sidebar } from "./components/layout/ui.jsx";
import { Navbar, Footer, getWorkspaceSections } from "./components/layout/SiteChrome.jsx";
import CookieConsent from "./components/shared/CookieConsent.jsx";
import HomePage from "./features/marketing/HomePage.jsx";
import FeatureLandingPage, { FEATURE_LANDING_PAGES } from "./features/marketing/FeatureLandingPage.jsx";
import { loadResumeIntelligence } from "./features/resume/preload.js";
import { useAccountResume, useSavedResume } from "./features/resume/hooks/useResumeStore.js";
import { canUseAccountFeatures } from "./features/resume/services/ai-client.js";

// Route-level code splitting: only the shell, home and landing pages ship in the entry chunk.
const named = (loader, name) => lazy(() => loader().then((module) => ({ default: module[name] })));
const InterviewExperiencePage = lazy(() => import("./features/interview/components/InterviewExperience"));
const SkillAssessmentPage = lazy(() => import("./features/assessment/components/SkillAssessment"));
const AdminPage = lazy(() => import("./features/admin/AdminPage.jsx"));
const ResumeIntelligence = lazy(loadResumeIntelligence);
const ResearchPage = lazy(() => import("./features/research/ResearchPage.jsx"));
const ResearchMakerPage = lazy(() => import("./features/research/ResearchMakerPage.jsx"));
const ContactPage = lazy(() => import("./features/contact/ContactPage.jsx"));
const PricingPage = lazy(() => import("./features/pricing/PricingPage.jsx"));
const DashboardPage = lazy(() => import("./features/dashboard/DashboardPage.jsx"));
const JobsPage = lazy(() => import("./features/jobs/JobsPage.jsx"));
const loadAuthPages = () => import("./features/auth/AuthPages.jsx");
const LoginPage = named(loadAuthPages, "LoginPage");
const RegisterPage = named(loadAuthPages, "RegisterPage");
const AccountDataConsentPage = named(loadAuthPages, "AccountDataConsentPage");
const loadLegalPages = () => import("./features/legal/LegalPages.jsx");
const PrivacyPolicyPage = named(loadLegalPages, "PrivacyPolicyPage");
const TermsOfServicePage = named(loadLegalPages, "TermsOfServicePage");
const loadExplorerPages = () => import("./features/explorer/LegacyExplorerPages.jsx");
const DomainsPage = named(loadExplorerPages, "DomainsPage");
const ResourcesPage = named(loadExplorerPages, "ResourcesPage");
const loadPracticePages = () => import("./features/practice/LegacyPracticePages.jsx");
const InterviewPage = named(loadPracticePages, "InterviewPage");
const AssessmentPage = named(loadPracticePages, "AssessmentPage");

const PENDING_CONSENT_KEY = "albero-pending-consent";
const AtsCheckerPage = lazy(() => import("./features/ats/AtsCheckerPage.jsx"));
const CoursesPage = lazy(() => import("./features/courses/CoursesPage.jsx"));
const NotFoundPage = lazy(() => import("./features/marketing/NotFoundPage.jsx"));

const routeFallback = (
  <div className="wrap route-loading" role="status" aria-live="polite"><LoaderCircle size={20} aria-hidden="true" /> Loading…</div>
);

async function saveUserProfile(user) {
  if (user.authProvider === "firebase") {
    const response = await apiRequest("/api/users/profile", { method: "POST" });
    const result = await readJsonResponse(response);
    if (!response.ok || !result) {
      throw new Error(result?.error || "We couldn't save your account right now. Please try again in a moment.");
    }
  }
}

function getSeoPage(pathname) {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (SEO_PAGES[path]) return { ...SEO_PAGES[path], indexable: true, path };

  const privateTitles = {
    "/login": "Sign in",
    "/register": "Create your account",
    "/consent": "Before you continue",
    "/dashboard": "Dashboard",
    "/domains": "Career Explorer",
    "/roadmap": "Career Explorer",
    "/resources": "Learning Resources",
    "/interview": "AI Interview Practice",
    "/interview/start": "AI Interview",
    "/assessment": "Skill Assessment",
    "/assessment/start": "Skill Assessment",
    "/research": "Research Papers",
    "/research/maker": "Research Planner",
    "/admin": "Admin",
  };
  const privateTitle = privateTitles[path] || (path === "/resume" || path.startsWith("/resume/") ? "Resume Workspace" : "");
  return {
    title: privateTitle ? `${privateTitle} | Albero Recruitment AI` : "Page Not Found | Albero Recruitment AI",
    description: "Albero Recruitment AI helps students and freshers get job-ready: ATS resume checks, interview practice and skill assessments.",
    indexable: false,
    path,
  };
}

function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const navigationType = useNavigationType();

  const [session, setSession] = useState(() => {
    try {
      const storedSession = window.localStorage.getItem('skillai-auth');
      const user = storedSession ? JSON.parse(storedSession) : null;
      return isFirebaseConfigured() && user?.authProvider !== "firebase" ? null : user;
    } catch {
      return null;
    }
  });
  // Survives a reload of /consent (tab-scoped; cleared on accept/decline).
  const [pendingConsent, setPendingConsent] = useState(() => {
    try {
      const stored = JSON.parse(window.sessionStorage.getItem(PENDING_CONSENT_KEY) || "null");
      return stored?.user?.email ? stored : null;
    } catch {
      return null;
    }
  });
  const pendingUser = pendingConsent?.user || null;
  const postConsentPath = pendingConsent?.path || "/dashboard";
  const setPendingUser = (user, path = postConsentPath) => {
    const next = user ? { user, path } : null;
    setPendingConsent(next);
    if (next) window.sessionStorage.setItem(PENDING_CONSENT_KEY, JSON.stringify(next));
    else window.sessionStorage.removeItem(PENDING_CONSENT_KEY);
  };
  const [consentError, setConsentError] = useState("");
  const savedResume = useSavedResume(session);
  useAccountResume(session);
  const sections = getWorkspaceSections(canUseAccountFeatures(session));
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  useEffect(() => {
    if (session) {
      window.localStorage.setItem('skillai-auth', JSON.stringify(session));
      return;
    }
    window.localStorage.removeItem('skillai-auth');
  }, [session]);

  // A new page opens at its top; Back and Forward keep the browser position.
  useEffect(() => {
    if (navigationType !== "POP") window.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    const page = getSeoPage(location.pathname);
    const canonicalUrl = `${SEO_SITE_URL}${page.path === "/" ? "/" : `${page.path}/`}`;
    document.title = page.title;

    const setMetaContent = (selector, content) => {
      document.head.querySelector(selector)?.setAttribute("content", content);
    };
    setMetaContent('meta[name="description"]', page.description);
    setMetaContent('meta[name="robots"]', page.indexable ? "index, follow" : "noindex, follow");
    setMetaContent('meta[property="og:title"]', page.title);
    setMetaContent('meta[property="og:description"]', page.description);
    setMetaContent('meta[property="og:url"]', canonicalUrl);
    setMetaContent('meta[name="twitter:title"]', page.title);
    setMetaContent('meta[name="twitter:description"]', page.description);

    let pageSchema = document.head.querySelector('script[data-seo-page-schema]');
    if (!pageSchema) {
      pageSchema = document.createElement("script");
      pageSchema.type = "application/ld+json";
      pageSchema.dataset.seoPageSchema = "";
      document.head.append(pageSchema);
    }
    pageSchema.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: page.title,
      description: page.description,
      url: canonicalUrl,
      isPartOf: { "@id": `${SEO_SITE_URL}/#website` },
      inLanguage: "en-IN",
    });

    let faqSchema = document.head.querySelector('script[data-seo-faq-schema]');
    // FAQ rich results only on the public landing page that actually shows the FAQs.
    const pageFaqs = page.indexable ? FEATURE_LANDING_PAGES[page.path]?.faqs : null;
    if (pageFaqs?.length) {
      if (!faqSchema) {
        faqSchema = document.createElement("script");
        faqSchema.type = "application/ld+json";
        faqSchema.dataset.seoFaqSchema = "";
        document.head.append(faqSchema);
      }
      faqSchema.textContent = JSON.stringify({
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: pageFaqs.map(([question, answer]) => ({
          "@type": "Question",
          name: question,
          acceptedAnswer: { "@type": "Answer", text: answer },
        })),
      });
    } else {
      faqSchema?.remove();
    }

    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!page.indexable) {
      canonical?.remove();
      return;
    }
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.append(canonical);
    }
    canonical.setAttribute("href", canonicalUrl);
  }, [location.pathname]);

  const handleLogin = (user) => {
    const requestedPath = location.state?.from;
    setConsentError("");
    setPendingUser(
      user,
      typeof requestedPath === "string" && requestedPath.startsWith("/") && !requestedPath.startsWith("//")
        ? requestedPath
        : "/dashboard",
    );
    navigate("/consent", { replace: true });
  };
  const handleConsentAccept = async () => {
    if (!pendingUser || isSavingProfile) return;
    setConsentError("");
    setIsSavingProfile(true);
    try {
      await saveUserProfile(pendingUser);
      setSession({
        id: pendingUser.id,
        name: pendingUser.name,
        email: pendingUser.email,
        role: pendingUser.role,
        authProvider: pendingUser.authProvider,
      });
      setPendingUser(null);
      navigate(postConsentPath, { replace: true });
    } catch (error) {
      setConsentError(error.message || "Your account profile could not be saved.");
    } finally {
      setIsSavingProfile(false);
    }
  };
  const handleConsentDecline = async () => {
    try {
      if (pendingUser?.authProvider === "firebase") await signOutFirebaseUser();
      setPendingUser(null);
      navigate("/login", { replace: true });
    } catch {
      setConsentError("We could not sign you out. Please try again.");
    }
  };
  const handleLogout = async () => {
    if (session?.authProvider === "firebase") await signOutFirebaseUser();
    setSession(null);
  };
  const requestedPath = typeof location.state?.from === "string"
    && location.state.from.startsWith("/")
    && !location.state.from.startsWith("//")
    ? location.state.from
    : "/dashboard";
  if (location.pathname === "/admin") {
    return (
      <Suspense fallback={<main className="page-shell"><div className="wrap">Loading admin tools...</div></main>}>
        <AdminPage />
      </Suspense>
    );
  }

  const resumePage = (
    <Suspense fallback={<div className="wrap route-loading" role="status" aria-live="polite"><LoaderCircle size={20} aria-hidden="true" /> Opening your resume workspace…</div>}>
      <ResumeIntelligence key={session?.id} user={session} />
    </Suspense>
  );
  const loginRequired = (
    <Navigate
      to="/login"
      replace
      state={{ from: `${location.pathname}${location.search}${location.hash}` }}
    />
  );
  const requireSession = (element) => session ? element : loginRequired;

  const page = (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Navbar user={session} sections={sections} onLogout={handleLogout} />
      <div className={session ? "page-main" : "page-main site-page"} id="main-content" tabIndex={-1}>
        <Suspense fallback={routeFallback}>
        <Routes>
          <Route path="/" element={session ? <DashboardPage user={session} /> : <HomePage />} />
          <Route path="/resume-builder" element={<FeatureLandingPage page={FEATURE_LANDING_PAGES["/resume-builder"]} />} />
          <Route path="/ai-interview" element={<FeatureLandingPage page={FEATURE_LANDING_PAGES["/ai-interview"]} />} />
          <Route path="/skill-assessment" element={<FeatureLandingPage page={FEATURE_LANDING_PAGES["/skill-assessment"]} />} />
          <Route path="/career-guidance" element={<FeatureLandingPage page={FEATURE_LANDING_PAGES["/career-guidance"]} />} />
          <Route path="/research-assistant" element={<FeatureLandingPage page={FEATURE_LANDING_PAGES["/research-assistant"]} />} />
          <Route path="/jd-match" element={<FeatureLandingPage page={FEATURE_LANDING_PAGES["/jd-match"]} />} />
          <Route path="/domains" element={requireSession(<DomainsPage user={session} />)} />
          <Route path="/interview" element={requireSession(<InterviewPage user={session} />)} />
          <Route path="/interview/start" element={requireSession(<Suspense fallback={<main className="page-shell interview-experience"><div className="wrap">Loading interview setup...</div></main>}><InterviewExperiencePage key={session?.id} user={session} /></Suspense>)} />
          <Route path="/resume" element={requireSession(resumePage)} />
          <Route path="/resume/versions" element={<Navigate to="/resume/dashboard" replace />} />
          <Route path="/resume/package" element={<Navigate to="/resume/dashboard" replace />} />
          <Route path="/resume/career-analysis" element={<Navigate to="/resume/dashboard" replace />} />
          <Route path="/resume/profile" element={<Navigate to="/resume/dashboard" replace />} />
          <Route path="/resume/:section" element={requireSession(resumePage)} />
          <Route path="/jobs" element={requireSession(<JobsPage key={session?.id} user={session} />)} />
          <Route path="/jobs/:section" element={requireSession(<JobsPage key={session?.id} user={session} />)} />
          <Route path="/assessment" element={requireSession(<AssessmentPage user={session} />)} />
          <Route path="/assessment/start" element={requireSession(<Suspense fallback={<main className="page-shell skill-assessment-page"><div className="wrap">Loading your assessment...</div></main>}><SkillAssessmentPage user={session} /></Suspense>)} />
          <Route path="/research" element={requireSession(<ResearchPage user={session} />)} />
          <Route path="/research/maker" element={requireSession(<ResearchMakerPage user={session} />)} />
          <Route path="/roadmap" element={<Navigate to="/domains" replace />} />
          <Route path="/resources" element={requireSession(<ResourcesPage user={session} />)} />
          <Route path="/courses" element={<CoursesPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/terms" element={<TermsOfServicePage />} />
          <Route path="/pricing" element={<PricingPage user={session} onLogout={handleLogout} />} />
          <Route path="/consent" element={pendingUser ? <AccountDataConsentPage user={pendingUser} error={consentError} isSavingProfile={isSavingProfile} onAccept={handleConsentAccept} onDecline={() => void handleConsentDecline()} /> : <Navigate to="/login" replace />} />
          <Route path="/login" element={session ? <Navigate to={requestedPath} replace /> : <LoginPage onLogin={handleLogin} />} />
          <Route path="/register" element={session ? <Navigate to={requestedPath} replace /> : <RegisterPage onLogin={handleLogin} />} />
          <Route path="/dashboard" element={requireSession(<DashboardPage user={session} />)} />
          <Route path="/ats-checker" element={<AtsCheckerPage key={session?.id} user={session} />} />
          <Route path="*" element={<NotFoundPage signedIn={Boolean(session)} />} />
        </Routes>
        </Suspense>
      </div>
      <Footer />
      <CookieConsent />
    </>
  );

  return session ? (
    <AppShell sidebar={<Sidebar sections={sections} resume={savedResume} />}>
      {page}
    </AppShell>
  ) : (
    page
  );
}

export default App;