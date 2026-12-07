# Realtime Database schema

```
users/{uid}/user_ID, email, displayName, role, createdAt, updatedAt, lastLoginAt
profiles/{uid}/displayName, createdAt, updatedAt
recipes/{recipeId}/ownerId, authorName, title, category, description, story,
  ingredients/{0..29}, steps/{0..29}, imagePath, imageUrl, visibility, createdAt, updatedAt
favorites/{uid}/{recipeId}/recipeId, createdAt
sessions/{uid}/auth_{auth_time}/authTime, tokenHash, device, createdAt, lastSeenAt, expiresAt, revoked
sessionRevocations/{uid}/minAuthTime, updatedAt
metadata/ (legacy counters retained; administrator-only)
metadata/realtime_counts/ (optional administrative snapshot)
```

Firebase Auth UID is the user_ID (not a sequential integer). Firebase push IDs identify new recipes; migrated recipe IDs are retained. Sessions are keyed by the signed Auth login timestamp; timestamps are epoch milliseconds except `authTime` and `minAuthTime` (epoch seconds). The raw session secret stays in browser storage; SHA-256 hash is recorded. Firebase manages password hashing. No passwords are stored in RTDB.

Public recipes and private recipes share the recipes node, but collection reads must include an indexed equality query for public visibility or the active user's ownerId, with a maximum of 200 results. Direct recipe access uses visibility and owner checks. Root reads/writes and all unlisted paths are denied. Private data is separated from public profile data. Profiles are individually readable by active accounts, not by bulk list. Unknown fields are rejected; ingredients/steps use individual indexed child validators. Empty arrays have no node in RTDB. User records and sessions cannot be deleted by ordinary clients. System starter IDs are locked.

The old metadata counters are not used as sequential IDs, and no client can mutate them. No Cloud Functions are required. Existing legacy RTDB sequential users, if present, need a separate audited mapping migration; do not copy an arbitrary mapping into an authenticated profile. Activity logs are not implemented in this release. Admin-only audit counts can be refreshed manually.
