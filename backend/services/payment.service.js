const axios = require("axios");
const crypto = require("crypto");
const prisma = require("../config/prisma");
const { notifyBookingConfirmed } = require("./pushNotification.service");
const {
  bookingTransitionsFromPayment,
} = require("../config/bookingTransitions");
const {
  getOrderExpiryMinutes,
  expireStale,
  getUsedCapacity,
} = require("./bookingHelpers.service");
const { getNumberSetting } = require("./platformSetting.service");
const { ensureChatThread } = require("./chatThread.service");
const { creditConsultationEarning, creditGymBookingLedger } = require("./earning.service");
const { addDays } = require("../utils/time");

const CHAPA_BASE_URL = "https://api.chapa.co/v1";
const DEFAULT_CONSULTATION_CHAT_DAYS = 30;

const validateId = (value, fieldName = "ID") => {
  const id = Number(value);

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new Error(`Invalid ${fieldName}`);
  }

  return id;
};

const getPaymentErrorMessage = (error) => {
  const responseData = error.response?.data;
  const message = responseData?.message ?? responseData?.error ?? responseData;

  if (typeof message === "string" && message.trim()) {
    return message;
  }

  if (message && typeof message === "object") {
    try {
      return JSON.stringify(message);
    } catch {
      return error.message || "Chapa payment initialization failed";
    }
  }

  return error.message || "Chapa payment initialization failed";
};

const getChapaData = (verification) => verification?.data ?? {};

const getChapaStatus = (verification) =>
  String(getChapaData(verification).status ?? "").toLowerCase();

const getPaymentOutcome = (status) => {
  if (status === "success") return "success";

  if (["failed", "cancelled", "failed/cancelled"].includes(status)) {
    return "failed";
  }

  return "pending";
};

const amountsMatch = (first, second) => {
  const a = Number(first);
  const b = Number(second);

  return (
    Number.isFinite(a) &&
    Number.isFinite(b) &&
    Math.round(a * 100) === Math.round(b * 100)
  );
};

const getConsultationChatDays = async () => {
  let configured;

  try {
    configured = await getNumberSetting("CONSULTATION_CHAT_DAYS");
  } catch (error) {
    console.error("Could not read consultation chat setting:", error.message);

    configured =
      Number(process.env.CONSULTATION_CHAT_DAYS) ||
      DEFAULT_CONSULTATION_CHAT_DAYS;
  }

  if (!Number.isInteger(configured) || configured <= 0) {
    throw new Error("CONSULTATION_CHAT_DAYS must be a positive integer");
  }

  return configured;
};

const getSessionMinutes = async () => {
  const minutes = await getNumberSetting("SESSION_MINUTES");

  if (!Number.isInteger(minutes) || minutes <= 0) {
    throw new Error("SESSION_MINUTES must be a positive integer");
  }

  return minutes;
};

const validateVerifiedTransaction = (verification, payment, txRef) => {
  const data = getChapaData(verification);

  if (!data || typeof data !== "object") {
    throw new Error("Invalid Chapa verification response");
  }

  if (!data.tx_ref || data.tx_ref !== txRef) {
    throw new Error("Verified Chapa transaction reference does not match");
  }

  if (data.amount === undefined || data.amount === null) {
    throw new Error("Chapa verification response is missing the amount");
  }

  if (!amountsMatch(data.amount, payment.amount)) {
    throw new Error("Verified Chapa amount does not match payment amount");
  }

  if (String(data.currency ?? "").toUpperCase() !== "ETB") {
    throw new Error("Verified Chapa currency does not match ETB");
  }
};

/* -------------------------------------------------------------------------- */
/* Record payment initialization failure                                      */
/* -------------------------------------------------------------------------- */

const recordInitializationFailure = async ({
  bookingId,
  userId,
  amount,
  txRef,
}) => {
  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new Error("Booking not found");
    }

    const existingPayment = await tx.payment.findUnique({
      where: { bookingId },
    });

    if (existingPayment?.status === "success") {
      return {
        payment: existingPayment,
        booking,
      };
    }

    const payment = await tx.payment.upsert({
      where: { bookingId },
      update: {
        amount,
        chapaTxRef: txRef,
        chapaCheckoutUrl: null,
        status: "failed",
      },
      create: {
        userId,
        bookingId,
        amount,
        chapaTxRef: txRef,
        chapaCheckoutUrl: null,
        currency: "ETB",
        status: "failed",
      },
    });

    const nextStatus = bookingTransitionsFromPayment[booking.status]?.failed;

    let updatedBooking = booking;

    if (
      nextStatus &&
      nextStatus !== booking.status &&
      !["cancelled", "expired", "confirmed", "checked_in"].includes(
        booking.status,
      )
    ) {
      updatedBooking = await tx.booking.update({
        where: { id: bookingId },
        data: { status: nextStatus },
      });
    }

    return {
      payment,
      booking: updatedBooking,
    };
  });
};
/* -------------------------------------------------------------------------- */
/* Chapa payment initialization                                               */
/* -------------------------------------------------------------------------- */
const initializePayment = async (bookingId, userId, options = {}) => {
  if (!process.env.CHAPA_SECRET_KEY) {
    throw new Error("CHAPA_SECRET_KEY is missing");
  }

  if (!process.env.CHAPA_CALLBACK_URL || !process.env.CHAPA_RETURN_URL) {
    throw new Error("Chapa callback and return URLs must be configured");
  }

  bookingId = validateId(bookingId, "booking ID");
  userId = validateId(userId, "user ID");

  if (
    options.returnToApp !== undefined &&
    typeof options.returnToApp !== "boolean"
  ) {
    throw new Error("Invalid payment return preference");
  }
  if (
    options.returnToMemberWeb !== undefined &&
    typeof options.returnToMemberWeb !== "boolean"
  ) {
    throw new Error("Invalid payment return preference");
  }
  if (options.returnToApp === true && options.returnToMemberWeb === true) {
    throw new Error("Conflicting payment return preferences");
  }

  if (options.returnToApp === true) {
    if (!process.env.MOBILE_RETURN_URL) {
      throw new Error("MOBILE_RETURN_URL is required for mobile payments");
    }

    const mobileReturnUrl = new URL(process.env.MOBILE_RETURN_URL);
    if (mobileReturnUrl.protocol !== "gym-mobile:") {
      throw new Error("MOBILE_RETURN_URL must use the gym-mobile scheme");
    }
  }

  await expireStale(prisma, { userId });

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      package: true,
      user: true,
      payment: true,
      order: {
        select: {
          id: true,
          totalAmount: true,
        },
      },
    },
  });

  if (!booking) {
    throw new Error("Booking not found");
  }

  if (booking.userId !== userId) {
    throw new Error("Access denied");
  }

  if (!["pending", "payment_failed"].includes(booking.status)) {
    throw new Error(`Cannot pay for a booking with status ${booking.status}`);
  }

  if (!booking.order && !booking.package) {
    throw new Error("Booking has neither an order nor a gym package");
  }

  if (!booking.user) {
    throw new Error("Booking user not found");
  }

  if (booking.payment?.status === "success") {
    throw new Error("This booking has already been paid");
  }

  const amount = booking.order
    ? Number(booking.order.totalAmount)
    : Number(booking.package.price);

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Invalid payment amount");
  }

  const txRef = `booking-${bookingId}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;

  const callbackUrl = new URL(process.env.CHAPA_CALLBACK_URL);
  const returnUrl = new URL(process.env.CHAPA_RETURN_URL);

  if (
    !["http:", "https:"].includes(callbackUrl.protocol) ||
    !["http:", "https:"].includes(returnUrl.protocol)
  ) {
    throw new Error("Chapa callback and return URLs must use HTTP or HTTPS");
  }

  if (callbackUrl.toString() === returnUrl.toString()) {
    throw new Error("Chapa callback and return URLs must be different");
  }

  if (
    process.env.NODE_ENV === "production" &&
    (callbackUrl.protocol !== "https:" || returnUrl.protocol !== "https:")
  ) {
    throw new Error("Chapa callback and return URLs must use HTTPS in production");
  }

  returnUrl.searchParams.set("tx_ref", txRef);
  if (options.returnToApp === true) {
    returnUrl.searchParams.set("return_to_app", "1");
  } else {
    returnUrl.searchParams.delete("return_to_app");
  }
  if (options.returnToMemberWeb === true) {
    returnUrl.searchParams.set("return_to_member_web", "1");
  } else {
    returnUrl.searchParams.delete("return_to_member_web");
  }

  let chapaResponse;

  try {
    chapaResponse = await axios.post(
      `${CHAPA_BASE_URL}/transaction/initialize`,
      {
        amount: amount.toFixed(2),
        currency: "ETB",
        email: booking.user.email,
        first_name: booking.user.name?.split(" ")[0] || "Member",
        last_name: booking.user.name?.split(" ").slice(1).join(" ") || "User",
        tx_ref: txRef,
        callback_url: callbackUrl.toString(),
        return_url: returnUrl.toString(),

        customization: {
          title: booking.order ? "Gym Order" : "Gym Booking",
          description: booking.order
            ? `Payment for order ${booking.order.id}`
            : `Payment for booking ${bookingId}`,
        },
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.CHAPA_SECRET_KEY}`,
          "Content-Type": "application/json",
        },
        timeout: 30000,
      },
    );
  } catch (error) {
    try {
      await recordInitializationFailure({
        bookingId,
        userId,
        amount,
        txRef,
      });
    } catch (databaseError) {
      console.error(
        "Failed to record payment initialization failure:",
        databaseError.message,
      );
    }

    throw new Error(getPaymentErrorMessage(error));
  }

  const checkoutUrl = chapaResponse.data?.data?.checkout_url;

  if (!checkoutUrl) {
    await recordInitializationFailure({
      bookingId,
      userId,
      amount,
      txRef,
    });

    throw new Error("Chapa did not return checkout URL");
  }

  return prisma.$transaction(async (tx) => {
    const currentBooking = await tx.booking.findUnique({
      where: { id: bookingId },
    });

    if (!currentBooking) {
      throw new Error("Booking not found");
    }

    if (!["pending", "payment_failed"].includes(currentBooking.status)) {
      throw new Error(
        `Cannot pay for a booking with status ${currentBooking.status}`,
      );
    }

    const existingPayment = await tx.payment.findUnique({
      where: { bookingId },
    });

    if (existingPayment?.status === "success") {
      throw new Error("This booking has already been paid");
    }

    return tx.payment.upsert({
      where: { bookingId },
      update: {
        amount,
        chapaTxRef: txRef,
        chapaCheckoutUrl: checkoutUrl,
        status: "pending",
      },
      create: {
        userId,
        bookingId,
        amount,
        currency: "ETB",
        chapaTxRef: txRef,
        chapaCheckoutUrl: checkoutUrl,
        status: "pending",
      },
    });
  });
};

/* -------------------------------------------------------------------------- */
/* Verify directly with Chapa                                                 */
/* -------------------------------------------------------------------------- */

const verifyChapaTransaction = async (txRef) => {
  if (!process.env.CHAPA_SECRET_KEY) {
    throw new Error("CHAPA_SECRET_KEY is missing");
  }

  if (typeof txRef !== "string" || !txRef.trim()) {
    throw new Error("Transaction reference is required");
  }

  const response = await axios.get(
    `${CHAPA_BASE_URL}/transaction/verify/${encodeURIComponent(txRef)}`,
    {
      headers: {
        Authorization: `Bearer ${process.env.CHAPA_SECRET_KEY}`,
        "Content-Type": "application/json",
      },
      timeout: 30000,
    },
  );

  return response.data;
};

/* -------------------------------------------------------------------------- */
/* Webhook signature                                                          */
/* -------------------------------------------------------------------------- */

const isValidWebhookSignature = (rawBody, signatureHeader) => {
  if (!rawBody || !signatureHeader || !process.env.CHAPA_WEBHOOK_SECRET) {
    return false;
  }

  const body = Buffer.isBuffer(rawBody)
    ? rawBody
    : Buffer.from(String(rawBody), "utf8");

  const expectedHash = crypto
    .createHmac("sha256", process.env.CHAPA_WEBHOOK_SECRET)
    .update(body)
    .digest("hex");

  const expectedBuffer = Buffer.from(expectedHash, "utf8");
  const receivedBuffer = Buffer.from(String(signatureHeader), "utf8");

  if (expectedBuffer.length !== receivedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
};

/* -------------------------------------------------------------------------- */
/* Entitlement activation                                                     */
/* -------------------------------------------------------------------------- */

const activateMemberPackage = async (tx, order, paidAt) => {
  if (!order) return;

  const memberPackage = await tx.memberPackage.findUnique({
    where: {
      purchaseBookingId: order.bookingId,
    },
    include: {
      package: true,
    },
  });

  const booking = await tx.booking.findUnique({
    where: { id: order.bookingId },
    select: { memberPackageId: true, package: true },
  });

  if (!booking?.package) return;

  if (booking.memberPackageId) {
    // A covered booking consumes its linked package; any separate entitlement
    // previously minted from that booking is invalid and must not stay active.
    if (
      memberPackage &&
      memberPackage.id !== booking.memberPackageId &&
      memberPackage.status === "ACTIVE"
    ) {
      await tx.memberPackage.update({
        where: { id: memberPackage.id },
        data: { status: "EXPIRED" },
      });
    }
    return;
  }

  if (!memberPackage) {
    // Older or in-flight orders may predate checkout creating the pending
    // entitlement. Create it at payment confirmation so the purchase is not
    // silently lost and the member appears in their gym's active-member list.
    await tx.memberPackage.create({
      data: {
        userId: order.userId,
        gymId: order.gymId,
        packageId: booking.package.id,
        purchaseBookingId: booking.id,
        startsAt: paidAt,
        endsAt: addDays(paidAt, booking.package.durationDays),
        maxVisits: booking.package.maxVisits,
        status: "ACTIVE",
      },
    });
    return;
  }

  if (memberPackage.status === "ACTIVE") {
    return;
  }

  if (!["PENDING", "EXPIRED"].includes(memberPackage.status)) {
    throw new Error(
      `Cannot activate gym package with status ${memberPackage.status}`,
    );
  }

  await tx.memberPackage.update({
    where: {
      id: memberPackage.id,
    },
    data: {
      status: "ACTIVE",
      startsAt: paidAt,
      endsAt: addDays(paidAt, memberPackage.package.durationDays),
    },
  });
};

const activateProviderPackagePurchases = async (tx, order, paidAt) => {
  if (!order) return;

  const items = await tx.orderItem.findMany({
    where: {
      orderId: order.id,
      type: "PROVIDER_PACKAGE",
    },
    include: {
      providerPackage: true,
      purchase: true,
    },
  });
  if (items.length === 0) return;
  const sessionMinutes = await getSessionMinutes();

  for (const item of items) {
    const providerPackage = item.providerPackage;

    if (!providerPackage) {
      throw new Error(`Provider package missing for order item ${item.id}`);
    }

    const providerId = item.providerId ?? providerPackage.providerId;

    let purchase = item.purchase;

    if (!purchase) {
      purchase = await tx.providerPackagePurchase.create({
        data: {
          userId: order.userId,
          providerId,
          providerPackageId: providerPackage.id,
          orderItemId: item.id,
          packageName: providerPackage.name,
          sessionsTotal: providerPackage.sessionCount,
          pricePaid: item.amount,
          expiresAt: addDays(paidAt, providerPackage.validityDays),
          status: "ACTIVE",
        },
      });
    } else if (purchase.status !== "ACTIVE") {
      if (!["PENDING", "EXPIRED"].includes(purchase.status)) {
        throw new Error(
          `Cannot activate provider package purchase in status ${purchase.status}`,
        );
      }

      purchase = await tx.providerPackagePurchase.update({
        where: {
          id: purchase.id,
        },
        data: {
          status: "ACTIVE",
          expiresAt: addDays(paidAt, providerPackage.validityDays),
        },
      });
    }

    const sessions = await tx.trainingSession.findMany({
      where: {
        purchaseId: purchase.id,
        bookingId: order.bookingId,
      },
    });

    for (const session of sessions) {
      if (session.status === "SCHEDULED") continue;

      if (!["HELD", "CANCELLED"].includes(session.status)) {
        throw new Error(
          `Cannot schedule training session in status ${session.status}`,
        );
      }

      const startsAt = session.startsAt;

      const endsAt =
        session.endsAt ||
        new Date(startsAt.getTime() + sessionMinutes * 60 * 1000);

      await tx.trainingSession.update({
        where: {
          id: session.id,
        },
        data: {
          status: "SCHEDULED",
          startsAt,
          endsAt,
          cancelledAt: null,
        },
      });
    }

    await ensureChatThread(tx, order.userId, providerId);
  }
};

/* -------------------------------------------------------------------------- */
/* Consultation assignment                                                    */
/* -------------------------------------------------------------------------- */

const selectConsultant = async (tx, requestedConsultantId) => {
  const consultants = await tx.provider.findMany({
    where: {
      type: "NUTRITION_CONSULTANT",
      // A consultant explicitly selected and persisted at checkout remains
      // valid for that in-flight purchase if later deactivated. New automatic
      // assignments still use active consultants only.
      ...(!requestedConsultantId ? { isActive: true } : {}),
      ...(requestedConsultantId ? { id: requestedConsultantId } : {}),
    },
    select: {
      id: true,
      chatDays: true,
    },
  });

  if (!consultants.length) {
    throw new Error("No active nutrition consultants available");
  }

  if (requestedConsultantId) {
    return consultants[0];
  }

  const counts = await tx.consultationAccess.groupBy({
    by: ["consultantId"],
    where: {
      consultantId: {
        in: consultants.map((item) => item.id),
      },
      status: "ACTIVE",
    },
    _count: {
      _all: true,
    },
  });

  const accessCounts = new Map(
    counts.map((item) => [item.consultantId, item._count._all]),
  );

  const minimum = Math.min(
    ...consultants.map((item) => accessCounts.get(item.id) ?? 0),
  );

  const leastBusy = consultants.filter(
    (item) => (accessCounts.get(item.id) ?? 0) === minimum,
  );

  return leastBusy[Math.floor(Math.random() * leastBusy.length)];
};

const activateConsultations = async (tx, order, paidAt) => {
  if (!order) return;

  const items = await tx.orderItem.findMany({
    where: {
      orderId: order.id,
      type: "CONSULTATION",
    },
    include: {
      consultation: true,
    },
  });

  if (!items.length) return;

  const gymBooking = await tx.booking.findUnique({
    where: { id: order.bookingId },
    select: { package: { select: { durationDays: true } } },
  });
  const defaultChatDays =
    gymBooking?.package?.durationDays ?? (await getConsultationChatDays());

  for (const item of items) {
    let access = item.consultation;

    if (access?.status === "ACTIVE") {
      if (!access.consultantId) {
        throw new Error(
          `Active consultation ${access.id} has no assigned consultant`,
        );
      }

      await ensureChatThread(tx, access.userId, access.consultantId);

      await creditConsultationEarning(tx, item.id, access.consultantId);

      continue;
    }

    if (access && !["PENDING", "EXPIRED"].includes(access.status)) {
      throw new Error(
        `Cannot activate consultation in status ${access.status}`,
      );
    }

    const consultant = await selectConsultant(tx, item.providerId ?? null);
    const chatDays = consultant.chatDays ?? defaultChatDays;

    const data = {
      consultantId: consultant.id,
      status: "ACTIVE",
      assignedAt: paidAt,
      startsAt: paidAt,
      expiresAt: addDays(paidAt, chatDays),
    };

    if (!access) {
      access = await tx.consultationAccess.create({
        data: {
          userId: order.userId,
          orderItemId: item.id,
          ...data,
        },
      });
    } else {
      access = await tx.consultationAccess.update({
        where: {
          id: access.id,
        },
        data,
      });
    }

    await tx.orderItem.update({
      where: {
        id: item.id,
      },
      data: {
        providerId: consultant.id,
      },
    });

    await ensureChatThread(tx, access.userId, consultant.id);

    await creditConsultationEarning(tx, item.id, consultant.id);
  }
};

/* -------------------------------------------------------------------------- */
/* Locking and late-payment availability checks                               */
/* -------------------------------------------------------------------------- */

const lockGym = async (tx, gymId) => {
  await tx.$queryRawUnsafe(
    'SELECT "id" FROM "Gym" WHERE "id" = $1 FOR UPDATE',
    gymId,
  );
};

const lockProvider = async (tx, providerId) => {
  await tx.$queryRawUnsafe(
    'SELECT "id" FROM "Provider" WHERE "id" = $1 FOR UPDATE',
    providerId,
  );
};

const canHonorLatePayment = async (tx, booking) => {
  const now = new Date();
  if (booking.slotStart <= now || booking.slotEnd <= now) return false;

  await lockGym(tx, booking.gymId);

  const gym = await tx.gym.findUnique({
    where: {
      id: booking.gymId,
    },
    select: {
      id: true,
      capacity: true,
      isActive: true,
    },
  });

  if (!gym || !gym.isActive) return false;

  const usedCapacity = await getUsedCapacity(
    tx,
    booking.gymId,
    booking.slotStart,
    booking.slotEnd,
  );

  if (usedCapacity + booking.headcount > gym.capacity) {
    return false;
  }

  const providerItems = booking.order
    ? await tx.orderItem.findMany({
        where: {
          orderId: booking.order.id,
          type: "PROVIDER_PACKAGE",
        },
        include: {
          providerPackage: true,
        },
      })
    : [];

  for (const item of providerItems) {
    const providerPackage = item.providerPackage;

    if (!providerPackage || !providerPackage.isActive) {
      return false;
    }

    const providerId = item.providerId ?? providerPackage.providerId;

    if (providerPackage.providerId !== providerId) {
      return false;
    }

    await lockProvider(tx, providerId);

    const provider = await tx.provider.findUnique({
      where: {
        id: providerId,
      },
      select: {
        id: true,
        gymId: true,
        isActive: true,
        type: true,
      },
    });

    if (
      !provider ||
      !provider.isActive ||
      provider.gymId !== booking.gymId ||
      !["TRAINER", "PHYSIOTHERAPIST"].includes(provider.type)
    ) {
      return false;
    }

    const sessions = await tx.trainingSession.findMany({
      where: {
        bookingId: booking.id,
        providerId,
      },
      select: {
        startsAt: true,
        endsAt: true,
      },
    });

    if (!sessions.length) return false;

    for (const session of sessions) {
      const conflictingSession = await tx.trainingSession.findFirst({
        where: {
          providerId,
          bookingId: {
            not: booking.id,
          },
          status: {
            in: ["HELD", "SCHEDULED"],
          },
          startsAt: {
            lt: session.endsAt,
          },
          endsAt: {
            gt: session.startsAt,
          },
        },
        select: {
          id: true,
        },
      });

      if (conflictingSession) return false;
    }
  }

  return true;
};

/* -------------------------------------------------------------------------- */
/* Shared successful confirmation                                             */
/* -------------------------------------------------------------------------- */

const confirmOrderInTransaction = async (tx, booking, order, paidAt) => {
  let updatedBooking = booking;

  if (booking.status !== "confirmed" && booking.status !== "checked_in") {
    const nextStatus = bookingTransitionsFromPayment[booking.status]?.success;

    if (nextStatus) {
      const data = {
        status: nextStatus,
      };

      if (!booking.qrCode) {
        data.qrCode = crypto.randomUUID();
      }

      updatedBooking = await tx.booking.update({
        where: {
          id: booking.id,
        },
        data,
      });
    } else if (["expired", "cancelled"].includes(booking.status)) {
      updatedBooking = await tx.booking.update({
        where: {
          id: booking.id,
        },
        data: {
          status: "confirmed",
          ...(booking.qrCode ? {} : { qrCode: crypto.randomUUID() }),
        },
      });
    } else {
      throw new Error(
        `No valid confirmation transition from booking status "${booking.status}"`,
      );
    }
  }

  if (order) {
    await creditGymBookingLedger(tx, order);
    await activateMemberPackage(tx, order, paidAt);
    await activateProviderPackagePurchases(tx, order, paidAt);
    await activateConsultations(tx, order, paidAt);
  }

  return updatedBooking;
};

const confirmFreeCheckout = async (bookingId, userId) => {
  bookingId = validateId(bookingId, "booking ID");
  userId = validateId(userId, "user ID");

  const result = await prisma.$transaction(
    async (tx) => {
      const booking = await tx.booking.findUnique({
        where: {
          id: bookingId,
        },
        include: {
          order: true,
        },
      });

      if (!booking) {
        throw new Error("Booking not found");
      }

      if (booking.userId !== userId) {
        throw new Error("Access denied");
      }

      if (!booking.order) {
        throw new Error("Order not found for free checkout");
      }

      if (Number(booking.order.totalAmount) !== 0) {
        throw new Error("Cannot confirm a non-zero order as free");
      }

      if (
        ["cancelled", "expired"].includes(booking.status) &&
        !(await canHonorLatePayment(tx, booking))
      ) {
        throw new Error("The booking is no longer available");
      }

      const confirmedBooking = await confirmOrderInTransaction(
        tx,
        booking,
        booking.order,
        new Date(),
      );

      return {
        booking: confirmedBooking,
        orderId: booking.order.id,
        status: "PAID",
        totalAmount: 0,
        checkoutUrl: null,
      };
    },
    {
      maxWait: 10000,
      timeout: 30000,
    },
  );
  if (result.booking?.status === "confirmed") {
    void notifyBookingConfirmed(result.booking.id).catch((error) => console.error("[Booking Confirmation Push] Failed:", error.message));
  }
  return result;
};

const processPaymentResult = async (txRef) => {
  if (typeof txRef !== "string" || !txRef.trim()) {
    throw new Error("Transaction reference is required");
  }

  const payment = await prisma.payment.findUnique({
    where: { chapaTxRef: txRef },
    include: { booking: true },
  });

  if (!payment) {
    throw new Error("Payment not found");
  }

  // Local failure/expiry is not proof of the gateway outcome. Always verify
  // with Chapa so a late success can be honored or sent for refund review.

  const verification = await verifyChapaTransaction(txRef);
  const chapaStatus = getChapaStatus(verification);
  const outcome = getPaymentOutcome(chapaStatus);

  if (outcome === "success") {
    validateVerifiedTransaction(verification, payment, txRef);
  }

  // Keep the rest of your existing function unchanged.

  if (outcome === "pending") {
    const currentPayment = await prisma.payment.findUnique({
      where: {
        id: payment.id,
      },
      include: {
        booking: true,
      },
    });

    return {
      payment: currentPayment,
      booking: currentPayment?.booking ?? null,
      chapaStatus,
      outcome,
    };
  }

  const result = await prisma.$transaction(
    async (tx) => {
      await tx.$queryRawUnsafe(
        'SELECT "id" FROM "Payment" WHERE "id" = $1 FOR UPDATE',
        payment.id,
      );

      const currentPayment = await tx.payment.findUnique({
        where: {
          id: payment.id,
        },
      });

      if (!currentPayment) {
        throw new Error("Payment not found");
      }

      const initialBooking = await tx.booking.findUnique({
        where: {
          id: currentPayment.bookingId,
        },
      });

      if (!initialBooking) {
        throw new Error("Booking not found");
      }

      if (currentPayment.status === "success") {
        return {
          payment: currentPayment,
          booking: initialBooking,
          chapaStatus,
          outcome: "success",
        };
      }

      if (outcome === "failed") {
        await tx.payment.update({
          where: {
            id: currentPayment.id,
          },
          data: {
            status: "failed",
          },
        });

        const nextStatus =
          bookingTransitionsFromPayment[initialBooking.status]?.failed;

        let updatedBooking = initialBooking;

        if (
          nextStatus &&
          !["cancelled", "expired", "confirmed", "checked_in"].includes(
            initialBooking.status,
          )
        ) {
          updatedBooking = await tx.booking.update({
            where: {
              id: initialBooking.id,
            },
            data: {
              status: nextStatus,
            },
          });
        }

        const updatedPayment = await tx.payment.findUnique({
          where: {
            id: currentPayment.id,
          },
        });

        return {
          payment: updatedPayment,
          booking: updatedBooking,
          chapaStatus,
          outcome: "failed",
        };
      }

      await expireStale(tx, {
        gymId: initialBooking.gymId,
      });

      const booking = await tx.booking.findUnique({
        where: {
          id: currentPayment.bookingId,
        },
        include: {
          order: {
            include: {
              items: true,
            },
          },
        },
      });

      if (!booking) {
        throw new Error("Booking not found");
      }

      if (
        ["expired", "cancelled"].includes(booking.status) &&
        !(await canHonorLatePayment(tx, booking))
      ) {
        await tx.payment.update({
          where: {
            id: currentPayment.id,
          },
          data: {
            status: "success",
          },
        });

        if (booking.order) {
          await tx.order.update({
            where: {
              id: booking.order.id,
            },
            data: {
              needsManualRefund: true,
              refundNote:
                `Chapa reported successful payment for a ${booking.status} booking, ` +
                "but the booking could not be honored. Review and refund manually.",
            },
          });
        }

        const updatedPayment = await tx.payment.findUnique({
          where: {
            id: currentPayment.id,
          },
        });

        return {
          payment: updatedPayment,
          booking,
          chapaStatus,
          outcome: "success",
          needsManualRefund: true,
        };
      }

      await tx.payment.update({
        where: {
          id: currentPayment.id,
        },
        data: {
          status: "success",
        },
      });

      const updatedBooking = await confirmOrderInTransaction(
        tx,
        booking,
        booking.order,
        new Date(),
      );

      const updatedPayment = await tx.payment.findUnique({
        where: {
          id: currentPayment.id,
        },
      });

      return {
        payment: updatedPayment,
        booking: updatedBooking,
        chapaStatus,
        outcome: "success",
      };
    },
    {
      maxWait: 10000,
      timeout: 30000,
    },
  );
  if (result.outcome === "success" && result.booking?.status === "confirmed") {
    void notifyBookingConfirmed(result.booking.id).catch((error) => console.error("[Booking Confirmation Push] Failed:", error.message));
  }
  return result;
};

/* -------------------------------------------------------------------------- */
/* Chapa webhook                                                              */
/* Supports controller signature: (parsedPayload, rawBody, signature).        */
/* -------------------------------------------------------------------------- */

const handleChapaWebhook = async (
  payloadOrRawBody,
  rawBodyOrSignature,
  maybeSignature,
) => {
  const rawBody =
    maybeSignature === undefined ? payloadOrRawBody : rawBodyOrSignature;

  const signatureHeader =
    maybeSignature === undefined ? rawBodyOrSignature : maybeSignature;

  if (!isValidWebhookSignature(rawBody, signatureHeader)) {
    throw new Error("Invalid webhook signature");
  }

  let event = payloadOrRawBody;

  if (!event || typeof event !== "object" || Buffer.isBuffer(event)) {
    try {
      event = JSON.parse(
        Buffer.isBuffer(rawBody) ? rawBody.toString("utf8") : String(rawBody),
      );
    } catch {
      throw new Error("Invalid webhook JSON");
    }
  }

  const txRef = event?.tx_ref || event?.trx_ref || event?.data?.tx_ref;

  if (typeof txRef !== "string" || !txRef.trim()) {
    throw new Error("Webhook payload missing tx_ref");
  }

  return processPaymentResult(txRef);
};

/* -------------------------------------------------------------------------- */
/* Check payment status for the authenticated owner                           */
/* -------------------------------------------------------------------------- */

const checkPaymentStatus = async (txRef, userId) => {
  if (typeof txRef !== "string" || !txRef.trim()) {
    throw new Error("Transaction reference is required");
  }

  userId = validateId(userId, "user ID");

  // Fetch the payment and its associated booking.

  let payment = await prisma.payment.findUnique({
    where: {
      chapaTxRef: txRef,
    },
    include: {
      booking: {
        include: {
          order: { select: { needsManualRefund: true } },
        },
      },
    },
  });

  if (!payment) {
    throw new Error("Payment not found");
  }

  // A member can only check their own payment.
  if (payment.userId !== userId) {
    throw new Error("Access denied");
  }

  // A successful payment has already been verified.
  // Return its existing state without contacting Chapa again.
  // Report the locally stored status without inventing a Chapa result.
  if (payment.status === "success") {
    return {
      localStatus: "success",
      paymentAmount: payment.amount.toString(),
      chapaStatus: null,
      bookingStatus: payment.booking?.status ?? null,
      qrCode: payment.booking?.qrCode ?? null,
      expired: payment.booking?.status === "expired",
      ...(payment.booking?.order?.needsManualRefund ? { needsManualRefund: true } : {}),
      verificationNote:
        "Local payment is marked successful; current Chapa status was not checked.",
    };
  }

  // Expire stale pending bookings before checking their payment.
  if (payment.status === "pending" && payment.booking?.status === "pending") {
    const expiryMinutes = await getOrderExpiryMinutes();

    if (!Number.isFinite(expiryMinutes) || expiryMinutes <= 0) {
      throw new Error("Invalid order expiry setting");
    }

    const expiryCutoff = new Date(Date.now() - expiryMinutes * 60 * 1000);

    if (payment.booking.createdAt < expiryCutoff) {
      await prisma.$transaction(
        async (tx) => {
          await expireStale(tx, {
            gymId: payment.booking.gymId,
          });

          // Expiry releases the booking hold, but it does not establish the
          // payment provider's outcome. Keep expired payments verifiable.
        },
        {
          maxWait: 10000,
          timeout: 30000,
        },
      );
    }
  }

  // Refresh the payment after expiry handling.

  payment = await prisma.payment.findUnique({
    where: {
      chapaTxRef: txRef,
    },
    include: {
      booking: {
        include: {
          order: { select: { needsManualRefund: true } },
        },
      },
    },
  });

  if (!payment) {
    throw new Error("Payment not found");
  }

  // Expiry handling can change pending to expired, but the gateway remains
  // authoritative for whether funds were captured.
  if (payment.status === "success") {
    return {
      localStatus: "success",
      paymentAmount: payment.amount.toString(),
      chapaStatus: null,
      bookingStatus: payment.booking?.status ?? null,
      qrCode: payment.booking?.qrCode ?? null,
      expired: payment.booking?.status === "expired",
      ...(payment.booking?.order?.needsManualRefund ? { needsManualRefund: true } : {}),
      verificationNote:
        "Local payment is marked successful; current Chapa status was not checked.",
    };
  }

  // Verify the payment with Chapa, including after local expiry.
  let result;

  try {
    result = await processPaymentResult(txRef);
  } catch (error) {
    console.error("Payment verification failed:", {
      message: error.message,
      status: error.response?.status,
      chapaMessage: error.response?.data?.message,
    });

    throw error;
  }

  const freshPayment = await prisma.payment.findUnique({
    where: {
      chapaTxRef: txRef,
    },
    include: {
      booking: true,
    },
  });

  if (!freshPayment) {
    throw new Error("Payment not found");
  }

  return {
    localStatus: result.payment?.status ?? freshPayment.status,
    paymentAmount: freshPayment.amount.toString(),
    chapaStatus: result.chapaStatus,
    bookingStatus: freshPayment.booking?.status ?? null,
    qrCode: freshPayment.booking?.qrCode ?? null,
    expired: freshPayment.booking?.status === "expired",
    ...(result.needsManualRefund ? { needsManualRefund: true } : {}),
  };
};

/* -------------------------------------------------------------------------- */
/* V2 compatibility methods                                                   */
/* -------------------------------------------------------------------------- */

/*
 * In V2, a TrainingSession is paid through its Order/provider-package
 * purchase. The supplied schema has no independent trainer-session payment
 * record, so this method fails clearly rather than using nonexistent fields.
 */

const initializeTrainerSessionPayment = async (trainerSessionId, userId) => {
  validateId(trainerSessionId, "trainer session ID");
  validateId(userId, "user ID");

  const session = await prisma.trainingSession.findUnique({
    where: {
      id: trainerSessionId,
    },
    include: {
      booking: {
        include: {
          order: true,
        },
      },
      purchase: true,
    },
  });

  if (!session) {
    throw new Error("Trainer session not found");
  }

  if (session.userId !== userId) {
    throw new Error("Access denied");
  }

  throw new Error(
    "Individual trainer-session payments are not supported in V2. " +
      "Pay for the associated provider-package order instead.",
  );
};

const processTrainerSessionPayment = async (txRef) => {
  if (typeof txRef !== "string" || !txRef.trim()) {
    throw new Error("Transaction reference is required");
  }

  return processPaymentResult(txRef);
};

/** Read-only member payment ledger with source records for a client timeline. */
const getMemberPaymentHistory = async (userId) => {
  const id = validateId(userId, "user ID");
  const payments = await prisma.payment.findMany({
    where: { userId: id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      bookingId: true,
      amount: true,
      currency: true,
      status: true,
      chapaTxRef: true,
      createdAt: true,
      updatedAt: true,
      booking: {
        select: {
          id: true,
          status: true,
          slotStart: true,
          slotEnd: true,
          createdAt: true,
          gym: { select: { id: true, name: true, address: true } },
          package: { select: { id: true, name: true, type: true } },
          order: {
            select: {
              id: true,
              totalAmount: true,
              needsManualRefund: true,
              refundNote: true,
              items: { select: { id: true, type: true, label: true, amount: true } },
            },
          },
        },
      },
    },
  });

  return payments.map(({ chapaTxRef, ...payment }) => ({
    ...payment,
    transactionReference: chapaTxRef,
  }));
};

/* -------------------------------------------------------------------------- */
/* Chapa refund support                                                       */
/* -------------------------------------------------------------------------- */

const refundChapaTransaction = async (txRef, amount) => {
  if (!process.env.CHAPA_SECRET_KEY) {
    throw new Error("CHAPA_SECRET_KEY is missing");
  }

  if (typeof txRef !== "string" || !txRef.trim()) {
    throw new Error("Transaction reference is required");
  }

  const body = {};

  if (amount !== undefined && amount !== null) {
    const parsedAmount = Number(amount);

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      throw new Error("Refund amount must be a positive number");
    }

    body.amount = parsedAmount.toFixed(2);
  }

  try {
    const response = await axios.post(
      `${CHAPA_BASE_URL}/refund/${encodeURIComponent(txRef)}`,
      body,
      {
        headers: {
          Authorization: `Bearer ${process.env.CHAPA_SECRET_KEY}`,
          "Content-Type": "application/json",
        },
        timeout: 30000,
      },
    );

    return response.data;
  } catch (error) {
    throw new Error(getPaymentErrorMessage(error));
  }
};

/* -------------------------------------------------------------------------- */
/* Exports                                                                    */
/* -------------------------------------------------------------------------- */

module.exports = {
  initializePayment,
  getMemberPaymentHistory,
  verifyChapaTransaction,
  checkPaymentStatus,
  processPaymentResult,
  handleChapaWebhook,
  activateMemberPackage,
  confirmFreeCheckout,
  refundChapaTransaction,
};
