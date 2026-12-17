import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { formatApaCitation, formatIeeeCitation } from "../services/citations.js";
import { copyText } from "../research-utils.js";

/** APA 7 and IEEE references for one paper, each with a copy button. */
export default function CitePanel({ paper }) {
  const [copied, setCopied] = useState("");
  const styles = [
    { id: "APA", text: formatApaCitation(paper) },
    { id: "IEEE", text: formatIeeeCitation(paper) },
  ];

  const handleCopy = async (style) => {
    const ok = await copyText(style.text);
    setCopied(ok ? style.id : `${style.id}-failed`);
  };

  return (
    <div className="rp-cite">
      {styles.map((style) => (
        <div className="rp-cite-row" key={style.id}>
          <span className="rp-cite-label">{style.id}</span>
          <p>{style.text}</p>
          <button type="button" className="rp-icon-button" onClick={() => handleCopy(style)} aria-label={`Copy ${style.id} citation`}>
            {copied === style.id ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
            {copied === style.id ? "Copied" : "Copy"}
          </button>
        </div>
      ))}
      {copied.endsWith("-failed") && <p className="rp-muted" role="status">Your browser blocked copying. Select the citation text and copy it manually.</p>}
      <p className="rp-muted">Check author names and capitalisation against the source before submitting.</p>
    </div>
  );
}
