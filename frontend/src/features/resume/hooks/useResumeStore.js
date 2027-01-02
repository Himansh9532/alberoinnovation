import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { canUseAccountFeatures, friendlyApiError, requestCloudResume } from "../services/ai-client.js";
import {
  normalizeExtractionMeta,
  profileForSavedVersion,
  readStoredJson,
  readStoredText,
  RESUME_CHANGED_EVENT,
  readResume,
  storageKeys,
  writeResume,
  writeStored,
} from "../services/resume-store.js";

const PROFILE_WRITE_DELAY = 400;
const STORAGE_FULL_MESSAGE = "This browser refused to save your latest changes (storage may be full or blocked). Export a copy before closing the tab.";

function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** The user's one saved resume, read-only and always current. For pages that only need to use it. */
export function useSavedResume(user) {
  const keys = useMemo(() => storageKeys(user?.id), [user?.id]);
  const [resume, setResume] = useState(() => readResume(browserStorage(), keys));
  useEffect(() => {
    const refresh = () => setResume(readResume(browserStorage(), keys));
    refresh();
    window.addEventListener(RESUME_CHANGED_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(RESUME_CHANGED_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [keys]);
  return resume;
}

/** On a new device, brings the account's resume into this browser once so no page asks for it again. */
export function useAccountResume(user) {
  const enabled = canUseAccountFeatures(user);
  useEffect(() => {
    const keys = storageKeys(user?.id);
    const storage = browserStorage();
    if (!enabled || readStoredText(storage, keys.resumeText)) return;
    requestCloudResume("GET").then(({ resumeText }) => {
      if (!resumeText || readStoredText(storage, keys.resumeText)) return;
      writeStored(storage, keys.cloudConsent, "accepted");
      writeResume(storage, keys, resumeText, { kind: "text" });
    }).catch(() => {
      // Pages that need the resume retry and show their own message.
    });
  }, [enabled, user?.id]);
}

/**
 * Resume workspace state: current resume text + extraction facts, builder
 * profile, tailor settings and account sync. Firebase accounts sync the resume
 * text to their account; demo/local accounts keep everything in this browser.
 * Photos always stay in this browser.
 */
export function useResumeStore(user) {
  const keys = useMemo(() => storageKeys(user?.id), [user?.id]);
  const storage = browserStorage();
  const cloudEnabled = canUseAccountFeatures(user);
  const [resumeText, setResumeText] = useState(() => readStoredText(storage, keys.resumeText));
  const [extraction, setExtraction] = useState(() => normalizeExtractionMeta(readStoredJson(storage, keys.extraction, {})));
  const [profile, setProfile] = useState(() => {
    const stored = readStoredJson(storage, keys.profile, {});
    return stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  });
  const [target, setTarget] = useState(() => {
    const stored = readStoredJson(storage, keys.target, {});
    return { targetRole: typeof stored.targetRole === "string" ? stored.targetRole : "", company: typeof stored.company === "string" ? stored.company : "", level: typeof stored.level === "string" ? stored.level : "fresher" };
  });
  const [notice, setNotice] = useState("");
  const [syncError, setSyncError] = useState("");
  const [needsCloudConsent, setNeedsCloudConsent] = useState(false);
  const profileRef = useRef(profile);
  const writeTimer = useRef(null);

  const reportWrite = useCallback((ok) => {
    if (!ok) setSyncError(STORAGE_FULL_MESSAGE);
    return ok;
  }, []);

  const flushProfile = useCallback(() => {
    if (writeTimer.current) {
      window.clearTimeout(writeTimer.current);
      writeTimer.current = null;
    }
    reportWrite(writeStored(storage, keys.profile, profileRef.current));
  }, [keys.profile, reportWrite, storage]);

  useEffect(() => {
    window.addEventListener("pagehide", flushProfile);
    return () => {
      window.removeEventListener("pagehide", flushProfile);
      if (writeTimer.current) flushProfile();
    };
  }, [flushProfile]);

  const applyProfile = useCallback((next, { immediate = false } = {}) => {
    profileRef.current = next;
    setProfile(next);
    if (writeTimer.current) window.clearTimeout(writeTimer.current);
    if (immediate) flushProfile();
    else writeTimer.current = window.setTimeout(flushProfile, PROFILE_WRITE_DELAY);
  }, [flushProfile]);

  const patchProfile = useCallback((patch, options) => {
    applyProfile({ ...profileRef.current, ...patch }, options);
  }, [applyProfile]);

  const updateProfile = useCallback((field, value) => patchProfile({ [field]: value }), [patchProfile]);

  const updateTarget = useCallback((patch) => {
    setTarget((current) => {
      const next = { ...current, ...patch };
      reportWrite(writeStored(storage, keys.target, next));
      return next;
    });
  }, [keys.target, reportWrite, storage]);

  const syncToAccount = useCallback(async (text, successMessage) => {
    try {
      await requestCloudResume(text ? "PUT" : "DELETE", text || undefined);
      setSyncError("");
      if (successMessage) setNotice(successMessage);
    } catch (error) {
      setSyncError(`Saved in this browser, but not to your account: ${friendlyApiError(error, "account sync failed.").message}`);
    }
  }, []);

  /** Make `text` the current resume. Callers must validate it first. */
  const saveResumeText = useCallback((text, meta = {}, message = "") => {
    const nextMeta = normalizeExtractionMeta(meta);
    setResumeText(text);
    setExtraction(nextMeta);
    reportWrite(writeResume(storage, keys, text, nextMeta));
    setNeedsCloudConsent(false);
    if (cloudEnabled) {
      writeStored(storage, keys.cloudConsent, "accepted");
      setNotice(message || "Resume saved.");
      void syncToAccount(text, `${message || "Resume saved."} Synced to your account.`);
    } else {
      setNotice(message || "Resume saved in this browser.");
    }
  }, [cloudEnabled, keys, reportWrite, storage, syncToAccount]);

  /** Remember `text` in this browser only. Used where we promise that checking does not upload anything. */
  const keepResumeOnDevice = useCallback((text, meta = {}) => {
    const nextMeta = normalizeExtractionMeta(meta);
    setResumeText(text);
    setExtraction(nextMeta);
    reportWrite(writeResume(storage, keys, text, nextMeta));
    writeStored(storage, keys.cloudConsent, "");
  }, [keys, reportWrite, storage]);

  const clearResume = useCallback(({ includeBuilder = false } = {}) => {
    setResumeText("");
    setExtraction(normalizeExtractionMeta({}));
    writeResume(storage, keys, "");
    if (includeBuilder) {
      const keep = Object.fromEntries(["template", "templateColor", "photoDataUrl"].filter((key) => profileRef.current[key]).map((key) => [key, profileRef.current[key]]));
      applyProfile(keep, { immediate: true });
    }
    setNeedsCloudConsent(false);
    if (cloudEnabled) void syncToAccount("", includeBuilder ? "All resume details cleared, including the copy in your account." : "Resume removed from this browser and your account.");
    else setNotice(includeBuilder ? "All resume details cleared from this browser." : "Resume removed from this browser.");
  }, [applyProfile, cloudEnabled, keys, storage, syncToAccount]);

  /** Recovery used by the error boundary: wipes the current resume and builder details in this browser. */
  const resetWorkspace = useCallback(() => {
    writeResume(storage, keys, "");
    writeStored(storage, keys.profile, "");
    profileRef.current = {};
    setProfile({});
    setResumeText("");
    setExtraction(normalizeExtractionMeta({}));
  }, [keys, storage]);

  const restoreSavedVersion = useCallback((saved) => {
    const nextProfile = { ...profileForSavedVersion(saved.profile), photoDataUrl: profileRef.current.photoDataUrl || "" };
    applyProfile(nextProfile, { immediate: true });
    saveResumeText(saved.resumeText, { kind: "text" }, `Loaded “${saved.name}”.`);
  }, [applyProfile, saveResumeText]);

  const acceptCloudSync = useCallback(async () => {
    writeStored(storage, keys.cloudConsent, "accepted");
    setNeedsCloudConsent(false);
    await syncToAccount(resumeText, "Your resume is now synced to your account.");
  }, [keys.cloudConsent, resumeText, storage, syncToAccount]);

  const keepLocal = useCallback(() => {
    writeStored(storage, keys.cloudConsent, "declined");
    setNeedsCloudConsent(false);
    setNotice("Your resume will stay only in this browser.");
  }, [keys.cloudConsent, storage]);

  // Account sync on open: load the account copy, or offer to upload a local-only resume.
  useEffect(() => {
    if (!cloudEnabled) return undefined;
    let active = true;
    const localAtStart = readStoredText(storage, keys.resumeText);
    (async () => {
      try {
        const saved = await requestCloudResume("GET");
        if (!active || readStoredText(storage, keys.resumeText) !== localAtStart) return;
        const consent = readStoredText(storage, keys.cloudConsent);
        if (localAtStart && saved.resumeText !== localAtStart && consent !== "accepted") {
          // Added on this device only: ask before it replaces, or is replaced by, the account copy.
          if (!consent) setNeedsCloudConsent(true);
        } else if (saved.resumeText && saved.resumeText !== localAtStart) {
          setResumeText(saved.resumeText);
          setExtraction(normalizeExtractionMeta({ kind: "text" }));
          writeResume(storage, keys, saved.resumeText, { kind: "text" });
          writeStored(storage, keys.cloudConsent, "accepted");
          setNotice("Loaded the resume saved to your account.");
        } else if (!saved.resumeText && localAtStart) {
          await syncToAccount(localAtStart, "");
        }
      } catch (error) {
        if (active) setSyncError(`Couldn't load your account copy: ${friendlyApiError(error, "please try again later.").message}`);
      }
    })();
    return () => { active = false; };
  }, [cloudEnabled, keys, storage, syncToAccount]);

  return {
    keys,
    cloudEnabled,
    resumeText,
    extraction,
    profile,
    target,
    notice,
    syncError,
    needsCloudConsent,
    setNotice,
    setSyncError,
    saveResumeText,
    keepResumeOnDevice,
    clearResume,
    resetWorkspace,
    restoreSavedVersion,
    updateProfile,
    patchProfile,
    updateTarget,
    acceptCloudSync,
    keepLocal,
  };
}
