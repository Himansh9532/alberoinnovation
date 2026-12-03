import { useState } from "react";
import { ArrowRight, LoaderCircle, Lock, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../../services/api-client.js";
import { AI_PAPER_QUESTION_LIMIT, describeAssistantError, getLockedMessage, readJsonSafely } from "../services/research-ai.js";

/** AI summary / Q&A for one paper, grounded only in its abstract. Rendered when the reader opens it. */
export default function PaperAssistant({ paper, access, onUsage }) {
  const [summary, setSummary] = useState("");
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [failure, setFailure] = useState(null);
  const questionsLeft = AI_PAPER_QUESTION_LIMIT - messages.length;
  const canAsk = Boolean(paper.abstract) && questionsLeft > 0 && !isLoading;

  if (access.state === "locked") {
    return (
      <div className="rp-ai rp-ai-locked">
        <p><Lock size={15} aria-hidden="true" /> {getLockedMessage(access)}</p>
        <Link className="secondary-button" to="/pricing">See Plus and Pro plans <ArrowRight size={15} /></Link>
      </div>
    );
  }

  const requestAssistant = async (action, askedQuestion = "") => {
    setFailure(null);
    setIsLoading(true);
    try {
      let response;
      try {
        response = await apiRequest("/api/research-assistant", {
          method: "POST",
          body: JSON.stringify({
            action,
            paperId: paper.id,
            title: paper.title,
            year: paper.year,
            journal: paper.journal,
            abstract: paper.abstract,
            question: askedQuestion,
            history: messages.slice(-4),
          }),
        });
      } catch (error) {
        setFailure(describeAssistantError({ thrown: error }));
        return;
      }
      const result = await readJsonSafely(response);
      const answer = typeof result.answer === "string" ? result.answer.trim() : "";
      if (!response.ok || !answer) {
        setFailure(describeAssistantError({ status: response.ok ? 502 : response.status, code: result.code, message: result.error }));
        return;
      }
      if (result.usage) onUsage?.(result.usage);
      if (action === "summarize") {
        setSummary(answer);
      } else {
        setMessages((current) => [...current, { question: askedQuestion, answer }]);
        setQuestion("");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleAsk = (event) => {
    event.preventDefault();
    const askedQuestion = question.trim();
    if (!askedQuestion || !canAsk) return;
    requestAssistant("ask", askedQuestion);
  };

  return (
    <section className="rp-ai" aria-label={`AI paper helper for ${paper.title}`}>
      <p className="rp-ai-note">
        AI guidance based only on the abstract, not the full paper — check the source before you cite it.
        {access.remaining !== undefined && ` ${access.remaining} of ${access.limit} AI paper requests left this month.`}
      </p>
      {!paper.abstract && <p className="rp-alert" role="status">This paper has no abstract available, so AI summary and questions are unavailable.</p>}
      {paper.abstract && !summary && (
        <button type="button" className="primary-button" onClick={() => requestAssistant("summarize")} disabled={isLoading}>
          {isLoading ? <LoaderCircle size={16} className="rp-spin" /> : <Sparkles size={16} />}
          {isLoading ? "Preparing summary…" : "Summarise this paper"}
        </button>
      )}
      {summary && (
        <article className="rp-ai-answer">
          <h4>AI summary <span className="rp-tag">AI guidance</span></h4>
          <p>{summary}</p>
        </article>
      )}
      {messages.map((message, index) => (
        <article className="rp-ai-answer" key={`${index}-${message.question}`}>
          <h4>You asked</h4>
          <p>{message.question}</p>
          <h4>AI answer <span className="rp-tag">AI guidance</span></h4>
          <p>{message.answer}</p>
        </article>
      ))}
      {paper.abstract && (
        <form className="rp-ai-form" onSubmit={handleAsk}>
          <label htmlFor={`rp-ai-question-${paper.id}`}>
            Ask about this paper <small>({Math.max(0, questionsLeft)} questions left)</small>
          </label>
          <div className="rp-inline">
            <input
              id={`rp-ai-question-${paper.id}`}
              type="text"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              maxLength={500}
              placeholder="e.g. What dataset did they use?"
              disabled={!canAsk}
            />
            <button type="submit" className="secondary-button" disabled={!canAsk || !question.trim()}>
              Ask <ArrowRight size={15} />
            </button>
          </div>
        </form>
      )}
      {isLoading && <p className="rp-muted" role="status">Reading the abstract…</p>}
      {failure && (
        <div className="rp-alert" role="alert">
          <p>{failure.message}</p>
          {failure.action === "signin" && <Link to="/login">Sign in</Link>}
          {failure.action === "upgrade" && <Link to="/pricing">See plans</Link>}
        </div>
      )}
    </section>
  );
}
