import { createHmac, timingSafeEqual } from "node:crypto";
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { getFirebaseAdmin } from "../../firebase-admin.js";
import { handleCors } from "../../middleware/cors.js";
import { addCalendarMonths, getPlanPricePaise } from "../../../../shared/plan-pricing.js";

// One interview or assessment credit covers question generation, the AI evaluation and any
// evaluation retries for that same session (see backend/src/modules/interview/interview-api.js).
const PLAN_LIMITS = {
  free: {
    interviews: 1,
    assessments: 1,
    research: 0,
    maxAssessmentQuestions: 20,
  },
  plus: {
    interviews: 5,
    assessments: 5,
    research: 10,
    maxAssessmentQuestions: 20,
  },
  pro: {
    interviews: 12,
    assessments: 12,
    research: 30,
    maxAssessmentQuestions: 20,
  },
};

const USAGE_FIELDS = {
  interviews: "interviewsUsed",
  assessments: "assessmentsUsed",
  research: "researchUsed",
};

const FEATURE_LABELS = {
  interviews: ["AI mock interview", "AI mock interviews"],
  assessments: ["skill assessment", "skill assessments"],
  research: ["AI paper request", "AI paper requests"],
};

function sendJson(response, statusCode, payload) {
  response.statusCode = statusCode;
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Cache-Control", "no-store");
  response.end(JSON.stringify(payload));
}

function createHttpError(statusCode, message, code) {
  return Object.assign(new Error(message), { statusCode, code });
}

function readRequestBody(body) {
  if (typeof body !== "string") return body && typeof body === "object" ? body : {};
  try {
    const parsed = JSON.parse(body);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    throw createHttpError(400, "Request body must be valid JSON.", "INVALID_JSON");
  }
}

export async function authenticateRequest(request) {
  const authorization = request.headers?.authorization || request.headers?.Authorization;
  const match = typeof authorization === "string" && authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) throw createHttpError(401, "Sign in with your Albero Recruitment AI account to use plans and AI practice.", "AUTH_REQUIRED");

  const { auth } = getFirebaseAdmin();
  try {
    return await auth.verifyIdToken(match[1], true);
  } catch {
    throw createHttpError(401, "Your sign-in has expired. Please sign in again.", "AUTH_INVALID");
  }
}

export async function verifyFirebaseRequest(request) {
  return authenticateRequest(request);
}

function getCurrentMonth() {
  return new Date().toISOString().slice(0, 7);
}

function toDate(value) {
  if (value?.toDate) return value.toDate();
  if (value instanceof Date) return value;
  return null;
}

function isEmailAddress(value) {
  return typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

export function buildPaymentReceiptEmail({ customerEmail, adminEmail, fromEmail, order, paymentId, paidAt, expiresAt }) {
  if (![customerEmail, adminEmail, fromEmail].every(isEmailAddress)) {
    throw new Error("A valid customer, admin, and SES sender email are required to send a receipt.");
  }
  const paidDate = toDate(paidAt);
  const expiryDate = toDate(expiresAt);
  if (!paidDate || !expiryDate) throw new Error("Payment and plan expiry dates are required to send a receipt.");

  const planName = order.plan === "pro" ? "Pro" : "Plus";
  const term = `${order.months} ${order.months === 1 ? "month" : "months"}`;
  const amount = new Intl.NumberFormat("en-IN", { style: "currency", currency: order.currency }).format(order.amount / 100);
  const dateOptions = { dateStyle: "long", timeZone: "Asia/Kolkata" };
  const paidDateText = new Intl.DateTimeFormat("en-IN", dateOptions).format(paidDate);
  const expiryDateText = new Intl.DateTimeFormat("en-IN", dateOptions).format(expiryDate);
  const details = [
    ["Plan", `${planName} · ${term}`],
    ["Amount paid", amount],
    ["Payment ID", paymentId],
    ["Order ID", order.id],
    ["Payment date", paidDateText],
    ["Plan valid through", expiryDateText],
  ];
  const text = [
    "Thank you for your Albero Recruitment AI purchase. This is your payment receipt (not a GST tax invoice).",
    "",
    ...details.map(([label, value]) => `${label}: ${value}`),
  ].join("\n");
  const html = `<p>Thank you for your Albero Recruitment AI purchase. This is your payment receipt (not a GST tax invoice).</p><table>${details
    .map(([label, value]) => `<tr><th align="left">${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`)
    .join("")}</table>`;

  return {
    FromEmailAddress: fromEmail,
    Destination: {
      ToAddresses: [customerEmail],
      BccAddresses: [adminEmail],
    },
    Content: {
      Simple: {
        Subject: { Data: "Your Albero Recruitment AI payment receipt", Charset: "UTF-8" },
        Body: {
          Text: { Data: text, Charset: "UTF-8" },
          Html: { Data: html, Charset: "UTF-8" },
        },
      },
    },
  };
}

async function sendPaymentReceipt(db, orderRef, order, paymentId) {
  let claim;
  try {
    claim = await db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(orderRef);
      const currentOrder = snapshot.data();
      if (currentOrder.receiptEmailStatus === "sent") return "sent";

      const attemptedAt = toDate(currentOrder.receiptEmailAttemptedAt);
      if (
        currentOrder.receiptEmailStatus === "sending"
        && attemptedAt
        && Date.now() - attemptedAt.getTime() < 5 * 60 * 1000
      ) {
        return "pending";
      }

      transaction.set(orderRef, {
        receiptEmailStatus: "sending",
        receiptEmailAttemptedAt: Timestamp.now(),
      }, { merge: true });
      return "send";
    });
  } catch (error) {
    console.error("Payment receipt delivery could not be started:", error.message || "Unknown Firestore error");
    return { sent: false, error: "The payment is active, but receipt delivery could not be started. Please contact support." };
  }
  if (claim === "sent") return { sent: true };
  if (claim === "pending") return { sent: false, pending: true };

  try {
    const region = process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION;
    const fromEmail = process.env.SES_FROM_EMAIL;
    const adminEmail = process.env.PAYMENT_RECEIPT_ADMIN_EMAIL;
    if (!region || !fromEmail || !adminEmail) {
      throw new Error("SES region, sender, and receipt admin email must be configured.");
    }
    const email = buildPaymentReceiptEmail({
      customerEmail: order.customerEmail,
      adminEmail,
      fromEmail,
      order: { ...order, id: orderRef.id },
      paymentId,
      paidAt: order.paidAt,
      expiresAt: order.planExpiresAt,
    });
    await new SESv2Client({ region }).send(new SendEmailCommand(email));
    await orderRef.set({
      receiptEmailStatus: "sent",
      receiptEmailSentAt: FieldValue.serverTimestamp(),
      receiptEmailAttemptedAt: FieldValue.delete(),
    }, { merge: true });
    return { sent: true };
  } catch (error) {
    console.error("Payment receipt email delivery failed:", error.message || "Unknown SES error");
    try {
      await orderRef.set({
        receiptEmailStatus: "failed",
        receiptEmailAttemptedAt: FieldValue.serverTimestamp(),
      }, { merge: true });
    } catch (statusError) {
      console.error("Payment receipt delivery status could not be saved:", statusError.message || "Unknown Firestore error");
    }
    return { sent: false, error: "The payment is active, but the receipt email could not be sent. Please contact support." };
  }
}

function normalizePlanRecord(data = {}) {
  const activePlan = data.plan === "plus" || data.plan === "pro" ? data.plan : "free";
  const expiresAt = toDate(data.planExpiresAt);
  const plan = activePlan !== "free" && (!expiresAt || expiresAt.getTime() <= Date.now())
    ? "free"
    : activePlan;
  const month = getCurrentMonth();
  return {
    plan,
    planExpiresAt: plan === "free" ? null : expiresAt,
    freeUsed: data.freeUsed === true,
    usageMonth: month,
    interviewsUsed: data.usageMonth === month ? Math.max(0, Number(data.interviewsUsed) || 0) : 0,
    assessmentsUsed: data.usageMonth === month ? Math.max(0, Number(data.assessmentsUsed) || 0) : 0,
    researchUsed: data.usageMonth === month ? Math.max(0, Number(data.researchUsed) || 0) : 0,
  };
}

function formatUsage(record) {
  const limits = PLAN_LIMITS[record.plan];
  return {
    plan: record.plan,
    expiresAt: record.planExpiresAt?.toISOString() || null,
    freeUsed: record.freeUsed,
    month: record.usageMonth,
    usage: {
      interviews: { used: record.interviewsUsed, limit: limits.interviews },
      assessments: { used: record.assessmentsUsed, limit: limits.assessments },
      research: { used: record.researchUsed, limit: limits.research },
    },
  };
}

async function getOrInitializePlan(db, uid) {
  const userRef = db.collection("skillaiPlans").doc(uid);
  return db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(userRef);
    const record = normalizePlanRecord(snapshot.exists ? snapshot.data() : {});
    transaction.set(userRef, {
      plan: record.plan,
      planExpiresAt: record.planExpiresAt ? Timestamp.fromDate(record.planExpiresAt) : null,
      freeUsed: record.freeUsed,
      usageMonth: record.usageMonth,
      interviewsUsed: record.interviewsUsed,
      assessmentsUsed: record.assessmentsUsed,
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    return record;
  });
}

export async function handleGetPlanUsage(request, response) {
  if (handleCors(request, response, ["GET", "OPTIONS"])) return;

  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    sendJson(response, 405, { error: "Use GET to view your plan usage." });
    return;
  }

  try {
    const { uid } = await authenticateRequest(request);
    const { db } = getFirebaseAdmin();
    const record = await getOrInitializePlan(db, uid);
    sendJson(response, 200, formatUsage(record));
  } catch (error) {
    sendJson(response, error.statusCode || 500, {
      error: error.message || "Plan usage could not be loaded.",
      code: error.code || "PLAN_LOOKUP_FAILED",
    });
  }
}

/**
 * Human-readable message for an exhausted (or unavailable) plan allowance.
 * @param {"interviews"|"assessments"|"research"} feature
 * @param {{ plan: string, limit: number }} details
 */
export function describeQuotaExhausted(feature, { plan, limit }) {
  const [singular, plural] = FEATURE_LABELS[feature] || ["AI practice session", "AI practice sessions"];
  if (limit <= 0) {
    return `${plural.charAt(0).toUpperCase()}${plural.slice(1)} are not included in the Free plan. Upgrade to Plus or Pro to use them.`;
  }
  if (plan === "free") {
    return `You've used your free ${singular}. Upgrade to Plus or Pro to keep practising.`;
  }
  return `You've used all ${limit} ${limit === 1 ? singular : plural} included in your plan this month. Credits reset on the 1st of every month, or upgrade for more.`;
}

/**
 * Pure plan check: throws an HTTP error when the feature cannot be used, otherwise returns the
 * usage update to apply. Exported for tests.
 */
export function checkPlanAllowance(record, feature, options = {}) {
  const usageField = USAGE_FIELDS[feature];
  if (!usageField) {
    throw createHttpError(400, "That practice feature is not supported.", "INVALID_FEATURE");
  }
  const limits = PLAN_LIMITS[record.plan] || PLAN_LIMITS.free;
  if (feature === "assessments" && Number(options.questionCount) > limits.maxAssessmentQuestions) {
    throw createHttpError(403, `Your plan supports up to ${limits.maxAssessmentQuestions} questions per assessment.`, "ASSESSMENT_LENGTH_UNAVAILABLE");
  }
  if ((feature === "interviews" || feature === "assessments") && record.plan === "free" && record.freeUsed) {
    throw createHttpError(402, "You've used the free practice session included with your account (one interview or assessment). Upgrade to Plus or Pro to keep practising.", "QUOTA_EXHAUSTED");
  }
  const used = record[usageField] || 0;
  const limit = limits[feature];
  if (used >= limit) {
    throw createHttpError(402, describeQuotaExhausted(feature, { plan: record.plan, limit }), "QUOTA_EXHAUSTED");
  }
  return {
    usageField,
    nextUsed: used + 1,
    freeUsed: record.plan === "free" && (feature === "interviews" || feature === "assessments") ? true : record.freeUsed,
  };
}

async function resolveUid(request, options) {
  if (typeof options.uid === "string" && options.uid) return options.uid;
  const { uid } = await authenticateRequest(request);
  return uid;
}

/**
 * Checks (without charging) that the signed-in user can start the feature. Use it before an
 * expensive AI call, then call consumePlanUsage only once the AI output is valid.
 * @returns {Promise<{ uid: string }>}
 */
export async function assertPlanUsageAvailable(request, feature, options = {}) {
  const uid = await resolveUid(request, options);
  const { db } = getFirebaseAdmin();
  const snapshot = await db.collection("skillaiPlans").doc(uid).get();
  checkPlanAllowance(normalizePlanRecord(snapshot.exists ? snapshot.data() : {}), feature, options);
  return { uid };
}

/**
 * Atomically charges one credit. Pass options.uid when the request was already authenticated.
 */
export async function consumePlanUsage(request, feature, options = {}) {
  if (!USAGE_FIELDS[feature]) {
    throw createHttpError(400, "That practice feature is not supported.", "INVALID_FEATURE");
  }
  const uid = await resolveUid(request, options);
  const { db } = getFirebaseAdmin();
  const userRef = db.collection("skillaiPlans").doc(uid);
  return db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(userRef);
    const record = normalizePlanRecord(snapshot.exists ? snapshot.data() : {});
    const { usageField, nextUsed, freeUsed } = checkPlanAllowance(record, feature, options);
    const nextUsage = { [usageField]: nextUsed };
    transaction.set(userRef, {
      plan: record.plan,
      planExpiresAt: record.planExpiresAt ? Timestamp.fromDate(record.planExpiresAt) : null,
      freeUsed,
      usageMonth: record.usageMonth,
      interviewsUsed: record.interviewsUsed,
      assessmentsUsed: record.assessmentsUsed,
      researchUsed: record.researchUsed,
      ...nextUsage,
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    return formatUsage({
      ...record,
      freeUsed,
      ...nextUsage,
    });
  });
}

/**
 * Gives back one credit charged in `month` (YYYY-MM) when the paid-for work could not be delivered.
 * Decrements inside a transaction and never goes below zero; a refund for a past month is ignored.
 * @param {string} uid
 * @param {"interviews"|"assessments"|"research"} feature
 * @param {string} month
 */
export async function refundPlanUsage(uid, feature, month) {
  const usageField = USAGE_FIELDS[feature];
  if (!usageField || typeof uid !== "string" || !uid) return;
  const { db } = getFirebaseAdmin();
  const userRef = db.collection("skillaiPlans").doc(uid);
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(userRef);
    if (!snapshot.exists) return;
    const data = snapshot.data() || {};
    const used = Math.max(0, Number(data[usageField]) || 0);
    if (data.usageMonth !== month || used <= 0) return;
    const restoreFreeStart = (feature === "interviews" || feature === "assessments")
      && normalizePlanRecord(data).plan === "free"
      && used === 1;
    transaction.set(userRef, {
      [usageField]: used - 1,
      ...(restoreFreeStart ? { freeUsed: false } : {}),
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
  });
}

export async function handleCreateRazorpayOrder(request, response) {
  if (handleCors(request, response, ["POST", "OPTIONS"])) return;

  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    sendJson(response, 405, { error: "Use POST to create a plan order." });
    return;
  }

  try {
    const { uid, email } = await authenticateRequest(request);
    const { plan, months } = readRequestBody(request.body);
    if ((plan !== "plus" && plan !== "pro") || ![1, 3, 6, 12].includes(months)) {
      throw createHttpError(400, "Choose a valid paid plan.", "INVALID_PLAN");
    }
    if (!isEmailAddress(email)) {
      throw createHttpError(400, "Add a valid email address to your Albero Recruitment AI account to receive payment receipts.", "CUSTOMER_EMAIL_REQUIRED");
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      throw createHttpError(503, "Checkout is not configured yet. Add Razorpay server credentials to the deployment environment.", "PAYMENTS_NOT_CONFIGURED");
    }

    const { db } = getFirebaseAdmin();
    const amount = getPlanPricePaise(plan, months);
    const razorpayResponse = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount,
        currency: "INR",
        receipt: `skillai_${uid.slice(0, 12)}_${Date.now()}`,
        notes: { uid, plan, months: String(months) },
      }),
      signal: AbortSignal.timeout(15000),
    });
    const order = await razorpayResponse.json();
    if (!razorpayResponse.ok || !order.id) {
      console.error("Razorpay order creation failed:", order.error?.description || razorpayResponse.status);
      throw createHttpError(502, "Razorpay could not create your order. Please try again.", "ORDER_CREATION_FAILED");
    }

    await db.collection("razorpayOrders").doc(order.id).create({
      uid,
      customerEmail: email,
      plan,
      months,
      amount,
      currency: "INR",
      status: "created",
      createdAt: FieldValue.serverTimestamp(),
    });
    sendJson(response, 200, {
      keyId,
      orderId: order.id,
      amount,
      currency: "INR",
      plan,
      months,
    });
  } catch (error) {
    sendJson(response, error.statusCode || 502, {
      error: error.message || "Checkout could not be started.",
      code: error.code || "ORDER_CREATION_FAILED",
    });
  }
}

export async function handleVerifyRazorpayPayment(request, response) {
  if (handleCors(request, response, ["POST", "OPTIONS"])) return;

  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    sendJson(response, 405, { error: "Use POST to verify a payment." });
    return;
  }

  try {
    const { uid } = await authenticateRequest(request);
    const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = readRequestBody(request.body);
    if (
      typeof orderId !== "string" || !/^order_[A-Za-z0-9]+$/.test(orderId)
      || typeof paymentId !== "string" || !/^pay_[A-Za-z0-9]+$/.test(paymentId)
      || typeof signature !== "string" || !/^[a-f0-9]{64}$/i.test(signature)
    ) {
      throw createHttpError(400, "Razorpay payment details are incomplete.", "INVALID_PAYMENT");
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      throw createHttpError(503, "Payment verification is not configured.", "PAYMENTS_NOT_CONFIGURED");
    }
    const expectedSignature = createHmac("sha256", keySecret).update(`${orderId}|${paymentId}`).digest();
    const receivedSignature = Buffer.from(signature, "hex");
    if (receivedSignature.length !== expectedSignature.length || !timingSafeEqual(expectedSignature, receivedSignature)) {
      throw createHttpError(400, "Razorpay payment signature is invalid.", "INVALID_SIGNATURE");
    }

    const { db } = getFirebaseAdmin();
    const orderRef = db.collection("razorpayOrders").doc(orderId);
    const orderSnapshot = await orderRef.get();
    const order = orderSnapshot.data();
    if (!orderSnapshot.exists || order.uid !== uid) {
      throw createHttpError(403, "This order does not belong to your account.", "ORDER_NOT_FOUND");
    }
    if (order.status === "paid" && order.paymentId === paymentId) {
      const planSnapshot = await db.collection("skillaiPlans").doc(uid).get();
      const receipt = await sendPaymentReceipt(db, orderRef, order, paymentId);
      sendJson(response, 200, {
        success: true,
        plan: planSnapshot.data()?.plan || order.plan,
        receiptEmailSent: receipt.sent,
        receiptEmailPending: receipt.pending || false,
        receiptEmailError: receipt.error || null,
      });
      return;
    }

    const paymentResponse = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}` },
      signal: AbortSignal.timeout(15000),
    });
    const payment = await paymentResponse.json();
    if (
      !paymentResponse.ok
      || payment.order_id !== orderId
      || payment.amount !== order.amount
      || payment.currency !== order.currency
      || payment.status !== "captured"
    ) {
      throw createHttpError(402, "The payment is not captured yet. If money was debited, wait a moment and retry verification.", "PAYMENT_NOT_CAPTURED");
    }

    const userRef = db.collection("skillaiPlans").doc(uid);
    const receiptDates = await db.runTransaction(async (transaction) => {
      const [currentOrderSnapshot, userSnapshot, paymentSnapshot] = await Promise.all([
        transaction.get(orderRef),
        transaction.get(userRef),
        transaction.get(db.collection("razorpayPayments").doc(paymentId)),
      ]);
      const currentOrder = currentOrderSnapshot.data();
      if (!currentOrderSnapshot.exists || currentOrder.uid !== uid) {
        throw createHttpError(403, "This order does not belong to your account.", "ORDER_NOT_FOUND");
      }
      if (currentOrder.status === "paid" && currentOrder.paymentId === paymentId) {
        return {
          paidAt: toDate(currentOrder.paidAt),
          planExpiresAt: toDate(currentOrder.planExpiresAt),
        };
      }
      if (paymentSnapshot.exists) {
        throw createHttpError(409, "This payment has already been applied to an account.", "PAYMENT_ALREADY_APPLIED");
      }

      const previousPlan = normalizePlanRecord(userSnapshot.exists ? userSnapshot.data() : {});
      const purchasedMonths = [1, 3, 6, 12].includes(currentOrder.months) ? currentOrder.months : 1;
      const expiresBase = previousPlan.planExpiresAt && previousPlan.planExpiresAt.getTime() > Date.now()
        ? previousPlan.planExpiresAt
        : new Date();
      const expiresAt = addCalendarMonths(expiresBase, purchasedMonths);
      const paidAt = Number.isFinite(payment.created_at) && payment.created_at > 0
        ? new Date(payment.created_at * 1000)
        : new Date();
      transaction.set(userRef, {
        plan: currentOrder.plan,
        months: purchasedMonths,
        planExpiresAt: Timestamp.fromDate(expiresAt),
        freeUsed: previousPlan.freeUsed,
        usageMonth: previousPlan.usageMonth,
        interviewsUsed: previousPlan.interviewsUsed,
        assessmentsUsed: previousPlan.assessmentsUsed,
        updatedAt: FieldValue.serverTimestamp(),
      }, { merge: true });
      transaction.set(orderRef, {
        status: "paid",
        paymentId,
        paidAt: Timestamp.fromDate(paidAt),
        planExpiresAt: Timestamp.fromDate(expiresAt),
      }, { merge: true });
      transaction.create(db.collection("razorpayPayments").doc(paymentId), {
        uid,
        orderId,
        plan: currentOrder.plan,
        amount: currentOrder.amount,
        paidAt: Timestamp.fromDate(paidAt),
      });
      return { paidAt, planExpiresAt: expiresAt };
    });

    const receiptOrder = { ...order, ...receiptDates };
    const receipt = await sendPaymentReceipt(db, orderRef, receiptOrder, paymentId);
    sendJson(response, 200, {
      success: true,
      plan: order.plan,
      receiptEmailSent: receipt.sent,
      receiptEmailPending: receipt.pending || false,
      receiptEmailError: receipt.error || null,
    });
  } catch (error) {
    sendJson(response, error.statusCode || 502, {
      error: error.message || "Payment verification failed.",
      code: error.code || "PAYMENT_VERIFICATION_FAILED",
    });
  }
}

export async function handleConsumePlanUsage(request, response, feature) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    sendJson(response, 405, { error: "Use POST to begin a practice session." });
    return;
  }

  try {
    const usage = await consumePlanUsage(request, feature);
    sendJson(response, 200, usage);
  } catch (error) {
    sendJson(response, error.statusCode || 500, {
      error: error.message || "Your plan could not be verified.",
      code: error.code || "USAGE_CHECK_FAILED",
    });
  }
}
