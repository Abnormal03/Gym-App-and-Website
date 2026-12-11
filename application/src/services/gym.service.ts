// src/services/gym.service.ts
import api from './api';
import { Availability, Gym, GymDetailsResponse, GymListResponse, GymSearchResponse } from '../types/gym.types';

const normalizeGymList = (payload: Gym[] | GymListResponse): Gym[] => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.gyms)) return payload.gyms;
  throw new Error('Gym list was missing from the server response. Refresh and try again.');
};

const normalizeGymDetails = (payload: unknown): Gym => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Gym details were missing from the server response. Refresh and try again.');
  }

  const response = payload as Partial<GymDetailsResponse> & Partial<Gym>;
  if (response.gymDetails) return response.gymDetails;
  if (!('success' in response)) return response as Gym;

  throw new Error('Gym details were missing from the server response. Refresh and try again.');
};

const isAvailability = (value: unknown): value is Availability =>
  Boolean(
    value &&
      typeof value === 'object' &&
      'available' in value &&
      typeof value.available === 'number' &&
      Number.isFinite(value.available) &&
      'capacity' in value &&
      typeof value.capacity === 'number' &&
      Number.isFinite(value.capacity) &&
      'booked' in value &&
      typeof value.booked === 'number' &&
      Number.isFinite(value.booked),
  );

const normalizeAvailability = (payload: unknown): Availability => {
  if (payload && typeof payload === 'object' && 'available' in payload) {
    const nestedAvailability = payload.available;
    if (isAvailability(nestedAvailability)) return nestedAvailability;
    if (isAvailability(payload)) return payload;
  }
  throw new Error('The server did not return complete availability details. Choose another time or try again.');
}

export const gymService = {
  getAll: async (): Promise<Gym[]> => {
    const response = await api.get('/gyms');
    return normalizeGymList(response as unknown as Gym[] | GymListResponse)
  },

  getById: async (id: number): Promise<Gym> => {
    const response = await api.get(`/gyms/${id}`);
    return normalizeGymDetails(response);
  },

  getAvailability: async (id: number, slotStart: string, slotEnd: string) =>{
    const response = await api.get(`/gyms/${id}/availability`, {
            params: { slot_start: slotStart, slot_end: slotEnd }
          })
    return normalizeAvailability(response as unknown)
  },
  searchGyms: async (name: string, location: String): Promise<GymSearchResponse>=>
    api.get(`/gyms/search`, {params:{name, location}})
    
};