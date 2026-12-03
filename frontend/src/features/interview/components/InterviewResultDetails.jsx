import { useState } from "react";
import { Play, RotateCcw } from "lucide-react";
import { getRoundLabel } from "../../practice/services/practice-records.js";
import "../../practice/practice.css";

function scoreTone(score) {
  if (!Number.isFinite(score)) return "neutral";
  if (score >= 75) return "good";
  if (score >= 50) return "fair";
  return "low";
}

function answerLabel(item) {
  if (item.skipped) return "Skipped";
  if (item.answer?.trim()) return item.answer;
  if (item.audioSaved) return "Audio recorded, but no transcript was detected (speech-to-text isn't available in every browser), so the AI could not evaluate the spoken answer.";
  return "No answer given.";
}

/** Local "practice this question again": re-answer and compare with the model answer. No AI call. */
function QuestionPractice({ item, onClose }) {
  const [draft, setDraft] = useState("");
  const [compare, setCompare] = useState(false);
  const fieldId = `practice-again-${item.questionIndex}`;
  return (
    <div className="practice-again">
      <label htmlFor={fieldId}><strong>Try it again</strong> <small>Your new answer stays on this device and is not sent to the AI.</small></label>
      <textarea id={fieldId} rows={4} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Answer the question again, out loud or in writing…" />
      <div className="practice-again-actions">
        <button type="button" className="practice-button practice-button-primary" onClick={() => setCompare(true)} disabled={!draft.trim()}>Compare with model answer</button>
        <button type="button" className="practice-button practice-button-ghost" onClick={onClose}>Close</button>
      </div>
      {compare && (
        <div className="practice-compare">
          <div><h5>Your new answer</h5><p>{draft}</p></div>
          <div><h5>Model answer</h5><p>{item.modelAnswer || "A model answer isn't available for this question."}</p></div>
          <p className="practice-hint">Check: did you answer the question directly, give a specific example, and finish with a result or what you learned?</p>
        </div>
      )}
    </div>
  );
}

export function InterviewQuestionCard({ item, position, onPlayAudio }) {
  const [practising, setPractising] = useState(false);
  const tone = scoreTone(item.score);
  return (
    <article className="practice-question-card">
      <header>
        <span className="practice-question-number">{String(position + 1).padStart(2, "0")}</span>
        <h4>{item.question}</h4>
        {Number.isFinite(item.score) && <span className={`practice-score-chip tone-${tone}`}>{item.score}/100</span>}
      </header>
      <div className="practice-question-body">
        <p className={`practice-your-answer${item.skipped || !item.answer?.trim() ? " is-empty" : ""}`}><strong>Your answer: </strong>{answerLabel(item)}</p>
        {item.feedback && <p className="practice-feedback"><strong>Feedback: </strong>{item.feedback}</p>}
        {item.modelAnswer && (
          <details className="practice-model-answer">
            <summary>Show a model answer</summary>
            <p>{item.modelAnswer}</p>
            <small>AI-generated example to learn from — adapt it with your own real experience.</small>
          </details>
        )}
        <div className="practice-question-actions">
          {item.audioSaved && onPlayAudio && item.audioId && (
            <button type="button" className="practice-button practice-button-ghost" onClick={() => onPlayAudio(item.audioId)}><Play size={14} aria-hidden="true" /> Play my recording</button>
          )}
          {!practising && (
            <button type="button" className="practice-button practice-button-ghost" onClick={() => setPractising(true)}><RotateCcw size={14} aria-hidden="true" /> Practise this question again</button>
          )}
        </div>
        {practising && <QuestionPractice item={item} onClose={() => setPractising(false)} />}
      </div>
    </article>
  );
}

export default function InterviewResultDetails({ result, items, onPlayAudio, headingLevel = 2 }) {
  const Heading = `h${headingLevel}`;
  const SubHeading = `h${headingLevel + 1}`;
  const tone = scoreTone(result.score);
  const unanswered = result.totalQuestions && items.length < result.totalQuestions ? result.totalQuestions - items.length : 0;
  return (
    <section className="practice-result" aria-label="Interview result">
      <div className="practice-score-card">
        <div className={`practice-score-ring tone-${tone}`} style={{ "--score": `${result.score}%` }} role="img" aria-label={`Practice score ${result.score} out of 100`}>
          <span><strong>{result.score}</strong><small>/ 100</small></span>
        </div>
        <div>
          <span className="practice-eyebrow">{getRoundLabel(result.roundType)} round · {result.domain || "Interview"}</span>
          <Heading>Practice score</Heading>
          <p>{result.summary}</p>
          <p className="practice-hint">AI-generated coaching guidance, not a hiring decision.</p>
        </div>
      </div>
      {result.endedReason === "time" && (
        <p className="practice-callout" role="note">Time ran out, so only the questions you reached were evaluated{unanswered ? ` (${unanswered} question${unanswered === 1 ? " was" : "s were"} not asked)` : ""}.</p>
      )}
      {result.endedReason === "early" && unanswered > 0 && (
        <p className="practice-callout" role="note">You finished early, so only the {items.length} question{items.length === 1 ? "" : "s"} you reached {items.length === 1 ? "was" : "were"} evaluated.</p>
      )}
      <div className="practice-two-col">
        <article className="practice-panel">
          <SubHeading>What went well</SubHeading>
          <ul>{(result.strengths || []).map((item) => <li key={item}>{item}</li>)}</ul>
        </article>
        <article className="practice-panel">
          <SubHeading>Focus for next time</SubHeading>
          <ul>{(result.improvements || []).map((item) => <li key={item}>{item}</li>)}</ul>
        </article>
      </div>
      <div className="practice-question-list">
        <SubHeading>Question-by-question feedback</SubHeading>
        {items.length ? items.map((item, index) => (
          <InterviewQuestionCard key={`${item.questionIndex}-${item.question}`} item={item} position={index} onPlayAudio={onPlayAudio} />
        )) : <p className="practice-hint">Per-question details aren't available for this session.</p>}
        {result.detailsTrimmed && <p className="practice-hint">Older sessions keep only their summary to save space on this device.</p>}
      </div>
    </section>
  );
}
