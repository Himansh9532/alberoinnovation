import "./score-rule.css";

/**
 * A score out of 100, measured: the figure over a true 0 to 100 scale, with the score marked on it.
 * Every score in the product uses this. `target` adds a second mark (the ATS check aims for 75).
 */
export default function ScoreRule({ value, label, target, tone = "", size = "md" }) {
  const score = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  return (
    <div
      className={`score-rule score-rule-${size}${tone ? ` score-rule-${tone}` : ""}`}
      role="img"
      aria-label={`${label}: ${score} out of 100${target ? `, target ${target}` : ""}`}
    >
      <span className="score-rule-figure" aria-hidden="true"><strong>{score}</strong><small>/ 100</small></span>
      <span className="score-rule-scale" aria-hidden="true" style={{ "--score": score, "--target": target }}>
        <span className="score-rule-run" />
        <span className="score-rule-mark" />
        {target && <span className="score-rule-target"><span>Aim {target}</span></span>}
      </span>
    </div>
  );
}
