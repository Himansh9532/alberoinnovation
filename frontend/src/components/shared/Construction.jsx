import "./construction.css";

/** Type set large over its own metric guides. The guides sit at Hedvig Letters Serif's real values (units of 1000). */
export default function Construction({ children, className = "" }) {
  return (
    <div className={`construction${className ? ` ${className}` : ""}`} aria-hidden="true">
      <span className="construction-type">{children}</span>
      <span className="construction-guide is-cap"><span>Cap height 700</span></span>
      <span className="construction-guide is-x"><span>x-height 520</span></span>
      <span className="construction-guide is-base"><span>Baseline 0</span></span>
    </div>
  );
}
