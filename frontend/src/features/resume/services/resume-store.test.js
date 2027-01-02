import assert from "node:assert/strict";
import test from "node:test";
import { normalizeExtractionMeta, parseSavedResumes, profileForSavedVersion, readResume, readStoredJson, saveResumeVersion, storageKeys, writeResume, writeStored } from "./resume-store.js";

function memoryStorage({ failWrites = false } = {}) {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => {
      if (failWrites) throw new Error("QuotaExceededError");
      data.set(key, String(value));
    },
    removeItem: (key) => data.delete(key),
  };
}

test("storage keys keep the original skillai-* names", () => {
  assert.equal(storageKeys("a b").resumeText, "skillai-resume-text:a%20b");
  assert.equal(storageKeys(1).profile, "skillai-resume-profile:1");
});

test("writes never throw when the browser refuses storage", () => {
  assert.equal(writeStored(memoryStorage({ failWrites: true }), "k", { a: 1 }), false);
  const storage = memoryStorage();
  assert.equal(writeStored(storage, "k", { a: 1 }), true);
  assert.deepEqual(readStoredJson(storage, "k", null), { a: 1 });
  storage.setItem("bad", "{oops");
  assert.deepEqual(readStoredJson(storage, "bad", {}), {});
});

test("saved versions never carry the photo data URL", () => {
  assert.deepEqual(profileForSavedVersion({ name: "A", photoDataUrl: "data:image/jpeg;base64,xx", resumeText: "t" }), { name: "A" });
  const [saved] = parseSavedResumes([{ id: "1", name: "Data", createdAt: 1, resumeText: "x", profile: { name: "A", photoDataUrl: "data:x" }, sections: ["Summary", "custom:Hobbies"], sectionLabelOverrides: { skills: "Tech Skills" } }, { bad: true }]);
  assert.equal(saved.profile.photoDataUrl, undefined);
  assert.deepEqual(saved.profile.builderSections, ["summary", "custom:Hobbies"]);
  assert.equal(saved.profile.sectionLabels.skills, "Tech Skills");
});

test("old extraction metadata is converted for the ATS engine", () => {
  assert.deepEqual(normalizeExtractionMeta({ pageCount: 2, requiresOcr: false }), { kind: "pdf", pages: 2, multiColumn: false, hasTables: false, hasImages: false, requiresOcr: false, warning: "" });
  assert.equal(normalizeExtractionMeta(null).kind, "text");
});

test("a tailored version is added or replaced without touching the current resume", () => {
  const data = new Map();
  const storage = { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: (key) => data.delete(key) };
  const keys = storageKeys("u1");
  writeResume(storage, keys, "Main resume", { kind: "pdf", fileName: "asha.pdf" });
  saveResumeVersion(storage, keys, { id: "1", name: "Data Analyst, Acme", resumeText: "First draft", profile: { name: "Asha" } });
  saveResumeVersion(storage, keys, { id: "2", name: "Data Analyst, Acme", resumeText: "Second draft", profile: { name: "Asha" } });
  const versions = parseSavedResumes(JSON.parse(data.get(keys.savedResumes)));
  assert.deepEqual(versions.map((item) => item.resumeText), ["Second draft"]);
  assert.equal(readResume(storage, keys).text, "Main resume");
  assert.equal(readResume(storage, keys).meta.fileName, "asha.pdf");
});
