import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { ResumeDocument } from "./ResumeDocument.jsx";

/**
 * Print / "Save as PDF" one resume. Renders the document into a dedicated
 * body-level node and hides everything else while printing, so the PDF has
 * no app chrome, no stray blank page and no editor controls.
 */
export function printResume(documentProps) {
  document.querySelector(".rs-print-root")?.remove();
  const host = document.createElement("div");
  host.className = "rs-print-root";
  document.body.append(host);
  const root = createRoot(host);
  flushSync(() => root.render(<ResumeDocument {...documentProps} />));

  const previousTitle = document.title;
  const name = documentProps.model?.name?.trim();
  if (name) document.title = `${name} Resume`;
  document.body.classList.add("rs-printing");
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    document.body.classList.remove("rs-printing");
    document.title = previousTitle;
    root.unmount();
    host.remove();
  };
  window.addEventListener("afterprint", cleanup, { once: true });
  try {
    window.print();
  } finally {
    if (!("onafterprint" in window)) window.setTimeout(cleanup, 1000);
  }
}
