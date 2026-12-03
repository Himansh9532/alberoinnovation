import { useEffect } from "react";
import { NavLink, Navigate, useLocation } from "react-router-dom";
import { useResumeStore } from "../hooks/useResumeStore.js";
import { JobSearch } from "./JobSearch.jsx";
import { ResumeBuilder } from "./ResumeBuilder.jsx";
import { ResumeErrorBoundary } from "./ResumeErrorBoundary.jsx";
import { ResumeHub } from "./ResumeHub.jsx";
import { Message } from "./ResumeShared.jsx";
import { TailorWorkspace } from "./TailorWorkspace.jsx";
import "../resume.css";

/** Old slugs still linked from elsewhere → current section. */
const ROUTE_ALIASES = {
  dashboard: "dashboard",
  analyzer: "dashboard",
  builder: "builder",
  "match-tailor": "match-tailor",
  optimizer: "match-tailor",
  tailor: "match-tailor",
  "job-match": "job-match",
};

const TABS = [
  ["dashboard", "Resume Hub"],
  ["builder", "Builder"],
  ["match-tailor", "Tailor to a Job"],
  ["job-match", "Find Jobs"],
];

function ResumeWorkspace({ user, section }) {
  const store = useResumeStore(user);
  const { setNotice } = store;
  useEffect(() => setNotice(""), [section, setNotice]);
  return (
    <main className="rs-page" id="resume-workspace">
      <nav className="rs-tabs" aria-label="Resume tools">
        {TABS.map(([slug, label]) => <NavLink key={slug} to={`/resume/${slug}`} className={({ isActive }) => `rs-tab${isActive ? " is-active" : ""}`}>{label}</NavLink>)}
      </nav>
      {store.notice && <Message tone="success">{store.notice}</Message>}
      {store.syncError && <Message tone="warning">{store.syncError}</Message>}
      <ResumeErrorBoundary resetKey={section} onReset={store.resetWorkspace}>
        {section === "dashboard" && <ResumeHub store={store} />}
        {section === "builder" && <ResumeBuilder store={store} />}
        {section === "match-tailor" && <TailorWorkspace store={store} />}
        {section === "job-match" && <JobSearch store={store} />}
      </ResumeErrorBoundary>
    </main>
  );
}

function ResumeIntelligence({ user }) {
  const location = useLocation();
  const slug = location.pathname.split("/").filter(Boolean)[1] || "dashboard";
  const section = ROUTE_ALIASES[slug];
  if (!section || section !== slug) return <Navigate to={`/resume/${section || "dashboard"}`} replace state={location.state} />;
  return <ResumeWorkspace key={user?.id} user={user} section={section} />;
}

export default ResumeIntelligence;
