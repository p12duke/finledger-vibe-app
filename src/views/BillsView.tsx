import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Html5Qrcode } from 'html5-qrcode';
import {
  Camera,
  Check,
  Copy,
  FileDown,
  Plus,
  QrCode,
  ReceiptText,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { inferBillMeta } from '../lib/autoCategorize';
import { formatMoney } from '../lib/currency';
import { addDays, formatShortDate, toDateStr } from '../lib/dates';
import { exportBillInvoicePdf } from '../lib/pdfExport';
import { buildUpiUri, parseUpiString, type ParsedUpiPayload } from '../lib/upi';
import { useFormMode } from '../hooks/useFormMode';
import { FormModeToggle } from '../components/FormModeToggle';
import {
  CURRENCY_CODES,
  LIMITS,
  type BillLineItem,
  type CurrencyCode,
} from '../types';
import type { TransactionDraft } from '../components/TransactionModal';

interface Props {
  initialMode?: 'make' | 'scan';
  onRecordFromUpi: (draft: TransactionDraft) => void;
}

export const BillsView: React.FC<Props> = ({ initialMode = 'make', onRecordFromUpi }) => {
  const { profile, bills, saveBill, markBillPaid, deleteBill, showToast } = useFinance();
  const [formMode, setFormMode] = useFormMode();
  const [mode, setMode] = useState<'make' | 'scan'>(initialMode);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  // === Bill Maker State ===
  const [billNumber, setBillNumber] = useState(() => `INV-${Date.now().toString().slice(-5)}`);
  const [customerName, setCustomerName] = useState('');
  const [customerContact, setCustomerContact] = useState('');
  const [issueDate, setIssueDate] = useState(toDateStr());
  const [dueDate, setDueDate] = useState(addDays(toDateStr(), 7));
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [taxRate, setTaxRate] = useState('0');
  const [discount, setDiscount] = useState('0');
  const [upiId, setUpiId] = useState(profile.businessUpiId || '');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<BillLineItem[]>([
    { id: 'item-1', description: '', qty: 1, unitPrice: 0 },
  ]);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [savingBill, setSavingBill] = useState(false);

  useEffect(() => {
    if (!upiId && profile.businessUpiId) setUpiId(profile.businessUpiId);
  }, [profile.businessUpiId, upiId]);

  const subtotal = useMemo(
    () => items.reduce((sum, it) => sum + Math.max(0, it.qty) * Math.max(0, it.unitPrice), 0),
    [items],
  );
  const billHint = useMemo(() => inferBillMeta(items[0]?.description || ''), [items]);
  const taxAmt = (subtotal * Math.max(0, Number(taxRate) || 0)) / 100;
  const total = Math.max(0, subtotal + taxAmt - Math.max(0, Number(discount) || 0));

  useEffect(() => {
    let cancelled = false;
    if (!upiId.trim() || !upiId.includes('@')) {
      setQrDataUrl('');
      return;
    }
    const uri = buildUpiUri({
      pa: upiId.trim(),
      pn: profile.businessName || profile.displayName || 'Merchant',
      am: total > 0 ? total : undefined,
      cu: currency,
      tn: `Invoice ${billNumber}`,
    });
    QRCode.toDataURL(uri, { width: 220, margin: 1 })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [upiId, profile.businessName, profile.displayName, total, currency, billNumber]);

  const updateItem = (id: string, patch: Partial<BillLineItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const addItem = () => {
    if (items.length >= LIMITS.MAX_BILL_ITEMS) return;
    setItems((prev) => [...prev, { id: `item-${Date.now()}`, description: '', qty: 1, unitPrice: 0 }]);
  };

  const removeItem = (id: string) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const currentBillPayload = () => ({
    billNumber: billNumber.trim() || `INV-${Date.now().toString().slice(-5)}`,
    customerName: customerName.trim() || 'Walk-in Customer',
    customerContact: customerContact.trim(),
    issueDate,
    dueDate,
    items: items.map((it) => ({
      ...it,
      description: it.description.trim() || 'Service / Item',
    })),
    subtotal: Number(subtotal.toFixed(2)),
    taxRate: Math.max(0, Math.min(50, Number(taxRate) || 0)),
    discount: Math.max(0, Number(discount) || 0),
    total: Number(total.toFixed(2)),
    currency,
    upiId: upiId.trim(),
    status: 'unpaid' as const,
    notes: notes.trim() || (formMode === 'minimal' ? billHint.suggestedNotes : ''),
  });

  const handleSaveBill = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBill(true);
    try {
      await saveBill(currentBillPayload());
      setBillNumber(`INV-${Date.now().toString().slice(-5)}`);
      setCustomerName('');
      setCustomerContact('');
      setItems([{ id: `item-${Date.now()}`, description: '', qty: 1, unitPrice: 0 }]);
      setNotes('');
    } finally {
      setSavingBill(false);
    }
  };

  const handleDownloadCurrentPdf = () => {
    exportBillInvoicePdf({
      bill: currentBillPayload(),
      businessName: profile.businessName || profile.displayName,
      qrDataUrl: qrDataUrl || undefined,
    });
    showToast('Invoice PDF downloaded');
  };

  // === UPI QR Scanner State ===
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [manualUpi, setManualUpi] = useState('');
  const [parsedUpi, setParsedUpi] = useState<ParsedUpiPayload | null>(null);

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch {
        // ignore cleanup errors
      }
      scannerRef.current = null;
    }
    setScanning(false);
  };

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, []);

  useEffect(() => {
    if (mode !== 'scan') void stopCamera();
  }, [mode]);

  const handleScanResult = (decodedText: string) => {
    const parsed = parseUpiString(decodedText);
    setParsedUpi(parsed);
    if (parsed.isValidUpi) {
      showToast(`Detected UPI ID: ${parsed.pa}`);
      void stopCamera();
    } else {
      showToast('Scanned code is not a valid UPI payment URI.', 'info');
    }
  };

  const startCamera = async () => {
    setScanError('');
    setParsedUpi(null);
    try {
      const instance = new Html5Qrcode('upi-qr-reader');
      scannerRef.current = instance;
      setScanning(true);
      await instance.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decoded) => handleScanResult(decoded),
        () => {
          // frame miss
        },
      );
    } catch {
      setScanning(false);
      setScanError(
        'Camera permission was denied or no camera is available. You can upload a QR screenshot or paste a UPI URI below.',
      );
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanError('');
    try {
      const temp = new Html5Qrcode('upi-qr-reader-file');
      const result = await temp.scanFile(file, true);
      temp.clear();
      handleScanResult(result);
    } catch {
      setScanError('Could not detect a QR code in that image. Try a clearer crop.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.01em] text-slate-600 dark:text-slate-300 silver:text-[#0F1113] blacked:text-[#0F1113]">
            Create invoices with UPI payment QR or scan receipts on the go
          </p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 silver:text-[#0B0D0F] blacked:text-[#0B0D0F]">
            Bills &amp; UPI Scanner
          </h1>
        </div>

        <div className="flex items-center rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setMode('make')}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium ${
              mode === 'make'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-[#131926] dark:text-slate-100'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <ReceiptText className="h-3.5 w-3.5" />
            Bill Maker
          </button>
          <button
            type="button"
            data-action-btn="upi"
            onClick={() => setMode('scan')}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 text-xs font-medium transition-all ${
              mode === 'scan'
                ? 'border-sky-200 bg-gradient-to-b from-sky-50 to-sky-100 text-sky-900 shadow-[0_4px_12px_-3px_rgba(14,165,233,0.35),0_2px_4px_-1px_rgba(15,23,42,0.12)]'
                : 'border-sky-200/70 bg-sky-50/90 text-sky-800 shadow-[0_2px_6px_-2px_rgba(14,165,233,0.25)] hover:bg-sky-100'
            }`}
          >
            <QrCode className="h-3.5 w-3.5 text-sky-700" />
            Scan UPI
          </button>
        </div>
      </div>

      {mode === 'scan' ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131926]">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Scan UPI QR Code
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Use your Android camera or pick a saved QR image to decode payee details and log the payment.
            </p>

            <div className="mt-4 overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-slate-900">
              <div id="upi-qr-reader" className={scanning ? 'min-h-[260px] w-full' : 'hidden'} />
              <div id="upi-qr-reader-file" className="hidden" />
              {!scanning && (
                <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
                  <Camera className="h-8 w-8 text-slate-400" />
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Camera preview is paused
                  </p>
                </div>
              )}
            </div>

            {scanError && (
              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                {scanError}
              </p>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              {!scanning ? (
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-medium text-white hover:bg-emerald-800"
                >
                  <Camera className="h-4 w-4" />
                  Start Camera
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-rose-600 px-4 text-sm font-medium text-white hover:bg-rose-700"
                >
                  Stop Camera
                </button>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Upload className="h-4 w-4" />
                Upload QR Image
              </button>
            </div>

            <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Or paste a UPI link / UPI ID manually
                <div className="mt-1.5 flex gap-2">
                  <input
                    type="text"
                    value={manualUpi}
                    onChange={(e) => setManualUpi(e.target.value)}
                    placeholder="upi://pay?pa=store@okaxis&pn=Fresh+Mart&am=450"
                    className="min-h-[42px] flex-1 rounded-xl border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => setParsedUpi(parseUpiString(manualUpi))}
                    className="min-h-[42px] rounded-xl bg-slate-900 px-4 text-xs font-medium text-white dark:bg-slate-100 dark:text-slate-900"
                  >
                    Parse
                  </button>
                </div>
              </label>
            </div>
          </div>

          {/* Decoded UPI Payload Result */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131926]">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Decoded Payment Details
            </h2>
            {!parsedUpi ? (
              <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                Scan a QR code or paste a UPI URI to inspect payee name, UPI ID, and amount before recording it in your ledger.
              </p>
            ) : !parsedUpi.isValidUpi ? (
              <p className="mt-4 rounded-xl bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                No valid UPI ID found in: <span className="font-mono">{parsedUpi.raw}</span>
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm dark:divide-slate-800 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-2 px-4 py-3">
                    <span className="text-slate-500">Payee Name</span>
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {parsedUpi.pn || 'Not specified'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 px-4 py-3">
                    <span className="text-slate-500">UPI ID</span>
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-slate-900 dark:text-slate-100">
                      {parsedUpi.pa}
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(parsedUpi.pa);
                          showToast('UPI ID copied');
                        }}
                        aria-label="Copy UPI ID"
                        className="text-slate-400 hover:text-slate-700"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 px-4 py-3">
                    <span className="text-slate-500">Amount</span>
                    <span className="font-mono font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                      {parsedUpi.am ? `${parsedUpi.cu} ${parsedUpi.am}` : 'Enter on payment'}
                    </span>
                  </div>
                  {parsedUpi.tn && (
                    <div className="flex items-center justify-between gap-2 px-4 py-3">
                      <span className="text-slate-500">Note</span>
                      <span className="text-slate-800 dark:text-slate-200">{parsedUpi.tn}</span>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onRecordFromUpi({
                      type: 'expense',
                      amount: parsedUpi.am || '',
                      currency: CURRENCY_CODES.includes(parsedUpi.cu as CurrencyCode)
                        ? (parsedUpi.cu as CurrencyCode)
                        : profile.currency,
                      category: 'Shopping',
                      title: parsedUpi.pn || `UPI payment to ${parsedUpi.pa}`,
                      merchant: parsedUpi.pn || '',
                      paymentMethod: 'UPI',
                      date: toDateStr(),
                      notes: parsedUpi.tn || '',
                      upiId: parsedUpi.pa,
                    })
                  }
                  className="min-h-[46px] w-full rounded-xl bg-emerald-700 text-sm font-medium text-white hover:bg-emerald-800"
                >
                  Log as Expense
                </button>
                <a
                  href={buildUpiUri({
                    pa: parsedUpi.pa,
                    pn: parsedUpi.pn,
                    am: parsedUpi.am ? Number(parsedUpi.am) : undefined,
                    cu: parsedUpi.cu,
                    tn: parsedUpi.tn,
                  })}
                  className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  Open in UPI App
                </a>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* === On-the-Go Bill Maker === */
        <div className="space-y-6">
          <form onSubmit={handleSaveBill} className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2 dark:border-slate-800 dark:bg-[#131926]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {formMode === 'minimal' ? 'Quick Bill' : 'Invoice Details'}
                </h2>
                <FormModeToggle mode={formMode} onChange={setFormMode} compact />
              </div>

              {formMode === 'minimal' ? (
                <>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Customer Name
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Client or customer name"
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </label>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <label className="text-xs font-medium text-slate-600 sm:col-span-2 dark:text-slate-400">
                      Item / Service Description
                      <input
                        type="text"
                        required
                        maxLength={100}
                        placeholder="e.g. Website design, Consultation (GST)"
                        value={items[0]?.description || ''}
                        onChange={(e) =>
                          updateItem(items[0].id, { description: e.target.value, qty: items[0].qty || 1 })
                        }
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </label>
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Amount ({currency})
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.01"
                        min="0"
                        required
                        placeholder="0.00"
                        value={items[0]?.unitPrice || ''}
                        onChange={(e) =>
                          updateItem(items[0].id, {
                            unitPrice: Number(e.target.value) || 0,
                            qty: 1,
                          })
                        }
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm font-semibold text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </label>
                  </div>

                  {/* Auto-Intelligence Invoice Summary */}
                  <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-3 dark:border-emerald-900/70 dark:bg-emerald-950/35">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-900 dark:text-emerald-200">
                        <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                        <span>
                          Auto: <strong>{billNumber}</strong> · Due {formatShortDate(dueDate)} · {currency}
                          {upiId.trim().includes('@') ? ' · UPI QR ready' : ''}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setFormMode('detailed')}
                        className="text-[11px] font-medium text-emerald-800 underline underline-offset-2 hover:text-emerald-950 dark:text-emerald-300"
                      >
                        Edit details
                      </button>
                    </div>
                    <p className="mt-1 text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                      Detected terms: <strong>{billHint.label}</strong>
                      {items.length > 1 ? ` · ${items.length} line items total` : ''}
                    </p>
                    {billHint.suggestedTaxRate > 0 && Number(taxRate) !== billHint.suggestedTaxRate && (
                      <button
                        type="button"
                        onClick={() => setTaxRate(String(billHint.suggestedTaxRate))}
                        className="mt-2 inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100/70 dark:border-emerald-700 dark:bg-slate-900 dark:text-emerald-300"
                      >
                        <Sparkles className="h-3 w-3" />
                        Apply {billHint.label}
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Invoice #
                      <input
                        type="text"
                        required
                        maxLength={40}
                        value={billNumber}
                        onChange={(e) => setBillNumber(e.target.value)}
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </label>
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Issue Date
                      <input
                        type="date"
                        required
                        value={issueDate}
                        onChange={(e) => setIssueDate(e.target.value)}
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </label>
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Due Date
                      <input
                        type="date"
                        required
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Customer Name
                      <input
                        type="text"
                        required
                        maxLength={100}
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Client or customer name"
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </label>
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Contact (phone / email)
                      <input
                        type="text"
                        maxLength={80}
                        value={customerContact}
                        onChange={(e) => setCustomerContact(e.target.value)}
                        placeholder="Optional"
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </label>
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Line Items
                      </span>
                      <button
                        type="button"
                        onClick={addItem}
                        className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Line
                      </button>
                    </div>
                    <div className="space-y-2">
                      {items.map((it) => (
                        <div key={it.id} className="grid grid-cols-12 gap-2">
                          <input
                            type="text"
                            required
                            maxLength={100}
                            placeholder="Item description"
                            value={it.description}
                            onChange={(e) => updateItem(it.id, { description: e.target.value })}
                            className="col-span-6 min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 sm:col-span-6 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          />
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            placeholder="Qty"
                            value={it.qty}
                            onChange={(e) => updateItem(it.id, { qty: Number(e.target.value) })}
                            className="col-span-2 min-h-[42px] rounded-xl border border-slate-200 bg-white px-2 text-center font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          />
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="Rate"
                            value={it.unitPrice}
                            onChange={(e) => updateItem(it.id, { unitPrice: Number(e.target.value) })}
                            className="col-span-3 min-h-[42px] rounded-xl border border-slate-200 bg-white px-2 text-right font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          />
                          <button
                            type="button"
                            onClick={() => removeItem(it.id)}
                            disabled={items.length <= 1}
                            aria-label="Remove line"
                            className="col-span-1 flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 disabled:opacity-30"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Currency
                      <select
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      >
                        {CURRENCY_CODES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Tax (%)
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="50"
                        value={taxRate}
                        onChange={(e) => setTaxRate(e.target.value)}
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </label>
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Discount ({currency})
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={discount}
                        onChange={(e) => setDiscount(e.target.value)}
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Your UPI ID (generates QR on bill)
                      <input
                        type="text"
                        maxLength={120}
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                        placeholder="yourname@okhdfcbank"
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </label>
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Notes
                      <input
                        type="text"
                        maxLength={300}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Payment terms or thank-you note"
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </label>
                  </div>
                </>
              )}
            </div>

            {/* Live Bill Summary & UPI QR Preview */}
            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131926]">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Bill Summary
                </h2>
                <div className="mt-3 divide-y divide-slate-100 text-sm dark:divide-slate-800">
                  <div className="flex justify-between py-2">
                    <span className="text-slate-500">Subtotal</span>
                    <span className="font-mono tabular-nums">{formatMoney(subtotal, currency)}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-slate-500">Tax ({taxRate || 0}%)</span>
                    <span className="font-mono tabular-nums">{formatMoney(taxAmt, currency)}</span>
                  </div>
                  {Number(discount) > 0 && (
                    <div className="flex justify-between py-2">
                      <span className="text-slate-500">Discount</span>
                      <span className="font-mono text-rose-600 tabular-nums">
                        -{formatMoney(Number(discount), currency)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between py-3 text-base font-semibold text-slate-900 dark:text-slate-100">
                    <span>Total Due</span>
                    <span className="font-mono text-emerald-700 tabular-nums dark:text-emerald-400">
                      {formatMoney(total, currency)}
                    </span>
                  </div>
                </div>

                {qrDataUrl ? (
                  <div className="mt-4 flex flex-col items-center rounded-xl border border-slate-200 bg-white p-3">
                    <img src={qrDataUrl} alt="UPI Payment QR code" className="h-36 w-36" />
                    <p className="mt-1.5 font-mono text-[11px] text-slate-600">{upiId}</p>
                  </div>
                ) : (
                  <p className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-500 dark:bg-slate-900 dark:text-slate-400">
                    Enter your UPI ID to attach a scannable payment QR directly onto the invoice and PDF.
                  </p>
                )}
              </div>

              <div className="mt-5 space-y-2">
                <button
                  type="submit"
                  disabled={savingBill}
                  className="min-h-[44px] w-full rounded-xl bg-emerald-700 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {savingBill ? 'Saving...' : 'Save Bill to Cloud'}
                </button>
                <button
                  type="button"
                  data-action-btn="pdf"
                  onClick={handleDownloadCurrentPdf}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-rose-200/90 bg-gradient-to-b from-rose-50 to-rose-100/90 text-sm font-medium text-rose-900 shadow-[0_6px_16px_-4px_rgba(244,63,94,0.28),0_2px_6px_-1px_rgba(15,23,42,0.14)] transition-all hover:-translate-y-0.5 hover:from-rose-100 hover:to-rose-200/80 hover:shadow-[0_10px_20px_-6px_rgba(244,63,94,0.36),0_3px_8px_-1px_rgba(15,23,42,0.16)] active:translate-y-0"
                >
                  <FileDown className="h-4 w-4 text-rose-700" />
                  Download Bill PDF
                </button>
              </div>
            </div>
          </form>

          {/* Saved Bills List */}
          <section className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#131926]">
            <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Saved Bills ({bills.length})
              </h2>
            </div>
            {bills.length === 0 ? (
              <p className="p-6 text-sm text-slate-500 dark:text-slate-400">
                No invoices saved yet. Use the Bill Maker above to generate and export one in seconds.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {bills.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {b.customerName} <span className="font-mono text-xs text-slate-500">#{b.billNumber}</span>
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Issued {formatShortDate(b.issueDate)} · Due {formatShortDate(b.dueDate)} ·{' '}
                        <span className={b.status === 'paid' ? 'font-medium text-emerald-700 dark:text-emerald-400' : ''}>
                          {b.status}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                        {formatMoney(b.total, b.currency)}
                      </span>
                      {b.status !== 'paid' && (
                        <button
                          type="button"
                          onClick={() => markBillPaid(b, true)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-emerald-700 px-3 text-xs font-medium text-white hover:bg-emerald-800"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Mark Paid
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          let qr: string | undefined;
                          if (b.upiId) {
                            qr = await QRCode.toDataURL(
                              buildUpiUri({
                                pa: b.upiId,
                                pn: profile.businessName || profile.displayName,
                                am: b.total,
                                cu: b.currency,
                                tn: `Invoice ${b.billNumber}`,
                              }),
                              { width: 220, margin: 1 },
                            );
                          }
                          exportBillInvoicePdf({
                            bill: b,
                            businessName: profile.businessName || profile.displayName,
                            qrDataUrl: qr,
                          });
                        }}
                        data-action-btn="pdf"
                        aria-label={`Download PDF for ${b.billNumber}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-rose-200/90 bg-gradient-to-b from-rose-50 to-rose-100 text-rose-700 shadow-[0_4px_10px_-3px_rgba(244,63,94,0.3),0_2px_4px_-1px_rgba(15,23,42,0.1)] transition-all hover:from-rose-100 hover:to-rose-200/80"
                      >
                        <FileDown className="h-4 w-4 text-rose-700" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteBill(b.id)}
                        aria-label={`Delete bill ${b.billNumber}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
