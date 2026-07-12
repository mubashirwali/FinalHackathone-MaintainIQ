# MaintainIQ API Reference

Base URL: `http://localhost:4000/api`

Authenticated routes require header: `Authorization: Bearer <token>`

---

## Auth

### POST /auth/register
Body: `{ name, email, password, role }` (`role`: admin | technician | supervisor, defaults to technician)
→ `201 { token, user }`

### POST /auth/login
Body: `{ email, password }`
→ `200 { token, user }`

### GET /auth/me  🔒
→ `200 { user }`

### GET /auth/technicians  🔒
→ `200 [{ id, name, email }]`

---

## Assets  🔒 (all require auth)

### GET /assets
Query: `q, status, category, location, technicianId`
→ `200 [asset]`

### POST /assets  (admin only)
Body: `{ name, category, location, model, condition, assignedTechnicianId, nextServiceDate, notes }`
→ `201 asset` — asset code auto-generated (e.g. `ELE-4821`) if not provided. Duplicate codes → `409`.

### GET /assets/:id
→ `200 asset`

### PUT /assets/:id  (admin only)
Body: any subset of asset fields
→ `200 asset`. Rejects if `nextServiceDate < lastServiceDate` → `400`.

### POST /assets/:id/retire  (admin only)
→ `200 { message }` — sets status to Retired.

### GET /assets/:id/qr
→ `200 { dataUrl, publicUrl }` — `dataUrl` is a PNG data URL, `publicUrl` is the QR-encoded link.

---

## Issues  🔒

### GET /issues
Query: `status, priority, assetId, assignedTechnicianId, mine=true`
→ `200 [issue]`

### GET /issues/:id
→ `200 { ...issue, maintenanceRecords: [...] }`

### POST /issues/:id/assign  (admin only)
Body: `{ technicianId }`
→ `200 { message, technician }`

### POST /issues/:id/status
Body: `{ status, note? }`
→ `200 { message, status }`
- Technicians may only update issues assigned to them → else `403`.
- Invalid transitions → `400` (see state machine below).
- Resolving without a maintenance note → `400`.
- Closed issues reject all transitions except Reopened → `400`.

**Issue status state machine:**
```
Reported → Assigned, Closed
Assigned → Inspection Started, Reported
Inspection Started → Maintenance In Progress, Waiting for Parts
Maintenance In Progress → Resolved, Waiting for Parts
Waiting for Parts → Maintenance In Progress
Resolved → Closed, Reopened
Closed → Reopened
Reopened → Assigned, Inspection Started, Maintenance In Progress
```

### POST /issues/:id/mark-critical
→ `200 { message }` — sets issue priority to Critical and asset status to Out of Service.

---

## Maintenance  🔒

### POST /maintenance  (admin/technician, multipart/form-data)
Fields: `issueId, inspectionNotes, workPerformed, partsUsed, cost, timeSpentMinutes, finalCondition`, file field `evidence`
→ `201 record`. `cost < 0` → `400`. Non-owning technician → `403`.

### GET /maintenance/issue/:issueId
→ `200 [record]`

### GET /maintenance/asset/:assetId
→ `200 [record]`

---

## History & Dashboard  🔒

### GET /history/asset/:assetId
→ `200 [{ action, actorName, details, createdAt }]`

### GET /history/dashboard
→ `200 { totalAssets, operational, outOfService, openIssues, criticalIssues, resolvedThisMonth, totalMaintenanceCost, topFailingAssets }`

---

## Public (no auth) — used by the QR-scanned page

### GET /public/assets/:code
→ `200 { asset: {safe fields only}, recentActivity }` or `404` if not found.

### POST /public/assets/:code/issues  (multipart/form-data)
Fields: `title, description, priority, category, reporterName, reporterContact`, file field `evidence`
→ `201 { issueNumber, id, message }`. Retired assets → `400`.

### GET /public/issues/:issueNumber
→ `200 { issueNumber, title, status, priority, createdAt, updatedAt }` — lets a reporter check status.
