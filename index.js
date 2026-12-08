const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { loadDb, saveDb, resetDb, UPLOADS_DIR } = require('./store');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));

// Configure multer for real citizen leakage image uploads
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '.png').toLowerCase() || '.png';
    const safeName = `leak-${Date.now()}-${Math.random().toString(36).slice(2, 7)}${ext}`;
    cb(null, safeName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype || file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are permitted'));
    }
  },
});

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

app.get('/api/bootstrap', (_req, res) => {
  const db = loadDb();
  res.json({
    meta: db.meta,
    wards: db.wards,
    tankers: db.tankers,
    tankerRequests: db.tankerRequests,
    leakages: db.leakages,
    notifications: db.notifications,
    analytics: computeAnalytics(db),
  });
});

// --- Wards & Schedules ---
app.get('/api/wards', (_req, res) => {
  const db = loadDb();
  res.json(db.wards);
});

app.patch('/api/wards/:id', (req, res) => {
  const db = loadDb();
  const idx = db.wards.findIndex((w) => w.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Ward not found' });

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

  if (status && !allowedStatuses.includes(status)) {
    return res.status(400).json({ error: 'Invalid ward status' });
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

  saveDb(db);
  res.json(db.wards[idx]);
});

// --- Tanker Fleet & Citizen Requests ---
app.get('/api/tankers', (_req, res) => {
  const db = loadDb();
  res.json(db.tankers);
});

app.get('/api/tanker-requests', (_req, res) => {
  const db = loadDb();
  res.json(db.tankerRequests);
});

app.post('/api/tanker-requests', (req, res) => {
  const db = loadDb();
  const { citizenName, phone, wardId, address, facilityType, capacityLiters, urgency, reason } = req.body;

  if (!citizenName || !wardId || !address) {
    return res.status(400).json({ error: 'Citizen name, ward, and delivery address are required.' });
  }

  const ward = db.wards.find((w) => w.id === wardId);
  if (!ward) return res.status(400).json({ error: 'Selected ward does not exist.' });

  const nextNum = 2045 + db.tankerRequests.length;
  const now = new Date().toISOString();

  const newRequest = {
    id: `TR-${nextNum}`,
    citizenName: String(citizenName).trim(),
    phone: String(phone || '+91-98000-00000').trim(),
    wardId: ward.id,
    wardName: `${ward.code} · ${ward.name}`,
    address: String(address).trim(),
    facilityType: String(facilityType || 'Residential Household').trim(),
    capacityLiters: Number(capacityLiters || 10000),
    urgency: String(urgency || 'High').trim(),
    reason: String(reason || 'Low pipeline pressure / emergency household requirement.').trim(),
    status: 'Pending',
    assignedTankerId: null,
    assignedDriver: null,
    eta: null,
    adminNotes: '',
    createdAt: now,
    updatedAt: now,
  };

  db.tankerRequests.unshift(newRequest);
  saveDb(db);
  res.status(201).json(newRequest);
});

app.patch('/api/tanker-requests/:id', (req, res) => {
  const db = loadDb();
  const idx = db.tankerRequests.findIndex((r) => r.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Tanker request not found' });

  const current = db.tankerRequests[idx];
  const { status, assignedTankerId, eta, adminNotes } = req.body;
  const allowed = ['Pending', 'Approved', 'Dispatched', 'Delivered', 'Rejected'];

  if (status && !allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid tanker request status' });
  }

  let nextDriver = current.assignedDriver;
  let nextTankerId = assignedTankerId !== undefined ? assignedTankerId : current.assignedTankerId;

  // Release previously assigned tanker if changing tanker or completing/rejecting
  if (current.assignedTankerId && (nextTankerId !== current.assignedTankerId || ['Delivered', 'Rejected'].includes(status))) {
    const oldTanker = db.tankers.find((t) => t.id === current.assignedTankerId);
    if (oldTanker) {
      oldTanker.status = 'Available';
      oldTanker.currentWard = 'Central Depot';
    }
  }

  if (nextTankerId) {
    const tanker = db.tankers.find((t) => t.id === nextTankerId);
    if (tanker) {
      nextDriver = tanker.driver;
      if (status === 'Delivered' || status === 'Rejected') {
        tanker.status = 'Available';
        tanker.currentWard = 'Central Depot';
      } else if (status === 'Dispatched') {
        tanker.status = 'In Transit';
        tanker.currentWard = current.wardName.split(' · ')[0];
      } else {
        tanker.status = 'Assigned';
        tanker.currentWard = current.wardName.split(' · ')[0];
      }
    }
  } else {
    nextDriver = null;
  }

  db.tankerRequests[idx] = {
    ...current,
    status: status ?? current.status,
    assignedTankerId: nextTankerId || null,
    assignedDriver: nextDriver,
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

  saveDb(db);
  res.json({ request: db.tankerRequests[idx], tankers: db.tankers });
});

// --- Pipeline Leakage Reporting ---
app.get('/api/leakages', (_req, res) => {
  const db = loadDb();
  res.json(db.leakages);
});

app.post('/api/leakages', upload.single('image'), (req, res) => {
  const db = loadDb();
  const { citizenName, phone, wardId, location, severity, description, sampleImageUrl } = req.body;

  if (!wardId || !location || !description) {
    return res.status(400).json({ error: 'Ward, location, and description are required.' });
  }

  const ward = db.wards.find((w) => w.id === wardId);
  if (!ward) return res.status(400).json({ error: 'Invalid ward selected.' });

  const severityLossMap = {
    'Minor Drip': 200,
    'Moderate Burst': 950,
    'Major Mainline Break': 2500,
  };

  const imageUrl = req.file
    ? `/uploads/${req.file.filename}`
    : sampleImageUrl || '/uploads/sample-mainline-leak.svg';

  const now = new Date().toISOString();
  const newLeakage = {
    id: `LK-${505 + db.leakages.length}`,
    citizenName: String(citizenName || 'Concerned Citizen').trim(),
    phone: String(phone || '+91-98000-12345').trim(),
    wardId: ward.id,
    wardName: `${ward.code} · ${ward.name}`,
    location: String(location).trim(),
    severity: severityLossMap[severity] ? severity : 'Moderate Burst',
    estimatedLossLph: severityLossMap[severity] || 950,
    description: String(description).trim(),
    imageUrl,
    status: 'Reported',
    assignedCrew: null,
    adminNotes: '',
    waterSavedLiters: 0,
    createdAt: now,
    updatedAt: now,
  };

  db.leakages.unshift(newLeakage);
  saveDb(db);
  res.status(201).json(newLeakage);
});

app.patch('/api/leakages/:id', (req, res) => {
  const db = loadDb();
  const idx = db.leakages.findIndex((l) => l.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Leakage report not found' });

  const current = db.leakages[idx];
  const { status, assignedCrew, adminNotes } = req.body;
  const allowed = ['Reported', 'Inspecting', 'Repair Crew Assigned', 'Resolved'];

  if (status && !allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid leakage status' });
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
    assignedCrew: assignedCrew !== undefined ? assignedCrew : current.assignedCrew,
    adminNotes: adminNotes !== undefined ? String(adminNotes) : current.adminNotes,
    waterSavedLiters: savedLiters,
    updatedAt: new Date().toISOString(),
  };

  saveDb(db);
  res.json(db.leakages[idx]);
});

// --- Shortage Notifications ---
app.get('/api/notifications', (_req, res) => {
  const db = loadDb();
  res.json(db.notifications);
});

app.post('/api/notifications', (req, res) => {
  const db = loadDb();
  const { title, affectedWards, severity, reason, expectedDuration, advisory } = req.body;

  if (!title || !reason || !expectedDuration || !Array.isArray(affectedWards) || affectedWards.length === 0) {
    return res.status(400).json({
      error: 'Title, affected wards, reason, and expected duration are required.',
    });
  }

  const wardNames = affectedWards
    .map((id) => db.wards.find((w) => w.id === id))
    .filter(Boolean)
    .map((w) => `${w.code} · ${w.name}`);

  const newAlert = {
    id: `ALT-${905 + db.notifications.length}`,
    title: String(title).trim(),
    affectedWards,
    affectedWardNames: wardNames,
    severity: ['Critical', 'Warning', 'Advisory'].includes(severity) ? severity : 'Warning',
    reason: String(reason).trim(),
    expectedDuration: String(expectedDuration).trim(),
    advisory: String(advisory || 'Store essential drinking water and report any pressure drops.').trim(),
    active: true,
    publishedBy: 'Municipal Water Admin',
    createdAt: new Date().toISOString(),
  };

  db.notifications.unshift(newAlert);
  saveDb(db);
  res.status(201).json(newAlert);
});

app.patch('/api/notifications/:id', (req, res) => {
  const db = loadDb();
  const idx = db.notifications.findIndex((n) => n.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Notification not found' });

  const { active } = req.body;
  db.notifications[idx] = {
    ...db.notifications[idx],
    active: active !== undefined ? Boolean(active) : !db.notifications[idx].active,
    severity: active === false ? 'Resolved' : db.notifications[idx].severity === 'Resolved' ? 'Advisory' : db.notifications[idx].severity,
  };

  saveDb(db);
  res.json(db.notifications[idx]);
});

// --- Analytics & Demo Reset ---
app.get('/api/analytics', (_req, res) => {
  const db = loadDb();
  res.json(computeAnalytics(db));
});

app.post('/api/demo/reset', (_req, res) => {
  const db = resetDb();
  res.json({
    ok: true,
    message: 'Simulated municipal dataset restored to initial state.',
    data: {
      meta: db.meta,
      wards: db.wards,
      tankers: db.tankers,
      tankerRequests: db.tankerRequests,
      leakages: db.leakages,
      notifications: db.notifications,
      analytics: computeAnalytics(db),
    },
  });
});

// Serve built frontend in production if client/dist exists
const distPath = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  console.error('API Error:', err.message);
  res.status(400).json({ error: err.message || 'Bad request' });
});

app.listen(PORT, () => {
  loadDb();
  console.log(`AquaGrid API server listening on http://localhost:${PORT}`);
});
