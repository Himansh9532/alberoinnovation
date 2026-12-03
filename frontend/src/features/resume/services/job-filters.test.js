import assert from "node:assert/strict";
import test from "node:test";
import { formatPostedDate, formatSalary, isFresherFriendly, matchesCity, parseJobDate, skillsInCommon } from "./job-filters.js";

test("unix-second dates are not shown as 1970", () => {
  assert.equal(parseJobDate(1764547200).getUTCFullYear(), 2025);
  assert.equal(parseJobDate("1764547200").getUTCFullYear(), 2025);
  assert.equal(parseJobDate(0), null);
  assert.equal(parseJobDate("garbage"), null);
  assert.equal(formatPostedDate("2026-11-29T00:00:00Z", new Date("2026-12-02T00:00:00Z")), "Posted 3 days ago");
  assert.equal(formatPostedDate(""), "");
});

test("city filter understands Indian city aliases and remote", () => {
  assert.equal(matchesCity({ location: "Bangalore, Karnataka" }, "Bengaluru"), true);
  assert.equal(matchesCity({ location: "Gurgaon, Haryana" }, "Gurugram"), true);
  assert.equal(matchesCity({ location: "Pune" }, "Mumbai"), false);
  assert.equal(matchesCity({ location: "India", remote: true }, "Remote"), true);
  assert.equal(matchesCity({ location: "Pune" }, ""), true);
});

test("fresher filter drops senior titles and listings asking for several years", () => {
  assert.equal(isFresherFriendly({ title: "Senior Data Analyst", description: "" }), false);
  assert.equal(isFresherFriendly({ title: "Data Analyst", description: "Minimum 4 years of experience in SQL." }), false);
  assert.equal(isFresherFriendly({ title: "Graduate Trainee - Data", description: "Freshers welcome. 0-1 years of experience." }), true);
  assert.equal(isFresherFriendly({ title: "Python Developer", description: "Build APIs with Django." }), true);
});

test("salary shows rupees per annum and labels board estimates", () => {
  assert.equal(formatSalary({ salaryMin: 300000, salaryMax: 450000 }), "₹3–4.5 LPA");
  assert.equal(formatSalary({ salaryMin: 600000, salaryPredicted: true }), "₹6 LPA (estimated by the job board)");
  assert.equal(formatSalary({}), "");
});

test("skills in common use the shared ATS taxonomy", () => {
  const common = skillsInCommon({ title: "React Developer", description: "Must know React, Node.js and TypeScript." }, ["React", "Python"]);
  assert.deepEqual(common, ["React"]);
});
