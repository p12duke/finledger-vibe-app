import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { BillInvoice, CurrencyCode, SubscriptionItem, TransactionRecord } from '../types';
import { convertAmount, formatMoneyPdf } from './currency';

export function exportMonthlyStatementPdf(params: {
  monthLabel: string;
  monthKey: string;
  userName: string;
  currency: CurrencyCode;
  convertFx: boolean;
  transactions: TransactionRecord[];
  subscriptions: SubscriptionItem[];
  electricEstimate: number;
}) {
  const { monthLabel, monthKey, userName, currency, convertFx, transactions, subscriptions, electricEstimate } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  const txAmount = (t: TransactionRecord) => convertAmount(t.amount, t.currency, currency, convertFx);
  const expenses = transactions.filter((t) => t.type === 'expense');
  const income = transactions.filter((t) => t.type === 'income');
  const totalExpense = expenses.reduce((sum, t) => sum + txAmount(t), 0);
  const totalIncome = income.reduce((sum, t) => sum + txAmount(t), 0);
  const net = totalIncome - totalExpense;

  // Header band
  doc.setFillColor(4, 120, 87);
  doc.rect(0, 0, pageWidth, 86, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('FinLedger', 40, 38);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(`Monthly Financial Statement — ${monthLabel}`, 40, 58);
  doc.text(`Account: ${userName}`, pageWidth - 40, 42, { align: 'right' });
  doc.text(`Currency: ${currency}${convertFx ? ' (FX Converted)' : ''}`, pageWidth - 40, 58, { align: 'right' });

  // KPI strip
  const kpiY = 114;
  const boxW = (pageWidth - 80 - 24) / 3;
  const kpis = [
    { label: 'Total Income', value: formatMoneyPdf(totalIncome, currency), color: [5, 150, 105] as const },
    { label: 'Total Expenses', value: formatMoneyPdf(totalExpense, currency), color: [220, 38, 38] as const },
    { label: 'Net Balance', value: formatMoneyPdf(net, currency), color: net >= 0 ? ([4, 120, 87] as const) : ([220, 38, 38] as const) },
  ];

  kpis.forEach((kpi, idx) => {
    const x = 40 + idx * (boxW + 12);
    doc.setDrawColor(229, 231, 235);
    doc.setFillColor(249, 250, 251);
    doc.roundedRect(x, kpiY, boxW, 56, 6, 6, 'FD');
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(kpi.label, x + 12, kpiY + 20);
    doc.setTextColor(kpi.color[0], kpi.color[1], kpi.color[2]);
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text(kpi.value, x + 12, kpiY + 42);
  });

  // Electric & subscriptions info line
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Projected Electric Bill: ${formatMoneyPdf(electricEstimate, currency)}   |   Active Subscriptions: ${subscriptions.filter((s) => s.kind === 'subscription' && s.status === 'active').length}   |   Total Entries: ${transactions.length}`,
    40,
    194,
  );

  // Category Breakdown Table
  const catMap = new Map<string, { total: number; count: number }>();
  for (const t of expenses) {
    const prev = catMap.get(t.category) || { total: 0, count: 0 };
    catMap.set(t.category, { total: prev.total + txAmount(t), count: prev.count + 1 });
  }
  const catRows = Array.from(catMap.entries())
    .sort((a, b) => b[1].total - a[1].total)
    .map(([cat, info]) => [
      cat,
      String(info.count),
      totalExpense > 0 ? `${((info.total / totalExpense) * 100).toFixed(1)}%` : '0.0%',
      formatMoneyPdf(info.total, currency),
    ]);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Expense Breakdown by Category', 40, 224);

  autoTable(doc, {
    startY: 234,
    head: [['Category', 'Entries', 'Share', 'Amount']],
    body: catRows.length > 0 ? catRows : [['No expenses recorded for this period', '0', '0%', formatMoneyPdf(0, currency)]],
    theme: 'striped',
    headStyles: { fillColor: [4, 120, 87], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9, textColor: [30, 41, 59] },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } },
    margin: { left: 40, right: 40 },
  });

  const lastY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 300;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Transactions Ledger', 40, lastY + 28);

  const txRows = [...transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((t) => [
      t.date,
      t.title,
      t.category,
      t.paymentMethod,
      t.type === 'income' ? 'Income' : 'Expense',
      `${t.type === 'income' ? '+' : '-'}${formatMoneyPdf(txAmount(t), currency)}`,
    ]);

  autoTable(doc, {
    startY: lastY + 38,
    head: [['Date', 'Description', 'Category', 'Method', 'Type', 'Amount']],
    body: txRows.length > 0 ? txRows : [['—', 'No transactions in selected month', '—', '—', '—', formatMoneyPdf(0, currency)]],
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    columnStyles: { 5: { halign: 'right' } },
    margin: { left: 40, right: 40 },
  });

  // Footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Generated by FinLedger on ${new Date().toISOString().slice(0, 10)}   •   Page ${i} of ${pageCount}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 22,
      { align: 'center' },
    );
  }

  doc.save(`FinLedger-Statement-${monthKey}.pdf`);
}

export function exportBillInvoicePdf(params: {
  bill: Omit<BillInvoice, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;
  businessName: string;
  qrDataUrl?: string;
}) {
  const { bill, businessName, qrDataUrl } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('INVOICE', 40, 42);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(businessName || 'FinLedger Billing', 40, 62);
  doc.setFont('helvetica', 'bold');
  doc.text(`#${bill.billNumber}`, pageWidth - 40, 40, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.text(`Status: ${bill.status.toUpperCase()}`, pageWidth - 40, 58, { align: 'right' });

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Billed To', 40, 120);
  doc.setFont('helvetica', 'normal');
  doc.text(bill.customerName, 40, 136);
  if (bill.customerContact) doc.text(bill.customerContact, 40, 152);

  doc.setFont('helvetica', 'bold');
  doc.text('Issue Date:', pageWidth - 190, 120);
  doc.text('Due Date:', pageWidth - 190, 136);
  doc.setFont('helvetica', 'normal');
  doc.text(bill.issueDate, pageWidth - 40, 120, { align: 'right' });
  doc.text(bill.dueDate, pageWidth - 40, 136, { align: 'right' });

  autoTable(doc, {
    startY: 176,
    head: [['Item Description', 'Qty', 'Unit Price', 'Amount']],
    body: bill.items.map((item) => [
      item.description,
      String(item.qty),
      formatMoneyPdf(item.unitPrice, bill.currency),
      formatMoneyPdf(item.qty * item.unitPrice, bill.currency),
    ]),
    theme: 'striped',
    headStyles: { fillColor: [4, 120, 87], textColor: 255, fontSize: 9.5 },
    bodyStyles: { fontSize: 9.5, textColor: [30, 41, 59] },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } },
    margin: { left: 40, right: 40 },
  });

  const y = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 260) + 22;
  const taxAmt = (bill.subtotal * bill.taxRate) / 100;

  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text('Subtotal:', pageWidth - 200, y);
  doc.text(formatMoneyPdf(bill.subtotal, bill.currency), pageWidth - 40, y, { align: 'right' });
  doc.text(`Tax (${bill.taxRate}%):`, pageWidth - 200, y + 18);
  doc.text(formatMoneyPdf(taxAmt, bill.currency), pageWidth - 40, y + 18, { align: 'right' });
  if (bill.discount > 0) {
    doc.text('Discount:', pageWidth - 200, y + 36);
    doc.text(`-${formatMoneyPdf(bill.discount, bill.currency)}`, pageWidth - 40, y + 36, { align: 'right' });
  }
  doc.setDrawColor(203, 213, 225);
  doc.line(pageWidth - 200, y + 48, pageWidth - 40, y + 48);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(4, 120, 87);
  doc.text('Total Due:', pageWidth - 200, y + 68);
  doc.text(formatMoneyPdf(bill.total, bill.currency), pageWidth - 40, y + 68, { align: 'right' });

  if (qrDataUrl && bill.upiId) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text('Scan to Pay via UPI', 40, y + 10);
    doc.addImage(qrDataUrl, 'PNG', 40, y + 18, 100, 100);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(`UPI ID: ${bill.upiId}`, 40, y + 132);
  }

  if (bill.notes) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Notes', 40, y + 166);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(bill.notes, 40, y + 180, { maxWidth: pageWidth - 80 });
  }

  doc.save(`Invoice-${bill.billNumber}.pdf`);
}
