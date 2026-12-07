# Security Specification — BIN SALEEM Coffee Corner

## 1. Data Invariants
1. **Default-Deny Catch-All**: Any unmatched Firestore path is denied (`allow read, write: if false`).
2. **Admin Role Integrity**: Only verified admins (`request.auth.token.email_verified == true` and either bootstrapped owner email or an existing `/admins/{uid}` document) can create/update/delete `settings`, `categories`, `menuItems`, `admins`, or read/update/delete `orders`.
3. **Referential Integrity on Menu Items**: Every `menuItems/{itemId}` creation must reference an existing `/categories/{categoryId}` document via `exists(...)`.
4. **PII Isolation on Orders**: `orders` contain customer names, phone numbers, and delivery addresses. Only admins may `get`, `list`, `update`, or `delete` orders. Public customers may only `create` an order with `status == 'new'` and bounded fields.
5. **Temporal Integrity & Immutability**: `createdAt` must equal `request.time` on creation and remain immutable on updates; `updatedAt` must equal `request.time` on writes.
6. **Terminal State Locking**: Orders with `status == 'completed'` or `status == 'cancelled'` cannot be transitioned by non-admins (and non-admins cannot update orders at all).
7. **Secure List Queries**: Public `list` queries on `categories` and `menuItems` explicitly enforce `resource.data.isActive == true` and `resource.data.isVisible == true` respectively.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Settings Tamper**: Guest attempts `setDoc('/settings/cafe', { whatsappNumber: '123456789' })` -> `PERMISSION_DENIED`.
2. **Unverified Email Admin Spoof**: Signed-in user with `email_verified: false` and owner email attempts `create` in `menuItems` -> `PERMISSION_DENIED`.
3. **Self-Assigned Admin Escalation**: Regular signed-in user attempts `setDoc('/admins/' + uid, { email: '...' })` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection on MenuItem**: Admin or user sends `{ ...validMenuItem, isPromotedFree: true }` -> `PERMISSION_DENIED` (`hasOnly` check).
5. **Orphaned MenuItem Creation**: Admin attempts creating `menuItems/item1` with `categoryId: 'nonexistent_cat'` -> `PERMISSION_DENIED` (`exists` check).
6. **Negative Price / Value Poisoning**: Attempt creating `menuItems/item1` with `priceIqd: -500` or `priceIqd: "free"` -> `PERMISSION_DENIED`.
7. **Oversized ID Poisoning**: Attempt creating `categories/` with a 300-char ID or invalid characters (`cat/../../x`) -> `PERMISSION_DENIED` (`isValidId`).
8. **Order PII Scraping (`list` / `get`)**: Guest or non-admin signed-in user attempts `getDocs(collection(db, 'orders'))` or `getDoc(doc(db, 'orders/ord1'))` -> `PERMISSION_DENIED`.
9. **Fake Pre-Completed Order Injection**: Guest creates order with `status: 'completed'` -> `PERMISSION_DENIED` (`status == 'new'` enforced on create).
10. **Client Timestamp Forgery**: Payload supplies `createdAt: new Date('2020-01-01')` instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
11. **1MB String Denial-of-Wallet on Order**: Guest submits `itemsSummary` with 50,000 characters -> `PERMISSION_DENIED`.
12. **Hidden Item Scraping**: Unauthenticated user queries `menuItems` without `where('isVisible', '==', true)` -> `PERMISSION_DENIED`.
