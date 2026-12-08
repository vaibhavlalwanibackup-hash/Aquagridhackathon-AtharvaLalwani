const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const UPLOADS_DIR = path.join(__dirname, 'uploads');

function ensureDirectories() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function createSampleLeakageImages() {
  ensureDirectories();

  const samples = [
    {
      filename: 'sample-mainline-leak.svg',
      title: 'Mainline Joint Rupture - Ward 03',
      subtitle: 'Simulated Field Photo • Pressure 42 PSI',
      accent: '#00B4D8',
      bg: '#0B2545',
    },
    {
      filename: 'sample-valve-seepage.svg',
      title: 'Distribution Valve Seepage - Ward 07',
      subtitle: 'Simulated Field Photo • Roadside Junction',
      accent: '#F59E0B',
      bg: '#133C68',
    },
    {
      filename: 'sample-hydrant-leak.svg',
      title: 'Sub-line Pipe Crack - Ward 04',
      subtitle: 'Simulated Field Photo • Repair Completed',
      accent: '#10B981',
      bg: '#0F3057',
    },
  ];

  for (const s of samples) {
    const filePath = path.join(UPLOADS_DIR, s.filename);
    if (!fs.existsSync(filePath)) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="480" viewBox="0 0 800 480">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${s.bg}"/>
      <stop offset="100%" stop-color="#1E3A5F"/>
    </linearGradient>
    <linearGradient id="puddle" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#0284C7" stop-opacity="0.7"/>
      <stop offset="50%" stop-color="${s.accent}" stop-opacity="0.9"/>
      <stop offset="100%" stop-color="#0369A1" stop-opacity="0.7"/>
    </linearGradient>
  </defs>
  <rect width="800" height="480" fill="url(#sky)"/>
  <rect y="300" width="800" height="180" fill="#1E293B"/>
  <line x1="0" y1="300" x2="800" y2="300" stroke="#475569" stroke-width="4"/>
  <!-- Underground/curb pipe -->
  <rect x="120" y="255" width="560" height="36" rx="6" fill="#64748B" stroke="#94A3B8" stroke-width="2"/>
  <rect x="370" y="247" width="60" height="52" rx="4" fill="#475569" stroke="#CBD5E1" stroke-width="2"/>
  <!-- Water spray & puddle -->
  <path d="M400 250 Q365 180 330 220 M400 250 Q400 155 405 210 M400 250 Q435 180 475 225" fill="none" stroke="${s.accent}" stroke-width="5" stroke-linecap="round" opacity="0.9"/>
  <ellipse cx="400" cy="375" rx="220" ry="42" fill="url(#puddle)"/>
  <ellipse cx="400" cy="375" rx="145" ry="22" fill="#38BDF8" opacity="0.35"/>
  <!-- Overlay telemetry badge -->
  <rect x="28" y="24" width="460" height="74" rx="12" fill="#061830" fill-opacity="0.86" stroke="${s.accent}" stroke-width="1.5"/>
  <circle cx="54" cy="50" r="7" fill="${s.accent}"/>
  <text x="72" y="55" fill="#F8FAFC" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="700">${s.title}</text>
  <text x="72" y="80" fill="#94A3B8" font-family="Segoe UI, Arial, sans-serif" font-size="13">${s.subtitle}</text>
</svg>`;
      fs.writeFileSync(filePath, svg, 'utf8');
    }
  }
}

function getSeedData() {
  const now = new Date();
  const hoursAgo = (h) => new Date(now.getTime() - h * 3600 * 1000).toISOString();

  return {
    meta: {
      systemName: 'AquaGrid – Smart Water Management System',
      simulatedLabel: 'Simulated Municipal Telemetry Dataset (10 Wards)',
      lastResetAt: now.toISOString(),
    },
    wards: [
      {
        id: 'ward-1',
        code: 'W-01',
        name: 'Lakeview North',
        zone: 'North Zone',
        status: 'Normal',
        reservoirLevel: 84,
        pressurePsi: 44,
        dailySupplyMLD: 14.5,
        dailyDemandMLD: 13.8,
        households: 12400,
        morningSchedule: '05:30 AM – 08:30 AM',
        eveningSchedule: '06:00 PM – 08:30 PM',
        supplyFrequency: 'Daily (2 Windows)',
        sourceReservoir: 'Upper Blue Lake WTP',
        scheduleNotes: 'Optimal pressure across all feeder lines.',
        lastUpdated: hoursAgo(0.4),
      },
      {
        id: 'ward-2',
        code: 'W-02',
        name: 'Central Heritage',
        zone: 'Central Zone',
        status: 'Normal',
        reservoirLevel: 76,
        pressurePsi: 39,
        dailySupplyMLD: 18.2,
        dailyDemandMLD: 17.5,
        households: 16800,
        morningSchedule: '06:00 AM – 09:00 AM',
        eveningSchedule: '06:30 PM – 09:00 PM',
        supplyFrequency: 'Daily (2 Windows)',
        sourceReservoir: 'Metro Central Reservoir',
        scheduleNotes: 'Regular supply maintained; heritage main valves checked.',
        lastUpdated: hoursAgo(0.8),
      },
      {
        id: 'ward-3',
        code: 'W-03',
        name: 'Tech Park East',
        zone: 'East Zone',
        status: 'Limited',
        reservoirLevel: 54,
        pressurePsi: 27,
        dailySupplyMLD: 11.4,
        dailyDemandMLD: 14.9,
        households: 14200,
        morningSchedule: '06:00 AM – 07:45 AM',
        eveningSchedule: '07:00 PM – 08:15 PM',
        supplyFrequency: 'Reduced Pressure Windows',
        sourceReservoir: 'East Sump Station B',
        scheduleNotes: 'Pressure throttled due to Phase-2 booster pump servicing.',
        lastUpdated: hoursAgo(0.3),
      },
      {
        id: 'ward-4',
        code: 'W-04',
        name: 'Riverfront South',
        zone: 'South Zone',
        status: 'Normal',
        reservoirLevel: 81,
        pressurePsi: 42,
        dailySupplyMLD: 15.0,
        dailyDemandMLD: 14.1,
        households: 13100,
        morningSchedule: '05:45 AM – 08:45 AM',
        eveningSchedule: '06:00 PM – 08:30 PM',
        supplyFrequency: 'Daily (2 Windows)',
        sourceReservoir: 'River Intake WTP-2',
        scheduleNotes: 'Steady flow; smart flow meters operating at 99.2% uptime.',
        lastUpdated: hoursAgo(1.1),
      },
      {
        id: 'ward-5',
        code: 'W-05',
        name: 'Green Valley',
        zone: 'West Zone',
        status: 'Shortage',
        reservoirLevel: 26,
        pressurePsi: 16,
        dailySupplyMLD: 6.2,
        dailyDemandMLD: 11.8,
        households: 10900,
        morningSchedule: '06:30 AM – 07:30 AM',
        eveningSchedule: 'Tanker Support Only',
        supplyFrequency: 'Emergency Single Window',
        sourceReservoir: 'West Ridge Overhead Tank',
        scheduleNotes: 'Critical drawdown from trunk main repair; emergency tankers prioritized.',
        lastUpdated: hoursAgo(0.2),
      },
      {
        id: 'ward-6',
        code: 'W-06',
        name: 'Industrial Zone',
        zone: 'South-East Zone',
        status: 'Limited',
        reservoirLevel: 49,
        pressurePsi: 25,
        dailySupplyMLD: 16.5,
        dailyDemandMLD: 19.2,
        households: 7400,
        morningSchedule: '05:00 AM – 07:00 AM',
        eveningSchedule: '08:00 PM – 09:30 PM',
        supplyFrequency: 'Staggered Industrial Allocation',
        sourceReservoir: 'East Sump Station B',
        scheduleNotes: 'Non-potable recycled cooling supply active; domestic lines staggered.',
        lastUpdated: hoursAgo(1.4),
      },
      {
        id: 'ward-7',
        code: 'W-07',
        name: 'Old Market',
        zone: 'Central Zone',
        status: 'Shortage',
        reservoirLevel: 31,
        pressurePsi: 18,
        dailySupplyMLD: 7.4,
        dailyDemandMLD: 12.6,
        households: 15300,
        morningSchedule: '07:00 AM – 08:00 AM',
        eveningSchedule: '07:30 PM – 08:15 PM (Low Flow)',
        supplyFrequency: 'Alternate Zone Rotation',
        sourceReservoir: 'Metro Central Reservoir',
        scheduleNotes: 'Old cast-iron feeder valve leak under active inspection.',
        lastUpdated: hoursAgo(0.5),
      },
      {
        id: 'ward-8',
        code: 'W-08',
        name: 'Hilltop Heights',
        zone: 'North-West Zone',
        status: 'Limited',
        reservoirLevel: 58,
        pressurePsi: 29,
        dailySupplyMLD: 8.9,
        dailyDemandMLD: 10.2,
        households: 8800,
        morningSchedule: '06:15 AM – 08:00 AM',
        eveningSchedule: '06:45 PM – 08:00 PM',
        supplyFrequency: 'Daily (Boosted)',
        sourceReservoir: 'Highland Booster Tank',
        scheduleNotes: 'Elevated sectors receive peak boost during morning window.',
        lastUpdated: hoursAgo(1.9),
      },
      {
        id: 'ward-9',
        code: 'W-09',
        name: 'University Enclave',
        zone: 'North Zone',
        status: 'Normal',
        reservoirLevel: 88,
        pressurePsi: 46,
        dailySupplyMLD: 12.8,
        dailyDemandMLD: 11.9,
        households: 9600,
        morningSchedule: '05:30 AM – 08:30 AM',
        eveningSchedule: '05:30 PM – 08:30 PM',
        supplyFrequency: 'Daily (2 Windows)',
        sourceReservoir: 'Upper Blue Lake WTP',
        scheduleNotes: 'Campus rainwater harvesting offsets 14% of peak demand.',
        lastUpdated: hoursAgo(0.7),
      },
      {
        id: 'ward-10',
        code: 'W-10',
        name: 'Harbor West',
        zone: 'West Zone',
        status: 'Normal',
        reservoirLevel: 72,
        pressurePsi: 37,
        dailySupplyMLD: 13.4,
        dailyDemandMLD: 12.9,
        households: 11500,
        morningSchedule: '06:00 AM – 08:30 AM',
        eveningSchedule: '06:15 PM – 08:30 PM',
        supplyFrequency: 'Daily (2 Windows)',
        sourceReservoir: 'West Desalination Blending Unit',
        scheduleNotes: 'Blending ratio steady; turbidity within WHO smart-city norms.',
        lastUpdated: hoursAgo(1.2),
      },
    ],
    tankers: [
      { id: 'TNK-101', registration: 'AG-01-WT-101', capacityLiters: 10000, driver: 'R. Verma', phone: '+91-98201-44101', status: 'In Transit', currentWard: 'W-05' },
      { id: 'TNK-102', registration: 'AG-01-WT-102', capacityLiters: 20000, driver: 'S. Nair', phone: '+91-98201-44102', status: 'Available', currentWard: 'Central Depot' },
      { id: 'TNK-103', registration: 'AG-01-WT-103', capacityLiters: 10000, driver: 'M. Khan', phone: '+91-98201-44103', status: 'Assigned', currentWard: 'W-07' },
      { id: 'TNK-104', registration: 'AG-01-WT-104', capacityLiters: 5000, driver: 'A. Patel', phone: '+91-98201-44104', status: 'Available', currentWard: 'North Depot' },
      { id: 'TNK-105', registration: 'AG-01-WT-105', capacityLiters: 10000, driver: 'K. Das', phone: '+91-98201-44105', status: 'Available', currentWard: 'West Depot' },
      { id: 'TNK-106', registration: 'AG-01-WT-106', capacityLiters: 20000, driver: 'P. Rao', phone: '+91-98201-44106', status: 'Available', currentWard: 'South Depot' },
    ],
    tankerRequests: [
      {
        id: 'TR-2041',
        citizenName: 'Ananya Sharma',
        phone: '+91-98765-11024',
        wardId: 'ward-5',
        wardName: 'W-05 · Green Valley',
        address: 'Block C, Pinewood Apartments, Green Valley',
        facilityType: 'Residential Society',
        capacityLiters: 10000,
        urgency: 'Critical',
        reason: 'Overhead society sump depleted after evening supply suspension.',
        status: 'Dispatched',
        assignedTankerId: 'TNK-101',
        assignedDriver: 'R. Verma',
        eta: '25 mins',
        adminNotes: 'Prioritized under Ward 05 shortage protocol.',
        createdAt: hoursAgo(3.2),
        updatedAt: hoursAgo(0.6),
      },
      {
        id: 'TR-2042',
        citizenName: 'Dr. Vikram Mehta',
        phone: '+91-98765-33219',
        wardId: 'ward-7',
        wardName: 'W-07 · Old Market',
        address: '14 Spice Bazaar Lane, Community Health Clinic',
        facilityType: 'Clinic / Hospital',
        capacityLiters: 10000,
        urgency: 'Critical',
        reason: 'Low line pressure preventing rooftop reserve refill for clinic.',
        status: 'Approved',
        assignedTankerId: 'TNK-103',
        assignedDriver: 'M. Khan',
        eta: '45 mins',
        adminNotes: 'Tanker TNK-103 filling at Metro Central Hydrant.',
        createdAt: hoursAgo(2.0),
        updatedAt: hoursAgo(0.8),
      },
      {
        id: 'TR-2043',
        citizenName: 'Rohan Kulkarni',
        phone: '+91-98765-77890',
        wardId: 'ward-5',
        wardName: 'W-05 · Green Valley',
        address: '28 Cedar Street, Near Municipal School',
        facilityType: 'Household Cluster',
        capacityLiters: 5000,
        urgency: 'High',
        reason: '6 neighboring households without morning pressure.',
        status: 'Pending',
        assignedTankerId: null,
        assignedDriver: null,
        eta: null,
        adminNotes: '',
        createdAt: hoursAgo(0.9),
        updatedAt: hoursAgo(0.9),
      },
      {
        id: 'TR-2044',
        citizenName: 'Priya Menon',
        phone: '+91-98765-55412',
        wardId: 'ward-3',
        wardName: 'W-03 · Tech Park East',
        address: 'Sector 4 Hostel Block B, Tech Park East',
        facilityType: 'Student Hostel',
        capacityLiters: 20000,
        urgency: 'Normal',
        reason: 'Weekend supplemental storage request due to limited pressure.',
        status: 'Pending',
        assignedTankerId: null,
        assignedDriver: null,
        eta: null,
        adminNotes: '',
        createdAt: hoursAgo(0.4),
        updatedAt: hoursAgo(0.4),
      },
      {
        id: 'TR-2039',
        citizenName: 'Harish Iyer',
        phone: '+91-98765-90811',
        wardId: 'ward-8',
        wardName: 'W-08 · Hilltop Heights',
        address: '9 Crestview Enclave, Hilltop Heights',
        facilityType: 'Residential Society',
        capacityLiters: 10000,
        urgency: 'High',
        reason: 'Booster line airlock left upper street dry.',
        status: 'Delivered',
        assignedTankerId: 'TNK-105',
        assignedDriver: 'K. Das',
        eta: 'Completed',
        adminNotes: 'Delivered 10,000L and line air-bleed valve cleared.',
        createdAt: hoursAgo(14),
        updatedAt: hoursAgo(9),
      },
    ],
    leakages: [
      {
        id: 'LK-501',
        citizenName: 'Siddharth Joshi',
        phone: '+91-98112-40912',
        wardId: 'ward-3',
        wardName: 'W-03 · Tech Park East',
        location: 'Outer Ring Crossroad near Metro Pillar 18',
        severity: 'Major Mainline Break',
        estimatedLossLph: 2400,
        description: 'Continuous pressurized water jetting from 200mm underground feeder joint; pooling across bike lane.',
        imageUrl: '/uploads/sample-mainline-leak.svg',
        status: 'Repair Crew Assigned',
        assignedCrew: 'Rapid Response Squad Alpha',
        adminNotes: 'Valve isolation scheduled; clamp replacement crew en route.',
        waterSavedLiters: 0,
        createdAt: hoursAgo(4.5),
        updatedAt: hoursAgo(1.1),
      },
      {
        id: 'LK-502',
        citizenName: 'Meera Krishnan',
        phone: '+91-98112-77610',
        wardId: 'ward-7',
        wardName: 'W-07 · Old Market',
        location: 'Junction of Cloth Market & Clock Tower Road',
        severity: 'Moderate Burst',
        estimatedLossLph: 950,
        description: 'Steady seepage around cast-iron sluice valve chamber causing low pressure downstream.',
        imageUrl: '/uploads/sample-valve-seepage.svg',
        status: 'Inspecting',
        assignedCrew: 'Central Zone Field Team 2',
        adminNotes: 'Acoustic leak correlator deployed to pinpoint crack.',
        waterSavedLiters: 0,
        createdAt: hoursAgo(2.7),
        updatedAt: hoursAgo(1.5),
      },
      {
        id: 'LK-503',
        citizenName: 'Arjun Deshmukh',
        phone: '+91-98112-23819',
        wardId: 'ward-5',
        wardName: 'W-05 · Green Valley',
        location: 'Near Green Valley Park Gate 2',
        severity: 'Minor Drip',
        estimatedLossLph: 180,
        description: 'Service ferrule leaking steadily at street meter pit.',
        imageUrl: '/uploads/sample-valve-seepage.svg',
        status: 'Reported',
        assignedCrew: null,
        adminNotes: '',
        waterSavedLiters: 0,
        createdAt: hoursAgo(0.7),
        updatedAt: hoursAgo(0.7),
      },
      {
        id: 'LK-504',
        citizenName: 'Kavita Rao',
        phone: '+91-98112-89431',
        wardId: 'ward-4',
        wardName: 'W-04 · Riverfront South',
        location: 'Promenade Lane 3, Opp. Boating Pier',
        severity: 'Moderate Burst',
        estimatedLossLph: 1100,
        description: 'Cracked 100mm sub-line near stormwater grate.',
        imageUrl: '/uploads/sample-hydrant-leak.svg',
        status: 'Resolved',
        assignedCrew: 'South Zone Maintenance Unit',
        adminNotes: 'Replaced 2m HDPE sleeve and pressure-tested at 45 PSI.',
        waterSavedLiters: 26400,
        createdAt: hoursAgo(26),
        updatedAt: hoursAgo(18),
      },
    ],
    notifications: [
      {
        id: 'ALT-901',
        title: 'Trunk Main Maintenance & Pressure Drop',
        affectedWards: ['ward-5', 'ward-7'],
        affectedWardNames: ['W-05 · Green Valley', 'W-07 · Old Market'],
        severity: 'Critical',
        reason: 'Emergency 450mm trunk main gasket replacement & sluice valve servicing at West Ridge junction.',
        expectedDuration: '6 hours (Estimated restoration: 08:30 PM today)',
        advisory: 'Evening pipeline supply suspended in W-05; emergency tankers TNK-101 & TNK-103 deployed.',
        active: true,
        publishedBy: 'Municipal Water Control Center',
        createdAt: hoursAgo(3.5),
      },
      {
        id: 'ALT-902',
        title: 'Booster Pump Servicing — Reduced Pressure',
        affectedWards: ['ward-3', 'ward-6'],
        affectedWardNames: ['W-03 · Tech Park East', 'W-06 · Industrial Zone'],
        severity: 'Warning',
        reason: 'Scheduled VFD inverter calibration at East Sump Station B to prevent peak-hour tripping.',
        expectedDuration: '4 hours (02:00 PM – 06:00 PM)',
        advisory: 'Expect 30% lower flow pressure in multi-story complexes; store baseline drinking water ahead of window.',
        active: true,
        publishedBy: 'East Zone Operations Desk',
        createdAt: hoursAgo(5.0),
      },
      {
        id: 'ALT-903',
        title: 'Elevated Sector Peak Boost Advisory',
        affectedWards: ['ward-8'],
        affectedWardNames: ['W-08 · Hilltop Heights'],
        severity: 'Advisory',
        reason: 'High elevation tank balancing in North-West zone following weekend demand surge.',
        expectedDuration: '24 hours monitoring window',
        advisory: 'Please avoid non-essential garden/vehicle washing during 06:15 AM – 08:00 AM peak supply.',
        active: true,
        publishedBy: 'North-West Zone Desk',
        createdAt: hoursAgo(9.0),
      },
      {
        id: 'ALT-904',
        title: 'Sub-line Repair Completed — Supply Normal',
        affectedWards: ['ward-4'],
        affectedWardNames: ['W-04 · Riverfront South'],
        severity: 'Resolved',
        reason: 'Promenade Lane 3 sub-line replacement completed and flushed.',
        expectedDuration: 'Restored',
        advisory: 'Full 42 PSI supply restored across Riverfront South.',
        active: false,
        publishedBy: 'South Zone Operations Desk',
        createdAt: hoursAgo(18.0),
      },
    ],
    analyticsHistory: [
      { day: 'Mon', supplyMLD: 124.2, demandMLD: 131.0, wastageRecoveredKL: 42 },
      { day: 'Tue', supplyMLD: 126.8, demandMLD: 132.5, wastageRecoveredKL: 58 },
      { day: 'Wed', supplyMLD: 121.5, demandMLD: 134.0, wastageRecoveredKL: 65 },
      { day: 'Thu', supplyMLD: 118.9, demandMLD: 136.2, wastageRecoveredKL: 84 },
      { day: 'Fri', supplyMLD: 120.4, demandMLD: 135.8, wastageRecoveredKL: 91 },
      { day: 'Sat', supplyMLD: 122.1, demandMLD: 138.0, wastageRecoveredKL: 112 },
      { day: 'Today', supplyMLD: 114.3, demandMLD: 136.5, wastageRecoveredKL: 128 },
    ],
  };
}

let dbCache = null;

function loadDb() {
  createSampleLeakageImages();
  if (dbCache) return dbCache;
  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      dbCache = JSON.parse(raw);
      return dbCache;
    } catch (err) {
      console.error('Failed to parse db.json, re-seeding:', err.message);
    }
  }
  dbCache = getSeedData();
  saveDb(dbCache);
  return dbCache;
}

function saveDb(nextDb) {
  ensureDirectories();
  dbCache = nextDb;
  fs.writeFileSync(DB_PATH, JSON.stringify(dbCache, null, 2), 'utf8');
  return dbCache;
}

function resetDb() {
  createSampleLeakageImages();
  const seeded = getSeedData();
  return saveDb(seeded);
}

module.exports = {
  loadDb,
  saveDb,
  resetDb,
  UPLOADS_DIR,
};
