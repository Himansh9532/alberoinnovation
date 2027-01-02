import { useState } from "react";
import { FileCheck2, FileUp, LoaderCircle } from "lucide-react";
import { validateResumeText } from "../../../../../shared/resume-validation.js";
import "./resume-in-use.css";

const ACCEPT = ".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain";

/**
 * The resume a page works with: the saved one, unless the user picks another file for this page only.
 * The first resume ever added becomes the saved one through `saveFirst`; later files never replace it
 * without the user asking.
 */
export function usePageResume(store, { signedIn = true, saveFirst = store.saveResumeText } = {}) {
  const [oneOff, setOneOff] = useState(null);
  const saved = signedIn && store.resumeText ? { text: store.resumeText, meta: store.extraction } : null;
  const isResume = (text) => validateResumeText(text).valid;
  const isOneOff = Boolean(oneOff?.text.trim());
  return {
    resume: isOneOff ? oneOff : saved,
    isOneOff,
    /** Text typed or pasted on this page, kept apart from the saved resume while it is being edited. */
    draft: oneOff?.text || "",
    use(text, meta = { kind: "text" }, { remember = true } = {}) {
      if (remember && signedIn && !saved && isResume(text)) {
        setOneOff(null);
        saveFirst(text, meta);
      } else {
        setOneOff({ text, meta });
      }
    },
    useSaved: isOneOff && saved ? () => setOneOff(null) : null,
    makeMain: isOneOff && signedIn && isResume(oneOff.text) ? () => {
      store.saveResumeText(oneOff.text, oneOff.meta);
      setOneOff(null);
    } : null,
  };
}

/** One line showing which resume is in use, or the upload box when there is none yet. */
export function ResumeInUse({ page, savedNote, oneOffNote, uploadNote, onChange }) {
  const [state, setState] = useState({ busy: false, error: "", dragging: false });
  const { resume, isOneOff, useSaved, makeMain } = page;

  const read = async (file) => {
    if (!file || state.busy) return;
    setState({ busy: true, error: "", dragging: false });
    try {
      const { extractResumeFile } = await import("../services/resume-extract.js");
      const { text, meta } = await extractResumeFile(file);
      page.use(text, { ...meta, fileName: file.name });
      setState({ busy: false, error: "", dragging: false });
      onChange?.();
    } catch (error) {
      setState({ busy: false, dragging: false, error: error?.message || "That file couldn't be read. Try a PDF, DOCX or TXT resume." });
    }
  };

  const input = (
    <input
      type="file"
      accept={ACCEPT}
      disabled={state.busy}
      onChange={(event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        void read(file);
      }}
    />
  );
  const words = resume ? resume.text.split(/\s+/).filter(Boolean).length : 0;

  return (
    <div className="riu">
      {resume ? (
        <div className="riu-bar">
          <FileCheck2 size={20} aria-hidden="true" />
          <div className="riu-copy">
            <strong>{resume.meta?.fileName || (isOneOff ? "The resume text you added" : "Your saved resume")}</strong>
            <small>{words.toLocaleString("en-IN")} words. {isOneOff ? oneOffNote : savedNote}</small>
          </div>
          <div className="riu-actions">
            {makeMain && <button type="button" className="riu-link" onClick={makeMain}>Make this my main resume</button>}
            {useSaved && <button type="button" className="riu-link" onClick={() => { useSaved(); onChange?.(); }}>Back to my saved resume</button>}
            <label className="riu-link riu-file">{state.busy ? "Reading…" : "Use a different file"}{input}</label>
          </div>
        </div>
      ) : (
        <label
          className={`riu-drop${state.dragging ? " is-dragging" : ""}`}
          onDragOver={(event) => { event.preventDefault(); setState((current) => ({ ...current, dragging: true })); }}
          onDragLeave={() => setState((current) => ({ ...current, dragging: false }))}
          onDrop={(event) => { event.preventDefault(); void read(event.dataTransfer.files?.[0]); }}
        >
          {state.busy ? <LoaderCircle size={22} className="riu-spin" aria-hidden="true" /> : <FileUp size={22} aria-hidden="true" />}
          <strong>{state.busy ? "Reading your resume…" : "Choose your resume, or drop it here"}</strong>
          <small>PDF, DOCX or TXT, up to 8 MB. {uploadNote}</small>
          {input}
        </label>
      )}
      {state.error && <p className="riu-error" role="alert">{state.error}</p>}
    </div>
  );
}
