# Security Specification — IRON RUMBLE 3D

## Data Invariants
1. A `players/{userId}` document can only be created or updated by the authenticated, email-verified user whose `request.auth.uid == userId`, with `uid == userId` immutable after creation.
2. `players/{userId}` contains zero PII (no email, phone, or address) and sets `isPublic: true` for leaderboard queries.
3. All numeric stats (`coins`, `gems`, `stageProgress`, `wins`, `losses`, `kos`, `score`, and `upgrades` levels) are strictly range-bounded; `unlockedRobots` is capped at 10 items.
4. `createdAt` and `updatedAt` must strictly equal `request.time`; `createdAt` is immutable on update.
5. `matches/{matchId}` records are append-only immutable logs owned by `request.auth.uid` (`ownerId == request.auth.uid`) and cannot be updated or deleted once recorded.

## The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Write**: Create `players/u1` without auth.
2. **Identity Spoofing**: Authenticated as `u1`, attempt to create `players/u2` with `uid: "u2"`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to update `players/u1`.
4. **Shadow Ghost Field**: Update `players/u1` adding `isAdmin: true`.
5. **Immutable Field Tampering**: Update `players/u1` changing `createdAt` or `uid`.
6. **Client Timestamp Forgery**: Create `players/u1` with a past timestamp instead of `request.time`.
7. **ID Poisoning**: Create `matches/bad$id..150chars...` violating `isValidId`.
8. **String Overflow (Denial of Wallet)**: Update `players/u1` with `displayName` of 500 chars.
9. **Array Overflow**: Update `players/u1` with 15 items in `unlockedRobots`.
10. **Invalid Enum / Value Poisoning**: Create `matches/m1` with `result: "godmode"` or `coins: -999`.
11. **Terminal State Modification**: Attempt to `update` or `delete` an existing `matches/m1`.
12. **Unauthorized Cross-User Match List**: Query `matches` without `where('ownerId', '==', uid)`.
