import { useEffect, useState } from "react";
import { Link, Navigate, NavLink, useLocation, useNavigate } from "react-router-dom";
import { ApiError, Message } from "../resume/components/ResumeShared.jsx";
import { canUseAccountFeatures, friendlyApiError } from "../resume/services/ai-client.js";
import { DiscoverView } from "./components/DiscoverView.jsx";
import { JobDetails } from "./components/JobDetails.jsx";
import { ProfileView } from "./components/ProfileView.jsx";
import { SourcesView } from "./components/SourcesView.jsx";
import { TrackerView } from "./components/TrackerView.jsx";
import { useJobsWorkspace } from "./hooks/useJobsWorkspace.js";
import "../resume/resume.css";
import "./jobs.css";

const SECTIONS = [
  ["", "Job Discovery", "Jobs matched to your confirmed profile from every connected source."],
  ["saved", "Saved Jobs", "Listings you saved to compare or apply to later."],
  ["applied", "Applied Jobs", "Track every application from applied to offer."],
  ["profile", "Job Profile & Preferences", "Confirm what we read from your resume and tell us what you're looking for."],
  ["sources", "Connected Platforms", "Where listings come from, their sync status, and which ones to include."],
];

export default function JobsPage({ user }) {
  const location = useLocation();
  const navigate = useNavigate();
  const section = location.pathname.split("/").filter(Boolean)[1] || "";
  const known = SECTIONS.find(([slug]) => slug === section);
  const enabled = canUseAccountFeatures(user);
  const workspace = useJobsWorkspace(enabled);
  const [selected, setSelected] = useState(null);
  const [pendingApply, setPendingApply] = useState(null);
  const [busyId, setBusyId] = useState("");
  const [actionError, setActionError] = useState(null);
  const { notice, setNotice } = workspace;

  useEffect(() => setNotice(""), [section, setNotice]);

  if (!known) return <Navigate to="/jobs" replace />;
  const [, title, intro] = known;

  const save = async (job) => {
    setBusyId(job.id);
    setActionError(null);
    try {
      await workspace.track(job, "saved");
      setNotice(`Saved “${job.title}”.`);
    } catch (error) {
      setActionError(friendlyApiError(error, "That job could not be saved."));
    } finally {
      setBusyId("");
    }
  };

  // External application: open the employer's / board's page, then ask whether they applied.
  const apply = (job) => {
    window.open(job.applyUrl || job.url, "_blank", "noopener,noreferrer");
    const tracked = workspace.savedByJobId.get(job.id);
    if (!tracked || tracked.status === "saved") setPendingApply(job);
  };

  const confirmApplied = async () => {
    const job = pendingApply;
    setPendingApply(null);
    setActionError(null);
    try {
      await workspace.track(job, "applied", { applicationMethod: "external" });
      setNotice(`Marked “${job.title}” as applied. Track it under Applied Jobs.`);
    } catch (error) {
      setActionError(friendlyApiError(error, "The application could not be recorded."));
    }
  };

  const tailor = (job) => navigate("/resume/match-tailor", { state: { tailorJob: { title: job.title, company: job.company, location: job.location, description: job.description, url: job.url } } });

  return (
    <main className="rs-page jd-page" id="jobs-workspace">
      <nav className="rs-tabs" aria-label="Job tools">
        {SECTIONS.map(([slug, label]) => <NavLink key={slug || "discover"} end to={`/jobs${slug ? `/${slug}` : ""}`} className={({ isActive }) => `rs-tab${isActive ? " is-active" : ""}`}>{label}</NavLink>)}
      </nav>
      <header className="rs-page-head">
        <div>
          <span className="rs-eyebrow">Jobs</span>
          <h1>{title}</h1>
          <p>{intro}</p>
        </div>
      </header>

      {!enabled ? (
        <Message tone="info">Job Discovery needs an account signed in with Google or Microsoft, because your profile and saved jobs are stored with your account. Demo accounts can still use <Link to="/resume/job-match">Find Jobs</Link>.</Message>
      ) : (
        <>
          {notice && <Message tone="success">{notice}</Message>}
          <ApiError error={actionError} />
          <ApiError error={workspace.profileState.error} />
          {pendingApply && (
            <div className="jd-apply-confirm" role="status">
              <p>Did you apply to <strong>{pendingApply.title}</strong> at {pendingApply.company}? We opened the listing in a new tab.</p>
              <div className="rs-actions">
                <button type="button" className="primary-button" onClick={() => void confirmApplied()}>Yes, mark as applied</button>
                <button type="button" className="secondary-button" onClick={() => setPendingApply(null)}>Not yet</button>
              </div>
            </div>
          )}

          {section === "" && <DiscoverView workspace={workspace} onOpen={setSelected} onSave={save} onApply={apply} busyId={busyId} />}
          {section === "saved" && <TrackerView workspace={workspace} mode="saved" onOpen={setSelected} onApply={apply} />}
          {section === "applied" && <TrackerView workspace={workspace} mode="applied" onOpen={setSelected} onApply={apply} />}
          {section === "profile" && <ProfileView workspace={workspace} user={user} />}
          {section === "sources" && <SourcesView workspace={workspace} />}

          {selected && (
            <JobDetails
              job={selected}
              savedItem={workspace.savedByJobId.get(selected.id)}
              onClose={() => setSelected(null)}
              onSave={save}
              onApply={apply}
              onTailor={tailor}
              busy={busyId === selected.id}
            />
          )}
        </>
      )}
    </main>
  );
}
