import { formatDisplayInvoiceNo, parseInvoiceNo, WAVE_DIVIDER_PATH, WAVE_DIVIDER_VIEWBOX } from './invoiceUtils';
import { getOrderDiscountInfo, getOrderPaymentAmounts, isSplitPaymentOrder } from './paymentUtils';
import type { Order, StoreSettings } from '../types/billing';

const logoDataUrlCache = new Map<string, string>();

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface BuildThermalReceiptParams {
  order?: Order | null;
  storeSettings?: Partial<StoreSettings>;
  logoDataUrl?: string;
  isTestPrint?: boolean;
  includeMiniBill?: boolean;
  section?: 'combined' | 'customer' | 'mini';
}

/**
 * Converts the color store logo into a compact, ultra-crisp monochrome PNG data URL
 * optimized for 203-DPI 1-bit POS-80 thermal print heads.
 */
export async function getThermalLogoDataUrl(logoSrc: string): Promise<string> {
  if (!logoSrc) return '';
  if (logoDataUrlCache.has(logoSrc)) {
    return logoDataUrlCache.get(logoSrc) || '';
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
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

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;

      let bw: number;
      if (luma >= 232) {
        bw = 255;
      } else if (luma <= 198) {
        bw = 0;
      } else {
        bw = Math.round(((luma - 198) / 34) * 255);
      }

      data[i] = bw;
      data[i + 1] = bw;
      data[i + 2] = bw;
      data[i + 3] = 255;
    }

    ctx.putImageData(imageData, 0, 0);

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
  includeMiniBill = true,
  section = 'combined',
}: BuildThermalReceiptParams = {}): string {
  const activeOrder: Order =
    isTestPrint || !order
      ? {
          invoiceNo: 'BK-2026-TEST',
          date: new Date().toISOString(),
          customerName: 'POS-80 Thermal Test',
          customerPhone: storeSettings?.phone || '9894846748',
          paymentMode: 'Cash',
          items: [
            { key: 'test-1', name: 'Broasted Chicken (2 Pcs)', variant: 'Normal', unitPrice: 199, qty: 1 },
            { key: 'test-2', name: 'French Fries (M)', variant: 'Peri Peri', unitPrice: 99, qty: 2 },
          ],
          subtotal: 397,
          discountType: 'amount',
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
  const miniItems =
    Array.isArray(activeOrder.miniBillItems) && activeOrder.miniBillItems.length > 0
      ? activeOrder.miniBillItems
      : items;
  const miniTotalQty = miniItems.reduce((sum, it) => sum + (Number(it.qty) || 0), 0);
  const tokenNo = activeOrder.tokenNo ?? parseInvoiceNo(activeOrder.invoiceNo)?.seq ?? activeOrder.invoiceNo;
  const parcelAmt =
    activeOrder.orderType === 'take-away' || activeOrder.orderType === 'home-delivery'
      ? Number(activeOrder.parcelCharge || 0)
      : 0;
  const deliveryAmt =
    activeOrder.orderType === 'home-delivery' ? Number(activeOrder.deliveryCharge || 0) : 0;
  const orderModeText = activeOrder.billTitle
    ? String(activeOrder.billTitle)
    : activeOrder.orderType === 'home-delivery'
    ? 'Home Delivery'
    : activeOrder.orderType === 'take-away'
    ? 'Take Away · Parcel'
    : activeOrder.tableName && activeOrder.tableName !== 'Dine In'
    ? `Dine In · ${activeOrder.tableName}`
    : 'Dine In';
  const miniHeaderTag = activeOrder.miniBillHeaderTag ? String(activeOrder.miniBillHeaderTag) : '';
  const paidBefore = Number(activeOrder.paidBefore || 0);
  const hasExplicitPayNow = typeof activeOrder.payNow === 'number';
  const payNowAmt = hasExplicitPayNow ? Number(activeOrder.payNow) : Number(activeOrder.total || 0);
  const balanceDueAmt = Number(activeOrder.balanceDue || 0);
  const isPaidOrder = activeOrder.isPaid === true;
  const curr = storeSettings?.currencySymbol || '₹';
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

  const miniItemsRowsHtml = miniItems
    .map((it, idx) => {
      const qty = Number(it.qty || 0);
      const isLast = idx === miniItems.length - 1;
      return `
        <tr>
          <td style="padding: 1.1mm 1mm 1.1mm 0; border-bottom: ${
            isLast ? 'none' : '1.2px dashed #000000'
          }; vertical-align: middle; text-align: left; word-break: break-word;">
            <span style="font-size: 10.5px; font-weight: 900; color: #000000; line-height: 1.2;">${escapeHtml(
              it.name
            )}</span>${
              it.variant
                ? ` <span style="font-size: 9.2px; font-weight: 800; color: #000000;">(${escapeHtml(
                    it.variant
                  )})</span>`
                : ''
            }
          </td>
          <td style="width: 7.5mm; padding: 1.1mm 1mm; border-bottom: ${
            isLast ? 'none' : '1.2px dashed #000000'
          }; vertical-align: middle; text-align: center;">
            <svg viewBox="0 0 26 8" width="22" height="7" style="display: inline-block; vertical-align: middle;" aria-hidden="true">
              <line x1="0" y1="4" x2="19" y2="4" stroke="#000000" stroke-width="1.8" />
              <polygon points="18,1 25,4 18,7" fill="#000000" />
            </svg>
          </td>
          <td style="width: 8.5mm; padding: 1.1mm 0; border-bottom: ${
            isLast ? 'none' : '1.2px dashed #000000'
          }; vertical-align: middle; text-align: right; white-space: nowrap;">
            <span class="mini-qty-box tabular">${qty}</span>
          </td>
        </tr>
      `;
    })
    .join('');

  const receiptStyles = `
    @page {
      size: 80mm auto;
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
      width: 72mm;
      height: auto;
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #000000;
      font-family: Arial, 'Segoe UI', Helvetica, sans-serif;
      font-size: 11px;
      font-weight: 700;
      line-height: 1.24;
      -webkit-font-smoothing: none;
    }

    #receipt-root {
      width: 72mm;
      padding: 0mm 2.5mm 1mm 3mm;
      background: #ffffff;
      color: #000000;
    }

    .tabular {
      font-variant-numeric: tabular-nums;
    }

    .header {
      text-align: center;
      margin: 0 0 1.2mm 0;
    }

    .logo-wrap {
      text-align: center;
      margin: 0 0 1mm 0;
      line-height: 0;
    }

    .logo-img {
      display: block;
      margin: 0 auto;
      max-width: 26mm;
      max-height: 14mm;
      width: auto;
      height: auto;
      object-fit: contain;
    }

    .store-name-fallback {
      font-size: 15.5px;
      font-weight: 900;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      margin-bottom: 1mm;
    }

    .addr-line {
      font-size: 11px;
      font-weight: 800;
      line-height: 1.3;
    }

    .phone-line {
      font-size: 11.5px;
      font-weight: 900;
      margin-top: 0.8mm;
    }

    .dashed-rule {
      border-top: 1.8px dashed #000000;
      margin: 1.4mm 0;
    }

    .bill-title-wrap {
      text-align: center;
      margin: 1.2mm 0 1.8mm 0;
    }

    .bill-title-box {
      display: inline-block;
      border: 2px solid #000000;
      padding: 0.9mm 3.8mm;
      font-size: 11.5px;
      font-weight: 900;
      letter-spacing: 0.12em;
      text-transform: uppercase;
    }

    .meta-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      margin-bottom: 0.8mm;
    }

    .meta-table td {
      vertical-align: bottom;
      padding: 0;
    }

    .meta-label {
      font-size: 10px;
      font-weight: 800;
      line-height: 1.2;
    }

    .meta-val {
      font-size: 11.5px;
      font-weight: 900;
      line-height: 1.22;
      margin-top: 0.4mm;
      white-space: nowrap;
    }

    .wave-wrap {
      width: 100%;
      padding: 0.8mm 0;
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
      border-bottom: 2px solid #000000;
      margin-top: 0.6mm;
    }

    .cust-table td {
      vertical-align: bottom;
      padding: 0.5mm 0 1.6mm 0;
    }

    .items-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      margin-top: 0.4mm;
    }

    .items-table thead th {
      font-size: 10.5px;
      font-weight: 900;
      padding: 1.5mm 0.5mm;
      border-bottom: 2px solid #000000;
    }

    .items-table tbody td {
      padding: 1.6mm 0.5mm;
      vertical-align: middle;
    }

    .col-num {
      width: 9%;
      text-align: center;
      font-size: 11px;
      font-weight: 900;
    }

    .col-item {
      width: 52%;
      text-align: left;
      padding-left: 2mm !important;
      padding-right: 1mm !important;
      word-break: break-word;
      overflow-wrap: break-word;
    }

    .col-qty {
      width: 13%;
      text-align: center;
      font-size: 11.5px;
      font-weight: 900;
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
      line-height: 1.24;
    }

    .item-sub {
      font-size: 10px;
      font-weight: 800;
      line-height: 1.2;
      margin-top: 0.35mm;
    }

    .summary-block {
      border-top: 1.8px dashed #000000;
      margin-top: 0.8mm;
      padding-top: 1.6mm;
    }

    .summary-table {
      width: 100%;
      border-collapse: collapse;
    }

    .summary-table td {
      padding: 0.55mm 0;
      font-size: 11px;
      font-weight: 800;
    }

    .summary-label {
      text-align: left;
      font-weight: 800 !important;
    }

    .summary-val {
      text-align: right;
      font-weight: 900 !important;
      white-space: nowrap;
    }

    .split-box {
      border-top: 1.5px dashed #000000;
      margin-top: 0.9mm;
      padding-top: 0.9mm;
    }

    .total-box {
      border-top: 2.2px solid #000000;
      border-bottom: 2.2px solid #000000;
      margin-top: 1.6mm;
      padding: 1.6mm 0;
    }

    .total-table {
      width: 100%;
      border-collapse: collapse;
    }

    .total-table td {
      font-size: 15.5px;
      font-weight: 900;
      line-height: 1.2;
    }

    .footer {
      text-align: center;
      margin-top: 1.6mm;
      margin-bottom: 0;
    }

    .footer-title {
      font-size: 11px;
      font-weight: 900;
    }

    .footer-note {
      font-size: 10px;
      font-weight: 800;
      max-width: 60mm;
      margin: 0.5mm auto 0 auto;
      line-height: 1.28;
    }

    .mini-bill-page {
      page-break-before: always;
      break-before: page;
      padding-top: 1.5mm;
    }

    .mini-badge {
      display: inline-block;
      border: 1.5px solid #000;
      border-radius: 2mm;
      padding: 0.8mm 2.4mm;
      font-size: 9.5px;
      font-weight: 900;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      white-space: nowrap;
    }

    .token-highlight {
      display: inline-block;
      background: #ffffff;
      color: #000000 !important;
      border: 2px solid #000000;
      border-radius: 2mm;
      padding: 0.8mm 2.6mm;
      font-size: 12.5px;
      font-weight: 900;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      white-space: nowrap;
    }

    .mini-token-card {
      display: inline-block;
      min-width: 18mm;
      border: 1.8px solid #000000;
      border-radius: 2mm;
      padding: 0.8mm 2.2mm;
      text-align: center;
      background: #ffffff;
    }

    .mini-token-label {
      font-size: 8px;
      font-weight: 900;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      line-height: 1;
      color: #000000 !important;
    }

    .mini-token-num {
      font-size: 18px;
      font-weight: 900;
      line-height: 1;
      margin-top: 0.6mm;
      color: #000000 !important;
    }

    .mini-qty-box {
      display: inline-block;
      min-width: 6.5mm;
      border: 1.6px solid #000000;
      border-radius: 1.4mm;
      padding: 0.3mm 1.5mm;
      font-size: 10.5px;
      font-weight: 900;
      text-align: center;
      line-height: 1.1;
      background: #ffffff;
      color: #000000 !important;
    }
  `;

  const customerSectionHtml = `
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

    <table class="bill-title-wrap" style="width: 100%; border-collapse: collapse;">
      <tr>
        <td style="text-align: left; vertical-align: middle;">
          <span class="mini-badge">${escapeHtml(orderModeText)}</span>
        </td>
        <td style="text-align: right; vertical-align: middle;">
          <span class="token-highlight">Token No: ${escapeHtml(tokenNo)}</span>
        </td>
      </tr>
    </table>

    <table class="meta-table">
      <tr>
        <td style="width: 40%; text-align: left;">
          <div class="meta-label">Invoice no</div>
          <div class="meta-val">${escapeHtml(formatDisplayInvoiceNo(activeOrder.invoiceNo))}</div>
        </td>
        <td style="width: 32%; text-align: center;">
          <div class="meta-label">Date</div>
          <div class="meta-val tabular">${escapeHtml(dateStr)}</div>
        </td>
        <td style="width: 28%; text-align: right;">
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
          stroke-width="2.4"
          stroke-linecap="round"
          vector-effect="non-scaling-stroke"
        />
      </svg>
    </div>

    <table class="cust-table">
      <tr>
        <td style="width: 58%; text-align: left; vertical-align: top;">
          <div class="meta-label">Billed to</div>
          <div class="meta-val" style="word-break: break-word; overflow-wrap: anywhere;">${escapeHtml(activeOrder.customerName || 'Walk-in Customer')}</div>
        </td>
        <td style="width: 42%; text-align: right; vertical-align: top;">
          ${
            activeOrder.customerPhone
              ? `<div class="meta-label">Phone</div><div class="meta-val tabular">${escapeHtml(activeOrder.customerPhone)}</div>`
              : `<div class="meta-label">Payment</div><div class="meta-val">${escapeHtml(activeOrder.paymentMode || 'Cash')}</div>`
          }
        </td>
      </tr>
      ${
        activeOrder.deliveryAddress
          ? `<tr>
               <td colspan="2" style="text-align: left; padding-top: 1.2mm;">
                 <div class="meta-label">Address</div>
                 <div style="font-size: 10px; font-weight: 800; color: #000000; margin-top: 0.3mm; line-height: 1.28; word-break: break-word; overflow-wrap: anywhere;">${escapeHtml(activeOrder.deliveryAddress)}</div>
               </td>
             </tr>`
          : ''
      }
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
          <td class="summary-label">Payment Mode</td>
          <td class="summary-val">${escapeHtml(activeOrder.paymentMode || 'Cash')}</td>
        </tr>
      </table>

      ${
        splitAmounts
          ? `<div class="split-box" style="margin-bottom: 0.9mm; padding-bottom: 0.9mm; border-bottom: 1.5px dashed #000000;">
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
        ${
          parcelAmt > 0
            ? `<tr>
                 <td class="summary-label">Parcel Charge</td>
                 <td class="summary-val tabular">+${escapeHtml(curr)}${parcelAmt.toFixed(2)}</td>
               </tr>`
            : ''
        }
        ${
          deliveryAmt > 0
            ? `<tr>
                 <td class="summary-label">Delivery Charge</td>
                 <td class="summary-val tabular">+${escapeHtml(curr)}${deliveryAmt.toFixed(2)}</td>
               </tr>`
            : ''
        }
      </table>
    </div>

    <div class="total-box">
      <table class="total-table">
        <tr>
          <td style="text-align: left;">Total</td>
          <td style="text-align: right;" class="tabular">${escapeHtml(curr)}${Number(activeOrder.total || 0).toFixed(2)}</td>
        </tr>
        ${
          paidBefore > 0
            ? `<tr>
                 <td style="text-align: left; font-size: 11px; font-weight: 800; padding-top: 1mm;">Paid before</td>
                 <td style="text-align: right; font-size: 11px; font-weight: 900; padding-top: 1mm;" class="tabular">${escapeHtml(curr)}${paidBefore.toFixed(2)}</td>
               </tr>`
            : ''
        }
        ${
          hasExplicitPayNow && payNowAmt > 0
            ? `<tr>
                 <td style="text-align: left; font-size: 12.5px; font-weight: 900; padding-top: 0.8mm;">${
                   isPaidOrder && paidBefore <= 0 ? 'PAID' : 'Pay now'
                 }</td>
                 <td style="text-align: right; font-size: 12.5px; font-weight: 900; padding-top: 0.8mm;" class="tabular">${escapeHtml(curr)}${payNowAmt.toFixed(2)}</td>
               </tr>`
            : ''
        }
        ${
          balanceDueAmt > 0
            ? `<tr>
                 <td style="text-align: left; font-size: 11px; font-weight: 800; padding-top: 0.6mm;">Balance</td>
                 <td style="text-align: right; font-size: 11px; font-weight: 900; padding-top: 0.6mm;" class="tabular">${escapeHtml(curr)}${balanceDueAmt.toFixed(2)}</td>
               </tr>`
            : ''
        }
      </table>
    </div>

    <div class="footer">
      <div class="footer-title">Terms &amp; Conditions</div>
      <div class="footer-note">${escapeHtml(storeSettings?.footerNote || 'Thank you for doing business with us.')}</div>
    </div>`;

  const miniSectionHtml = `
    <table style="width: 100%; border-collapse: collapse; border-bottom: 1.6px solid #000000;">
      <tr>
        <td style="text-align: left; vertical-align: middle; padding-bottom: 1.4mm;">
          <div class="mini-token-card">
            <div class="mini-token-label">TOKEN NO</div>
            <div class="mini-token-num tabular">${escapeHtml(tokenNo)}</div>
          </div>
        </td>
        <td style="text-align: right; vertical-align: middle; padding-bottom: 1.4mm;">
          <div style="margin-bottom: 0.5mm;">
            <span style="display: inline-block; border: 1.3px solid #000000; border-radius: 1.2mm; padding: 0.3mm 1.5mm; font-size: 8px; font-weight: 900; letter-spacing: 0.04em; text-transform: uppercase; color: #000000; white-space: nowrap;">${escapeHtml(
              activeOrder.orderType === 'home-delivery'
                ? 'Home Delivery'
                : activeOrder.orderType === 'take-away'
                ? 'Take Away'
                : 'Dine In'
            )}${miniHeaderTag ? ` · ${escapeHtml(miniHeaderTag)}` : ''}</span>
          </div>
          <div style="font-size: 11px; font-weight: 900; color: #000000; line-height: 1.15;">${escapeHtml(
            activeOrder.customerName || 'Dine-In Guest'
          )}</div>
          ${
            activeOrder.customerPhone
              ? `<div class="tabular" style="font-size: 10px; font-weight: 800; color: #000000; line-height: 1.15; margin-top: 0.3mm;">${escapeHtml(
                  activeOrder.customerPhone
                )}</div>`
              : ''
          }
          <div class="tabular" style="font-size: 9px; font-weight: 800; color: #000000; line-height: 1.15; margin-top: 0.3mm; white-space: nowrap;">${escapeHtml(
            dateStr
          )} · ${escapeHtml(timeStr)}</div>
        </td>
      </tr>
    </table>

    <table style="width: 100%; border-collapse: collapse;">
      <tbody>
        ${miniItemsRowsHtml}
      </tbody>
    </table>

    <div style="border-top: 1.2px dashed #000000; padding-top: 1.2mm; margin-top: 0.3mm; text-align: right;">
      <span style="font-size: 9.5px; font-weight: 900; letter-spacing: 0.05em; text-transform: uppercase; vertical-align: middle; margin-right: 1.5mm; color: #000000;">TOTAL QTY</span>
      <span class="mini-qty-box tabular" style="vertical-align: middle;">${miniTotalQty}</span>
    </div>`;

  const bodyContentHtml =
    isTestPrint || section === 'customer'
      ? customerSectionHtml
      : section === 'mini'
      ? miniSectionHtml
      : `${customerSectionHtml}${includeMiniBill ? `<div class="mini-bill-page">${miniSectionHtml}</div>` : ''}`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(storeName)} Receipt</title>
  <style>${receiptStyles}</style>
</head>
<body>
  <div id="receipt-root">
    ${bodyContentHtml}
  </div>
</body>
</html>`;
}

