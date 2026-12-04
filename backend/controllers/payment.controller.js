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

    const payment = await paymentService.initializePayment(
      bookingId,
      req.user.id,
      { returnToApp: req.body?.returnToApp === true },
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

  try {
    if (typeof txRef !== "string" || !txRef.trim()) {
      return res.status(400).send("Missing payment reference.");
    }

    // Chapa's redirect is navigation only; confirm status with Chapa first.
    const result = await paymentService.processPaymentResult(txRef);
    const status = result.needsManualRefund
      ? "review"
      : result.outcome || "pending";

    if (returnToApp) {
      if (!process.env.MOBILE_RETURN_URL) {
        throw new Error("MOBILE_RETURN_URL is not configured");
      }

      const destination = new URL(process.env.MOBILE_RETURN_URL);
      if (destination.protocol !== "gym-mobile:") {
        throw new Error("MOBILE_RETURN_URL must use the gym-mobile scheme");
      }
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

    if (returnToApp && process.env.MOBILE_RETURN_URL) {
      try {
        const destination = new URL(process.env.MOBILE_RETURN_URL);
        if (destination.protocol === "gym-mobile:") {
          if (typeof txRef === "string") {
            destination.searchParams.set("tx_ref", txRef);
          }
          destination.searchParams.set("status", "verification_error");
          return res.redirect(302, destination.toString());
        }
      } catch {
        // Fall through to the generic response when the configured app URL is invalid.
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
