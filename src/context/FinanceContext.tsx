import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  auth,
  db,
  formatFirestoreMessage,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../lib/firebase';
import {
  DEFAULT_ELECTRIC_CONFIG,
  LIMITS,
  type BillInvoice,
  type CurrencyCode,
  type ElectricConfig,
  type ElectricReading,
  type SubscriptionItem,
  type TransactionRecord,
  type UserProfile,
} from '../types';
import { advanceCycleDate, toDateStr, toMonthKey } from '../lib/dates';
import { computeElectricBill } from '../lib/electric';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface FinanceContextValue {
  user: User | null;
  authReady: boolean;
  dataLoading: boolean;
  profile: UserProfile;
  transactions: TransactionRecord[];
  subscriptions: SubscriptionItem[];
  bills: BillInvoice[];
  electricReadings: ElectricReading[];
  toast: ToastState | null;
  showToast: (message: string, tone?: ToastState['tone']) => void;
  clearToast: () => void;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (patch: Partial<Pick<UserProfile, 'displayName' | 'currency' | 'convertFx' | 'monthlyBudget' | 'theme' | 'businessName' | 'businessUpiId' | 'electricConfig'>>) => Promise<void>;
  addTransaction: (input: Omit<TransactionRecord, 'id' | 'ownerId' | 'monthKey' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateTransaction: (id: string, input: Omit<TransactionRecord, 'id' | 'ownerId' | 'monthKey' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  addSubscription: (input: Omit<SubscriptionItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateSubscription: (id: string, input: Partial<Omit<SubscriptionItem, 'id' | 'ownerId' | 'kind' | 'createdAt' | 'updatedAt'>>) => Promise<void>;
  markSubscriptionPaid: (item: SubscriptionItem, recordAsExpense: boolean) => Promise<void>;
  deleteSubscription: (id: string) => Promise<void>;
  saveBill: (input: Omit<BillInvoice, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<string>;
  markBillPaid: (bill: BillInvoice, recordAsIncome: boolean) => Promise<void>;
  deleteBill: (id: string) => Promise<void>;
  logElectricReading: (readingKwh: number, readingDate: string, note: string) => Promise<void>;
  deleteElectricReading: (id: string) => Promise<void>;
  seedSampleData: () => Promise<void>;
}

const DEFAULT_PROFILE: UserProfile = {
  uid: '',
  displayName: 'Account',
  email: '',
  currency: 'INR',
  convertFx: false,
  monthlyBudget: 45000,
  theme: 'light',
  businessName: '',
  businessUpiId: '',
  electricConfig: DEFAULT_ELECTRIC_CONFIG,
};

const FinanceContext = createContext<FinanceContextValue | null>(null);

function sanitizeStr(val: string | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

function sanitizeAmount(val: number, allowZero = false): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return allowZero ? 0 : 0.01;
  const clamped = Math.min(LIMITS.MAX_AMOUNT, Math.max(allowZero ? 0 : 0.01, num));
  return Number(clamped.toFixed(2));
}

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionItem[]>([]);
  const [bills, setBills] = useState<BillInvoice[]>([]);
  const [electricReadings, setElectricReadings] = useState<ElectricReading[]>([]);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, tone: ToastState['tone'] = 'success') => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  const clearToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Apply theme class cleanly on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'silver', 'blacked');
    if (profile.theme === 'dark') {
      root.classList.add('dark');
    } else if (profile.theme === 'silver') {
      root.classList.add('silver');
    } else if (profile.theme === 'blacked') {
      root.classList.add('blacked');
    }
  }, [profile.theme]);

  // Startup connection validation & Auth gate
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Hydrate / subscribe to user-scoped Firestore collections when authenticated
  useEffect(() => {
    if (!authReady) return;
    const uid = user?.uid;
    if (!uid) {
      setTransactions([]);
      setSubscriptions([]);
      setBills([]);
      setElectricReadings([]);
      setProfile(DEFAULT_PROFILE);
      setDataLoading(false);
      return;
    }

    let active = true;
    const unsubs: Unsubscribe[] = [];
    setDataLoading(true);

    const bootstrapProfile = async () => {
      const profileRef = doc(db, 'users', uid);
      try {
        const snap = await getDoc(profileRef);
        if (!snap.exists()) {
          const initial: Record<string, unknown> = {
            uid,
            displayName: sanitizeStr(user.displayName || 'FinLedger User', LIMITS.DISPLAY_NAME) || 'FinLedger User',
            email: sanitizeStr(user.email || 'user@example.com', 160) || 'user@example.com',
            currency: 'INR',
            convertFx: false,
            monthlyBudget: 45000,
            theme: 'light',
            businessName: sanitizeStr(user.displayName || '', 100),
            businessUpiId: '',
            electricConfig: DEFAULT_ELECTRIC_CONFIG,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(profileRef, initial);
        }
      } catch (error) {
        if (active) {
          showToast(formatFirestoreMessage(error), 'error');
        }
        try {
          handleFirestoreError(error, OperationType.GET, `users/${uid}`);
        } catch {
          // logged
        }
      }
    };

    void bootstrapProfile();

    // Live listener for profile settings
    unsubs.push(
      onSnapshot(
        doc(db, 'users', uid),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as Partial<UserProfile>;
            setProfile({
              ...DEFAULT_PROFILE,
              ...data,
              uid,
              electricConfig: {
                ...DEFAULT_ELECTRIC_CONFIG,
                ...(data.electricConfig || {}),
                slabs:
                  data.electricConfig?.slabs && data.electricConfig.slabs.length > 0
                    ? data.electricConfig.slabs
                    : DEFAULT_ELECTRIC_CONFIG.slabs,
              },
            });
          }
          setDataLoading(false);
        },
        (error) => {
          setDataLoading(false);
          showToast(formatFirestoreMessage(error), 'error');
          try {
            handleFirestoreError(error, OperationType.GET, `users/${uid}`);
          } catch {
            // logged
          }
        },
      ),
    );

    // Live listener for transactions (bounded to 300 recent docs)
    const txPath = `users/${uid}/transactions`;
    unsubs.push(
      onSnapshot(
        query(
          collection(db, txPath),
          where('ownerId', '==', uid),
          orderBy('date', 'desc'),
          limit(300),
        ),
        (snap) => {
          setTransactions(
            snap.docs.map((d) => ({
              ...(d.data() as Omit<TransactionRecord, 'id'>),
              id: d.id,
            })),
          );
        },
        (error) => {
          showToast(formatFirestoreMessage(error), 'error');
          try {
            handleFirestoreError(error, OperationType.LIST, txPath);
          } catch {
            // logged
          }
        },
      ),
    );

    // Live listener for subscriptions & todos (bounded to 120 docs)
    const subPath = `users/${uid}/subscriptions`;
    unsubs.push(
      onSnapshot(
        query(
          collection(db, subPath),
          where('ownerId', '==', uid),
          orderBy('nextDueDate', 'asc'),
          limit(120),
        ),
        (snap) => {
          setSubscriptions(
            snap.docs.map((d) => ({
              ...(d.data() as Omit<SubscriptionItem, 'id'>),
              id: d.id,
            })),
          );
        },
        (error) => {
          showToast(formatFirestoreMessage(error), 'error');
          try {
            handleFirestoreError(error, OperationType.LIST, subPath);
          } catch {
            // logged
          }
        },
      ),
    );

    // Live listener for bills (bounded to 100 docs)
    const billPath = `users/${uid}/bills`;
    unsubs.push(
      onSnapshot(
        query(
          collection(db, billPath),
          where('ownerId', '==', uid),
          orderBy('issueDate', 'desc'),
          limit(100),
        ),
        (snap) => {
          setBills(
            snap.docs.map((d) => ({
              ...(d.data() as Omit<BillInvoice, 'id'>),
              id: d.id,
            })),
          );
        },
        (error) => {
          showToast(formatFirestoreMessage(error), 'error');
          try {
            handleFirestoreError(error, OperationType.LIST, billPath);
          } catch {
            // logged
          }
        },
      ),
    );

    // Live listener for electric readings (bounded to 60 docs)
    const elPath = `users/${uid}/electricReadings`;
    unsubs.push(
      onSnapshot(
        query(
          collection(db, elPath),
          where('ownerId', '==', uid),
          orderBy('readingDate', 'desc'),
          limit(60),
        ),
        (snap) => {
          setElectricReadings(
            snap.docs.map((d) => ({
              ...(d.data() as Omit<ElectricReading, 'id'>),
              id: d.id,
            })),
          );
        },
        (error) => {
          showToast(formatFirestoreMessage(error), 'error');
          try {
            handleFirestoreError(error, OperationType.LIST, elPath);
          } catch {
            // logged
          }
        },
      ),
    );

    return () => {
      active = false;
      unsubs.forEach((u) => u());
    };
  }, [authReady, user, showToast]);

  const loginWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in with Google');
    } catch (error) {
      const msg = formatFirestoreMessage(error);
      if (!msg.includes('popup-closed-by-user')) {
        showToast(msg, 'error');
      }
    }
  }, [showToast]);

  const logout = useCallback(async () => {
    await signOut(auth);
    showToast('Signed out', 'info');
  }, [showToast]);

  const updateProfile = useCallback(
    async (
      patch: Partial<
        Pick<
          UserProfile,
          | 'displayName'
          | 'currency'
          | 'convertFx'
          | 'monthlyBudget'
          | 'theme'
          | 'businessName'
          | 'businessUpiId'
          | 'electricConfig'
        >
      >,
    ) => {
      const uid = user?.uid;
      if (!uid) {
        setProfile((p) => ({ ...p, ...patch }));
        return;
      }
      const cleaned: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (patch.displayName !== undefined) cleaned.displayName = sanitizeStr(patch.displayName, LIMITS.DISPLAY_NAME) || 'User';
      if (patch.currency !== undefined) cleaned.currency = patch.currency;
      if (patch.convertFx !== undefined) cleaned.convertFx = Boolean(patch.convertFx);
      if (patch.monthlyBudget !== undefined) cleaned.monthlyBudget = sanitizeAmount(patch.monthlyBudget, true);
      if (patch.theme !== undefined) cleaned.theme = patch.theme;
      if (patch.businessName !== undefined) cleaned.businessName = sanitizeStr(patch.businessName, 100);
      if (patch.businessUpiId !== undefined) cleaned.businessUpiId = sanitizeStr(patch.businessUpiId, LIMITS.UPI_ID);
      if (patch.electricConfig !== undefined) {
        const cfg: ElectricConfig = {
          providerName: sanitizeStr(patch.electricConfig.providerName, LIMITS.PROVIDER_NAME),
          consumerId: sanitizeStr(patch.electricConfig.consumerId, LIMITS.CONSUMER_ID),
          billingStartDay: Math.min(28, Math.max(1, Math.round(Number(patch.electricConfig.billingStartDay) || 1))),
          previousReading: Math.max(0, Number(patch.electricConfig.previousReading) || 0),
          currentReading: Math.max(0, Number(patch.electricConfig.currentReading) || 0),
          fixedCharge: Math.max(0, Math.min(100000, Number(patch.electricConfig.fixedCharge) || 0)),
          taxPercent: Math.max(0, Math.min(50, Number(patch.electricConfig.taxPercent) || 0)),
          baseWatts: Math.max(0, Math.min(100000, Number(patch.electricConfig.baseWatts) || 0)),
          webhookUrl: sanitizeStr(patch.electricConfig.webhookUrl, LIMITS.WEBHOOK_URL),
          slabs: (patch.electricConfig.slabs || []).slice(0, 8).map((s) => ({
            uptoUnits: Math.max(0, Number(s.uptoUnits) || 0),
            rate: Math.max(0, Number(s.rate) || 0),
          })),
        };
        cleaned.electricConfig = cfg;
      }

      try {
        await updateDoc(doc(db, 'users', uid), cleaned);
      } catch (error) {
        showToast(formatFirestoreMessage(error), 'error');
        handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
      }
    },
    [user, showToast],
  );

  const addTransaction = useCallback(
    async (input: Omit<TransactionRecord, 'id' | 'ownerId' | 'monthKey' | 'createdAt' | 'updatedAt'>) => {
      const uid = user?.uid;
      if (!uid) return;
      const dateStr = input.date || toDateStr();
      const txRef = doc(collection(db, `users/${uid}/transactions`));
      const payload = {
        ownerId: uid,
        type: input.type,
        amount: sanitizeAmount(input.amount),
        currency: input.currency,
        category: sanitizeStr(input.category, LIMITS.CATEGORY) || 'Other',
        title: sanitizeStr(input.title, LIMITS.TITLE) || 'Entry',
        merchant: sanitizeStr(input.merchant, LIMITS.MERCHANT),
        paymentMethod: input.paymentMethod,
        date: dateStr,
        monthKey: toMonthKey(dateStr),
        notes: sanitizeStr(input.notes, LIMITS.NOTES),
        upiId: sanitizeStr(input.upiId, LIMITS.UPI_ID),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(txRef, payload);
        showToast(`${input.type === 'income' ? 'Income' : 'Expense'} saved`);
      } catch (error) {
        showToast(formatFirestoreMessage(error), 'error');
        handleFirestoreError(error, OperationType.CREATE, `users/${uid}/transactions/${txRef.id}`);
      }
    },
    [user, showToast],
  );

  const updateTransaction = useCallback(
    async (id: string, input: Omit<TransactionRecord, 'id' | 'ownerId' | 'monthKey' | 'createdAt' | 'updatedAt'>) => {
      const uid = user?.uid;
      if (!uid) return;
      const dateStr = input.date || toDateStr();
      const path = `users/${uid}/transactions/${id}`;
      try {
        await updateDoc(doc(db, path), {
          type: input.type,
          amount: sanitizeAmount(input.amount),
          currency: input.currency,
          category: sanitizeStr(input.category, LIMITS.CATEGORY) || 'Other',
          title: sanitizeStr(input.title, LIMITS.TITLE) || 'Entry',
          merchant: sanitizeStr(input.merchant, LIMITS.MERCHANT),
          paymentMethod: input.paymentMethod,
          date: dateStr,
          monthKey: toMonthKey(dateStr),
          notes: sanitizeStr(input.notes, LIMITS.NOTES),
          upiId: sanitizeStr(input.upiId, LIMITS.UPI_ID),
          updatedAt: serverTimestamp(),
        });
        showToast('Transaction updated');
      } catch (error) {
        showToast(formatFirestoreMessage(error), 'error');
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, showToast],
  );

  const deleteTransaction = useCallback(
    async (id: string) => {
      const uid = user?.uid;
      if (!uid) return;
      const path = `users/${uid}/transactions/${id}`;
      try {
        await deleteDoc(doc(db, path));
        showToast('Transaction removed', 'info');
      } catch (error) {
        showToast(formatFirestoreMessage(error), 'error');
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user, showToast],
  );

  const addSubscription = useCallback(
    async (input: Omit<SubscriptionItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
      const uid = user?.uid;
      if (!uid) return;
      const ref = doc(collection(db, `users/${uid}/subscriptions`));
      try {
        await setDoc(ref, {
          ownerId: uid,
          kind: input.kind,
          title: sanitizeStr(input.title, LIMITS.TITLE) || 'Item',
          amount: sanitizeAmount(input.amount, true),
          currency: input.currency,
          category: sanitizeStr(input.category, LIMITS.CATEGORY) || 'Subscriptions',
          cycle: input.cycle,
          dueDay: Math.min(31, Math.max(1, Math.round(input.dueDay || 1))),
          nextDueDate: input.nextDueDate || toDateStr(),
          lastPaidMonth: sanitizeStr(input.lastPaidMonth, 10),
          status: input.status,
          notes: sanitizeStr(input.notes, LIMITS.NOTES),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast(input.kind === 'subscription' ? 'Subscription scheduled' : 'Reminder added');
      } catch (error) {
        showToast(formatFirestoreMessage(error), 'error');
        handleFirestoreError(error, OperationType.CREATE, `users/${uid}/subscriptions/${ref.id}`);
      }
    },
    [user, showToast],
  );

  const updateSubscription = useCallback(
    async (id: string, input: Partial<Omit<SubscriptionItem, 'id' | 'ownerId' | 'kind' | 'createdAt' | 'updatedAt'>>) => {
      const uid = user?.uid;
      if (!uid) return;
      const path = `users/${uid}/subscriptions/${id}`;
      const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (input.status !== undefined && Object.keys(input).length === 1) {
        patch.status = input.status;
      } else {
        if (input.title !== undefined) patch.title = sanitizeStr(input.title, LIMITS.TITLE) || 'Item';
        if (input.amount !== undefined) patch.amount = sanitizeAmount(input.amount, true);
        if (input.currency !== undefined) patch.currency = input.currency;
        if (input.category !== undefined) patch.category = sanitizeStr(input.category, LIMITS.CATEGORY) || 'Subscriptions';
        if (input.cycle !== undefined) patch.cycle = input.cycle;
        if (input.dueDay !== undefined) patch.dueDay = Math.min(31, Math.max(1, Math.round(input.dueDay)));
        if (input.nextDueDate !== undefined) patch.nextDueDate = input.nextDueDate;
        if (input.notes !== undefined) patch.notes = sanitizeStr(input.notes, LIMITS.NOTES);
      }
      try {
        await updateDoc(doc(db, path), patch);
        showToast('Schedule updated');
      } catch (error) {
        showToast(formatFirestoreMessage(error), 'error');
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, showToast],
  );

  const markSubscriptionPaid = useCallback(
    async (item: SubscriptionItem, recordAsExpense: boolean) => {
      const uid = user?.uid;
      if (!uid) return;
      const paidMonth = toMonthKey(item.nextDueDate);
      const nextDate = item.cycle === 'once' ? item.nextDueDate : advanceCycleDate(item.nextDueDate, item.cycle, item.dueDay);
      const nextStatus = item.cycle === 'once' ? 'completed' : 'active';
      const subPath = `users/${uid}/subscriptions/${item.id}`;
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, subPath), {
          lastPaidMonth: paidMonth,
          nextDueDate: nextDate,
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
        if (recordAsExpense && item.amount > 0) {
          const txRef = doc(collection(db, `users/${uid}/transactions`));
          const today = toDateStr();
          batch.set(txRef, {
            ownerId: uid,
            type: 'expense',
            amount: sanitizeAmount(item.amount),
            currency: item.currency,
            category: sanitizeStr(item.category, LIMITS.CATEGORY) || 'Subscriptions',
            title: sanitizeStr(item.title, LIMITS.TITLE),
            merchant: sanitizeStr(item.title, LIMITS.MERCHANT),
            paymentMethod: 'UPI',
            date: today,
            monthKey: toMonthKey(today),
            notes: `Paid from calendar (${item.cycle})`,
            upiId: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        showToast(item.kind === 'todo' ? 'Marked completed' : 'Marked paid & advanced cycle');
      } catch (error) {
        showToast(formatFirestoreMessage(error), 'error');
        handleFirestoreError(error, OperationType.WRITE, subPath);
      }
    },
    [user, showToast],
  );

  const deleteSubscription = useCallback(
    async (id: string) => {
      const uid = user?.uid;
      if (!uid) return;
      const path = `users/${uid}/subscriptions/${id}`;
      try {
        await deleteDoc(doc(db, path));
        showToast('Removed from calendar', 'info');
      } catch (error) {
        showToast(formatFirestoreMessage(error), 'error');
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user, showToast],
  );

  const saveBill = useCallback(
    async (input: Omit<BillInvoice, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, existingId?: string) => {
      const uid = user?.uid;
      if (!uid) return '';
      const cleanItems = input.items.slice(0, LIMITS.MAX_BILL_ITEMS).map((it) => ({
        id: it.id,
        description: sanitizeStr(it.description, 100) || 'Item',
        qty: Math.max(0.01, Number(it.qty) || 1),
        unitPrice: Math.max(0, Number(it.unitPrice) || 0),
      }));
      const ref = existingId
        ? doc(db, `users/${uid}/bills/${existingId}`)
        : doc(collection(db, `users/${uid}/bills`));
      const basePayload = {
        billNumber: sanitizeStr(input.billNumber, LIMITS.BILL_NUMBER) || `INV-${Date.now().toString().slice(-5)}`,
        customerName: sanitizeStr(input.customerName, LIMITS.CUSTOMER_NAME) || 'Customer',
        customerContact: sanitizeStr(input.customerContact, LIMITS.CUSTOMER_CONTACT),
        issueDate: input.issueDate || toDateStr(),
        dueDate: input.dueDate || toDateStr(),
        items: cleanItems,
        subtotal: sanitizeAmount(input.subtotal, true),
        taxRate: Math.max(0, Math.min(50, Number(input.taxRate) || 0)),
        discount: sanitizeAmount(input.discount, true),
        total: sanitizeAmount(input.total, true),
        currency: input.currency,
        upiId: sanitizeStr(input.upiId, LIMITS.UPI_ID),
        status: input.status,
        notes: sanitizeStr(input.notes, LIMITS.NOTES),
        updatedAt: serverTimestamp(),
      };
      try {
        if (existingId) {
          await updateDoc(ref, basePayload);
          showToast('Bill updated');
        } else {
          await setDoc(ref, {
            ...basePayload,
            ownerId: uid,
            createdAt: serverTimestamp(),
          });
          showToast('Bill saved to cloud');
        }
        return ref.id;
      } catch (error) {
        showToast(formatFirestoreMessage(error), 'error');
        handleFirestoreError(
          error,
          existingId ? OperationType.UPDATE : OperationType.CREATE,
          `users/${uid}/bills/${ref.id}`,
        );
      }
    },
    [user, showToast],
  );

  const markBillPaid = useCallback(
    async (bill: BillInvoice, recordAsIncome: boolean) => {
      const uid = user?.uid;
      if (!uid || bill.status === 'paid') return;
      const billPath = `users/${uid}/bills/${bill.id}`;
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, billPath), {
          status: 'paid',
          updatedAt: serverTimestamp(),
        });
        if (recordAsIncome && bill.total > 0) {
          const txRef = doc(collection(db, `users/${uid}/transactions`));
          const today = toDateStr();
          batch.set(txRef, {
            ownerId: uid,
            type: 'income',
            amount: sanitizeAmount(bill.total),
            currency: bill.currency,
            category: 'Business',
            title: sanitizeStr(`Invoice ${bill.billNumber}`, LIMITS.TITLE),
            merchant: sanitizeStr(bill.customerName, LIMITS.MERCHANT),
            paymentMethod: bill.upiId ? 'UPI' : 'Bank Transfer',
            date: today,
            monthKey: toMonthKey(today),
            notes: `Payment received for bill #${bill.billNumber}`,
            upiId: sanitizeStr(bill.upiId, LIMITS.UPI_ID),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        showToast('Bill marked paid');
      } catch (error) {
        showToast(formatFirestoreMessage(error), 'error');
        handleFirestoreError(error, OperationType.WRITE, billPath);
      }
    },
    [user, showToast],
  );

  const deleteBill = useCallback(
    async (id: string) => {
      const uid = user?.uid;
      if (!uid) return;
      const path = `users/${uid}/bills/${id}`;
      try {
        await deleteDoc(doc(db, path));
        showToast('Bill deleted', 'info');
      } catch (error) {
        showToast(formatFirestoreMessage(error), 'error');
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user, showToast],
  );

  const logElectricReading = useCallback(
    async (readingKwh: number, readingDate: string, note: string) => {
      const uid = user?.uid;
      if (!uid) return;
      const cleanKwh = Math.max(0, Number(readingKwh) || 0);
      const unitsConsumed = Math.max(0, Number((cleanKwh - profile.electricConfig.previousReading).toFixed(2)));
      const calc = computeElectricBill(profile.electricConfig, cleanKwh);
      const ref = doc(collection(db, `users/${uid}/electricReadings`));
      try {
        const batch = writeBatch(db);
        batch.set(ref, {
          ownerId: uid,
          readingDate: readingDate || toDateStr(),
          readingKwh: cleanKwh,
          unitsConsumed,
          estimatedCost: calc.totalBill,
          note: sanitizeStr(note, LIMITS.READING_NOTE),
          createdAt: serverTimestamp(),
        });
        batch.update(doc(db, 'users', uid), {
          electricConfig: {
            ...profile.electricConfig,
            currentReading: cleanKwh,
          },
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        showToast('Meter reading logged');
      } catch (error) {
        showToast(formatFirestoreMessage(error), 'error');
        handleFirestoreError(error, OperationType.WRITE, `users/${uid}/electricReadings/${ref.id}`);
      }
    },
    [user, profile.electricConfig, showToast],
  );

  const deleteElectricReading = useCallback(
    async (id: string) => {
      const uid = user?.uid;
      if (!uid) return;
      const path = `users/${uid}/electricReadings/${id}`;
      try {
        await deleteDoc(doc(db, path));
        showToast('Reading deleted', 'info');
      } catch (error) {
        showToast(formatFirestoreMessage(error), 'error');
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user, showToast],
  );

  // Explicit user-triggered sample seeding (<= 10 docs total)
  const seedSampleData = useCallback(async () => {
    const uid = user?.uid;
    if (!uid) return;
    const now = new Date();
    const cur: CurrencyCode = profile.currency || 'INR';
    const dStr = (daysAgo: number) => {
      const d = new Date(now);
      d.setDate(d.getDate() - daysAgo);
      return toDateStr(d);
    };
    const nextDay = (daysAhead: number) => {
      const d = new Date(now);
      d.setDate(d.getDate() + daysAhead);
      return toDateStr(d);
    };
    const scale = cur === 'INR' ? 1 : cur === 'JPY' ? 1.8 : 0.012;
    const r = (v: number) => Math.max(1, Math.round(v * scale));

    const batch = writeBatch(db);
    const sampleTx = [
      { type: 'income', amount: r(65000), category: 'Salary', title: 'Monthly Salary', merchant: 'Employer Payroll', paymentMethod: 'Bank Transfer', date: dStr(18), notes: '' },
      { type: 'expense', amount: r(18500), category: 'Rent & Housing', title: 'Apartment Rent', merchant: 'Oakridge Residency', paymentMethod: 'Bank Transfer', date: dStr(16), notes: '' },
      { type: 'expense', amount: r(3420), category: 'Groceries', title: 'Fresh Mart Groceries', merchant: 'Fresh Mart', paymentMethod: 'UPI', date: dStr(9), notes: 'Weekly essentials' },
      { type: 'expense', amount: r(1180), category: 'Food & Dining', title: 'Lunch & Coffee', merchant: 'Bistro Nine', paymentMethod: 'UPI', date: dStr(4), notes: '' },
      { type: 'expense', amount: r(2400), category: 'Transport', title: 'Fuel Refill', merchant: 'City Fuels', paymentMethod: 'Card', date: dStr(2), notes: '' },
      { type: 'expense', amount: r(1380), category: 'Electricity', title: 'Electric Bill Payment', merchant: 'State Power', paymentMethod: 'UPI', date: dStr(24), notes: 'Last cycle' },
    ] as const;

    for (const s of sampleTx) {
      const ref = doc(collection(db, `users/${uid}/transactions`));
      batch.set(ref, {
        ownerId: uid,
        type: s.type,
        amount: s.amount,
        currency: cur,
        category: s.category,
        title: s.title,
        merchant: s.merchant,
        paymentMethod: s.paymentMethod,
        date: s.date,
        monthKey: toMonthKey(s.date),
        notes: s.notes,
        upiId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const sampleSubs = [
      { kind: 'subscription', title: 'Fiber Broadband', amount: r(999), category: 'Utilities', cycle: 'monthly', nextDueDate: nextDay(3) },
      { kind: 'subscription', title: 'Streaming Bundle', amount: r(649), category: 'Subscriptions', cycle: 'monthly', nextDueDate: nextDay(8) },
      { kind: 'todo', title: 'Review Quarterly Tax Receipt', amount: 0, category: 'Other', cycle: 'once', nextDueDate: nextDay(5) },
    ] as const;

    for (const s of sampleSubs) {
      const ref = doc(collection(db, `users/${uid}/subscriptions`));
      batch.set(ref, {
        ownerId: uid,
        kind: s.kind,
        title: s.title,
        amount: s.amount,
        currency: cur,
        category: s.category,
        cycle: s.cycle,
        dueDay: Number(s.nextDueDate.slice(8, 10)),
        nextDueDate: s.nextDueDate,
        lastPaidMonth: '',
        status: 'active',
        notes: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const elRef = doc(collection(db, `users/${uid}/electricReadings`));
    batch.set(elRef, {
      ownerId: uid,
      readingDate: dStr(3),
      readingKwh: 4265.2,
      unitsConsumed: 145.2,
      estimatedCost: computeElectricBill(profile.electricConfig, 4265.2).totalBill,
      note: 'Mid-cycle check',
      createdAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      showToast('Sample records added to your cloud ledger');
    } catch (error) {
      showToast(formatFirestoreMessage(error), 'error');
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    }
  }, [user, profile.currency, profile.electricConfig, showToast]);

  const value = useMemo<FinanceContextValue>(
    () => ({
      user,
      authReady,
      dataLoading,
      profile,
      transactions,
      subscriptions,
      bills,
      electricReadings,
      toast,
      showToast,
      clearToast,
      loginWithGoogle,
      logout,
      updateProfile,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addSubscription,
      updateSubscription,
      markSubscriptionPaid,
      deleteSubscription,
      saveBill,
      markBillPaid,
      deleteBill,
      logElectricReading,
      deleteElectricReading,
      seedSampleData,
    }),
    [
      user,
      authReady,
      dataLoading,
      profile,
      transactions,
      subscriptions,
      bills,
      electricReadings,
      toast,
      showToast,
      clearToast,
      loginWithGoogle,
      logout,
      updateProfile,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addSubscription,
      updateSubscription,
      markSubscriptionPaid,
      deleteSubscription,
      saveBill,
      markBillPaid,
      deleteBill,
      logElectricReading,
      deleteElectricReading,
      seedSampleData,
    ],
  );

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
};

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used within FinanceProvider');
  return ctx;
}
