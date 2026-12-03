import test from "node:test";
import assert from "node:assert/strict";
import { buildPaymentReceiptEmail, checkPlanAllowance, describeQuotaExhausted } from "./billing-api.js";

test("quota messages are written for people, not field names", () => {
  assert.equal(
    describeQuotaExhausted("interviews", { plan: "plus", limit: 5 }),
    "You've used all 5 AI mock interviews included in your plan this month. Credits reset on the 1st of every month, or upgrade for more.",
  );
  assert.match(describeQuotaExhausted("research", { plan: "free", limit: 0 }), /not included in the Free plan/);
  assert.doesNotMatch(describeQuotaExhausted("assessments", { plan: "pro", limit: 12 }), /UTC|Evaluations|assessmentsUsed/);
});

test("plan allowance: one credit per interview/assessment, free plan shares one start", () => {
  const fresh = { plan: "free", freeUsed: false, interviewsUsed: 0, assessmentsUsed: 0, researchUsed: 0 };
  assert.deepEqual(checkPlanAllowance(fresh, "interviews"), { usageField: "interviewsUsed", nextUsed: 1, freeUsed: true });
  assert.throws(() => checkPlanAllowance({ ...fresh, freeUsed: true }, "assessments"), (error) => error.code === "QUOTA_EXHAUSTED" && /free practice session/.test(error.message));
  assert.throws(() => checkPlanAllowance({ ...fresh, plan: "plus", interviewsUsed: 5 }, "interviews"), (error) => error.statusCode === 402 && /all 5 AI mock interviews/.test(error.message));
  assert.throws(() => checkPlanAllowance(fresh, "interviewEvaluations"), (error) => error.code === "INVALID_FEATURE");
});

test("payment receipt includes payment details and both recipients", () => {
  const email = buildPaymentReceiptEmail({
    customerEmail: "customer@example.com",
    adminEmail: "business@example.com",
    fromEmail: "receipts@example.com",
    order: { id: "order_123", plan: "pro", months: 3, amount: 159900, currency: "INR" },
    paymentId: "pay_123",
    paidAt: new Date("2025-01-15T10:00:00.000Z"),
    expiresAt: new Date("2025-04-15T10:00:00.000Z"),
  });

  assert.equal(email.FromEmailAddress, "receipts@example.com");
  assert.deepEqual(email.Destination, {
    ToAddresses: ["customer@example.com"],
    BccAddresses: ["business@example.com"],
  });
  const body = email.Content.Simple.Body.Text.Data;
  assert.match(body, /Pro · 3 months/);
  assert.match(body, /₹1,599\.00/);
  assert.match(body, /pay_123/);
  assert.match(body, /order_123/);
  assert.match(body, /15 January 2025/);
  assert.match(body, /15 April 2025/);
});

test("payment receipt rejects missing recipients and plan dates", () => {
  assert.throws(() => buildPaymentReceiptEmail({
    customerEmail: "",
    adminEmail: "business@example.com",
    fromEmail: "receipts@example.com",
    order: { id: "order_123", plan: "plus", months: 1, amount: 29900, currency: "INR" },
    paymentId: "pay_123",
    paidAt: new Date(),
    expiresAt: new Date(),
  }), /valid customer, admin, and SES sender email/);
});
