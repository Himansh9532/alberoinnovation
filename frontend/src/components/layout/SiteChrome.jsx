import { useContext, useEffect, useId, useRef, useState } from "react";
import {
  BriefcaseBusiness,
  ChevronDown,
  Compass,
  CreditCard,
  Facebook,
  FileText,
  Instagram,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  MessagesSquare,
  X,
} from "lucide-react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { WorkspaceContext } from "./workspace-context.js";
import Wordmark from "../shared/Wordmark.jsx";
import { findNavContext } from "../../features/marketing/services/workspace-nav.js";

/** Public tools shown in the "Tools" menu. Every link is a public landing page (no login wall). */
export const publicTools = [
  { label: "ATS Resume Checker", to: "/ats-checker", description: "Score your resume against a job description.", badge: "Free" },
  { label: "Resume Builder", to: "/resume-builder", description: "Build a clean, ATS-friendly fresher resume." },
  { label: "AI Mock Interview", to: "/ai-interview", description: "Practise role-based interview questions." },
  { label: "Skill Assessment", to: "/skill-assessment", description: "Test a subject and see what to revise." },
  { label: "Research Paper Finder", to: "/research-assistant", description: "Search scholarly papers by topic." },
  { label: "Career Guidance", to: "/career-guidance", description: "Explore fields, roadmaps and next steps." },
];

/** Public top navigation (logged-out). */
export const navItems = [
  { label: "Home", to: "/" },
  { label: "Tools", children: publicTools },
  { label: "Courses", to: "/courses" },
  { label: "Pricing", to: "/pricing" },
  { label: "Contact", to: "/contact" },
];

/**
 * Signed-in navigation: five sections. The sidebar (bottom bar on phones) shows the sections, and the
 * top bar shows the pages of the open one. Listings that need a full account are left out for demo users.
 */
export const getWorkspaceSections = (hasFullAccount) => [
  { label: "Home", icon: LayoutDashboard, items: [{ label: "Dashboard", to: "/dashboard" }] },
  { label: "Resume", icon: FileText, items: [
    { label: "My Resume", to: "/resume/dashboard" },
    { label: "ATS Check", to: "/ats-checker" },
    { label: "Prepare for a Job", to: "/resume/match-tailor" },
    { label: "Builder", to: "/resume/builder" },
  ] },
  { label: "Jobs", icon: BriefcaseBusiness, items: [
    ...(hasFullAccount ? [
      { label: "Matched for You", to: "/jobs" },
      { label: "Saved", to: "/jobs/saved" },
      { label: "Applied", to: "/jobs/applied" },
    ] : []),
    { label: "Search", to: "/resume/job-match" },
    ...(hasFullAccount ? [
      { label: "Preferences", to: "/jobs/profile" },
      { label: "Sources", to: "/jobs/sources" },
    ] : []),
  ] },
  { label: "Practice", icon: MessagesSquare, items: [
    { label: "AI Interview", to: "/interview" },
    { label: "Skill Assessment", to: "/assessment" },
  ] },
  { label: "Explore", icon: Compass, items: [
    { label: "Careers", to: "/domains" },
    { label: "Learning Resources", to: "/resources" },
    { label: "Research Papers", to: "/research" },
    { label: "Research Planner", to: "/research/maker" },
  ] },
];

const EXTRA_TITLES = {
  "/": ["Home", "Dashboard"],
  "/pricing": ["", "Plans & billing"],
  "/contact": ["", "Help & contact"],
  "/courses": ["", "Albero Academy Courses"],
  "/privacy": ["", "Privacy Policy"],
  "/terms": ["", "Terms of Service"],
};

/** Returns [sectionLabel, pageLabel] for a signed-in path. */
export const getWorkspaceContext = (sections, pathname) => findNavContext(sections, pathname, EXTRA_TITLES);

const isActivePath = (pathname, to) => pathname === to || pathname.startsWith(`${to}/`);

/** Closes a popup on Escape (returning focus to the trigger) and on outside pointer down. */
function useDismiss(open, close, containerRef, triggerRef) {
  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) close();
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        close();
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, close, containerRef, triggerRef]);
}

function Brand() {
  return (
    <Link to="/" className="sc-brand" aria-label="Albero Recruitment AI home">
      <img src="/brand/albero-mark.svg" alt="" width={38} height={32} />
      <span>Albero Recruitment AI</span>
    </Link>
  );
}

function ToolsMenu({ pathname }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const menuId = useId();
  const close = useRef(() => setOpen(false)).current;
  useDismiss(open, close, containerRef, triggerRef);
  useEffect(() => setOpen(false), [pathname]);
  const active = publicTools.some((tool) => isActivePath(pathname, tool.to));

  return (
    <div className="sc-dropdown" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className={`sc-nav-link${active ? " active" : ""}`}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
      >
        Tools <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && (
        <div id={menuId} className="sc-dropdown-menu sc-tools-menu">
          {publicTools.map((tool) => (
            <NavLink key={tool.to} to={tool.to} className="sc-tool-link" onClick={close}>
              <strong>{tool.label}{tool.badge && <span className="sc-badge">{tool.badge}</span>}</strong>
              <small>{tool.description}</small>
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}

function PublicHeader() {
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const panelRef = useRef(null);
  const toggleRef = useRef(null);
  const close = useRef(() => setMenuOpen(false)).current;

  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    panelRef.current?.querySelector("a, button")?.focus();
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <header className="site-header sc-public-header">
      <div className="wrap sc-header-inner">
        <Brand />
        <nav className="sc-nav" aria-label="Main navigation">
          <NavLink to="/" end className={({ isActive }) => `sc-nav-link${isActive ? " active" : ""}`}>Home</NavLink>
          <ToolsMenu pathname={pathname} />
          <NavLink to="/courses" className={({ isActive }) => `sc-nav-link${isActive ? " active" : ""}`}>Courses</NavLink>
          <NavLink to="/pricing" className={({ isActive }) => `sc-nav-link${isActive ? " active" : ""}`}>Pricing</NavLink>
          <NavLink to="/contact" className={({ isActive }) => `sc-nav-link${isActive ? " active" : ""}`}>Contact</NavLink>
        </nav>
        <div className="sc-header-actions">
          <Link to="/login" className="sc-login">Login</Link>
          <Link to="/register" className="secondary-button">Create account</Link>
        </div>
        <button
          ref={toggleRef}
          type="button"
          className="sc-menu-toggle"
          onClick={() => setMenuOpen((value) => !value)}
          aria-expanded={menuOpen}
          aria-controls="sc-mobile-menu"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
        >
          {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        </button>
      </div>

      {menuOpen && (
        <nav id="sc-mobile-menu" className="sc-mobile-menu" aria-label="Main navigation" ref={panelRef}>
          <div className="wrap">
            <NavLink to="/" end className="sc-mobile-link" onClick={close}>Home</NavLink>
            <p className="sc-mobile-label">Tools</p>
            {publicTools.map((tool) => (
              <NavLink key={tool.to} to={tool.to} className="sc-mobile-link sc-mobile-tool" onClick={close}>
                {tool.label}{tool.badge && <span className="sc-badge">{tool.badge}</span>}
              </NavLink>
            ))}
            <NavLink to="/courses" className="sc-mobile-link" onClick={close}>Courses</NavLink>
            <NavLink to="/pricing" className="sc-mobile-link" onClick={close}>Pricing</NavLink>
            <NavLink to="/contact" className="sc-mobile-link" onClick={close}>Contact</NavLink>
            <div className="sc-mobile-actions">
              <Link to="/login" className="secondary-button" onClick={close}>Login</Link>
              <Link to="/register" className="primary-button" onClick={close}>Create account</Link>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}

function UserMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const menuId = useId();
  const { pathname } = useLocation();
  const close = useRef(() => setOpen(false)).current;
  useDismiss(open, close, containerRef, triggerRef);
  useEffect(() => setOpen(false), [pathname]);
  const name = user.name || user.email || "Your account";
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

  return (
    <div className="sc-dropdown sc-user-menu" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className="sc-user-trigger"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`Account menu for ${name}`}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="sc-avatar" aria-hidden="true">{initials || "A"}</span>
        <span className="sc-user-name">{name}</span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && (
        <div id={menuId} className="sc-dropdown-menu sc-account-menu">
          <div className="sc-account-head">
            <strong>{name}</strong>
            {user.email && <small>{user.email}</small>}
          </div>
          <Link to="/dashboard" onClick={close}><LayoutDashboard size={16} aria-hidden="true" /> Dashboard</Link>
          <Link to="/pricing" onClick={close}><CreditCard size={16} aria-hidden="true" /> Plans &amp; billing</Link>
          <Link to="/contact" onClick={close}><LifeBuoy size={16} aria-hidden="true" /> Help &amp; contact</Link>
          <button type="button" onClick={() => { close(); onLogout?.(); }}><LogOut size={16} aria-hidden="true" /> Logout</button>
        </div>
      )}
    </div>
  );
}

function WorkspaceTopBar({ user, sections, onLogout }) {
  const { pathname } = useLocation();
  const [group, title] = getWorkspaceContext(sections, pathname);
  const pages = sections.find((section) => section.label === group)?.items || [];
  const tabsRef = useRef(null);
  // On a phone the open page's tab may sit outside the scrolled row.
  useEffect(() => {
    const row = tabsRef.current;
    const current = row?.querySelector('[aria-current="page"]');
    if (current) row.scrollLeft = current.offsetLeft - (row.clientWidth - current.offsetWidth) / 2;
  }, [pathname]);
  return (
    <header className="site-header sc-topbar">
      <Link to="/dashboard" className="sc-brand sc-topbar-brand" aria-label="Albero Recruitment AI dashboard">
        <img src="/brand/albero-mark.svg" alt="" width={38} height={32} />
        <span>Albero</span>
      </Link>
      {pages.length > 1 ? (
        <nav className="sc-tabs" aria-label={`${group} pages`} ref={tabsRef}>
          {pages.map((page) => (
            <Link key={page.to} to={page.to} className={`sc-tab${page.label === title ? " active" : ""}`} aria-current={page.label === title ? "page" : undefined}>{page.label}</Link>
          ))}
        </nav>
      ) : <span className="sc-topbar-title">{title}</span>}
      <UserMenu user={user} onLogout={onLogout} />
    </header>
  );
}

export function Navbar({ user, sections, onLogout }) {
  return user ? <WorkspaceTopBar user={user} sections={sections} onLogout={onLogout} /> : <PublicHeader />;
}

export function Footer() {
  const inWorkspace = useContext(WorkspaceContext);
  if (inWorkspace) {
    return (
      <footer className="site-footer sc-footer-min">
        <span>© {new Date().getFullYear()} Albero Academy</span>
        <nav aria-label="Legal">
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/contact">Contact</Link>
        </nav>
      </footer>
    );
  }

  return (
    <footer className="site-footer sc-footer">
      <Wordmark />
      <div className="wrap sc-footer-grid">
        <div className="sc-footer-brand">
          <Brand />
          <p>Free ATS resume checks, resume building, interview practice and skill assessments for students and freshers in India.</p>
        </div>
        <nav className="sc-footer-col" aria-labelledby="footer-tools">
          <p id="footer-tools">Tools</p>
          {publicTools.map((tool) => <Link key={tool.to} to={tool.to}>{tool.label}</Link>)}
        </nav>
        <nav className="sc-footer-col" aria-labelledby="footer-company">
          <p id="footer-company">Albero</p>
          <Link to="/courses">Courses</Link>
          <Link to="/pricing">Pricing</Link>
          <Link to="/contact">Contact</Link>
          <Link to="/login">Login</Link>
          <Link to="/register">Create free account</Link>
        </nav>
      </div>
      <div className="wrap sc-footer-bottom">
        <span>© {new Date().getFullYear()} Albero Academy</span>
        <nav aria-label="Legal">
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
        </nav>
        <nav className="sc-social" aria-label="Albero on social media">
          <a href="https://www.instagram.com/albero.technologies/" target="_blank" rel="noopener noreferrer" aria-label="Albero on Instagram"><Instagram size={18} aria-hidden="true" /></a>
          <a href="https://www.facebook.com/AlberoTechnologies1" target="_blank" rel="noopener noreferrer" aria-label="Albero on Facebook"><Facebook size={18} aria-hidden="true" /></a>
        </nav>
      </div>
    </footer>
  );
}
