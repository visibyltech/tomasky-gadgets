# Tomasky Gadgets — Firestore Security Specification

## Data Invariants
1. **Identity & PII Isolation**: A user can only read or update their own `/users/{userId}` document. Non-owners cannot read another customer's email, phone, or delivery address.
2. **No Self-Promoted Admin**: Users can never create or update `/admins/{uid}` or set `role: 'admin'` on their profile. Admin access is strictly checked via verified bootstrap email `usitakatelvin@gmail.com` (`email_verified == true`) or `/admins/{uid}`.
3. **Order Integrity**: Customers can create orders only with `userId == request.auth.uid`, `paymentStatus == 'pending'`, and `fulfillmentStatus == 'placed'`. Customers cannot self-mark orders as `paid` or `delivered`.
4. **Installment Plan Integrity**: Customers can submit Pay Small Small applications (`status == 'pending_review'`, `amountPaid == 0`) with `termsAccepted == true`. Only admins can approve, reject, mark payments paid, or alter balances.
5. **Catalog & Store Settings**: Publicly readable for the storefront (`/catalogOverrides`, `/settings/store`, `/discounts/{code}` single get). Strictly writable only by verified admins.
6. **Subcollection Master Gate**: Every read/write on `/installments/{planId}/payments/{paymentId}` checks the parent `/installments/{planId}` ownership or admin role.
7. **Temporal & Key Strictness**: All documents enforce `hasAll` / `hasOnly` on create, `affectedKeys().hasOnly(...)` on update, string `.size()` bounds, ID regex `^[a-zA-Z0-9_-]+$`, and `request.time` timestamp validation.

## Dirty Dozen Test Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read of `/users/user123`
2. Authenticated `userA` reading `/users/userB` PII
3. Authenticated `userA` setting `role: "admin"` on `/users/userA`
4. Authenticated `userA` writing `/admins/userA`
5. Authenticated `userA` creating an order with `paymentStatus: "paid"`
6. Authenticated `userA` creating an order with `userId: "userB"`
7. Authenticated `userA` updating their order's `fulfillmentStatus: "delivered"`
8. Authenticated `userA` updating `/catalogOverrides/iphone-17` price to `1`
9. Authenticated `userA` approving their own `/installments/plan1` (`status: "approved"`)
10. Authenticated `userA` injecting shadow field `isVerified: true` on `/users/userA`
11. Unverified email spoofing `usitakatelvin@gmail.com` with `email_verified: false`
12. Listing `/orders` without scoping to `resource.data.userId == request.auth.uid`
