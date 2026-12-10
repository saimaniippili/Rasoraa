import { describe, expect, it } from 'vitest';
import { calculateGstBreakup, DEFAULT_TAX_RULES, formatInvoiceNumber } from './billing.utils.js';

describe('GST & Invoice Billing Utilities', () => {
  it('computes 5% GST split evenly into 2.5% CGST and 2.5% SGST', () => {
    const result = calculateGstBreakup(100000, DEFAULT_TAX_RULES); // ₹1,000.00
    expect(result.subtotalPaise).toBe(100000);
    expect(result.cgstPaise).toBe(2500);
    expect(result.sgstPaise).toBe(2500);
    expect(result.taxPaise).toBe(5000);
    expect(result.totalPaise).toBe(105000);
  });

  it('applies discounts before service charge and GST', () => {
    const result = calculateGstBreakup(
      50000, // ₹500.00
      { gstRateBps: 500, cgstRateBps: 250, sgstRateBps: 250, serviceChargeBps: 1000 },
      10000, // ₹100.00 discount
    );
    expect(result.taxablePaise).toBe(40000);
    expect(result.serviceChargePaise).toBe(4000); // 10% of ₹400
    expect(result.cgstPaise).toBe(1100); // 2.5% of ₹440
    expect(result.sgstPaise).toBe(1100); // 2.5% of ₹440
    expect(result.totalPaise).toBe(46200);
  });

  it('formats sequential tax invoice numbers cleanly', () => {
    expect(formatInvoiceNumber('inv', 2026, 1)).toBe('INV-2026-00001');
    expect(formatInvoiceNumber('RSR', 2026, 42)).toBe('RSR-2026-00042');
  });
});
