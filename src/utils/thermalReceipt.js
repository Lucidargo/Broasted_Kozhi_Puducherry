import { formatDisplayInvoiceNo, WAVE_DIVIDER_PATH, WAVE_DIVIDER_VIEWBOX } from './invoiceUtils.js';
import { getOrderDiscountInfo, getOrderPaymentAmounts, isSplitPaymentOrder } from './paymentUtils.js';

const logoDataUrlCache = new Map();

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Converts the color store logo into a compact, ultra-crisp monochrome PNG data URL
 * optimized for 203-DPI 1-bit POS-80 thermal print heads.
 */
export async function getThermalLogoDataUrl(logoSrc) {
  if (!logoSrc) return '';
  if (logoDataUrlCache.has(logoSrc)) {
    return logoDataUrlCache.get(logoSrc);
  }

  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      const timer = setTimeout(() => reject(new Error('Logo load timeout')), 1500);
      image.onload = () => {
        clearTimeout(timer);
        resolve(image);
      };
      image.onerror = () => {
        clearTimeout(timer);
        reject(new Error('Logo load failed'));
      };
      image.src = logoSrc;
    });

    const maxWidth = 220;
    const scale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return logoSrc;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;

    // Boost contrast & binarize gently so colored brand marks burn dark black on thermal paper
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;

      let bw;
      if (luma >= 225) {
        bw = 255;
      } else if (luma <= 155) {
        bw = 0;
      } else {
        bw = Math.round(((luma - 155) / 70) * 255);
      }

      data[i] = bw;
      data[i + 1] = bw;
      data[i + 2] = bw;
      data[i + 3] = 255;
    }

    ctx.putImageData(imageData, 0, 0);

    // Auto-trim surrounding white padding so the logo sits flush at top of receipt
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const idx = (y * width + x) * 4;
        if (data[idx] < 245 || data[idx + 1] < 245 || data[idx + 2] < 245) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    let resultCanvas = canvas;
    if (maxX >= minX && maxY >= minY) {
      const cropW = maxX - minX + 1;
      const cropH = maxY - minY + 1;
      resultCanvas = document.createElement('canvas');
      resultCanvas.width = cropW;
      resultCanvas.height = cropH;
      const cropCtx = resultCanvas.getContext('2d');
      if (cropCtx) {
        cropCtx.drawImage(canvas, minX, minY, cropW, cropH, 0, 0, cropW, cropH);
      } else {
        resultCanvas = canvas;
      }
    }

    const result = resultCanvas.toDataURL('image/png');
    logoDataUrlCache.set(logoSrc, result);
    return result;
  } catch {
    return logoSrc;
  }
}

/**
 * Generates a self-contained HTML5 thermal receipt (70mm safe layout for 80mm / 72mm POS-80 printers)
 * with pure #000000 ink, heavy thermal weights, and zero external font/CSS dependencies.
 */
export function buildThermalReceiptHtml({
  order = null,
  storeSettings = {},
  logoDataUrl = '',
  isTestPrint = false,
} = {}) {
  const activeOrder = isTestPrint || !order
    ? {
        invoiceNo: 'BK-2026-TEST',
        date: new Date().toISOString(),
        customerName: 'POS-80 Thermal Test',
        customerPhone: storeSettings?.phone || '9894846748',
        paymentMode: 'Cash',
        items: [
          { name: 'Broasted Chicken (2 Pcs)', variant: 'Normal', unitPrice: 199, qty: 1 },
          { name: 'French Fries (M)', variant: 'Peri Peri', unitPrice: 99, qty: 2 },
        ],
        subtotal: 397,
        discountType: 'flat',
        discountValue: 20,
        discountAmount: 20,
        total: 377,
      }
    : order;

  const dateObj = new Date(activeOrder.date || Date.now());
  const dateStr = dateObj.toLocaleDateString('en-GB');
  const timeStr = dateObj.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  const items = Array.isArray(activeOrder.items) ? activeOrder.items : [];
  const totalQty = items.reduce((sum, it) => sum + (Number(it.qty) || 0), 0);
  const curr = storeSettings?.currencySymbol || '₹';
  const billTitle = (isTestPrint ? 'POS-80 TEST RECEIPT' : storeSettings?.billTitle || 'Bill of Supply').toUpperCase();
  const storeName = storeSettings?.storeName || 'Broasted Kozhi';
  const addressLines = String(storeSettings?.address || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const disc = getOrderDiscountInfo(activeOrder);
  const split = isSplitPaymentOrder(activeOrder);
  const splitAmounts = split ? getOrderPaymentAmounts(activeOrder) : null;

  const itemsRowsHtml = items
    .map((it, idx) => {
      const unitPrice = Number(it.unitPrice || 0);
      const qty = Number(it.qty || 0);
      const lineTotal = (unitPrice * qty).toFixed(2);
      const subline = `${it.variant ? `${escapeHtml(it.variant)} · ` : ''}${unitPrice.toFixed(2)} each`;

      return `
        <tr>
          <td class="col-num">${idx + 1}</td>
          <td class="col-item">
            <div class="item-name">${escapeHtml(it.name)}</div>
            <div class="item-sub">${subline}</div>
          </td>
          <td class="col-qty">${qty}</td>
          <td class="col-amt">${lineTotal}</td>
        </tr>
      `;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(storeName)} Receipt</title>
  <style>
    @page {
      margin: 0mm;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      color: #000000 !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    html,
    body {
      width: 70mm;
      height: auto;
      margin: 0;
      padding: 0;
      background: transparent;
      color: #000000;
      font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
      font-size: 11px;
      line-height: 1.28;
      -webkit-font-smoothing: none;
    }

    #receipt-root {
      width: 70mm;
      padding: 0mm 2mm 1mm 1.5mm;
      background: transparent;
      color: #000000;
    }

    .tabular {
      font-variant-numeric: tabular-nums;
    }

    .header {
      text-align: center;
      margin-bottom: 1.5mm;
    }

    .logo-wrap {
      text-align: center;
      margin-bottom: 1mm;
    }

    .logo-img {
      display: inline-block;
      max-width: 24mm;
      max-height: 13mm;
      width: auto;
      height: auto;
      object-fit: contain;
    }

    .store-name-fallback {
      font-size: 15px;
      font-weight: 900;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      margin-bottom: 1mm;
    }

    .addr-line {
      font-size: 11px;
      font-weight: 700;
      line-height: 1.35;
    }

    .phone-line {
      font-size: 11.5px;
      font-weight: 800;
      margin-top: 1mm;
    }

    .dashed-rule {
      border-top: 1.5px dashed #000000;
      margin: 1.5mm 0;
    }

    .bill-title-wrap {
      text-align: center;
      margin: 1.2mm 0 2mm 0;
    }

    .bill-title-box {
      display: inline-block;
      border: 1.8px solid #000000;
      padding: 1mm 3.5mm;
      font-size: 11px;
      font-weight: 900;
      letter-spacing: 0.11em;
      text-transform: uppercase;
    }

    .meta-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      margin-bottom: 1mm;
    }

    .meta-table td {
      vertical-align: bottom;
      padding: 0;
    }

    .meta-label {
      font-size: 10px;
      font-weight: 700;
      line-height: 1.2;
    }

    .meta-val {
      font-size: 11.5px;
      font-weight: 900;
      line-height: 1.25;
      margin-top: 0.5mm;
    }

    .wave-wrap {
      width: 100%;
      padding: 1mm 0;
    }

    .wave-svg {
      display: block;
      width: 100%;
      height: 8px;
    }

    .cust-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      border-bottom: 1.8px solid #000000;
      padding-bottom: 1.5mm;
      margin-top: 0.8mm;
    }

    .cust-table td {
      vertical-align: bottom;
      padding: 0.5mm 0 1.8mm 0;
    }

    .items-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      margin-top: 0.5mm;
    }

    .items-table thead th {
      font-size: 10.5px;
      font-weight: 900;
      padding: 1.6mm 0.5mm;
      border-bottom: 1.8px solid #000000;
    }

    .items-table tbody td {
      padding: 1.8mm 0.5mm;
      vertical-align: middle;
    }

    .col-num {
      width: 9%;
      text-align: center;
      font-size: 11px;
      font-weight: 800;
    }

    .col-item {
      width: 52%;
      text-align: left;
      padding-left: 1.5mm !important;
      padding-right: 1mm !important;
      word-break: break-word;
      overflow-wrap: break-word;
    }

    .col-qty {
      width: 13%;
      text-align: center;
      font-size: 11.5px;
      font-weight: 800;
    }

    .col-amt {
      width: 26%;
      text-align: right;
      font-size: 11.5px;
      font-weight: 900;
      white-space: nowrap;
    }

    .item-name {
      font-size: 11.5px;
      font-weight: 900;
      line-height: 1.25;
    }

    .item-sub {
      font-size: 10px;
      font-weight: 700;
      line-height: 1.2;
      margin-top: 0.4mm;
    }

    .summary-block {
      border-top: 1.5px dashed #000000;
      margin-top: 1mm;
      padding-top: 1.8mm;
    }

    .summary-table {
      width: 100%;
      border-collapse: collapse;
    }

    .summary-table td {
      padding: 0.6mm 0;
      font-size: 11px;
      font-weight: 800;
    }

    .summary-label {
      text-align: left;
      font-weight: 700 !important;
    }

    .summary-val {
      text-align: right;
      font-weight: 900 !important;
      white-space: nowrap;
    }

    .split-box {
      border-top: 1.2px dashed #000000;
      margin-top: 1mm;
      padding-top: 1mm;
    }

    .total-box {
      border-top: 2px solid #000000;
      border-bottom: 2px solid #000000;
      margin-top: 2mm;
      padding: 1.8mm 0;
    }

    .total-table {
      width: 100%;
      border-collapse: collapse;
    }

    .total-table td {
      font-size: 15px;
      font-weight: 900;
      line-height: 1.2;
    }

    .footer {
      text-align: center;
      margin-top: 1.8mm;
    }

    .footer-title {
      font-size: 11px;
      font-weight: 900;
    }

    .footer-note {
      font-size: 10.5px;
      font-weight: 700;
      margin-top: 0.6mm;
      line-height: 1.3;
    }
  </style>
</head>
<body>
  <div id="receipt-root">
    <div class="header">
      ${
        logoDataUrl
          ? `<div class="logo-wrap"><img class="logo-img" src="${escapeHtml(logoDataUrl)}" alt="${escapeHtml(storeName)}" /></div>`
          : `<div class="store-name-fallback">${escapeHtml(storeName)}</div>`
      }
      ${addressLines.map((line) => `<div class="addr-line">${escapeHtml(line)}</div>`).join('')}
      ${storeSettings?.phone ? `<div class="phone-line">Phone: ${escapeHtml(storeSettings.phone)}</div>` : ''}
    </div>

    <div class="dashed-rule"></div>

    <div class="bill-title-wrap">
      <span class="bill-title-box">${escapeHtml(billTitle)}</span>
    </div>

    <table class="meta-table">
      <tr>
        <td style="width: 38%; text-align: left;">
          <div class="meta-label">Invoice no</div>
          <div class="meta-val">${escapeHtml(formatDisplayInvoiceNo(activeOrder.invoiceNo))}</div>
        </td>
        <td style="width: 31%; text-align: center;">
          <div class="meta-label">Date</div>
          <div class="meta-val tabular">${escapeHtml(dateStr)}</div>
        </td>
        <td style="width: 31%; text-align: right;">
          <div class="meta-label">Time</div>
          <div class="meta-val tabular">${escapeHtml(timeStr)}</div>
        </td>
      </tr>
    </table>

    <div class="wave-wrap">
      <svg viewBox="${WAVE_DIVIDER_VIEWBOX}" preserveAspectRatio="none" class="wave-svg" aria-hidden="true">
        <path
          d="${WAVE_DIVIDER_PATH}"
          fill="none"
          stroke="#000000"
          stroke-width="2"
          stroke-linecap="round"
          vector-effect="non-scaling-stroke"
        />
      </svg>
    </div>

    <table class="cust-table">
      <tr>
        <td style="width: 55%; text-align: left;">
          <div class="meta-label">Billed to</div>
          <div class="meta-val">${escapeHtml(activeOrder.customerName || 'Walk-in Customer')}</div>
        </td>
        <td style="width: 45%; text-align: right;">
          ${
            activeOrder.customerPhone
              ? `<div class="meta-label">Phone</div><div class="meta-val tabular">${escapeHtml(activeOrder.customerPhone)}</div>`
              : `<div class="meta-label">Payment</div><div class="meta-val">${escapeHtml(activeOrder.paymentMode || 'Cash')}</div>`
          }
        </td>
      </tr>
    </table>

    <table class="items-table">
      <thead>
        <tr>
          <th class="col-num">#</th>
          <th class="col-item">Item</th>
          <th class="col-qty">Qty</th>
          <th class="col-amt">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${itemsRowsHtml}
      </tbody>
    </table>

    <div class="summary-block">
      <table class="summary-table">
        <tr>
          <td class="summary-label">${items.length} ${items.length === 1 ? 'item' : 'items'} · ${totalQty} qty</td>
          <td class="summary-val tabular">Subtotal ${escapeHtml(curr)}${Number(activeOrder.subtotal || 0).toFixed(2)}</td>
        </tr>
        ${
          disc.amount > 0
            ? `<tr>
                 <td class="summary-label">${escapeHtml(disc.label)}</td>
                 <td class="summary-val tabular">-${escapeHtml(curr)}${disc.amount.toFixed(2)}</td>
               </tr>`
            : ''
        }
        <tr>
          <td class="summary-label">Payment Mode</td>
          <td class="summary-val">${escapeHtml(activeOrder.paymentMode || 'Cash')}</td>
        </tr>
      </table>

      ${
        splitAmounts
          ? `<div class="split-box">
               <table class="summary-table">
                 <tr>
                   <td class="summary-label">Cash Paid</td>
                   <td class="summary-val tabular">${escapeHtml(curr)}${splitAmounts.cash.toFixed(2)}</td>
                 </tr>
                 <tr>
                   <td class="summary-label">UPI Paid</td>
                   <td class="summary-val tabular">${escapeHtml(curr)}${splitAmounts.upi.toFixed(2)}</td>
                 </tr>
               </table>
             </div>`
          : ''
      }
    </div>

    <div class="total-box">
      <table class="total-table">
        <tr>
          <td style="text-align: left;">Total</td>
          <td style="text-align: right;" class="tabular">${escapeHtml(curr)}${Number(activeOrder.total || 0).toFixed(2)}</td>
        </tr>
      </table>
    </div>

    <div class="footer">
      <div class="footer-title">Terms &amp; Conditions</div>
      <div class="footer-note">${escapeHtml(storeSettings?.footerNote || 'Thank you for doing business with us.')}</div>
    </div>
  </div>
</body>
</html>`;
}

