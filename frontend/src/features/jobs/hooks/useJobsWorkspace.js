import { useCallback, useEffect, useMemo, useState } from "react";
import { friendlyApiError } from "../../resume/services/ai-client.js";
import { discoverJobs, getJobProfile, getSavedJobs, removeSavedJob, saveJobProfile, trackJob } from "../services/jobs-client.js";

const PROFILE_REQUIRED = "PROFILE_REQUIRED";

/**
 * Shared state for the Jobs workspace: confirmed profile + extracted draft,
 * discovery results and saved/applied jobs. Results survive tab switches.
 */
export function useJobsWorkspace(enabled) {
  const [profileState, setProfileState] = useState({ loading: enabled, error: null, profile: null, extracted: null, confirmedAt: null });
  const [discovery, setDiscovery] = useState({ loading: false, error: null, jobs: [], sources: [], total: 0, fetchedAt: null, cached: false, ran: false });
  const [saved, setSaved] = useState({ loading: enabled, error: null, items: [] });
  const [notice, setNotice] = useState("");

  const loadProfile = useCallback(async () => {
    setProfileState((current) => ({ ...current, loading: true, error: null }));
    try {
      const result = await getJobProfile();
      setProfileState({ loading: false, error: null, profile: result.profile, extracted: result.extracted, confirmedAt: result.confirmedAt });
    } catch (error) {
      setProfileState((current) => ({ ...current, loading: false, error: friendlyApiError(error, "Your job profile could not be loaded.") }));
    }
  }, []);

  const loadSaved = useCallback(async () => {
    setSaved((current) => ({ ...current, loading: true, error: null }));
    try {
      const result = await getSavedJobs();
      setSaved({ loading: false, error: null, items: result.items || [] });
    } catch (error) {
      setSaved((current) => ({ ...current, loading: false, error: friendlyApiError(error, "Your saved jobs could not be loaded.") }));
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void loadProfile();
    void loadSaved();
  }, [enabled, loadProfile, loadSaved]);

  const runDiscovery = useCallback(async ({ refresh = false } = {}) => {
    setDiscovery((current) => ({ ...current, loading: true, error: null }));
    try {
      const result = await discoverJobs({ refresh });
      setDiscovery({ loading: false, error: null, jobs: result.jobs || [], sources: result.sources || [], total: result.total || 0, fetchedAt: result.fetchedAt, cached: Boolean(result.cached), ran: true });
      return result;
    } catch (error) {
      const friendly = error.code === PROFILE_REQUIRED
        ? { message: "Confirm your job profile first — it tells us which roles, skills and locations to search for.", action: "profile" }
        : friendlyApiError(error, "Jobs could not be loaded right now. Please try again.");
      setDiscovery((current) => ({ ...current, loading: false, error: friendly, ran: true }));
      return null;
    }
  }, []);

  const confirmProfile = useCallback(async (profile) => {
    const result = await saveJobProfile(profile);
    setProfileState((current) => ({ ...current, profile: result.profile, confirmedAt: Date.now() }));
    setDiscovery((current) => ({ ...current, ran: false, jobs: [] }));
    setNotice("Job profile saved. Your matches will use these details.");
    return result.profile;
  }, []);

  const setExtracted = useCallback((extracted) => setProfileState((current) => ({ ...current, extracted })), []);

  const savedByJobId = useMemo(() => new Map(saved.items.map((item) => [item.job?.id, item])), [saved.items]);

  const track = useCallback(async (job, status, extra = {}) => {
    const result = await trackJob({ job, status, ...extra });
    setSaved((current) => {
      const others = current.items.filter((item) => item.id !== result.item.id);
      return { ...current, items: [result.item, ...others] };
    });
    return result.item;
  }, []);

  const untrack = useCallback(async (savedId) => {
    await removeSavedJob(savedId);
    setSaved((current) => ({ ...current, items: current.items.filter((item) => item.id !== savedId) }));
  }, []);

  return {
    profileState,
    discovery,
    saved,
    savedByJobId,
    notice,
    setNotice,
    loadProfile,
    loadSaved,
    runDiscovery,
    confirmProfile,
    setExtracted,
    track,
    untrack,
  };
}
