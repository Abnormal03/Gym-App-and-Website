const paymentService = require("../services/payment.service");

const { isInternalDbError } = require("../utils/safeError");

const getPaymentErrorMessage = (error, fallbackMessage) => {
  if (isInternalDbError(error)) return fallbackMessage;

  const responseData = error.response?.data;
  const message = responseData?.message ?? responseData?.error;

  if (typeof message === "string" && message.trim()) {
    return message;
  }

  if (message && typeof message === "object") {
    try {
      return JSON.stringify(message);
    } catch {
      return error.message || fallbackMessage;
    }
  }

  return error.message || fallbackMessage;
};

const getHttpStatus = (error) => {
  if (
    [
      "Invalid booking ID",
      "Valid bookingId is required",
      "Transaction reference is required",
      "Transaction reference is missing",
      "Invalid transaction reference",
    ].includes(error.message)
  ) {
    return 400;
  }

  if (
    [
      "Booking not found",
      "Payment not found",
      "Transaction not found",
    ].includes(error.message)
  ) {
    return 404;
  }

  if (
    ["Access denied", "You are not authorized to access this payment"].includes(
      error.message,
    )
  ) {
    return 403;
  }

  if (
    [
      "Booking is not eligible for payment",
      "Booking has expired",
      "Booking is cancelled",
    ].includes(error.message)
  ) {
    return 409;
  }

  return 500;
};

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });

const renderMobilePaymentReturn = (appUrl) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light" />
    <title>Return to Gym app</title>
    <style>
      * { box-sizing: border-box; }
      body {
        min-height: 100vh;
        margin: 0;
        padding: 24px;
        display: grid;
        place-items: center;
        background: #f4f6fa;
        color: #0f172a;
        font: 16px/1.5 Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      }
      main {
        width: min(100%, 440px);
        padding: 32px 24px;
        border: 1px solid #e2e7f0;
        border-radius: 20px;
        background: #fff;
        text-align: center;
        box-shadow: 0 12px 36px rgba(15, 23, 42, .08);
      }
      .icon {
        width: 56px;
        height: 56px;
        margin: 0 auto 18px;
        display: grid;
        place-items: center;
        border-radius: 50%;
        background: #e6edff;
        color: #1d4ed8;
        font-size: 28px;
        font-weight: 700;
      }
      h1 { margin: 0; font-size: 24px; line-height: 1.25; }
      p { margin: 12px 0 24px; color: #5b6577; }
      a {
        min-height: 54px;
        padding: 14px 20px;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 14px;
        background: #1d4ed8;
        color: #fff;
        font-weight: 700;
        text-decoration: none;
      }
      a:focus-visible { outline: 3px solid #93b4ff; outline-offset: 3px; }
      .hint { margin: 18px 0 0; font-size: 14px; }
    </style>
  </head>
  <body>
    <main>
      <div class="icon" aria-hidden="true">✓</div>
      <h1>Continue in the Gym app</h1>
      <p>Your payment status will be checked securely in the app.</p>
      <a href="${escapeHtml(appUrl)}">Return to Gym app</a>
      <p class="hint">If the app does not open, return to it manually and check your payment status.</p>
    </main>
  </body>
</html>`;

const initializePaymentController = async (req, res) => {
  try {
    const bookingId = Number(req.body?.bookingId);

    if (
      req.body?.bookingId === undefined ||
      req.body?.bookingId === null ||
      req.body?.bookingId === "" ||
      !Number.isSafeInteger(bookingId) ||
      bookingId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid bookingId is required",
      });
    }

    if (
      req.body?.returnToApp !== undefined &&
      typeof req.body.returnToApp !== "boolean"
    ) {
      return res.status(400).json({
        success: false,
        message: "returnToApp must be a boolean",
      });
    }
    if (
      req.body?.returnToMemberWeb !== undefined &&
      typeof req.body.returnToMemberWeb !== "boolean"
    ) {
      return res.status(400).json({
        success: false,
        message: "returnToMemberWeb must be a boolean",
      });
    }
    if (req.body?.returnToApp === true && req.body?.returnToMemberWeb === true) {
      return res.status(400).json({
        success: false,
        message: "Conflicting payment return preferences",
      });
    }

    const payment = await paymentService.initializePayment(
      bookingId,
      req.user.id,
      {
        returnToApp: req.body?.returnToApp === true,
        returnToMemberWeb: req.body?.returnToMemberWeb === true,
      },
    );

    return res.status(201).json({
      success: true,
      message: "Payment initialized successfully",
      checkoutUrl: payment.chapaCheckoutUrl,
      txRef: payment.chapaTxRef,
      payment,
    });
  } catch (error) {
    console.error(
      "Initialize payment error:",
      error.response?.data || error.message || error,
    );

    return res.status(getHttpStatus(error)).json({
      success: false,
      message: getPaymentErrorMessage(error, "Failed to initialize payment"),
    });
  }
};

const chapaCallbackController = async (req, res) => {
  try {
    const txRef = req.query.trx_ref || req.query.tx_ref;

    if (typeof txRef !== "string" || !txRef.trim()) {
      return res.status(400).json({
        success: false,
        message: "Transaction reference is missing",
      });
    }

    // This is Chapa's server callback. Verify the transaction here, but let
    // the separate HTTPS return route handle browser/app navigation.
    const result = await paymentService.processPaymentResult(txRef);
    return res.status(200).json({
      success: true,
      message: "Chapa callback processed",
      result,
    });
  } catch (error) {
    console.error(
      "Chapa callback error:",
      error.response?.data || error.message || error,
    );
    return res.status(500).json({
      success: false,
      message: getPaymentErrorMessage(
        error,
        "Failed to process Chapa callback",
      ),
    });
  }
};

const chapaReturnController = async (req, res) => {
  const txRef = req.query.trx_ref || req.query.tx_ref;
  const returnToApp = req.query.return_to_app === "1";
  const returnToMemberWeb = req.query.return_to_member_web === "1";

  try {
    if (typeof txRef !== "string" || !txRef.trim()) {
      return res.status(400).send("Missing payment reference.");
    }
    if (returnToApp && returnToMemberWeb) {
      return res.status(400).send("Conflicting payment return destinations.");
    }

    // Return mobile members to the app immediately. The confirmation screen
    // verifies payment with the authenticated API and handles pending/review
    // states, so a redirect never acts as proof of payment.
    if (returnToApp) {
      if (!process.env.MOBILE_RETURN_URL) {
        throw new Error("MOBILE_RETURN_URL is not configured");
      }

      const destination = new URL(process.env.MOBILE_RETURN_URL);
      if (destination.protocol !== "gym-mobile:") {
        throw new Error("MOBILE_RETURN_URL must use the gym-mobile scheme");
      }
      destination.searchParams.set("tx_ref", txRef);
      destination.searchParams.set("status", "pending");
      res.set({
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
      });
      return res.status(200).type("html").send(
        renderMobilePaymentReturn(destination.toString()),
      );
    }

    // Chapa's redirect is navigation only; confirm status with Chapa first.
    const result = await paymentService.processPaymentResult(txRef);
    const status = result.needsManualRefund
      ? "review"
      : result.outcome || "pending";

    if (returnToMemberWeb) {
      if (!process.env.MEMBER_WEB_URL) {
        throw new Error("MEMBER_WEB_URL is not configured");
      }
      const memberWebUrl = new URL(process.env.MEMBER_WEB_URL);
      if (memberWebUrl.protocol !== "https:") {
        throw new Error("MEMBER_WEB_URL must use HTTPS");
      }
      const destination = new URL("/booking/confirmation", memberWebUrl);
      destination.searchParams.set("tx_ref", txRef);
      destination.searchParams.set("status", status);
      return res.redirect(302, destination.toString());
    }

    if (!process.env.FRONTEND_URL) {
      throw new Error("FRONTEND_URL is not configured");
    }

    const destination = new URL(process.env.FRONTEND_URL);
    if (result.needsManualRefund || result.outcome === "pending") {
      destination.pathname = "/payment-pending";
      if (result.needsManualRefund) {
        destination.searchParams.set("status", "review");
      }
    } else if (result.outcome === "success") {
      destination.pathname = "/payment-success";
    } else {
      destination.pathname = "/payment-failed";
    }
    destination.searchParams.set("tx_ref", txRef);
    return res.redirect(302, destination.toString());
  } catch (error) {
    console.error(
      "Chapa return error:",
      error.response?.data || error.message || error,
    );

    if (returnToMemberWeb && process.env.MEMBER_WEB_URL && typeof txRef === "string") {
      try {
        const memberWebUrl = new URL(process.env.MEMBER_WEB_URL);
        if (memberWebUrl.protocol === "https:") {
          const destination = new URL("/booking/confirmation", memberWebUrl);
          destination.searchParams.set("status", "verification_error");
          destination.searchParams.set("tx_ref", txRef);
          return res.redirect(302, destination.toString());
        }
      } catch {
        // Fall through to the existing portal pending page when member URL is invalid.
      }
    }
    if (process.env.FRONTEND_URL) {
      const destination = new URL("/payment-pending", process.env.FRONTEND_URL);
      destination.searchParams.set("status", "verification_error");
      if (typeof txRef === "string") {
        destination.searchParams.set("tx_ref", txRef);
      }
      return res.redirect(302, destination.toString());
    }

    return res
      .status(500)
      .send(
        "We could not verify this payment yet. Return to the app and check payment status.",
      );
  }
};

const chapaWebhookController = async (req, res) => {
  try {
    console.log("========================================");
    console.log(">>> CHAPA WEBHOOK RECEIVED");
    console.log("Time:", new Date().toISOString());
    console.log("========================================");

    const rawBody = req.rawBody;

    if (
      !rawBody ||
      !(Buffer.isBuffer(rawBody) || typeof rawBody === "string")
    ) {
      console.error("Webhook raw body is missing or invalid");

      return res.status(400).json({
        success: false,
        message: "Webhook raw body is missing or invalid",
      });
    }

    const signature =
      req.headers["x-chapa-signature"] || req.headers["chapa-signature"];

    if (typeof signature !== "string" || !signature.trim()) {
      return res.status(401).json({
        success: false,
        message: "Webhook signature is missing",
      });
    }

    const payload = typeof rawBody === "string" ? JSON.parse(rawBody) : rawBody;

    const result = await paymentService.handleChapaWebhook(
      payload,
      rawBody,
      signature,
    );

    return res.status(200).json({
      success: true,
      message: "Webhook processed successfully",
      result,
    });
  } catch (error) {
    console.error(
      "Chapa webhook error:",
      error.response?.data || error.message || error,
    );

    // A rejected or failed webhook must not be acknowledged as successful.
    const status = error.message?.toLowerCase().includes("signature")
      ? 401
      : 500;

    return res.status(status).json({
      success: false,
      message:
        status === 401
          ? "Webhook signature verification failed"
          : "Webhook processing failed",
    });
  }
};

const verifyPaymentController = async (req, res) => {
  try {
    const { txRef } = req.params;

    if (typeof txRef !== "string" || !txRef.trim()) {
      return res.status(400).json({
        success: false,
        message: "Transaction reference is required",
      });
    }

    const result = await paymentService.checkPaymentStatus(txRef, req.user.id);

    return res.status(200).json({
      success: true,
      result,
    });
  } catch (error) {
    console.error("Payment status check error:", {
      message: error.message,
      stack: error.stack,
      response: error.response?.data,
    });

    return res.status(getHttpStatus(error)).json({
      success: false,
      message: getPaymentErrorMessage(error, "Failed to verify payment"),
    });
  }
};

const paymentHistoryController = async (req, res) => {
  try {
    const payments = await paymentService.getMemberPaymentHistory(req.user.id);
    return res.status(200).json({ success: true, payments });
  } catch (error) {
    console.error("Payment history error:", error.message || error);
    return res.status(500).json({
      success: false,
      message: "Failed to load payment history",
    });
  }
};

const initializeTrainerSessionPaymentController = async (req, res) => {
  try {
    const trainerSessionId = Number(req.body.trainerSessionId);

    if (!trainerSessionId || Number.isNaN(trainerSessionId)) {
      return res.status(400).json({
        success: false,
        message: "Valid trainerSessionId is required",
      });
    }

    const payment = await paymentService.initializeTrainerSessionPayment(
      trainerSessionId,
      req.user.id,
    );

    return res.status(201).json({
      success: true,
      message: "Trainer session payment initialized successfully",
      checkoutUrl: payment.chapaCheckoutUrl,
      txRef: payment.chapaTxRef,
      payment,
    });
  } catch (error) {
    console.error(
      "Initialize Trainer Session Payment Error:",
      error.response?.data || error.message || error,
    );

    return res.status(400).json({
      success: false,
      message: getPaymentErrorMessage(
        error,
        "Failed to initialize trainer session payment",
      ),
    });
  }
};

module.exports = {
  initializePaymentController,
  initializeTrainerSessionPaymentController,
  chapaCallbackController,
  chapaReturnController,
  chapaWebhookController,
  verifyPaymentController,
  paymentHistoryController,
};
