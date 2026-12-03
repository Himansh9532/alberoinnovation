import { useMemo, useState } from "react";
import { ArrowRight, Check, LoaderCircle, RotateCcw, X } from "lucide-react";
import { buildTopicBreakdown, getWrongQuestions, scoreLocalQuiz } from "../../practice/services/practice-records.js";
import "../../practice/practice.css";

const letter = (index) => String.fromCharCode(65 + index);

function tone(percent) {
  if (percent >= 75) return "good";
  if (percent >= 50) return "fair";
  return "low";
}

/** Local retake of the questions answered wrongly. Uses the already-revealed key; no AI call or credit. */
function RetakeQuiz({ questions, onClose }) {
  const [index, setIndex] = useState(0);
  const [selections, setSelections] = useState(() => Array(questions.length).fill(null));
  const [done, setDone] = useState(false);
  const current = questions[index];

  if (done) {
    const outcome = scoreLocalQuiz(questions, selections);
    return (
      <section className="practice-retake" aria-label="Retake result">
        <h4>Retake result: {outcome.correctCount} of {outcome.totalQuestions} correct</h4>
        <p className="practice-hint">Practice retakes are scored on this device only and don't change your saved score.</p>
        <ol className="practice-retake-summary">
          {questions.map((item, itemIndex) => {
            const correct = selections[itemIndex] === item.correctOption;
            return (
              <li key={`${itemIndex}-${item.question}`} className={correct ? "is-correct" : "is-wrong"}>
                {correct ? <Check size={14} aria-label="Correct" /> : <X size={14} aria-label="Incorrect" />} {item.question}
                {!correct && <small>Correct answer: {item.options[item.correctOption]}. {item.explanation}</small>}
              </li>
            );
          })}
        </ol>
        <div className="practice-question-actions">
          <button type="button" className="practice-button practice-button-primary" onClick={() => { setSelections(Array(questions.length).fill(null)); setIndex(0); setDone(false); }}><RotateCcw size={14} aria-hidden="true" /> Try again</button>
          <button type="button" className="practice-button practice-button-ghost" onClick={onClose}>Close retake</button>
        </div>
      </section>
    );
  }

  return (
    <section className="practice-retake" aria-label="Retake the questions you got wrong">
      <div className="practice-retake-top"><span>Retake · question {index + 1} of {questions.length}</span><button type="button" className="practice-button practice-button-ghost" onClick={onClose}>Close</button></div>
      <h4>{current.question}</h4>
      <div className="practice-options" role="radiogroup" aria-label={`Answers for retake question ${index + 1}`}>
        {current.options.map((option, optionIndex) => (
          <button key={`${optionIndex}-${option}`} type="button" role="radio" aria-checked={selections[index] === optionIndex} className={`practice-option${selections[index] === optionIndex ? " selected" : ""}`} onClick={() => setSelections((list) => list.map((value, valueIndex) => (valueIndex === index ? optionIndex : value)))}>
            <span className="practice-option-letter">{letter(optionIndex)}</span><span>{option}</span>
          </button>
        ))}
      </div>
      <div className="practice-question-actions">
        <button type="button" className="practice-button practice-button-ghost" disabled={index === 0} onClick={() => setIndex((value) => value - 1)}>Previous</button>
        {index === questions.length - 1
          ? <button type="button" className="practice-button practice-button-primary" disabled={selections[index] === null} onClick={() => setDone(true)}>See retake result</button>
          : <button type="button" className="practice-button practice-button-primary" disabled={selections[index] === null} onClick={() => setIndex((value) => value + 1)}>Next <ArrowRight size={14} aria-hidden="true" /></button>}
      </div>
    </section>
  );
}

export default function AssessmentResultDetails({ result, headingLevel = 2, onRetryFeedback, isRetryingFeedback = false, feedbackNotice = "" }) {
  const Heading = `h${headingLevel}`;
  const SubHeading = `h${headingLevel + 1}`;
  const review = Array.isArray(result.review) ? result.review : [];
  const topics = useMemo(() => buildTopicBreakdown(review), [review]);
  const wrong = useMemo(() => getWrongQuestions(review), [review]);
  const [retaking, setRetaking] = useState(false);
  const correctCount = Number.isFinite(result.correctCount) ? result.correctCount : review.filter((item) => item.selectedOption === item.correctOption).length;

  return (
    <section className="practice-result" aria-label="Assessment result">
      <div className="practice-score-card">
        <div className={`practice-score-ring tone-${tone(result.score)}`} style={{ "--score": `${result.score}%` }} role="img" aria-label={`Score ${result.score} out of 100`}>
          <span><strong>{result.score}</strong><small>/ 100</small></span>
        </div>
        <div>
          <span className="practice-eyebrow">{[result.course, result.domain].filter(Boolean).join(" · ") || "Skill assessment"}</span>
          <Heading>{correctCount} of {result.totalQuestions} correct</Heading>
          <p>{result.score >= 80 ? "Strong work — keep building on this knowledge." : result.score >= 50 ? "Good progress — review the topics below to strengthen your weaker areas." : "A useful starting point. Review the explanations below and retake the questions you missed."}</p>
        </div>
      </div>

      {topics.length > 0 && (
        <article className="practice-panel">
          <SubHeading>Topic-wise breakdown</SubHeading>
          <ul className="practice-topic-list">
            {topics.map((entry) => (
              <li key={entry.topic}>
                <div className="practice-topic-label"><span>{entry.topic}</span><strong>{entry.correct}/{entry.total}</strong></div>
                <div className="practice-topic-track" aria-hidden="true"><span className={`tone-${tone(entry.percent)}`} style={{ width: `${Math.max(entry.percent, 3)}%` }} /></div>
              </li>
            ))}
          </ul>
        </article>
      )}

      <article className="practice-panel">
        <SubHeading>Personalised feedback</SubHeading>
        {result.aiFeedback ? (
          <>
            <p>{result.aiFeedback.summary}</p>
            <div className="practice-two-col">
              <div><h5>Strengths</h5><ul>{result.aiFeedback.strengths.map((item) => <li key={item}>{item}</li>)}</ul></div>
              <div><h5>Next steps</h5><ul>{result.aiFeedback.improvements.map((item) => <li key={item}>{item}</li>)}</ul></div>
            </div>
            <p className="practice-hint">AI-generated learning guidance.</p>
          </>
        ) : isRetryingFeedback ? (
          <p className="practice-loading" role="status"><LoaderCircle className="practice-spin" size={16} aria-hidden="true" /> Preparing your feedback…</p>
        ) : (
          <div>
            <p className="practice-hint">{feedbackNotice || "AI feedback isn't available for this attempt."}</p>
            {onRetryFeedback && <button type="button" className="practice-button practice-button-secondary" onClick={onRetryFeedback}><RotateCcw size={14} aria-hidden="true" /> Retry AI feedback</button>}
          </div>
        )}
      </article>

      {wrong.length > 0 && (
        <article className="practice-panel">
          <SubHeading>Retake the questions you got wrong</SubHeading>
          {retaking
            ? <RetakeQuiz questions={wrong} onClose={() => setRetaking(false)} />
            : (
              <>
                <p className="practice-hint">{wrong.length} question{wrong.length === 1 ? "" : "s"} to revisit. Retakes run on this device and don't use a credit.</p>
                <button type="button" className="practice-button practice-button-primary" onClick={() => setRetaking(true)}><RotateCcw size={14} aria-hidden="true" /> Retake {wrong.length} question{wrong.length === 1 ? "" : "s"}</button>
              </>
            )}
        </article>
      )}

      {review.length > 0 ? (
        <div className="practice-question-list">
          <SubHeading>Review your answers</SubHeading>
          {review.map((item, index) => {
            const correct = item.selectedOption === item.correctOption;
            return (
              <details key={`${index}-${item.question}`} className={`practice-review-item${correct ? " is-correct" : " is-wrong"}`}>
                <summary>
                  <span className="practice-question-number">{String(index + 1).padStart(2, "0")}</span>
                  <strong>{item.question}</strong>
                  <small>{correct ? "Correct" : item.selectedOption === null ? "Not answered" : "Review"}</small>
                </summary>
                <div className="practice-question-body">
                  {item.topic && <p className="practice-hint">Topic: {item.topic}</p>}
                  <p><strong>Your answer:</strong> {item.selectedOption === null ? "Not answered" : `${letter(item.selectedOption)}. ${item.options[item.selectedOption]}`}</p>
                  <p><strong>Correct answer:</strong> {letter(item.correctOption)}. {item.options[item.correctOption]}</p>
                  <p>{item.explanation}</p>
                </div>
              </details>
            );
          })}
        </div>
      ) : (
        <p className="practice-hint">{result.detailsTrimmed ? "Older assessments keep only their score to save space on this device." : "Question-by-question review isn't available for this assessment."}</p>
      )}
    </section>
  );
}
