import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { deleteItem, readItem, writeItem } from '../services/auth.storage';

// Key used to persist pending booking across app restarts (Option B)
const PENDING_BOOKING_KEY = 'pendingBooking';
const PENDING_ADDONS_KEY = 'pendingBookingAddons';

export interface PendingBooking {
  txRef: string | null;
  bookingId: number;
  expiresAt: string;
  gymName: string;
  packageName: string;
  packagePrice: number;
  totalAmount?: number;
  slotStart: string;
  slotEnd: string;
  checkoutUrl: string | null;
  bookingType?: 'SINGLE' | 'GROUP';
  headcount?: number;
  gymId?: number;
  packageId?: number;
}

export type PendingSupportChoice =
  | {
      type: 'trainer';
      assignmentMode?: 'RANDOM_GYM';
      id: number;
      name: string;
      packageId: number;
      packageName: string;
      price: number;
      firstSessionStartsAt?: string;
    }
  | {
      type: 'physiotherapist';
      id: number;
      name: string;
      packageId: number;
      packageName: string;
      price: number | null;
      firstSessionStartsAt?: string;
    };

export interface PendingNutritionChoice {
  id: number;
  name: string;
  price: number;
}

interface PendingAddons {
  gymId: number | null;
  supportChoice: PendingSupportChoice | null;
  nutritionChoice: PendingNutritionChoice | null;
  nutritionSkipped: boolean;
}

export interface BookingState {
  gymId: number | null;
  pendingAddonsGymId: number | null;
  gymName: string | null;
  packageId: number | null;
  packageName: string | null;
  packagePrice: number | null;
  totalAmount: number | null;
  slotStart: string | null;
  slotEnd: string | null;
  bookingId: number | null;
  txRef: string | null;
  checkoutUrl: string | null;
  expiresAt: string | null;
  durationHours: number | null;
  bookingType: 'SINGLE' | 'GROUP';
  headcount: number;
  supportChoice: PendingSupportChoice | null;
  nutritionChoice: PendingNutritionChoice | null;
  nutritionSkipped: boolean;
  setBookingDetails: (details: Partial<BookingState>) => void;
  saveSupportChoice: (choice: PendingSupportChoice) => Promise<void>;
  clearSupportChoice: () => Promise<void>;
  saveNutritionChoice: (choice: PendingNutritionChoice) => Promise<void>;
  clearNutritionChoice: () => Promise<void>;
  resetPendingAddons: () => Promise<void>;
  hydratePendingAddons: () => Promise<void>;
  savePendingBooking: (data: PendingBooking) => Promise<boolean>;
  loadPendingBooking: () => Promise<PendingBooking | null>;
  updatePendingPayment: (payment: { txRef: string; checkoutUrl: string }) => Promise<void>;
  clearPendingBooking: () => Promise<void>;
  reset: () => void;
}

const initialState = {
  gymId: null,
  gymName: null,
  packageId: null,
  packageName: null,
  packagePrice: null,
  totalAmount: null,
  slotStart: null,
  slotEnd: null,
  bookingId: null,
  txRef: null,
  checkoutUrl: null,
  expiresAt: null,
  durationHours: null,
  bookingType: 'SINGLE' as const,
  headcount: 1,
  supportChoice: null,
  nutritionChoice: null,
  nutritionSkipped: false,
  pendingAddonsGymId: null,
};

const isPendingAddons = (value: unknown): value is PendingAddons => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const addons = value as Record<string, unknown>;
  if (addons.gymId !== null && typeof addons.gymId !== 'number') return false;
  const support = addons.supportChoice;
  const nutrition = addons.nutritionChoice;
  const isRecord = (candidate: unknown): candidate is Record<string, unknown> =>
    candidate !== null &&
    typeof candidate === 'object' &&
    !Array.isArray(candidate);

  let supportValid = support === null;
  if (isRecord(support)) {
    supportValid =
      typeof support.id === 'number' &&
      typeof support.name === 'string' &&
      (typeof support.price === 'number' || support.price === null) &&
      (support.type === 'trainer' || support.type === 'physiotherapist');
    supportValid =
      supportValid &&
      typeof support.packageId === 'number' &&
      typeof support.packageName === 'string' &&
      (support.firstSessionStartsAt === undefined ||
        typeof support.firstSessionStartsAt === 'string');
    if (support.type === 'trainer') {
      supportValid = supportValid && typeof support.price === 'number';
    }
  }
  const nutritionValid =
    nutrition === null ||
    (isRecord(nutrition) &&
      typeof nutrition.id === 'number' &&
      typeof nutrition.name === 'string' &&
      typeof nutrition.price === 'number');

  return (
    supportValid &&
    nutritionValid &&
    (addons.gymId === null || typeof addons.gymId === 'number') &&
    typeof addons.nutritionSkipped === 'boolean'
  );
};

export const useBookingStore = create<BookingState>((set, get) => {
  let addonStorageQueue: Promise<void> = Promise.resolve();

  const updatePendingAddons = (
    update: (current: PendingAddons) => PendingAddons,
  ) => {
    const operation = addonStorageQueue.then(async () => {
      const current = {
        gymId: get().pendingAddonsGymId ?? get().gymId,
        supportChoice: get().supportChoice,
        nutritionChoice: get().nutritionChoice,
        nutritionSkipped: get().nutritionSkipped,
      };
      const next = update(current);
      await AsyncStorage.setItem(PENDING_ADDONS_KEY, JSON.stringify(next));
      const { gymId: pendingAddonsGymId, ...choices } = next;
      set({ ...choices, pendingAddonsGymId });
    });
    addonStorageQueue = operation.catch(() => undefined);
    return operation;
  };

  const clearAddonsForGym = (gymId: number | null) => {
    const next: PendingAddons = {
      gymId,
      supportChoice: null,
      nutritionChoice: null,
      nutritionSkipped: false,
    };
    set({
      supportChoice: null,
      nutritionChoice: null,
      nutritionSkipped: false,
      pendingAddonsGymId: gymId,
    });
    const operation = addonStorageQueue.then(() =>
      AsyncStorage.setItem(PENDING_ADDONS_KEY, JSON.stringify(next)),
    );
    addonStorageQueue = operation.catch(() => undefined);
    return operation;
  };

  return {
    ...initialState,

    setBookingDetails: (details) => {
      const currentGymId = get().gymId;
      const nextGymId = details.gymId ?? currentGymId;
      const gymChanged = nextGymId !== currentGymId;
      const addonsBelongToAnotherGym =
        nextGymId !== null &&
        get().pendingAddonsGymId !== null &&
        get().pendingAddonsGymId !== nextGymId;
      set((state) => ({
        ...state,
        ...details,
        ...(gymChanged && addonsBelongToAnotherGym
          ? {
              supportChoice: null,
              nutritionChoice: null,
              nutritionSkipped: false,
              pendingAddonsGymId: nextGymId,
            }
          : {}),
      }));
      if (gymChanged && addonsBelongToAnotherGym) {
        void clearAddonsForGym(nextGymId);
      }
    },

    saveSupportChoice: (supportChoice) =>
      updatePendingAddons((current) => ({ ...current, supportChoice })),

    clearSupportChoice: () =>
      updatePendingAddons((current) => ({ ...current, supportChoice: null })),

    saveNutritionChoice: (nutritionChoice) =>
      updatePendingAddons((current) => ({
        ...current,
        nutritionChoice,
        nutritionSkipped: false,
      })),

    clearNutritionChoice: () =>
      updatePendingAddons((current) => ({
        ...current,
        nutritionChoice: null,
        nutritionSkipped: true,
      })),

    resetPendingAddons: () =>
      updatePendingAddons(() => ({
        gymId: get().gymId,
        supportChoice: null,
        nutritionChoice: null,
        nutritionSkipped: false,
      })),

    hydratePendingAddons: async () => {
      const operation = addonStorageQueue.then(async () => {
        const raw = await AsyncStorage.getItem(PENDING_ADDONS_KEY);
        if (!raw) return;

        let addons: unknown = null;
        try {
          addons = JSON.parse(raw);
        } catch {
          addons = null;
        }
        if (!isPendingAddons(addons)) {
          await AsyncStorage.removeItem(PENDING_ADDONS_KEY);
          return;
        }
        const currentGymId = get().gymId;
        if (currentGymId !== null && addons.gymId !== currentGymId) {
          await AsyncStorage.removeItem(PENDING_ADDONS_KEY);
          clearAddonsForGym(currentGymId);
          return;
        }
        const { gymId: pendingAddonsGymId, ...choices } = addons;
        set({ ...choices, pendingAddonsGymId });
      });
      addonStorageQueue = operation.catch(() => undefined);
      await operation;
    },

    savePendingBooking: async (data) => {
      if (
        data.gymId != null &&
        get().pendingAddonsGymId != null &&
        get().pendingAddonsGymId !== data.gymId
      ) {
        await clearAddonsForGym(data.gymId);
      }
      await writeItem(PENDING_BOOKING_KEY, JSON.stringify(data));
      set({
        gymId: data.gymId ?? get().gymId,
        bookingId: data.bookingId,
        txRef: data.txRef,
        checkoutUrl: data.checkoutUrl,
        expiresAt: data.expiresAt,
        gymName: data.gymName,
        packageName: data.packageName,
        packagePrice: data.packagePrice,
        totalAmount: data.totalAmount ?? data.packagePrice,
        slotStart: data.slotStart,
        slotEnd: data.slotEnd,
        bookingType: data.bookingType ?? 'SINGLE',
        headcount: data.headcount ?? 1,
        packageId: data.packageId ?? get().packageId,
      });

      return true
    },

    loadPendingBooking: async () => {
      try {
        const raw = await readItem(PENDING_BOOKING_KEY);
        if (!raw) return null;
        return JSON.parse(raw) as PendingBooking;
      } catch {
        return null;
      }
    },

    updatePendingPayment: async ({ txRef, checkoutUrl }) => {
      const raw = await readItem(PENDING_BOOKING_KEY);
      if (!raw) throw new Error('No pending booking is available to retry.');
      const pending = JSON.parse(raw) as PendingBooking;
      const updated = { ...pending, txRef, checkoutUrl };
      await writeItem(PENDING_BOOKING_KEY, JSON.stringify(updated));
      set({ txRef, checkoutUrl });
    },

    clearPendingBooking: async () => {
      await deleteItem(PENDING_BOOKING_KEY);
      await AsyncStorage.removeItem(PENDING_ADDONS_KEY);
      set(initialState);
    },

    reset: () => set(initialState),
  };
});
