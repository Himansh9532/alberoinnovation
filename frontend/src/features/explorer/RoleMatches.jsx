import { Link } from "react-router-dom";
import { roleActionLinks } from "./services/explorer-match.js";
import "./role-matches.css";

/** Catalogue roles closest to the saved resume. `matches` comes from rankRoles(). */
export function RoleMatches({ matches, id, title = "Roles closest to your resume", description, action }) {
  if (!matches.length) return null;
  return (
    <section className="role-matches" aria-labelledby={id}>
      <div className="role-matches-head">
        <div><h2 id={id}>{title}</h2>{description && <p>{description}</p>}</div>
        {action}
      </div>
      <ul>
        {matches.map(({ role, matched, missing }) => {
          const links = roleActionLinks(role);
          return (
            <li key={role.id}>
              <h3><Link to={`/domains?${new URLSearchParams({ field: role.field, role: role.id })}`}>{role.title}</Link></h3>
              <p className="role-matches-count">{matched.length} of {role.coreSkills.length} core skills on your resume</p>
              <p>{missing.length ? <>Learn next: {missing.slice(0, 3).join(", ")}</> : "You list every core skill. Make sure each one shows in a project."}</p>
              <nav aria-label={`Next steps for ${role.title}`}>
                <Link to={links.interview}>Practise interview</Link>
                <Link to={links.jobs}>Find jobs</Link>
              </nav>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
