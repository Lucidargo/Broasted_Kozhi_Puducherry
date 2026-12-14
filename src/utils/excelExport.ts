import * as XLSX from 'xlsx';
import { getOrderPaymentAmounts, getOrderDiscountInfo } from './paymentUtils';
import type { Order } from '../types/billing';

export function exportOrdersToExcel(orders: Order[], filename = 'BK_Orders.xlsx'): void {
  const rows: Record<string, string | number>[] = [];
  orders.forEach((order) => {
    const { cash, upi, card } = getOrderPaymentAmounts(order);
    const { amount: discountAmt } = getOrderDiscountInfo(order);
    order.items.forEach((item, idx) => {
      rows.push({
        'Invoice No': idx === 0 ? order.invoiceNo : '',
        Date: idx === 0 ? new Date(order.date).toLocaleString() : '',
        Customer: idx === 0 ? order.customerName || '-' : '',
        'Customer Phone': idx === 0 ? order.customerPhone || '-' : '',
        Payment: idx === 0 ? order.paymentMode : '',
        'Cash Paid': idx === 0 ? cash : '',
        'UPI Paid': idx === 0 ? upi : '',
        'Card Paid': idx === 0 ? card : '',
        Item: item.name,
        Variant: item.variant || '-',
        Qty: item.qty,
        'Unit Price': item.unitPrice,
        Amount: item.unitPrice * item.qty,
        Subtotal: idx === 0 ? Number(order.subtotal ?? order.total ?? 0) : '',
        Discount: idx === 0 ? discountAmt : '',
        'Order Total': idx === 0 ? order.total : '',
      });
    });
  });

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 15 }, { wch: 20 }, { wch: 16 }, { wch: 16 }, { wch: 14 },
    { wch: 11 }, { wch: 11 }, { wch: 11 },
    { wch: 30 }, { wch: 12 }, { wch: 6 }, { wch: 10 }, { wch: 10 },
    { wch: 11 }, { wch: 10 }, { wch: 12 },
  ];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Orders');
  XLSX.writeFile(workbook, filename);
}

export function exportSingleInvoiceToExcel(order: Order): void {
  exportOrdersToExcel([order], `Invoice_${order.invoiceNo}.xlsx`);
}

