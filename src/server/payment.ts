
import { createHmac, randomUUID, timingSafeEqual } from "crypto";
import { updateDatabase } from "@/server/repositories/jsonRepository";
import type { ReservationRecord } from "@/types/domain";

function configured() {
  if (
    process.env.DEMO_MODE === "true" &&
    !String(process.env.RAZORPAY_KEY_ID || "").startsWith("rzp_test_")
  ) {
    throw new Error("Demo checkout requires Razorpay test keys.");
  }

  if (
    !process.env.RAZORPAY_KEY_ID ||
    !process.env.RAZORPAY_KEY_SECRET
  ) {
    throw new Error(
      "Online payment is not configured. Ask the restaurant to add Razorpay credentials.",
    );
  }

  return {
    id: process.env.RAZORPAY_KEY_ID,
    secret: process.env.RAZORPAY_KEY_SECRET,
  };
}

async function razorpay(
  path: string,
  method: "GET" | "POST" = "GET",
  body?: unknown,
  extraHeaders: Record<string, string> = {},
) {
  const { id, secret } = configured();

  const response = await fetch(
    `https://api.razorpay.com/v1/${path}`,
    {
      method,
      headers: {
        Authorization: `Basic ${Buffer.from(
          `${id}:${secret}`,
        ).toString("base64")}`,
        "Content-Type": "application/json",
        ...extraHeaders,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    },
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      "Payment provider request failed. Please try again or contact the restaurant.",
    );
  }

  return data;
}

const digest = (message: string, secret: string) =>
  createHmac("sha256", secret).update(message).digest("hex");

function equal(a: string, b: string) {
  try {
    return (
      a.length === b.length &&
      timingSafeEqual(
        Buffer.from(a, "hex"),
        Buffer.from(b, "hex"),
      )
    );
  } catch {
    return false;
  }
}

function refundAmount(reservation: ReservationRecord) {
  return Math.round((reservation.paymentAmount || 0) * 100);
}

async function reconcileRefund(
  reservationId: string,
  paymentId: string,
  amount: number,
) {
  if (!/^pay_[a-zA-Z0-9]+$/.test(paymentId)) {
    throw new Error("Invalid payment ID for refund.");
  }

  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error("Invalid refund amount.");
  }

  // Atomically persist a stable operation ID before any
  // external refund request. Concurrent callers will reuse it.
  const claim = await updateDatabase((db) => {
    const r = db.reservations.find(
      (item) => item.id === reservationId,
    );

    if (
      !r ||
      r.paymentId !== paymentId ||
      r.paymentStatus !== "RefundPending" ||
      Math.round((r.paymentAmount || 0) * 100) !== amount
    ) {
      return null;
    }

    if (!r.refundOperationId) {
      r.refundOperationId = `refund_${randomUUID()}`;
      r.refundClaimedAt = new Date().toISOString();
      r.updatedAt = r.refundClaimedAt;
    }

    return {
      operationId: r.refundOperationId,
      providerId: r.refundProviderId,
    };
  });

  if (!claim) return;

  const payment = await razorpay(
    `payments/${encodeURIComponent(paymentId)}`,
  );

  if (
    payment.id !== paymentId ||
    payment.status !== "captured" ||
    payment.amount !== amount ||
    payment.currency !== "INR"
  ) {
    throw new Error(
      "Payment details do not match the requested refund.",
    );
  }

  // Check existing refunds before submitting a new request.
  // Do not assume an incomplete list proves no refund exists.
  const refunds = await razorpay(
    `payments/${encodeURIComponent(paymentId)}/refunds?count=100&skip=0`,
  );

  if (!Array.isArray(refunds.items)) {
    throw new Error("Unable to verify existing refunds.");
  }

  const relevant = refunds.items.filter(
    (item: {
      id?: string;
      payment_id?: string;
      amount?: number;
      status?: string;
    }) =>
      item.payment_id === paymentId &&
      item.amount === amount &&
      item.status !== "failed",
  );

  const existing = claim.providerId
    ? relevant.find(
        (item: { id?: string }) =>
          item.id === claim.providerId,
      )
    : relevant.length === 1
      ? relevant[0]
      : undefined;

  if (relevant.length > 1 && !claim.providerId) {
    throw new Error(
      "Multiple matching refunds require manual reconciliation.",
    );
  }

  if (
    !existing &&
    (refunds.has_more === true || refunds.items.length >= 100)
  ) {
    throw new Error(
      "Refund history requires manual reconciliation.",
    );
  }

  if (existing) {
    await updateDatabase((db) => {
      const r = db.reservations.find(
        (item) =>
          item.id === reservationId &&
          item.paymentId === paymentId &&
          item.paymentStatus === "RefundPending" &&
          item.refundOperationId === claim.operationId,
      );

      if (!r) return;

      if (existing.id) {
        r.refundProviderId = existing.id;
      }

      if (existing.status === "processed") {
        r.paymentStatus = "Refunded";
      }

      r.updatedAt = new Date().toISOString();
    });

    return;
  }

  if (claim.providerId) {
    throw new Error(
      "Known refund not found in provider history. Manual reconciliation required.",
    );
  }

  // All concurrent requests use the same persisted key and
  // identical request body.
  const result = await razorpay(
    `payments/${encodeURIComponent(paymentId)}/refund`,
    "POST",
    {
      amount,
      notes: { reservationId },
    },
    {
      "X-Refund-Idempotency": claim.operationId,
    },
  );

  if (
    !result.id ||
    result.payment_id !== paymentId ||
    result.amount !== amount
  ) {
    throw new Error(
      "Razorpay refund response could not be validated.",
    );
  }

  await updateDatabase((db) => {
    const r = db.reservations.find(
      (item) =>
        item.id === reservationId &&
        item.paymentId === paymentId &&
        item.paymentStatus === "RefundPending" &&
        item.refundOperationId === claim.operationId,
    );

    if (!r) return;

    r.refundProviderId = result.id;

    if (result.status === "processed") {
      r.paymentStatus = "Refunded";
    }

    r.updatedAt = new Date().toISOString();
  });
}

export async function createOrderForReservation(id: string) {
  const reservation = await updateDatabase((db) => {
    const r = db.reservations.find((x) => x.id === id);

    if (
      !r ||
      r.paymentStatus !== "Pending" ||
      !r.paymentAmount ||
      !r.paymentExpiresAt ||
      new Date(r.paymentExpiresAt).getTime() <= Date.now()
    ) {
      throw new Error("Payment hold has expired.");
    }

    if (db.settings.currency !== "INR") {
      throw new Error(
        "Razorpay checkout requires INR currency.",
      );
    }

    return {
      id: r.id,
      amount: Math.round(r.paymentAmount * 100),
    };
  });

  const order = await razorpay("orders", "POST", {
    amount: reservation.amount,
    currency: "INR",
    receipt: reservation.id,
    notes: { reservationId: reservation.id },
  });

  if (
    !order.id ||
    order.amount !== reservation.amount
  ) {
    throw new Error(
      "Payment order could not be validated.",
    );
  }

  await updateDatabase((db) => {
    const r = db.reservations.find((x) => x.id === id);

    if (
      !r ||
      r.paymentStatus !== "Pending" ||
      new Date(r.paymentExpiresAt || 0).getTime() <= Date.now()
    ) {
      throw new Error("Payment hold has expired.");
    }

    r.paymentOrderId = order.id;
  });

  return {
    orderId: order.id,
    keyId: configured().id,
    amount: reservation.amount,
    currency: "INR",
  };
}

export async function markPaymentFailed(id: string) {
  await updateDatabase((db) => {
    const r = db.reservations.find((x) => x.id === id);

    if (r && r.paymentStatus === "Pending") {
      r.paymentStatus = "Failed";
      r.status = "Cancelled";
      r.updatedAt = new Date().toISOString();

      r.history.push({
        status: "Cancelled",
        at: r.updatedAt,
        note: "Payment order unavailable",
      });
    }
  });
}

export async function confirmPayment(
  orderId: string,
  paymentId: string,
  signature?: string,
) {
  const { secret } = configured();

  if (
    !/^order_[a-zA-Z0-9]+$/.test(orderId) ||
    !/^pay_[a-zA-Z0-9]+$/.test(paymentId)
  ) {
    throw new Error("Invalid payment details.");
  }

  if (
    signature &&
    !equal(
      digest(`${orderId}|${paymentId}`, secret),
      signature,
    )
  ) {
    throw new Error("Invalid payment signature.");
  }

  const provider = await razorpay(
    `payments/${encodeURIComponent(paymentId)}`,
  );

  if (
    provider.order_id !== orderId ||
    provider.status !== "captured"
  ) {
    throw new Error("Payment has not been captured.");
  }

  let refundNeeded = false;

  const reservation = await updateDatabase((db) => {
    refundNeeded = false;

    const r = db.reservations.find(
      (x) => x.paymentOrderId === orderId,
    );

    if (!r) {
      throw new Error("Payment order not found.");
    }

    if (
      provider.amount !==
      Math.round((r.paymentAmount || 0) * 100) ||
      provider.currency !== "INR"
    ) {
      throw new Error("Payment amount mismatch.");
    }

    if (
      r.paymentStatus === "Paid" ||
      r.paymentStatus === "RefundPending" ||
      r.paymentStatus === "Refunded"
    ) {
      if (r.paymentId !== paymentId) {
        throw new Error(
          "This order was already paid with a different payment.",
        );
      }

      if (r.paymentStatus === "RefundPending") {
        refundNeeded = true;
      }

      return r;
    }

    const expired =
      new Date(r.paymentExpiresAt || 0).getTime() <
      Date.now();

    if (
      expired ||
      r.status === "Cancelled" ||
      r.paymentStatus === "Expired"
    ) {
      r.paymentId = paymentId;
      r.paymentStatus = "RefundPending";
      r.status = "Cancelled";
      r.updatedAt = new Date().toISOString();

      r.history.push({
        status: "Cancelled",
        at: r.updatedAt,
        note:
          "Captured payment after hold expired; refund reconciliation required",
      });

      refundNeeded = true;
      return r;
    }

    if (r.paymentStatus !== "Pending") {
      throw new Error(
        "Reservation is no longer payable.",
      );
    }

    r.paymentId = paymentId;
    r.paymentStatus = "Paid";
    r.updatedAt = new Date().toISOString();

    r.history.push({
      status: r.status,
      at: r.updatedAt,
      note: "Payment verified by provider",
    });

    return r;
  });

  if (refundNeeded) {
    try {
      await reconcileRefund(
        reservation.id,
        paymentId,
        provider.amount,
      );
    } catch (error) {
      console.error(
        "Refund reconciliation requires attention:",
        reservation.id,
        error,
      );
    }

    const latestReservation = await updateDatabase((db) =>
      db.reservations.find((item) => item.id === reservation.id),
    );

    if (latestReservation) {
      return latestReservation;
    }
  }

  return reservation;
}

export async function verifyWebhook(
  body: string,
  signature: string,
) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

  if (
    !secret ||
    !equal(digest(body, secret), signature)
  ) {
    throw new Error("Invalid webhook signature.");
  }

  const event = JSON.parse(body);

  if (event.event === "refund.processed") {
    const refund = event.payload?.refund?.entity;

    if (refund?.payment_id) {
      await updateDatabase((db) => {
        const r = db.reservations.find(
          (x) =>
            x.paymentId === refund.payment_id &&
            x.paymentStatus === "RefundPending",
        );

        if (
          r &&
          refund.amount ===
          Math.round((r.paymentAmount || 0) * 100)
        ) {
          r.paymentStatus = "Refunded";
          r.updatedAt = new Date().toISOString();
        }
      });
    }
  }

  if (event.event === "payment.captured") {
    const payment = event.payload?.payment?.entity;

    if (payment?.order_id && payment?.id) {
      await confirmPayment(
        payment.order_id,
        payment.id,
      );
    }
  }

  return true;
}

export async function refundReservationPayment(
  reservation: ReservationRecord,
) {
  if (
    (reservation.paymentStatus !== "Paid" &&
      reservation.paymentStatus !== "RefundPending") ||
    !reservation.paymentId
  ) {
    return;
  }

  const claimed = await updateDatabase((db) => {
    const r = db.reservations.find(
      (x) => x.id === reservation.id,
    );

    if (!r || !r.paymentId) {
      return false;
    }

    if (r.paymentStatus === "Paid") {
      r.paymentStatus = "RefundPending";
      r.updatedAt = new Date().toISOString();
      return true;
    }

    return r.paymentStatus === "RefundPending";
  });

  if (!claimed) {
    return;
  }

  try {
    await reconcileRefund(
      reservation.id,
      reservation.paymentId,
      refundAmount(reservation),
    );
  } catch (error) {
    console.error(
      "Refund reconciliation requires attention:",
      reservation.id,
      error,
    );
  }
}

export async function retryPendingRefunds() {
  const { readDatabase } = await import(
    "@/server/repositories/jsonRepository"
  );

  const db = await readDatabase();

  const pending = db.reservations.filter(
    (reservation) =>
      reservation.paymentStatus === "RefundPending" &&
      Boolean(reservation.paymentId) &&
      Boolean(reservation.paymentAmount),
  );

  let processed = 0;
  let failed = 0;

  for (const reservation of pending.slice(0, 20)) {
    try {
      await reconcileRefund(
        reservation.id,
        reservation.paymentId!,
        Math.round(reservation.paymentAmount! * 100),
      );
      processed++;
    } catch (error) {
      failed++;
      console.error(
        "Refund retry failed:",
        reservation.id,
        error,
      );
    }
  }

  return {
    attempted: Math.min(pending.length, 20),
    processed,
    failed,
  };
}

export async function resumeReservationPayment(
  reference: string,
  token: string,
) {
  const { createHash } = await import("crypto");
  const { readDatabase } = await import(
    "@/server/repositories/jsonRepository"
  );

  const db = await readDatabase();

  const reservation = db.reservations.find(
    (r) =>
      r.id.toUpperCase() ===
      String(reference || "").trim().toUpperCase(),
  );

  const suppliedHash = createHash("sha256")
    .update(String(token || ""))
    .digest("hex");

  if (
    !reservation ||
    !reservation.manageTokenHash ||
    !equal(reservation.manageTokenHash, suppliedHash)
  ) {
    throw new Error("Invalid secure booking link.");
  }

  if (
    reservation.paymentStatus !== "Pending" ||
    reservation.status === "Cancelled" ||
    reservation.status === "Completed" ||
    !reservation.paymentOrderId ||
    !reservation.paymentAmount ||
    !reservation.paymentExpiresAt ||
    new Date(reservation.paymentExpiresAt).getTime() <=
      Date.now()
  ) {
    throw new Error(
      "This reservation is no longer available for payment.",
    );
  }

  if (db.settings.currency !== "INR") {
    throw new Error("Razorpay checkout requires INR.");
  }

  const amount = Math.round(reservation.paymentAmount * 100);

  // Reuse the existing order only while it is unpaid.
  // Never create a new order or overwrite the stored ID here.
  const order = await razorpay(
    `orders/${encodeURIComponent(reservation.paymentOrderId)}`,
  );

  if (
    order.id !== reservation.paymentOrderId ||
    order.amount !== amount ||
    order.currency !== "INR"
  ) {
    throw new Error("Payment order details do not match.");
  }

  if (
    order.status === "paid" ||
    Number(order.amount_paid || 0) > 0
  ) {
    throw new Error(
      "Razorpay already received a payment. Refresh your booking status before trying again.",
    );
  }

  if (
    order.status !== "created" &&
    order.status !== "attempted"
  ) {
    throw new Error(
      "This payment order cannot be resumed.",
    );
  }

  // Recheck the reservation after the provider request.
  const latest = await readDatabase();
  const current = latest.reservations.find(
    (r) => r.id === reservation.id,
  );

  if (
    !current ||
    current.paymentStatus !== "Pending" ||
    current.status === "Cancelled" ||
    current.status === "Completed" ||
    current.paymentOrderId !== order.id ||
    new Date(current.paymentExpiresAt || 0).getTime() <=
      Date.now()
  ) {
    throw new Error("The payment hold has expired.");
  }

  return {
    orderId: order.id as string,
    keyId: configured().id,
    amount,
    currency: "INR",
    reference: current.id,
    expiresAt: current.paymentExpiresAt,
  };
}
