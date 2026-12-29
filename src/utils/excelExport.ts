import * as XLSX from 'xlsx';
import { getOrderPaymentAmounts, getOrderDiscountInfo } from './paymentUtils';
import type { ExpenseRecord, Order, StockItem } from '../types/billing';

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
        'Order Mode':
          idx === 0
            ? order.orderType === 'home-delivery'
              ? 'Home Delivery'
              : order.orderType === 'take-away'
              ? 'Take Away'
              : 'Dine In'
            : '',
        'Delivery Address': idx === 0 ? order.deliveryAddress || '-' : '',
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
        'Parcel Charge': idx === 0 ? Number(order.parcelCharge || 0) : '',
        'Delivery Charge': idx === 0 ? Number(order.deliveryCharge || 0) : '',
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

export function exportExpensesReportToExcel(
  expenses: ExpenseRecord[],
  stockItems: StockItem[],
  filename = `BK_Expenses_Stock_${new Date().toISOString().slice(0, 10)}.xlsx`
): void {
  const expenseRows: Record<string, string | number>[] = [];
  expenses.forEach((exp) => {
    exp.items.forEach((line, idx) => {
      expenseRows.push({
        'Purchase Date': idx === 0 ? exp.purchaseDate : '',
        'Entry Time': idx === 0 ? new Date(exp.createdAt).toLocaleString() : '',
        Supplier: idx === 0 ? exp.supplierName : '',
        Payment: idx === 0 ? exp.paymentMode || 'Cash' : '',
        Item: line.name,
        Unit: line.unit,
        'Unit Price': line.unitPrice,
        Quantity: line.qty,
        Amount: line.total,
        'Entry Type': idx === 0 ? exp.entryType || 'stock' : '',
        Category: line.category || exp.category || '-',
        'Stock Updated': line.updateStock ? 'Yes' : 'No',
        'Bill Grand Total': idx === 0 ? exp.grandTotal : '',
      });
    });
  });

  const stockRows = stockItems.map((it) => {
    const used = Number(it.usedTotal) || 0;
    const purchased = Math.max(Number(it.purchasedTotal) || 0, it.currentStock + used);
    return {
      Item: it.name,
      Category: it.category,
      Unit: it.unit,
      Purchased: purchased,
      Used: used,
      'Current Stock': it.currentStock,
      'Minimum Stock': it.minStock,
      'Unit Cost': it.unitCost,
      'Stock Value': Number((it.currentStock * it.unitCost).toFixed(2)),
      Status:
        it.currentStock <= 0
          ? 'Out'
          : it.currentStock <= it.minStock
            ? 'Low'
            : 'OK',
      'Last Updated': new Date(it.updatedAt).toLocaleString(),
    };
  });

  const wb = XLSX.utils.book_new();
  const expSheet = XLSX.utils.json_to_sheet(
    expenseRows.length > 0 ? expenseRows : [{ Message: 'No expense records yet' }]
  );
  expSheet['!cols'] = [
    { wch: 14 }, { wch: 20 }, { wch: 20 }, { wch: 10 },
    { wch: 22 }, { wch: 8 }, { wch: 11 }, { wch: 10 },
    { wch: 11 }, { wch: 12 }, { wch: 16 }, { wch: 14 }, { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, expSheet, 'Expense History');

  const stkSheet = XLSX.utils.json_to_sheet(
    stockRows.length > 0 ? stockRows : [{ Message: 'No stock items' }]
  );
  stkSheet['!cols'] = [
    { wch: 22 }, { wch: 16 }, { wch: 8 }, { wch: 11 }, { wch: 10 },
    { wch: 14 }, { wch: 14 }, { wch: 11 }, { wch: 13 }, { wch: 12 }, { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(wb, stkSheet, 'Stock Overview');
  XLSX.writeFile(wb, filename);
}

