import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { academicPaths } from "../../data/academic-paths.js";
import { rankRoles, studyPathForRole } from "../resume/services/career-match.js";
import { loadPracticeSetup, resolveStudyPath } from "./services/practice-setup.js";
import { getSetupPrefill, normalizeEmail } from "./services/practice-records.js";

function practiceStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Last set-up choices, plus where the study path should start for this resume, job or link. */
export function usePracticeStart(user, resumeText, jobText = "") {
  const [searchParams] = useSearchParams();
  const email = normalizeEmail(user?.email);
  const last = useMemo(() => loadPracticeSetup(practiceStorage(), email), [email]);
  const matches = useMemo(() => rankRoles(resumeText, 3), [resumeText]);
  const start = useMemo(() => {
    const [jobRole] = jobText ? rankRoles(jobText, 1) : [];
    return resolveStudyPath({
      link: jobRole ? studyPathForRole(jobRole.role, resumeText) : getSetupPrefill(searchParams, academicPaths),
      last,
      suggestion: matches[0] && studyPathForRole(matches[0].role, resumeText),
      paths: academicPaths,
    });
  }, [searchParams, jobText, last, matches, resumeText]);
  return { last, matches, start };
}

/** Roles closest to the saved resume, as one-tap choices. Pass `onPick` for a form, `linkFor` for links. */
export function SuggestedRoles({ matches, title = "Closest to your resume", selected, onPick, linkFor }) {
  if (!matches.length) return null;
  return (
    <div className="practice-roles" role="group" aria-label={title}>
      <p>{title}</p>
      <div>
        {matches.map(({ role, matched }) => {
          const label = <><strong>{role.title}</strong><small>{matched.slice(0, 3).join(", ")}</small></>;
          if (linkFor) return <Link key={role.id} to={linkFor(role)} className="practice-role">{label}</Link>;
          const isSelected = selected?.branch === role.interview.branch && selected?.domain === role.interview.domain;
          return <button key={role.id} type="button" className={`practice-role${isSelected ? " selected" : ""}`} aria-pressed={isSelected} onClick={() => onPick(role)}>{label}</button>;
        })}
      </div>
    </div>
  );
}
