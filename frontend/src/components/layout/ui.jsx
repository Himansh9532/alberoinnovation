import { useCallback, useEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { WorkspaceContext } from "./workspace-context.js";
import { preloadResumeIntelligence } from "../../features/resume/preload.js";
import {
  SIDEBAR_MAX_WIDTH,
  SIDEBAR_MIN_WIDTH,
  SIDEBAR_WIDTH_KEY,
  clampSidebarWidth,
} from "../../features/marketing/services/workspace-nav.js";

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

function readStoredWidth() {
  try {
    return clampSidebarWidth(window.localStorage.getItem(SIDEBAR_WIDTH_KEY));
  } catch {
    return clampSidebarWidth(null);
  }
}

export function AppShell({ sidebar, children }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(readStoredWidth);
  const [isResizing, setIsResizing] = useState(false);
  const resizeStart = useRef(null);
  const toggleRef = useRef(null);
  const sidebarRef = useRef(null);
  const location = useLocation();

  const closeDrawer = useCallback((returnFocus = true) => {
    setDrawerOpen(false);
    if (returnFocus) toggleRef.current?.focus();
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (isResizing) return;
    try {
      window.localStorage.setItem(SIDEBAR_WIDTH_KEY, String(sidebarWidth));
    } catch {
      // Storage can be unavailable (private mode); the width is simply not remembered.
    }
  }, [sidebarWidth, isResizing]);

  // Mobile drawer: focus the first link, trap Tab inside, close on Escape.
  useEffect(() => {
    if (!drawerOpen) return undefined;
    const panel = sidebarRef.current;
    panel?.querySelector(FOCUSABLE)?.focus();
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeDrawer();
        return;
      }
      if (event.key !== "Tab" || !panel) return;
      const focusable = [toggleRef.current, ...panel.querySelectorAll(FOCUSABLE)].filter(Boolean);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen, closeDrawer]);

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
        className={`app-shell${isResizing ? " is-resizing" : ""}${drawerOpen ? " drawer-open" : ""}`}
        style={{ "--sidebar-width": `${sidebarWidth}px` }}
      >
        <button
          ref={toggleRef}
          className="app-drawer-toggle"
          type="button"
          aria-label={drawerOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={drawerOpen}
          aria-controls="app-sidebar"
          onClick={() => (drawerOpen ? closeDrawer(false) : setDrawerOpen(true))}
        >
          {drawerOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        </button>
        {drawerOpen && <div className="ws-backdrop" aria-hidden="true" onClick={() => closeDrawer()} />}
        <aside id="app-sidebar" ref={sidebarRef} className={`app-sidebar${drawerOpen ? " is-open" : ""}`}>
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
 * Workspace navigation. `groups` = [{ label, items: [{ label, to, icon }] }].
 * Group names are labels (not headings) so each page's own <h1> stays its first heading.
 */
export function Sidebar({ groups, footer, onNavigate }) {
  return (
    <div className="ws-sidebar">
      <NavLink className="ws-brand" to="/dashboard" onClick={onNavigate}>
        <img src="/brand/albero-mark.svg" alt="" width={34} height={28} />
        <span>Albero Recruitment AI</span>
      </NavLink>
      <nav className="ws-nav" aria-label="Workspace navigation">
        {groups.map(({ label, items }) => {
          const labelId = `ws-group-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
          return (
            <div className="ws-group" key={label} role="group" aria-labelledby={labelId}>
              <p className="ws-group-label" id={labelId}>{label}</p>
              {items.map(({ label: itemLabel, to, icon: Icon }) => {
                const preload = to.startsWith("/resume/") ? preloadResumeIntelligence : undefined;
                return (
                  <NavLink
                    key={to}
                    to={to}
                    end={to === "/" || to === "/dashboard" || to === "/research"}
                    className={({ isActive }) => `ws-link${isActive ? " active" : ""}`}
                    onClick={onNavigate}
                    onPointerEnter={preload}
                    onFocus={preload}
                  >
                    {Icon && <Icon size={17} aria-hidden="true" />}
                    <span>{itemLabel}</span>
                  </NavLink>
                );
              })}
            </div>
          );
        })}
      </nav>
      {footer && <p className="ws-note">{footer}</p>}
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
