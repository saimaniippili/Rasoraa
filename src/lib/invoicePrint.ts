export interface PrintableInvoiceData {
  invoiceNumber?: string;
  orderNumber: string;
  tableCode?: string | null;
  customerName?: string;
  customerPhone?: string;
  restaurantName?: string;
  restaurantAddress?: string;
  gstin?: string;
  issuedAt?: string;
  subtotalPaise: number;
  discountPaise?: number;
  serviceChargePaise?: number;
  gstRateBps?: number;
  cgstPaise?: number;
  sgstPaise?: number;
  taxPaise?: number;
  totalPaise: number;
  paymentMethod?: string;
  paymentStatus?: string;
  items: { itemName: string; quantity: number; unitPricePaise?: number; lineTotalPaise?: number }[];
}

function formatInr(paise: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format((paise || 0) / 100);
}

function escapeHtml(text: string) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Opens a dedicated print-ready window formatted either for 80mm thermal receipt printers
 * or full A4 PDF invoice export via the browser's Print / Save as PDF dialog.
 */
export function printRestaurantBill(data: PrintableInvoiceData, mode: 'thermal' | 'pdf') {
  if (typeof window === 'undefined') return;

  const isThermal = mode === 'thermal';
  const origin = window.location.origin;
  const restaurantName = escapeHtml(data.restaurantName || 'RASORAA — Pure Veg & Jain Cuisine');
  const address = escapeHtml(
    data.restaurantAddress || '39, Ambalathadayar Madam Street, Heritage Town, Pondicherry - 605 001'
  );
  const gstin = data.gstin ? escapeHtml(data.gstin) : '';
  const dateStr = new Date(data.issuedAt || Date.now()).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const halfRate = ((data.gstRateBps ?? 500) / 200).toFixed(2).replace(/\.00$/, '');

  const rowsHtml = data.items
    .map((item) => {
      const qty = item.quantity;
      const lineTotal = item.lineTotalPaise ?? (item.unitPricePaise ? item.unitPricePaise * qty : 0);
      const unitPrice = item.unitPricePaise ?? (qty > 0 ? Math.round(lineTotal / qty) : 0);
      return `
        <tr>
          <td style="padding: 5px 0;">${escapeHtml(item.itemName)}</td>
          <td style="text-align:center; padding: 5px 4px;">${qty}</td>
          <td style="text-align:right; padding: 5px 4px;">${formatInr(unitPrice)}</td>
          <td style="text-align:right; padding: 5px 0;">${formatInr(lineTotal)}</td>
        </tr>
      `;
    })
    .join('');

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(data.invoiceNumber || data.orderNumber)} — RASORAA Bill</title>
  <style>
    @page {
      size: ${isThermal ? '80mm auto' : 'A4'};
      margin: ${isThermal ? '4mm' : '16mm'};
    }
    body {
      font-family: ${isThermal ? "'Courier New', monospace" : "'Segoe UI', Arial, sans-serif"};
      color: #111;
      margin: 0 auto;
      max-width: ${isThermal ? '76mm' : '720px'};
      font-size: ${isThermal ? '12px' : '13px'};
      line-height: 1.45;
    }
    .header { text-align: center; border-bottom: 1px dashed #999; padding-bottom: 10px; margin-bottom: 10px; }
    .header img { height: ${isThermal ? '40px' : '54px'}; margin-bottom: 4px; }
    .title { font-size: ${isThermal ? '15px' : '20px'}; font-weight: 700; letter-spacing: 0.08em; }
    .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 12px; font-size: 11px; margin-bottom: 10px; }
    table { width: 100%; border-collapse: collapse; border-top: 1px dashed #999; border-bottom: 1px dashed #999; }
    th { text-align: left; font-size: 11px; padding: 6px 0; border-bottom: 1px solid #ccc; }
    .totals { margin-top: 10px; font-size: 12px; }
    .totals-row { display: flex; justify-content: space-between; padding: 2px 0; }
    .grand { border-top: 1px dashed #666; margin-top: 6px; padding-top: 6px; font-weight: 700; font-size: ${isThermal ? '14px' : '16px'}; }
    .footer { text-align: center; margin-top: 14px; padding-top: 10px; border-top: 1px dashed #999; font-size: 11px; color: #444; }
  </style>
</head>
<body>
  <div class="header">
    <img src="${origin}/logo.png" alt="RASORAA" />
    <div class="title">${restaurantName}</div>
    <div style="font-size:11px; color:#444;">${address}</div>
    ${gstin ? `<div style="font-size:11px; font-weight:600; margin-top:2px;">GSTIN: ${gstin}</div>` : ''}
  </div>

  <div class="meta">
    <div><strong>${data.invoiceNumber ? 'Invoice:' : 'Bill:'}</strong> ${escapeHtml(data.invoiceNumber || data.orderNumber)}</div>
    <div style="text-align:right;"><strong>Date:</strong> ${escapeHtml(dateStr)}</div>
    <div><strong>Order #:</strong> ${escapeHtml(data.orderNumber)}</div>
    <div style="text-align:right;"><strong>Table:</strong> ${escapeHtml(data.tableCode || 'Dine-In')}</div>
    ${data.customerName ? `<div><strong>Guest:</strong> ${escapeHtml(data.customerName)}</div>` : ''}
    ${data.customerPhone ? `<div style="text-align:right;"><strong>Phone:</strong> ${escapeHtml(data.customerPhone)}</div>` : ''}
  </div>

  <table>
    <thead>
      <tr>
        <th>Item</th>
        <th style="text-align:center;">Qty</th>
        <th style="text-align:right;">Rate</th>
        <th style="text-align:right;">Amt</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <div class="totals">
    <div class="totals-row"><span>Subtotal</span><span>${formatInr(data.subtotalPaise)}</span></div>
    ${(data.discountPaise ?? 0) > 0 ? `<div class="totals-row"><span>Discount</span><span>-${formatInr(data.discountPaise || 0)}</span></div>` : ''}
    ${(data.serviceChargePaise ?? 0) > 0 ? `<div class="totals-row"><span>Service Charge</span><span>${formatInr(data.serviceChargePaise || 0)}</span></div>` : ''}
    <div class="totals-row"><span>CGST (${halfRate}%)</span><span>${formatInr(data.cgstPaise ?? 0)}</span></div>
    <div class="totals-row"><span>SGST (${halfRate}%)</span><span>${formatInr(data.sgstPaise ?? 0)}</span></div>
    <div class="totals-row grand"><span>Total Payable</span><span>${formatInr(data.totalPaise)}</span></div>
    <div class="totals-row" style="margin-top:4px; font-size:11px;">
      <span>Payment: ${escapeHtml(data.paymentMethod || 'AT_RESTAURANT')}</span>
      <span>Status: <strong>${escapeHtml(data.paymentStatus || 'PENDING')}</strong></span>
    </div>
  </div>

  <div class="footer">
    100% Shuddh Shakahari &amp; Strict Jain Kitchen<br/>
    Thank you for dining with RASORAA!
  </div>

  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 250);
    };
  </script>
</body>
</html>`;

  const win = window.open('', '_blank', isThermal ? 'width=380,height=700' : 'width=840,height=900');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
}
