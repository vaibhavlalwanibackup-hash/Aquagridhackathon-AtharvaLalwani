import { randomUUID } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import express from 'express';
import multer from 'multer';
import { loadDb, updateDb } from './db/index.js';
import { getSampleLeakageImage } from './store.js';

export const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '24kb' }));
app.use(['/api', '/uploads'], (_req, res, next) => {
  res.set({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
  next();
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, fields: 8, fieldSize: 2000, files: 1, parts: 10 },
});
const getPhotoStore = () => getStore({ name: 'leakage-photos', consistency: 'strong' });
const identityUserUrl = new URL('/.netlify/identity/user', process.env.URL || 'https://aquagridhackathon-atharvalalwani.netlify.app');
identityUserUrl.protocol = 'https:';

async function identify(req, _res, next) {
  const cookie = /(?:^|;\s*)nf_jwt=([^;]+)/.exec(req.headers.cookie || '')?.[1];
  if (cookie && /^[\w.-]+$/.test(cookie) && cookie.length < 8192) {
    const response = await fetch(identityUserUrl, {
      headers: { Authorization: `Bearer ${cookie}` },
      redirect: 'error', signal: AbortSignal.timeout(5000),
    }).catch(() => {
      throw new ApiError(503, 'Sign-in verification is temporarily unavailable.');
    });
    if (response.ok) {
      const user = await response.json();
      if (user.id) {
        const roles = user.app_metadata?.roles ?? user.app_metadata?.authorization?.roles;
        req.user = { id: user.id, email: user.email, admin: Array.isArray(roles) && roles.includes('admin') };
      }
    } else if (response.status >= 500 || response.status === 429) {
      throw new ApiError(503, 'Sign-in verification is temporarily unavailable.');
    }
  }
  next();
}

function requireUser(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Sign in to continue.' });
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user?.admin) return res.status(403).json({ error: 'Municipal administrator access is required.' });
  next();
}

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function text(value, fallback = '') {
  return typeof value === 'string' ? value.trim().slice(0, 1500) : fallback;
}

function safeRecords(records, user) {
  return records.filter((record) => user?.admin || (user && record.ownerId === user.id)).map((record) => {
    const { ownerId, adminNotes, ...publicFields } = record;
    return user.admin ? { ...publicFields, adminNotes } : publicFields;
  });
}

function read(handler) {
  return async (req, res) => res.json(handler(await loadDb(req.user), req));
}

function write(handler, status = 200) {
  return async (req, res) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      throw new ApiError(400, 'A request body is required.');
    }
    const result = await updateDb((data) => handler(data, req));
    res.status(status).json(result);
  };
}

function photoType(buffer) {
  if (buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'image/png';
  if (buffer.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))) return 'image/jpeg';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  throw new ApiError(415, 'Upload a JPEG, PNG, or WebP photo.');
}

function computeAnalytics(db) {
  const wards = db.wards || [];
  const tankerRequests = db.tankerRequests || [];
  const leakages = db.leakages || [];
  const notifications = db.notifications || [];

  const statusCounts = {
    Normal: wards.filter((w) => w.status === 'Normal').length,
    Limited: wards.filter((w) => w.status === 'Limited').length,
    Shortage: wards.filter((w) => w.status === 'Shortage').length,
  };

  const totalSupplyMLD = Number(
    wards.reduce((acc, w) => acc + Number(w.dailySupplyMLD || 0), 0).toFixed(1)
  );
  const totalDemandMLD = Number(
    wards.reduce((acc, w) => acc + Number(w.dailyDemandMLD || 0), 0).toFixed(1)
  );
  const avgReservoir = Math.round(
    wards.reduce((acc, w) => acc + Number(w.reservoirLevel || 0), 0) / Math.max(wards.length, 1)
  );

  const tankerStats = {
    total: tankerRequests.length,
    pending: tankerRequests.filter((r) => r.status === 'Pending').length,
    approved: tankerRequests.filter((r) => r.status === 'Approved').length,
    dispatched: tankerRequests.filter((r) => r.status === 'Dispatched').length,
    delivered: tankerRequests.filter((r) => r.status === 'Delivered').length,
    rejected: tankerRequests.filter((r) => r.status === 'Rejected').length,
    totalVolumeRequestedLiters: tankerRequests.reduce((a, r) => a + Number(r.capacityLiters || 0), 0),
    totalVolumeDispatchedLiters: tankerRequests
      .filter((r) => ['Approved', 'Dispatched', 'Delivered'].includes(r.status))
      .reduce((a, r) => a + Number(r.capacityLiters || 0), 0),
  };

  const leakageStats = {
    total: leakages.length,
    reported: leakages.filter((l) => l.status === 'Reported').length,
    inspecting: leakages.filter((l) => l.status === 'Inspecting').length,
    crewAssigned: leakages.filter((l) => l.status === 'Repair Crew Assigned').length,
    resolved: leakages.filter((l) => l.status === 'Resolved').length,
    activeLossLph: leakages
      .filter((l) => l.status !== 'Resolved')
      .reduce((a, l) => a + Number(l.estimatedLossLph || 0), 0),
    waterSavedLiters: leakages.reduce((a, l) => a + Number(l.waterSavedLiters || 0), 0),
  };

  return {
    simulatedDataNotice: db.meta.simulatedLabel,
    statusCounts,
    totalSupplyMLD,
    totalDemandMLD,
    supplyDeficitMLD: Number(Math.max(0, totalDemandMLD - totalSupplyMLD).toFixed(1)),
    avgReservoir,
    activeAlertsCount: notifications.filter((n) => n.active).length,
    tankerStats,
    leakageStats,
    analyticsHistory: db.analyticsHistory,
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'AquaGrid API', timestamp: new Date().toISOString() });
});

app.use('/api', (req, res, next) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.get('X-AquaGrid-Request') !== '1') {
    return res.status(403).json({ error: 'The request must originate from AquaGrid.' });
  }
  next();
}, identify);

app.get('/api/bootstrap', read((db, req) => ({
    user: req.user ?? null,
    meta: db.meta,
    wards: db.wards,
    tankers: db.tankers,
    tankerRequests: safeRecords(db.tankerRequests, req.user),
    leakages: safeRecords(db.leakages, req.user),
    notifications: db.notifications,
    analytics: computeAnalytics(db),
})));

// --- Wards & Schedules ---
app.get('/api/wards', read((db) => db.wards));

app.patch('/api/wards/:id', requireUser, requireAdmin, write((db, req) => {
  const idx = db.wards.findIndex((w) => w.id === req.params.id);
  if (idx === -1) throw new ApiError(404, 'Ward not found');

  const allowedStatuses = ['Normal', 'Limited', 'Shortage'];
  const current = db.wards[idx];
  const {
    status,
    reservoirLevel,
    pressurePsi,
    dailySupplyMLD,
    morningSchedule,
    eveningSchedule,
    supplyFrequency,
    scheduleNotes,
  } = req.body;

  if (status !== undefined && !allowedStatuses.includes(status)) {
    throw new ApiError(400, 'Invalid ward status');
  }
  if ([reservoirLevel, pressurePsi, dailySupplyMLD].some((value) => value !== undefined && (value === '' || !['number', 'string'].includes(typeof value) || !Number.isFinite(Number(value))))) {
    throw new ApiError(400, 'Ward metrics must be finite numbers.');
  }

  db.wards[idx] = {
    ...current,
    status: status ?? current.status,
    reservoirLevel:
      reservoirLevel !== undefined ? Math.min(100, Math.max(0, Number(reservoirLevel))) : current.reservoirLevel,
    pressurePsi:
      pressurePsi !== undefined ? Math.min(70, Math.max(0, Number(pressurePsi))) : current.pressurePsi,
    dailySupplyMLD:
      dailySupplyMLD !== undefined ? Math.max(0, Number(dailySupplyMLD)) : current.dailySupplyMLD,
    morningSchedule: morningSchedule !== undefined ? String(morningSchedule).trim() : current.morningSchedule,
    eveningSchedule: eveningSchedule !== undefined ? String(eveningSchedule).trim() : current.eveningSchedule,
    supplyFrequency: supplyFrequency !== undefined ? String(supplyFrequency).trim() : current.supplyFrequency,
    scheduleNotes: scheduleNotes !== undefined ? String(scheduleNotes).trim() : current.scheduleNotes,
    lastUpdated: new Date().toISOString(),
  };

  return db.wards[idx];
}));

// --- Tanker Fleet & Citizen Requests ---
app.get('/api/tankers', requireUser, requireAdmin, read((db) => db.tankers));

app.get('/api/tanker-requests', requireUser, read((db, req) => safeRecords(db.tankerRequests, req.user)));

app.post('/api/tanker-requests', requireUser, write((db, req) => {
  const { citizenName, phone, wardId, address, facilityType, capacityLiters, urgency, reason } = req.body;

  if (!text(citizenName) || !wardId || !text(address)) {
    throw new ApiError(400, 'Citizen name, ward, and delivery address are required.');
  }

  const ward = db.wards.find((w) => w.id === wardId);
  if (!ward) throw new ApiError(400, 'Selected ward does not exist.');
  const capacity = Number(capacityLiters ?? 10000);
  if (![5000, 10000, 20000].includes(capacity)) throw new ApiError(400, 'Invalid tanker capacity.');

  const now = new Date().toISOString();

  const newRequest = {
    id: `TR-${randomUUID()}`,
    ownerId: req.user.id,
    citizenName: text(citizenName),
    phone: text(phone),
    wardId: ward.id,
    wardName: `${ward.code} · ${ward.name}`,
    address: text(address),
    facilityType: text(facilityType) || 'Residential Household',
    capacityLiters: capacity,
    urgency: text(urgency) || 'High',
    reason: text(reason),
    status: 'Pending',
    assignedTankerId: null,
    assignedDriver: null,
    eta: null,
    adminNotes: '',
    createdAt: now,
    updatedAt: now,
  };

  db.tankerRequests.unshift(newRequest);
  return safeRecords([newRequest], req.user)[0];
}, 201));

app.patch('/api/tanker-requests/:id', requireUser, requireAdmin, write((db, req) => {
  const idx = db.tankerRequests.findIndex((r) => r.id === req.params.id);
  if (idx === -1) throw new ApiError(404, 'Tanker request not found');

  const current = db.tankerRequests[idx];
  const { status, assignedTankerId, eta, adminNotes } = req.body;
  const allowed = ['Pending', 'Approved', 'Dispatched', 'Delivered', 'Rejected'];

  if (status !== undefined && !allowed.includes(status)) {
    throw new ApiError(400, 'Invalid tanker request status');
  }

  const nextStatus = status ?? current.status;
  const nextTankerId = assignedTankerId !== undefined ? assignedTankerId : current.assignedTankerId;
  const active = ['Approved', 'Dispatched'].includes(nextStatus);
  const tanker = db.tankers.find((item) => item.id === nextTankerId);
  const taken = (id) => db.tankerRequests.some((request) => request.id !== current.id && request.assignedTankerId === id && ['Approved', 'Dispatched'].includes(request.status));
  if (nextTankerId && !tanker) throw new ApiError(400, 'Tanker not found.');
  if (active && (!tanker || tanker.capacityLiters < current.capacityLiters)) throw new ApiError(400, 'Assign a tanker with sufficient capacity first.');
  if (active && taken(nextTankerId)) throw new ApiError(409, 'That tanker is already assigned.');
  if (current.assignedTankerId && !taken(current.assignedTankerId) && (!active || nextTankerId !== current.assignedTankerId)) {
    const oldTanker = db.tankers.find((t) => t.id === current.assignedTankerId);
    if (oldTanker) {
      oldTanker.status = 'Available';
      oldTanker.currentWard = 'Central Depot';
    }
  }

  if (active) {
    tanker.status = nextStatus === 'Dispatched' ? 'In Transit' : 'Assigned';
    tanker.currentWard = current.wardName.split(' · ')[0];
  }

  db.tankerRequests[idx] = {
    ...current,
    status: nextStatus,
    assignedTankerId: nextTankerId || null,
    assignedDriver: tanker?.driver ?? null,
    eta:
      status === 'Delivered'
        ? 'Completed'
        : status === 'Rejected'
        ? 'Cancelled'
        : eta !== undefined
        ? String(eta)
        : current.eta,
    adminNotes: adminNotes !== undefined ? String(adminNotes) : current.adminNotes,
    updatedAt: new Date().toISOString(),
  };

  return { request: safeRecords([db.tankerRequests[idx]], req.user)[0], tankers: db.tankers };
}));

// --- Pipeline Leakage Reporting ---
app.get('/api/leakages', requireUser, read((db, req) => safeRecords(db.leakages, req.user)));

app.post('/api/leakages', requireUser, upload.single('image'), async (req, res) => {
  const { citizenName, phone, wardId, location, severity, description } = req.body ?? {};

  if (!wardId || !text(location) || !text(description)) {
    throw new ApiError(400, 'Ward, location, and description are required.');
  }

  const { wards } = await loadDb();
  const ward = wards.find((w) => w.id === wardId);
  if (!ward) throw new ApiError(400, 'Invalid ward selected.');

  const severityLossMap = new Map([['Minor Drip', 200], ['Moderate Burst', 950], ['Major Mainline Break', 2500]]);
  const id = `LK-${randomUUID()}`;
  const contentType = req.file ? photoType(req.file.buffer) : null;
  const photos = contentType ? getPhotoStore() : null;
  const now = new Date().toISOString();
  const newLeakage = {
    id,
    ownerId: req.user.id,
    citizenName: text(citizenName) || 'Concerned Citizen',
    phone: text(phone),
    wardId: ward.id,
    wardName: `${ward.code} · ${ward.name}`,
    location: text(location),
    severity: severityLossMap.has(severity) ? severity : 'Moderate Burst',
    estimatedLossLph: severityLossMap.get(severity) ?? 950,
    description: text(description),
    imageUrl: photos ? `/uploads/${id}` : null,
    status: 'Reported',
    assignedCrew: null,
    adminNotes: '',
    waterSavedLiters: 0,
    createdAt: now,
    updatedAt: now,
  };

  if (photos) await photos.set(id, new Blob([req.file.buffer], { type: contentType }), { metadata: { contentType } });
  try {
    await updateDb((db) => db.leakages.unshift(newLeakage));
  } catch (error) {
    if (photos) await photos.delete(id).catch(() => console.error('Unable to clean up an unattached leakage photo.'));
    throw error;
  }
  res.status(201).json(safeRecords([newLeakage], req.user)[0]);
});

app.get('/uploads/:id', identify, requireUser, async (req, res) => {
  const db = await loadDb(req.user);
  const imageUrl = `/uploads/${req.params.id}`;
  if (!db.leakages.some((record) => record.imageUrl === imageUrl)) throw new ApiError(404, 'Photo not found.');
  const sample = getSampleLeakageImage(req.params.id);
  if (sample) return res.type('image/svg+xml').send(sample);
  const image = await getPhotoStore().getWithMetadata(req.params.id, { type: 'arrayBuffer' });
  if (!image) throw new ApiError(404, 'Photo not found.');
  res.type(image.metadata.contentType ?? 'application/octet-stream').send(Buffer.from(image.data));
});

app.patch('/api/leakages/:id', requireUser, requireAdmin, write((db, req) => {
  const idx = db.leakages.findIndex((l) => l.id === req.params.id);
  if (idx === -1) throw new ApiError(404, 'Leakage report not found');

  const current = db.leakages[idx];
  const { status, assignedCrew, adminNotes } = req.body;
  const allowed = ['Reported', 'Inspecting', 'Repair Crew Assigned', 'Resolved'];

  if (status !== undefined && !allowed.includes(status)) {
    throw new ApiError(400, 'Invalid leakage status');
  }

  const nextStatus = status ?? current.status;
  let savedLiters = current.waterSavedLiters || 0;
  if (nextStatus === 'Resolved' && current.status !== 'Resolved') {
    // Estimate 24 hours of prevented leakage once fixed
    savedLiters = Number(current.estimatedLossLph || 800) * 24;
  }

  db.leakages[idx] = {
    ...current,
    status: nextStatus,
    assignedCrew: assignedCrew !== undefined ? text(assignedCrew) || null : current.assignedCrew,
    adminNotes: adminNotes !== undefined ? text(adminNotes) : current.adminNotes,
    waterSavedLiters: savedLiters,
    updatedAt: new Date().toISOString(),
  };

  return safeRecords([db.leakages[idx]], req.user)[0];
}));

// --- Shortage Notifications ---
app.get('/api/notifications', read((db) => db.notifications));

app.post('/api/notifications', requireUser, requireAdmin, write((db, req) => {
  const { title, affectedWards, severity, reason, expectedDuration, advisory } = req.body;

  if (!text(title) || !text(reason) || !text(expectedDuration) || !Array.isArray(affectedWards) || affectedWards.length === 0) {
    throw new ApiError(400, 'Title, affected wards, reason, and expected duration are required.');
  }

  const selectedWards = db.wards.filter((ward) => affectedWards.includes(ward.id));
  if (selectedWards.length !== new Set(affectedWards).size) throw new ApiError(400, 'Invalid ward selected.');

  const newAlert = {
    id: `ALT-${randomUUID()}`,
    title: text(title),
    affectedWards: selectedWards.map((ward) => ward.id),
    affectedWardNames: selectedWards.map((ward) => `${ward.code} · ${ward.name}`),
    severity: ['Critical', 'Warning', 'Advisory'].includes(severity) ? severity : 'Warning',
    reason: text(reason),
    expectedDuration: text(expectedDuration),
    advisory: text(advisory) || 'Store essential drinking water and report any pressure drops.',
    active: true,
    publishedBy: 'Municipal Water Admin',
    createdAt: new Date().toISOString(),
  };

  db.notifications.unshift(newAlert);
  return newAlert;
}, 201));

app.patch('/api/notifications/:id', requireUser, requireAdmin, write((db, req) => {
  const idx = db.notifications.findIndex((n) => n.id === req.params.id);
  if (idx === -1) throw new ApiError(404, 'Notification not found');

  const { active } = req.body;
  if (typeof active !== 'boolean') throw new ApiError(400, 'Alert state must be true or false.');
  db.notifications[idx] = {
    ...db.notifications[idx],
    active,
    severity: active === false ? 'Resolved' : db.notifications[idx].severity === 'Resolved' ? 'Advisory' : db.notifications[idx].severity,
  };

  return db.notifications[idx];
}));

app.get('/api/analytics', read((db) => computeAnalytics(db)));
app.use((_req, res) => res.status(404).json({ error: 'Not found.' }));

app.use((err, _req, res, _next) => {
  if (err instanceof ApiError) return res.status(err.status).json({ error: err.message });
  if (err instanceof multer.MulterError) {
    return res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: 'Upload one photo no larger than 5 MB and check the form fields.' });
  }
  if (err.status === 400 || err.status === 413) return res.status(err.status).json({ error: 'The request body is invalid or too large.' });
  console.error('AquaGrid operation failed.', err.name, err.cause?.code ?? err.code ?? '');
  res.status(503).json({ error: 'AquaGrid is temporarily unavailable. Please retry.' });
});
