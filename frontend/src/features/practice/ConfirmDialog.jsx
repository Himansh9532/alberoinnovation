import { useEffect, useId, useRef } from "react";
import "./practice.css";

/**
 * Small modal confirmation built on <dialog> (native focus trapping; Escape closes it).
 * `actions` = [{ label, onClick, tone: "primary" | "secondary" | "danger" }]. The first action gets focus.
 */
export default function ConfirmDialog({ open, title, children, actions, onClose }) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="practice-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {open && (
        <div className="practice-dialog-body">
          <h2 id={titleId}>{title}</h2>
          <div className="practice-dialog-copy">{children}</div>
          <div className="practice-dialog-actions">
            {actions.map((action, index) => (
              <button
                key={action.label}
                type="button"
                // eslint-disable-next-line jsx-a11y/no-autofocus
                autoFocus={index === 0}
                className={`practice-button practice-button-${action.tone || "secondary"}`}
                onClick={action.onClick}
              >
                {action.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </dialog>
  );
}
