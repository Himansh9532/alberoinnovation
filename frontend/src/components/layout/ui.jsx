import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { FileCheck2, FileUp, X } from "lucide-react";
import { WorkspaceContext } from "./workspace-context.js";
import { preloadResumeIntelligence } from "../../features/resume/preload.js";
import {
  SIDEBAR_MAX_WIDTH,
  SIDEBAR_MIN_WIDTH,
  SIDEBAR_WIDTH_KEY,
  clampSidebarWidth,
  findNavContext,
} from "../../features/marketing/services/workspace-nav.js";

function readStoredWidth() {
  try {
    return clampSidebarWidth(window.localStorage.getItem(SIDEBAR_WIDTH_KEY));
  } catch {
    return clampSidebarWidth(null);
  }
}

export function AppShell({ sidebar, children }) {
  const [sidebarWidth, setSidebarWidth] = useState(readStoredWidth);
  const [isResizing, setIsResizing] = useState(false);
  const resizeStart = useRef(null);

  useEffect(() => {
    if (isResizing) return;
    try {
      window.localStorage.setItem(SIDEBAR_WIDTH_KEY, String(sidebarWidth));
    } catch {
      // Storage can be unavailable (private mode); the width is simply not remembered.
    }
  }, [sidebarWidth, isResizing]);

  useEffect(() => {
    if (!isResizing) return undefined;

    const handlePointerMove = (event) => {
      if (event.pointerId !== resizeStart.current?.pointerId) return;
      setSidebarWidth(clampSidebarWidth(resizeStart.current.width + event.clientX - resizeStart.current.x));
    };
    const stopResizing = (event) => {
      if (event.pointerId !== resizeStart.current?.pointerId) return;
      resizeStart.current = null;
      setIsResizing(false);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopResizing);
    window.addEventListener("pointercancel", stopResizing);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopResizing);
      window.removeEventListener("pointercancel", stopResizing);
    };
  }, [isResizing]);

  const startResizing = (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    resizeStart.current = { x: event.clientX, width: sidebarWidth, pointerId: event.pointerId };
    setIsResizing(true);
  };

  const handleResizeKeyDown = (event) => {
    const adjustment = event.shiftKey ? 32 : 12;
    const next = {
      ArrowLeft: sidebarWidth - adjustment,
      ArrowRight: sidebarWidth + adjustment,
      Home: SIDEBAR_MIN_WIDTH,
      End: SIDEBAR_MAX_WIDTH,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setSidebarWidth(clampSidebarWidth(next));
  };

  return (
    <WorkspaceContext.Provider value>
      <div
        className={`app-shell${isResizing ? " is-resizing" : ""}`}
        style={{ "--sidebar-width": `${sidebarWidth}px` }}
      >
        <aside id="app-sidebar" className="app-sidebar">
          {sidebar}
          <div
            className="ws-resize"
            role="separator"
            aria-label="Resize navigation sidebar"
            aria-orientation="vertical"
            aria-valuemin={SIDEBAR_MIN_WIDTH}
            aria-valuemax={SIDEBAR_MAX_WIDTH}
            aria-valuenow={sidebarWidth}
            tabIndex={0}
            onPointerDown={startResizing}
            onKeyDown={handleResizeKeyDown}
          />
        </aside>
        <div className="ws-main">{children}</div>
      </div>
    </WorkspaceContext.Provider>
  );
}

/**
 * Workspace sections, and the one saved resume every tool uses. Becomes a bottom bar on phones.
 * `sections` = [{ label, icon, items: [{ label, to }] }]; a section opens its first page.
 */
export function Sidebar({ sections, resume }) {
  const { pathname } = useLocation();
  const [active] = findNavContext(sections, pathname, { "/": ["Home", "Dashboard"] });
  return (
    <div className="ws-sidebar">
      <Link className="ws-brand" to="/dashboard">
        <img src="/brand/albero-mark.svg" alt="" width={34} height={28} />
        <span>Albero Recruitment AI</span>
      </Link>
      <nav className="ws-nav" aria-label="Workspace sections">
        {sections.map(({ label, items, icon: Icon }) => {
          const preload = items[0].to.startsWith("/resume/") ? preloadResumeIntelligence : undefined;
          return (
            <Link
              key={label}
              to={items[0].to}
              className={`ws-link${label === active ? " active" : ""}`}
              aria-current={label === active ? "true" : undefined}
              onPointerEnter={preload}
              onFocus={preload}
            >
              <Icon size={19} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
      <Link className={`ws-resume${resume?.text ? " is-saved" : ""}`} to="/resume/dashboard" onPointerEnter={preloadResumeIntelligence}>
        {resume?.text ? <FileCheck2 size={18} aria-hidden="true" /> : <FileUp size={18} aria-hidden="true" />}
        <span>
          <strong>{resume?.text ? resume.meta.fileName || "Your resume" : "Add your resume"}</strong>
          <small>{resume?.text ? "In use across every tool" : "Upload once, use it everywhere"}</small>
        </span>
      </Link>
    </div>
  );
}

export function Card({ as: Element = "section", className = "", children, ...props }) {
  return <Element className={`ds-card${className ? ` ${className}` : ""}`} {...props}>{children}</Element>;
}

export function StatCard({ label, value, note, icon: Icon }) {
  return (
    <Card className="ds-stat-card">
      {Icon && <span className="ds-stat-icon"><Icon size={18} aria-hidden="true" /></span>}
      <span className="ds-stat-label">{label}</span>
      <strong>{value}</strong>
      {note && <span className="ds-stat-note">{note}</span>}
    </Card>
  );
}

export function Button({ variant = "primary", className = "", children, ...props }) {
  return <button className={`ds-button ${variant}${className ? ` ${className}` : ""}`} {...props}>{children}</button>;
}

export function Input({ label, id, ...props }) {
  return <label className="ds-field" htmlFor={id}><span>{label}</span><input id={id} {...props} /></label>;
}

export function Select({ label, id, children, ...props }) {
  return <label className="ds-field" htmlFor={id}><span>{label}</span><select id={id} {...props}>{children}</select></label>;
}

export function Textarea({ label, id, ...props }) {
  return <label className="ds-field" htmlFor={id}><span>{label}</span><textarea id={id} {...props} /></label>;
}

export function Pill({ children, className = "" }) {
  return <span className={`ds-pill${className ? ` ${className}` : ""}`}>{children}</span>;
}

export function Tag({ children = "AI" }) {
  return <span className="ds-tag">{children}</span>;
}

export function ProgressBar({ value, max = 100, label }) {
  const boundedValue = Math.max(0, Math.min(value, max));
  return (
    <div className="ds-progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={boundedValue}>
      <span style={{ width: `${max ? boundedValue / max * 100 : 0}%` }} />
    </div>
  );
}

export function ScoreRing({ value, label = "Score" }) {
  const boundedValue = Math.max(0, Math.min(value, 100));
  const circumference = 2 * Math.PI * 46;
  return (
    <div className="ds-score-ring" role="img" aria-label={`${label}: ${boundedValue} out of 100`}>
      <svg viewBox="0 0 110 110" aria-hidden="true">
        <circle cx="55" cy="55" r="46" />
        <circle cx="55" cy="55" r="46" style={{ strokeDasharray: `${circumference * boundedValue / 100} ${circumference}` }} />
      </svg>
      <span><strong>{boundedValue}</strong><small>/ 100</small></span>
    </div>
  );
}

export function Tabs({ items, value, onChange, label = "Sections" }) {
  return (
    <div className="ds-tabs" role="tablist" aria-label={label}>
      {items.map((item) => {
        const selected = item.value === value;
        return <button key={item.value} type="button" role="tab" aria-selected={selected} className={selected ? "active" : ""} onClick={() => onChange(item.value)}>{item.label}</button>;
      })}
    </div>
  );
}

export function Modal({ open, title, onClose, children }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="ds-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="ds-modal" role="dialog" aria-modal="true" aria-labelledby="ds-modal-title">
        <div className="ds-modal-heading"><h2 id="ds-modal-title">{title}</h2><Button variant="secondary" aria-label="Close dialog" onClick={onClose}><X size={18} /></Button></div>
        {children}
      </section>
    </div>
  );
}

export function Toast({ children, role = "status" }) {
  return <div className="ds-toast" role={role}>{children}</div>;
}

export function EmptyState({ title, description, action }) {
  return <div className="ds-empty-state"><strong>{title}</strong><p>{description}</p>{action}</div>;
}

export function Skeleton({ lines = 3 }) {
  return <div className="ds-skeleton" aria-label="Loading" aria-busy="true">{Array.from({ length: lines }, (_, index) => <span key={index} />)}</div>;
}

export function Table({ columns, rows, getRowKey = (_, index) => index }) {
  return (
    <div className="ds-table-wrap">
      <table className="ds-table">
        <thead><tr>{columns.map((column) => <th key={column.key}>{column.label}</th>)}</tr></thead>
        <tbody>{rows.map((row, index) => <tr key={getRowKey(row, index)}>{columns.map((column) => <td key={column.key}>{column.render ? column.render(row) : row[column.key]}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
