import { describe, expect, it } from 'vitest';
import {
  haversineDistanceKm,
  isValidCoordinatePair,
  isValidIndianPincode,
} from './haversine.utils.js';

describe('Delivery Zone Utils (Haversine & Validation)', () => {
  const RASORAA_LAT = 11.9328;
  const RASORAA_LNG = 79.8315;

  it('computes ~0 km for the restaurant location itself', () => {
    expect(haversineDistanceKm(RASORAA_LAT, RASORAA_LNG, RASORAA_LAT, RASORAA_LNG)).toBe(0);
  });

  it('allows nearby White Town / Heritage Town locations within 7 km', () => {
    const distance = haversineDistanceKm(RASORAA_LAT, RASORAA_LNG, 11.9355, 79.8352);
    expect(distance).toBeLessThan(1.5);
  });

  it('rejects locations beyond 7 km (e.g., Auroville / outer Puducherry)', () => {
    const distance = haversineDistanceKm(RASORAA_LAT, RASORAA_LNG, 12.0069, 79.8105);
    expect(distance).toBeGreaterThan(7);
  });

  it('validates coordinate pairs and Indian pincodes', () => {
    expect(isValidCoordinatePair(11.9328, 79.8315)).toBe(true);
    expect(isValidCoordinatePair(0, 0)).toBe(false);
    expect(isValidCoordinatePair(95, 79.8315)).toBe(false);
    expect(isValidIndianPincode('605001')).toBe(true);
    expect(isValidIndianPincode('005001')).toBe(false);
    expect(isValidIndianPincode('60500')).toBe(false);
  });
});
