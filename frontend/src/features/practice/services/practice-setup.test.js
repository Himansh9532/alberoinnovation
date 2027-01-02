import test from "node:test";
import assert from "node:assert/strict";
import { loadPracticeSetup, resolveStudyPath, savePracticeSetup } from "./practice-setup.js";

const paths = {
  Civil: { courses: ["Diploma", "B.Tech"], domains: ["Structures", "Transport"] },
  Law: { courses: ["LL.B."], domains: ["Compliance"] },
};
function memory() {
  const data = new Map();
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
}

test("a link wins over the last choice, which wins over the resume", () => {
  const last = { branch: "Civil", course: "B.Tech", domain: "Transport" };
  const suggestion = { branch: "Law", course: "LL.B.", domain: "Compliance" };
  assert.equal(resolveStudyPath({ link: suggestion, last, paths }).source, "link");
  assert.deepEqual(resolveStudyPath({ last, suggestion, paths }), { ...last, source: "last" });
  assert.deepEqual(resolveStudyPath({ suggestion, paths }), { ...suggestion, source: "resume" });
  assert.deepEqual(resolveStudyPath({ paths }), { branch: "", course: "", domain: "", source: "" });
});

test("a link keeps the course already chosen for that branch", () => {
  const link = { branch: "Civil", course: "Diploma", domain: "Transport" };
  assert.equal(resolveStudyPath({ link, last: { branch: "Civil", course: "B.Tech" }, paths }).course, "B.Tech");
});

test("unknown values fall back instead of showing an empty choice", () => {
  assert.equal(resolveStudyPath({ last: { branch: "Gone" }, paths }).branch, "");
  assert.equal(resolveStudyPath({ last: { branch: "Civil", domain: "Gone", course: "Gone" }, paths }).domain, "Structures");
});

test("choices are merged per account", () => {
  const storage = memory();
  savePracticeSetup(storage, "a@x.in", { branch: "Civil", course: "B.Tech", domain: "Transport" });
  savePracticeSetup(storage, "a@x.in", { duration: 15, branch: "Civil" });
  assert.deepEqual(loadPracticeSetup(storage, "a@x.in"), { branch: "Civil", course: "B.Tech", domain: "Transport", duration: 15 });
  savePracticeSetup(storage, "a@x.in", { branch: "Law", domain: "Compliance" });
  assert.equal(loadPracticeSetup(storage, "a@x.in").course, undefined);
  assert.deepEqual(loadPracticeSetup(storage, "b@x.in"), {});
});
