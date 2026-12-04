import { useCallback, useEffect, useState } from "react";
import { ExternalLink, RefreshCw } from "lucide-react";
import { ApiError, Message } from "../../resume/components/ResumeShared.jsx";
import { friendlyApiError } from "../../resume/services/ai-client.js";
import { getJobSources, setJobSourceEnabled } from "../services/jobs-client.js";
import { relativeTime } from "../services/job-view.js";

const STATUS = {
  live: ["Connected", "ok"],
  error: ["Last sync failed", "error"],
  "not-configured": ["Not set up yet", "muted"],
  unavailable: ["No public API", "muted"],
};

export function SourcesView({ workspace }) {
  const [state, setState] = useState({ loading: true, error: null, sources: [] });
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    try {
      const result = await getJobSources();
      setState({ loading: false, error: null, sources: result.sources || [] });
    } catch (error) {
      setState((current) => ({ ...current, loading: false, error: friendlyApiError(error, "Sources could not be loaded.") }));
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const toggle = async (source) => {
    setBusyId(source.id);
    try {
      await setJobSourceEnabled(source.id, !source.enabled);
      setState((current) => ({ ...current, sources: current.sources.map((item) => (item.id === source.id ? { ...item, enabled: !source.enabled } : item)) }));
    } catch (error) {
      setState((current) => ({ ...current, error: friendlyApiError(error, "That change could not be saved.") }));
    } finally {
      setBusyId("");
    }
  };

  const syncNow = async () => {
    setSyncing(true);
    setSyncMessage("");
    const result = await workspace.runDiscovery({ refresh: true });
    setSyncing(false);
    if (result) {
      const ok = result.sources.filter((item) => item.status === "ok");
      setSyncMessage(`Synced ${ok.length} source${ok.length === 1 ? "" : "s"}: ${result.total} listing${result.total === 1 ? "" : "s"} found.`);
    }
    await load();
  };

  const live = state.sources.filter((source) => source.status !== "unavailable");
  const unavailable = state.sources.filter((source) => source.status === "unavailable");
  const labelFor = (id) => state.sources.find((source) => source.id === id)?.label || id;

  return (
    <>
      <section className="rs-card jd-search-head">
        <div>
          <h2>Job sources</h2>
          <p className="rs-muted">We only use official APIs and employers' public career pages. We never ask for your job-board passwords and never scrape sites that don't allow it.</p>
        </div>
        <div className="rs-actions">
          <button type="button" className="primary-button" onClick={() => void syncNow()} disabled={syncing || !workspace.profileState.profile}><RefreshCw size={15} aria-hidden="true" />{syncing ? "Syncing…" : "Sync now"}</button>
        </div>
        {!workspace.profileState.profile && !workspace.profileState.loading && <Message tone="info">Confirm your job profile to sync jobs.</Message>}
        {syncMessage && <Message tone="success">{syncMessage}</Message>}
        <ApiError error={workspace.discovery.error?.action === "profile" ? null : (syncing ? null : workspace.discovery.error)} />
        <ApiError error={state.error} />
      </section>

      {state.loading && <p className="rs-muted" role="status">Loading sources…</p>}

      {live.length > 0 && (
        <ul className="jd-sources" aria-label="Available sources">
          {live.map((source) => {
            const [statusText, tone] = STATUS[source.status] || [source.status, "muted"];
            const usable = source.status === "live" || source.status === "error";
            return (
              <li key={source.id} className="rs-card jd-source">
                <div className="jd-source-head">
                  <div>
                    <h3>{source.label}</h3>
                    <span className={`jd-pill jd-pill--${tone}`}>{statusText}</span>
                  </div>
                  {usable && (
                    <label className="rs-check jd-switch">
                      <input type="checkbox" checked={source.enabled} disabled={busyId === source.id} onChange={() => void toggle(source)} />
                      {source.enabled ? "Included in my search" : "Turned off"}
                    </label>
                  )}
                </div>
                <p>{source.description}</p>
                {usable && (
                  <p className="rs-muted">
                    Last successful sync: {relativeTime(source.lastSuccessAt)}{source.lastCount !== null && source.lastSuccessAt ? ` (${source.lastCount} listings)` : ""}
                  </p>
                )}
                {source.status === "error" && source.lastError && <Message tone="warning">Last error: {source.lastError}</Message>}
                {source.status === "not-configured" && <p className="rs-muted">An administrator needs to add this source's API key or board list on the server.</p>}
                {source.boards?.length > 0 && <p className="rs-muted">Employers: {source.boards.map((board) => board.company).join(", ")}</p>}
                {source.homepage && <a href={source.homepage} target="_blank" rel="noopener noreferrer">{source.attribution} <ExternalLink size={13} aria-hidden="true" /><span className="rs-sr">(opens in a new tab)</span></a>}
              </li>
            );
          })}
        </ul>
      )}

      {unavailable.length > 0 && (
        <section aria-labelledby="jd-unavailable-title">
          <h2 id="jd-unavailable-title" className="jd-subhead">Platforms without a public API</h2>
          <p className="rs-muted">These sites don't offer an authorised way for other apps to search their jobs, so they can't be connected. Search them yourself, and use the sources above to cover similar listings.</p>
          <ul className="jd-sources jd-sources--compact">
            {unavailable.map((source) => (
              <li key={source.id} className="rs-card jd-source">
                <div className="jd-source-head">
                  <h3>{source.label}</h3>
                  <span className="jd-pill jd-pill--muted">No public API</span>
                </div>
                <p className="rs-muted">{source.reason}</p>
                <p className="rs-muted">Alternatives: {source.alternatives.map(labelFor).join(", ")}</p>
                <a href={source.homepage} target="_blank" rel="noopener noreferrer">Search on {source.label} <ExternalLink size={13} aria-hidden="true" /><span className="rs-sr">(opens in a new tab)</span></a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
