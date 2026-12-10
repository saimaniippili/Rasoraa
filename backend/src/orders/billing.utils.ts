export interface TaxRuleConfig {
  gstRateBps: number;
  cgstRateBps: number;
  sgstRateBps: number;
  serviceChargeBps: number;
}

export interface GstBreakup {
  subtotalPaise: number;
  discountPaise: number;
  taxablePaise: number;
  serviceChargePaise: number;
  gstRateBps: number;
  cgstPaise: number;
  sgstPaise: number;
  taxPaise: number;
  totalPaise: number;
}

export const DEFAULT_TAX_RULES: TaxRuleConfig = {
  gstRateBps: 500, // 5.00% GST
  cgstRateBps: 250, // 2.50% CGST
  sgstRateBps: 250, // 2.50% SGST
  serviceChargeBps: 0,
};

/**
 * Computes Indian GST (CGST + SGST) and optional service charge in integer paise.
 */
export function calculateGstBreakup(
  subtotalPaise: number,
  config: TaxRuleConfig = DEFAULT_TAX_RULES,
  discountPaise = 0,
): GstBreakup {
  const safeSubtotal = Math.max(0, Math.round(subtotalPaise));
  const safeDiscount = Math.min(safeSubtotal, Math.max(0, Math.round(discountPaise)));
  const taxablePaise = safeSubtotal - safeDiscount;
  const serviceChargePaise = Math.round((taxablePaise * Math.max(0, config.serviceChargeBps)) / 10000);
  const taxBase = taxablePaise + serviceChargePaise;
  const cgstPaise = Math.round((taxBase * Math.max(0, config.cgstRateBps)) / 10000);
  const sgstPaise = Math.round((taxBase * Math.max(0, config.sgstRateBps)) / 10000);
  const taxPaise = cgstPaise + sgstPaise;
  const totalPaise = taxablePaise + serviceChargePaise + taxPaise;

  return {
    subtotalPaise: safeSubtotal,
    discountPaise: safeDiscount,
    taxablePaise,
    serviceChargePaise,
    gstRateBps: config.gstRateBps,
    cgstPaise,
    sgstPaise,
    taxPaise,
    totalPaise,
  };
}

/**
 * Formats a sequential tax invoice number such as INV-2026-00001.
 */
export function formatInvoiceNumber(prefix: string, year: number, sequenceNumber: number): string {
  const cleanPrefix = (prefix || 'INV').replace(/[^A-Za-z0-9]/g, '').toUpperCase() || 'INV';
  return `${cleanPrefix}-${year}-${String(Math.max(1, sequenceNumber)).padStart(5, '0')}`;
}
