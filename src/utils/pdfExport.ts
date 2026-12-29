import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import logo2 from '../assets/Logo/Logo_2.png';
import {
  isSplitPaymentOrder,
  getOrderPaymentAmounts,
  getOrderDiscountInfo,
} from './paymentUtils';
import { formatDisplayInvoiceNo, parseInvoiceNo, WAVE_DIVIDER_PATH, WAVE_DIVIDER_VIEWBOX } from './invoiceUtils';
import type { Order, StoreSettings } from '../types/billing';

/**
 * Generate a PDF that looks exactly like the Invoice Preview modal.
 */
export async function generateInvoicePdf(
  order: Order,
  storeSettings: Partial<StoreSettings> = {}
): Promise<void> {
  const curr = storeSettings.currencySymbol || '₹';
  const storeName = storeSettings.storeName || 'Broasted Kozhi';
  const phone = storeSettings.phone || '';
  const billTitle = storeSettings.billTitle || 'Bill of Supply';
  const footer = storeSettings.footerNote || 'Thank you for doing business with us.';
  const addressLines = (storeSettings.address || '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

  const dateObj = new Date(order.date);
  const dateStr = dateObj.toLocaleDateString('en-GB');
  const timeStr = dateObj.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  const isSplit = isSplitPaymentOrder(order);
  const splitAmounts = isSplit ? getOrderPaymentAmounts(order) : null;
  const totalQty = (order.items || []).reduce((sum, it) => sum + (Number(it.qty) || 0), 0);
  const tokenNo = order.tokenNo ?? parseInvoiceNo(order.invoiceNo)?.seq ?? order.invoiceNo;
  const parcelAmt =
    order.orderType === 'take-away' || order.orderType === 'home-delivery'
      ? Number(order.parcelCharge || 0)
      : 0;
  const deliveryAmt =
    order.orderType === 'home-delivery' ? Number(order.deliveryCharge || 0) : 0;
  const orderModeText =
    order.orderType === 'home-delivery'
      ? 'Home Delivery'
      : order.orderType === 'take-away'
      ? 'Take Away · Parcel'
      : order.tableName
      ? `Dine In · ${order.tableName}`
      : 'Dine In';
  const billTitleUpper = billTitle.toUpperCase();

  const discountInfo = getOrderDiscountInfo(order);

  const itemRows = order.items
    .map(
      (it, idx) => `
    <tr data-row-idx="${idx}">
      <td style="padding: 9px 4px; font-size: 12px; color: #000000; vertical-align: middle; text-align: center; font-weight: 700;">${idx + 1}</td>
      <td style="padding: 9px 8px 9px 12px; vertical-align: middle; word-break: break-word;">
        <div style="font-size: 13px; font-weight: 900; color: #000000; line-height: 1.3;">${it.name}</div>
        <div style="font-size: 11px; font-weight: 700; color: #000000; margin-top: 2px;">${it.variant ? `${it.variant} · ` : ''}${it.unitPrice.toFixed(2)} each</div>
      </td>
      <td style="padding: 9px 0; font-size: 13px; font-weight: 800; text-align: center; color: #000000; vertical-align: middle; white-space: nowrap;">${it.qty}</td>
      <td style="padding: 9px 0; font-size: 13px; text-align: right; font-weight: 900; color: #000000; vertical-align: middle; white-space: nowrap;">${(it.unitPrice * it.qty).toFixed(2)}</td>
    </tr>
  `
    )
    .join('');

  const html = `
    <div id="pdf-invoice-card" style="width: 440px; padding: 28px; background: #ffffff; font-family: 'Plus Jakarta Sans', 'Inter', Arial, sans-serif; color: #000000; box-sizing: border-box; margin: 0 auto;">
      <div style="text-align: center; width: 100%; margin-bottom: 10px;">
        <img src="${logo2}" alt="${storeName}" style="height: 48px; width: auto; display: inline-block; margin: 0 auto;" crossorigin="anonymous" />
      </div>

      ${addressLines.map((line) => `<p style="font-size: 11.5px; line-height: 1.5; font-weight: 700; color: #000000; text-align: center; margin: 0; padding: 0;">${line}</p>`).join('')}
      ${phone ? `<p style="font-size: 11.5px; line-height: 1.5; color: #000000; font-weight: 800; margin: 4px 0 0 0; text-align: center;">Phone: ${phone}</p>` : ''}

      <div style="border-top: 1px dashed #000000; margin: 12px 0;"></div>

      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; gap: 6px;">
        <span style="display: inline-block; border: 1.5px solid #000000; border-radius: 7px; padding: 4px 8px; font-size: 10.5px; font-weight: 900; letter-spacing: 0.06em; text-transform: uppercase; color: #000000; white-space: nowrap;">${orderModeText}</span>
        <span style="display: inline-block; border: 1.5px solid #000000; border-radius: 7px; padding: 4px 10px; font-size: 10.5px; font-weight: 900; letter-spacing: 0.08em; text-transform: uppercase; color: #000000; white-space: nowrap;">${billTitleUpper}</span>
        <span style="display: inline-block; background: #ffffff; color: #000000; border: 2px solid #000000; border-radius: 7px; padding: 4px 8px; font-size: 11px; font-weight: 900; letter-spacing: 0.06em; text-transform: uppercase; white-space: nowrap;">Token No: ${tokenNo}</span>
      </div>

      <div style="display: flex; justify-content: space-between; align-items: flex-end; padding-bottom: 8px;">
        <div style="flex: 1; text-align: left;">
          <div style="font-size: 11px; font-weight: 700; color: #000000;">Invoice no</div>
          <div style="font-size: 13px; font-weight: 900; color: #000000; margin-top: 2px;">${formatDisplayInvoiceNo(order.invoiceNo)}</div>
        </div>
        <div style="flex: 1; text-align: center;">
          <div style="font-size: 11px; font-weight: 700; color: #000000;">Date</div>
          <div style="font-size: 13px; font-weight: 900; color: #000000; margin-top: 2px;">${dateStr}</div>
        </div>
        <div style="flex: 1; text-align: right;">
          <div style="font-size: 11px; font-weight: 700; color: #000000;">Time</div>
          <div style="font-size: 13px; font-weight: 900; color: #000000; margin-top: 2px;">${timeStr}</div>
        </div>
      </div>

      <div style="width: 100%; padding: 2px 0;">
        <svg viewBox="${WAVE_DIVIDER_VIEWBOX}" preserveAspectRatio="none" style="width: 100%; height: 10px; display: block;">
          <path d="${WAVE_DIVIDER_PATH}" fill="none" stroke="#000000" stroke-width="1.6" stroke-linecap="round" />
        </svg>
      </div>

      <div style="padding: 8px 0 10px 0; border-bottom: 1.5px solid #000000;">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 12px;">
          <div style="text-align: left; flex: 1; min-width: 0;">
            <div style="font-size: 11px; font-weight: 700; color: #000000;">Billed to</div>
            <div style="font-size: 13px; font-weight: 900; color: #000000; margin-top: 2px; word-break: break-word; overflow-wrap: anywhere;">${order.customerName || 'Walk-in Customer'}</div>
          </div>
          <div style="text-align: right; flex-shrink: 0;">
            ${order.customerPhone
              ? `<div style="font-size: 11px; font-weight: 700; color: #000000;">Phone</div>
                 <div style="font-size: 13px; font-weight: 900; color: #000000; margin-top: 2px;">${order.customerPhone}</div>`
              : `<div style="font-size: 11px; font-weight: 700; color: #000000;">Payment</div>
                 <div style="font-size: 13px; font-weight: 900; color: #000000; margin-top: 2px;">${order.paymentMode}</div>`
            }
          </div>
        </div>
        ${order.deliveryAddress ? `<div style="margin-top: 6px; padding-top: 5px; border-top: 1px dashed rgba(0,0,0,0.35); text-align: left;"><div style="font-size: 10.5px; font-weight: 700; color: #000000;">Address</div><div style="font-size: 11.5px; font-weight: 800; color: #000000; margin-top: 2px; line-height: 1.35; word-break: break-word; overflow-wrap: anywhere;">${order.deliveryAddress}</div></div>` : ''}
      </div>

      <table style="width: 100%; border-collapse: collapse; margin-top: 4px;">
        <thead>
          <tr style="border-bottom: 1.5px solid #000000;">
            <th style="padding: 8px 4px; font-size: 11px; font-weight: 800; text-align: center; color: #000000; width: 9%;">#</th>
            <th style="padding: 8px 8px 8px 12px; font-size: 11px; font-weight: 800; text-align: left; color: #000000; width: 57%;">Item</th>
            <th style="padding: 8px 0; font-size: 11px; font-weight: 800; text-align: center; color: #000000; width: 12%;">Qty</th>
            <th style="padding: 8px 0; font-size: 11px; font-weight: 800; text-align: right; color: #000000; width: 22%;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${itemRows}
        </tbody>
      </table>

      <div style="border-top: 1px dashed #000000; padding-top: 10px; margin-top: 4px; display: flex; justify-content: space-between; font-size: 12px; font-weight: 800; color: #000000;">
        <span style="font-weight: 700; color: #000000;">Payment Mode</span>
        <span>${order.paymentMode}</span>
      </div>

      ${isSplit && splitAmounts ? `
      <div style="border-bottom: 1px dashed #000000; margin-top: 6px; padding-bottom: 6px; font-size: 11px; color: #000000;">
        <div style="display: flex; justify-content: space-between; font-weight: 800;">
          <span>Cash Paid</span>
          <span>${curr}${splitAmounts.cash.toFixed(2)}</span>
        </div>
        <div style="display: flex; justify-content: space-between; font-weight: 800; margin-top: 2px;">
          <span>UPI Paid</span>
          <span>${curr}${splitAmounts.upi.toFixed(2)}</span>
        </div>
      </div>` : ''}

      <div style="margin-top: 6px; display: flex; justify-content: space-between; align-items: center; font-size: 12px;">
        <span style="font-weight: 700; color: #000000;">${order.items.length} ${order.items.length === 1 ? 'item' : 'items'} · ${totalQty} qty</span>
        <span style="font-weight: 800; color: #000000;">Subtotal ${curr}${Number(order.subtotal || 0).toFixed(2)}</span>
      </div>

      ${discountInfo.amount > 0 ? `
      <div style="display: flex; justify-content: space-between; align-items: center; font-size: 12px; font-weight: 800; color: #000000; margin-top: 4px;">
        <span style="font-weight: 700; color: #000000;">${discountInfo.label}</span>
        <span>-${curr}${discountInfo.amount.toFixed(2)}</span>
      </div>` : ''}

      ${parcelAmt > 0 ? `
      <div style="display: flex; justify-content: space-between; align-items: center; font-size: 12px; font-weight: 800; color: #000000; margin-top: 4px;">
        <span style="font-weight: 700; color: #000000;">Parcel Charge</span>
        <span>+${curr}${parcelAmt.toFixed(2)}</span>
      </div>` : ''}

      ${deliveryAmt > 0 ? `
      <div style="display: flex; justify-content: space-between; align-items: center; font-size: 12px; font-weight: 800; color: #000000; margin-top: 4px;">
        <span style="font-weight: 700; color: #000000;">Delivery Charge</span>
        <span>+${curr}${deliveryAmt.toFixed(2)}</span>
      </div>` : ''}

      <div style="display: flex; justify-content: space-between; align-items: baseline; font-size: 17px; font-weight: 900; color: #000000; margin-top: 10px; padding: 8px 0; border-top: 1.5px solid #000000; border-bottom: 1.5px solid #000000;">
        <span>Total</span>
        <span>${curr}${order.total.toFixed(2)}</span>
      </div>

      <p style="text-align: center; font-size: 11.5px; font-weight: 900; margin: 12px 0 0 0; color: #000000;">Terms &amp; Conditions</p>
      <p style="text-align: center; font-size: 11px; font-weight: 700; color: #000000; margin: 4px 0 0 0;">${footer}</p>
    </div>
  `;

  const container = document.createElement('div');
  container.style.cssText = 'position:fixed; left:-9999px; top:0; z-index:-9999; background:#ffffff; opacity:1; overflow:visible; width: auto;';
  container.innerHTML = html;
  document.body.appendChild(container);

  const img = container.querySelector('img');
  if (img && !img.complete) {
    await new Promise<void>((resolve) => {
      img.onload = () => resolve();
      img.onerror = () => resolve();
      setTimeout(() => resolve(), 2000);
    });
  }

  await new Promise((r) => setTimeout(r, 150));

  try {
    const invoiceEl = container.querySelector('#pdf-invoice-card') as HTMLElement | null;
    if (!invoiceEl) throw new Error('Invoice container missing');

    const canvas = await html2canvas(invoiceEl, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      backgroundColor: '#ffffff',
      logging: false,
      width: invoiceEl.offsetWidth,
      height: invoiceEl.offsetHeight,
    });

    const A4_W = 210;
    const A4_H = 297;
    const MARGIN_X = 20;
    const MARGIN_Y = 15;

    const printableW = A4_W - MARGIN_X * 2;
    const printableH = A4_H - MARGIN_Y * 2;

    const scaleFactor = canvas.width / printableW;
    const totalCanvasH = canvas.height;
    const printableHPx = printableH * scaleFactor;

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    if (totalCanvasH <= printableHPx) {
      const scaledH = totalCanvasH / scaleFactor;
      const xOffset = MARGIN_X;
      const yOffset = MARGIN_Y + Math.max(0, (printableH - scaledH) / 2);
      const imgData = canvas.toDataURL('image/png');

      pdf.addImage(imgData, 'PNG', xOffset, yOffset, printableW, scaledH);
    } else {
      const trElements = Array.from(invoiceEl.querySelectorAll('tbody tr'));
      const cardRect = invoiceEl.getBoundingClientRect();

      const rowBreaks = trElements.map((tr) => {
        const rect = tr.getBoundingClientRect();
        return (rect.bottom - cardRect.top) * 2;
      });

      let currentY = 0;
      let pageNum = 0;

      while (currentY < totalCanvasH) {
        if (pageNum > 0) pdf.addPage('a4', 'portrait');

        let targetSliceH = printableHPx;
        let nextY = currentY + targetSliceH;

        if (nextY < totalCanvasH && rowBreaks.length > 0) {
          const validBreak = rowBreaks.filter((b) => b > currentY + 100 && b <= nextY).pop();
          if (validBreak) {
            nextY = validBreak;
            targetSliceH = nextY - currentY;
          }
        } else {
          nextY = totalCanvasH;
          targetSliceH = totalCanvasH - currentY;
        }

        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = canvas.width;
        pageCanvas.height = targetSliceH;

        const ctx = pageCanvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
          ctx.drawImage(canvas, 0, currentY, canvas.width, targetSliceH, 0, 0, canvas.width, targetSliceH);
        }

        const pageImgData = pageCanvas.toDataURL('image/png');
        const pageImgH = targetSliceH / scaleFactor;

        pdf.addImage(pageImgData, 'PNG', MARGIN_X, MARGIN_Y, printableW, pageImgH);

        currentY = nextY;
        pageNum++;
      }
    }

    pdf.save(`Invoice_${order.invoiceNo}_${dateStr.replace(/\//g, '-')}.pdf`);
  } catch (err) {
    console.error('Failed to generate PDF:', err);
    alert('Could not generate PDF. Please try again.');
  } finally {
    if (document.body.contains(container)) {
      document.body.removeChild(container);
    }
  }
}

/** Legacy: capture existing DOM element as PDF */
export async function exportInvoiceToPdf(elementId: string, filename = 'Invoice.pdf'): Promise<void> {
  try {
    const el = document.getElementById(elementId);
    if (!el) {
      window.print();
      return;
    }
    const canvas = await html2canvas(el, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      backgroundColor: '#ffffff',
      logging: false,
    });
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
    pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
    pdf.save(filename);
  } catch (err) {
    console.error('Failed to generate PDF:', err);
    window.print();
  }
}

