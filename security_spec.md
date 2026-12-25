# Security Specification — FinLedger

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections belongs exclusively to the verified user whose `request.auth.uid == userId`.
2. Every subcollection document stores an immutable `ownerId` matching both `userId` and `request.auth.uid`.
3. All PII (`email`, `businessUpiId`, `customerContact`) is strictly owner-isolated; there are zero public reads and zero blanket `isSignedIn()` reads.
4. All document IDs match `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
5. All string fields have explicit `.size()` bounds; numeric amounts must be finite and non-negative (`> 0` for transactions, `>= 0` for budgets/bills/readings) and capped against absurd overflow.
6. All `createdAt` fields equal `request.time` on create and are immutable on update; `updatedAt` equals `request.time` on create and update.
7. `bills.items` array is strictly bounded (`size() >= 1 && size() <= 20`) and validates element type (`items[0] is map`).
8. Paid bills (`status == 'paid'`) are terminally locked from further client mutations except deleting by owner.

## 2. The "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)
1. Unauthenticated read of `/users/userA/transactions`.
2. Authenticated unverified email (`email_verified: false`) attempting to create `/users/userA/transactions/t1`.
3. Cross-user read: `userB` calling `get` on `/users/userA/transactions/t1`.
4. Cross-user `list`: `userB` listing `/users/userA/transactions`.
5. Identity spoofing: `userA` creating transaction under `/users/userA/transactions/t1` with `ownerId: "userB"`.
6. Shadow field injection: `userA` creating transaction with extra field `isAdmin: true`.
7. Negative / zero transaction amount: `amount: -50` or `amount: 0`.
8. Resource poisoning ID: document ID containing spaces, slashes, or length > 128.
9. Value poisoning on update: changing `title` to a 500-char string or changing `ownerId`.
10. Temporal forgery: supplying a client timestamp instead of `request.time` for `createdAt` / `updatedAt`.
11. Unbounded bill items array: `items` array with 25 entries (`> 20`) or non-map first element.
12. Terminal state mutation: updating a bill whose existing `status == 'paid'` back to `unpaid` or altering its `total`.
