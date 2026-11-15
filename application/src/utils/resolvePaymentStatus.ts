// src/utils/resolvePaymentStatus.ts
import { PaymentStatus, VerifyPaymentResult } from '../types/booking.types';

export const resolvePaymentStatus = (
  result: VerifyPaymentResult,
): PaymentStatus => {

  if (result.needsManualRefund && (result.localStatus === 'success' || result.chapaStatus === 'success')) {
    return 'success';
  }

  if (result.expired || result.bookingStatus === 'expired') return 'expired';

  if (
    result.localStatus === 'success' ||
    result.chapaStatus === 'success' ||
    result.bookingStatus === 'confirmed'
  ) {
    return 'success';
  }

  if (result.localStatus === 'failed' || result.chapaStatus === 'failed') {
    return 'failed';
  }

  if (result.bookingStatus === 'cancelled') return 'failed';

  // Still waiting
  return 'pending';
};
