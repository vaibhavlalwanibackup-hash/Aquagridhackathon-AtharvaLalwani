import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { acceptInvite, handleAuthCallback, login, logout, requestPasswordRecovery, signup, updateUser } from '@netlify/identity';
import { Activity, ArrowUpRight, Bell, Calculator, Droplets, Gauge, LogIn, RefreshCw, Shield, Truck, Waves, Wrench } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import './styles.css';

const menu = [
  ['overview', 'Water overview', Waves], ['tankers', 'Tanker requests', Truck], ['leaks', 'Leak reports', Wrench],
  ['alerts', 'Advisories', Bell], ['calculator', 'Water calculator', Calculator], ['operations', 'Municipal desk', Shield],
];
const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });
const tankerStatuses = ['Pending', 'Approved', 'Dispatched', 'Delivered', 'Rejected'];
const leakStatuses = ['Reported', 'Inspecting', 'Repair Crew Assigned', 'Resolved'];
const wardStatuses = ['Normal', 'Limited', 'Shortage'];
const leakSeverities = ['Minor Drip', 'Moderate Burst', 'Major Mainline Break'];

async function api(path, { method = 'GET', body, signal } = {}) {
  const headers = { Accept: 'application/json' };
  if (method !== 'GET') headers['X-AquaGrid-Request'] = '1';
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const response = await fetch(`/api/${path}`, { method, headers, body: body instanceof FormData ? body : JSON.stringify(body), signal });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.error || 'AquaGrid is temporarily unavailable. Please retry.');
  return result;
}

function Badge({ value }) {
  const tone = ['Normal', 'Available', 'Resolved', 'Delivered'].includes(value) ? 'good'
    : ['Shortage', 'Critical', 'Rejected', 'Major Mainline Break'].includes(value) ? 'danger' : 'notice';
  return <span className={`badge ${tone}`}>{value}</span>;
}

function Metric({ label, value, unit, hint, icon: Icon }) {
  return <div className="metric"><span className="metric-label">{label}<Icon size={17} aria-hidden="true" /></span><strong>{value}<small>{unit}</small></strong><span>{hint}</span></div>;
}

function Overview({ data, showAlerts }) {
  const { analytics, wards, notifications } = data;
  const [filter, setFilter] = useState('All');
  const visible = wards.filter((ward) => filter === 'All' || ward.status === filter);
  const active = notifications.filter((alert) => alert.active);
  return <>
    {active.length > 0 && <button className="alert-strip" onClick={showAlerts}><Bell size={17} aria-hidden="true" /><span><strong>{active.length} active advisories</strong> · {active[0].title}</span><ArrowUpRight size={17} aria-hidden="true" /></button>}
    <div className="metrics">
      <Metric icon={Waves} label="Daily supply" value={number.format(analytics.totalSupplyMLD)} unit="MLD" hint={`${number.format(analytics.totalDemandMLD)} MLD estimated demand`} />
      <Metric icon={Gauge} label="Mean reservoir level" value={analytics.avgReservoir} unit="%" hint="Average across monitored wards" />
      <Metric icon={Activity} label="Wards under shortage" value={analytics.statusCounts.Shortage} unit={`/ ${wards.length}`} hint={`${analytics.statusCounts.Limited} additional wards with limited supply`} />
    </div>
    <div className="dashboard-grid">
      <section className="panel"><div className="section-head"><div><p className="eyebrow">01 / DISTRIBUTION</p><h2>Ward conditions</h2></div><label className="filter">Status <select value={filter} onChange={(event) => setFilter(event.target.value)}>{['All', ...wardStatuses].map((status) => <option key={status}>{status}</option>)}</select></label></div>
      <div className="table-wrap"><table><thead><tr><th>Ward</th><th>Status</th><th>Reservoir</th><th>Pressure</th></tr></thead><tbody>{visible.map((ward) => <tr key={ward.id}><td><strong>{ward.name}</strong><span className="ward-code">{ward.code} · {ward.zone}</span></td><td><Badge value={ward.status} /></td><td><meter min="0" max="100" value={ward.reservoirLevel} aria-label={`${ward.name} reservoir`} /> {ward.reservoirLevel}%</td><td>{ward.pressurePsi} PSI</td></tr>)}</tbody></table></div>
      {!visible.length && <p className="muted">No wards match this status.</p>}</section>
      <div className="column"><section className="panel"><p className="eyebrow">02 / NETWORK TRENDS</p><h2>Supply vs. demand</h2><p className="muted">Simulated 7-day volume, in MLD</p>
        <div className="chart" aria-label="Simulated supply and demand over seven days"><ResponsiveContainer width="100%" height="100%"><AreaChart data={analytics.analyticsHistory} margin={{ left: -20, right: 8 }}><CartesianGrid vertical={false} stroke="#263b43" /><XAxis dataKey="day" stroke="#95afb2" tickLine={false} /><YAxis stroke="#95afb2" domain={['auto', 'auto']} tickLine={false} /><Tooltip contentStyle={{ background: '#13262d', borderColor: '#38515a' }} /><Area type="monotone" dataKey="demandMLD" name="Demand" stroke="#f0b479" fill="#f0b479" fillOpacity={0.12} /><Area type="monotone" dataKey="supplyMLD" name="Supply" stroke="#7ee0cb" fill="#7ee0cb" fillOpacity={0.16} /></AreaChart></ResponsiveContainer></div><div className="legend"><span>Supply</span><span>Demand</span></div></section>
        <Schedule wards={wards} />
      </div>
    </div>
  </>;
}

function WardOptions({ wards }) {
  return wards.map((ward) => <option key={ward.id} value={ward.id}>{ward.code} · {ward.name}</option>);
}

function Schedule({ wards }) {
  const [selected, setSelected] = useState('');
  const ward = wards.find((item) => item.id === selected) ?? wards[0];
  if (!ward) return null;
  return <section className="panel"><p className="eyebrow">03 / SUPPLY WINDOWS</p><h2>Ward schedule</h2><label>Ward<select value={ward.id} onChange={(event) => setSelected(event.target.value)}><WardOptions wards={wards} /></select></label><dl><dt>Morning</dt><dd>{ward.morningSchedule}</dd><dt>Evening</dt><dd>{ward.eveningSchedule}</dd><dt>Frequency</dt><dd>{ward.supplyFrequency}</dd></dl><p className="muted">{ward.scheduleNotes}</p></section>;
}

function TaskForm({ title, submitLabel, onSubmit, children, multipart = false, resetOnSuccess = false }) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const image = values.get('image');
    if (image?.size > 5 * 1024 * 1024) return setNotice({ error: true, text: 'Choose an image no larger than 5 MB.' });
    if (image && !image.size) values.delete('image');
    setBusy(true);
    setNotice(null);
    try {
      await onSubmit(multipart ? values : Object.fromEntries(values), values);
      if (resetOnSuccess) form.reset();
      setNotice({ text: 'Saved successfully.' });
    } catch (error) {
      setNotice({ error: true, text: error.message });
    } finally { setBusy(false); }
  }
  return <form className="panel task-form" onSubmit={submit}><h2>{title}</h2>{children}<button className="primary" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>{notice && <p role={notice.error ? 'alert' : 'status'} className={notice.error ? 'error' : 'success'}>{notice.text}</p>}</form>;
}

function Reports({ data, mutate, openAuth, leak = false }) {
  const records = leak ? data.leakages : data.tankerRequests;
  return <div className="workflow">
    {data.user ? <TaskForm key={leak ? 'leak' : 'tanker'} title={leak ? 'Report a pipeline leak' : 'Request a water tanker'} submitLabel={leak ? 'Submit report' : 'Submit request'} multipart={leak} resetOnSuccess onSubmit={(body) => mutate(leak ? 'leakages' : 'tanker-requests', 'POST', body)}>
      <p className="muted">This is a demonstration, not a municipal service. Use sample details only.</p>
      <label>Name<input name="citizenName" maxLength="100" required={!leak} /></label><label>Phone (optional)<input name="phone" type="tel" maxLength="40" /></label>
      <label>Ward<select name="wardId" required><option value="">Select a ward</option><WardOptions wards={data.wards} /></select></label>
      {leak ? <><label>Leak location<input name="location" required maxLength="200" /></label><label>Severity<select name="severity" defaultValue="Moderate Burst">{leakSeverities.map((status) => <option key={status}>{status}</option>)}</select></label><label>Description<textarea name="description" required maxLength="1500" /></label><label>Photo (optional, 5 MB max)<input name="image" type="file" accept="image/jpeg,image/png,image/webp" /></label></> : <><label>Delivery address<input name="address" required maxLength="300" /></label><label>Capacity<select name="capacityLiters" defaultValue="10000">{[5000, 10000, 20000].map((value) => <option key={value} value={value}>{number.format(value)} L</option>)}</select></label><label>Reason<textarea name="reason" maxLength="1500" /></label></>}
    </TaskForm> : <section className="panel"><h2>Sign in to get started</h2><p className="muted">Your submissions and photos are visible only to you and municipal administrators.</p><button className="primary" onClick={openAuth}>Sign in</button></section>}
    <section className="panel"><h2>{data.user?.admin ? 'Municipal records' : 'Your submissions'}</h2>{!records.length && <p className="muted">No {leak ? 'leak reports' : 'tanker requests'} to display.</p>}<div className="records">{records.map((item) => <article key={item.id}><div className="record-title"><strong>{leak ? item.location : `${number.format(item.capacityLiters)} L · ${item.address}`}</strong><Badge value={item.status} /></div><p className="muted">{item.wardName}{data.user?.admin ? ` · ${item.citizenName}` : ''}</p>{leak ? <><p>{item.description}</p>{item.assignedCrew && <p>Assigned: {item.assignedCrew}</p>}{item.imageUrl && <a href={item.imageUrl} target="_blank" rel="noreferrer">View evidence <ArrowUpRight size={13} /></a>}</> : <p>{[item.assignedTankerId, item.assignedDriver, item.eta && `ETA: ${item.eta}`].filter(Boolean).join(' · ') || 'No tanker dispatched yet.'}</p>}</article>)}</div></section>
  </div>;
}

function Alerts({ notifications }) {
  const [activeOnly, setActiveOnly] = useState(true);
  const entries = notifications.filter((item) => !activeOnly || item.active);
  return <section className="panel"><div className="section-head"><h2>Supply notices</h2><label className="inline"><input type="checkbox" checked={activeOnly} onChange={(event) => setActiveOnly(event.target.checked)} /> Active only</label></div>
    {!entries.length && <p className="muted">No notices match this filter.</p>}<div className="records">{entries.map((alert) => <article key={alert.id}><div className="record-title"><h3>{alert.title}</h3><Badge value={alert.active ? alert.severity : 'Resolved'} /></div><p className="muted">{alert.affectedWardNames.join(' · ')} · {alert.expectedDuration}</p><p>{alert.reason}</p><p>{alert.advisory}</p></article>)}</div>
  </section>;
}

function CalculatorPanel() {
  const [amounts, setAmounts] = useState({ residents: 4, bathing: 220, kitchen: 85, cleaning: 95, other: 55 });
  const total = amounts.bathing + amounts.kitchen + amounts.cleaning + amounts.other;
  const field = (name, label, min = 0) => <label>{label}<input type="number" min={min} max={name === 'residents' ? 100 : 20000} value={amounts[name]} onChange={(event) => setAmounts({ ...amounts, [name]: Math.max(min, Math.min(Number(event.target.max), Number(event.target.value))) })} /></label>;
  return <div className="workflow"><section className="panel task-form"><h2>Household inputs</h2>{field('residents', 'Household residents', 1)}{field('bathing', 'Bathing and washing (L/day)')}{field('kitchen', 'Kitchen and drinking (L/day)')}{field('cleaning', 'Cleaning and laundry (L/day)')}{field('other', 'Other use (L/day)')}</section>
    <section className="panel"><h2>Estimated use</h2><dl><dt>Daily total</dt><dd>{number.format(total)} L</dd><dt>30-day total</dt><dd>{number.format(total * 30)} L</dd><dt>Per resident, per day</dt><dd>{number.format(total / amounts.residents)} L</dd></dl><p className="muted">{total / amounts.residents > 135 ? 'Try shorter showers and full laundry loads to reduce daily use.' : 'Keep checking for dripping taps and use full laundry loads when possible.'}</p></section></div>;
}

function Operations({ data, mutate }) {
  const [wardId, setWardId] = useState(data.wards[0]?.id ?? '');
  const [selectedTanker, setSelectedTanker] = useState('');
  const [selectedLeak, setSelectedLeak] = useState('');
  const ward = data.wards.find((item) => item.id === wardId);
  const request = data.tankerRequests.find((item) => item.id === selectedTanker) ?? data.tankerRequests[0];
  const leak = data.leakages.find((item) => item.id === selectedLeak) ?? data.leakages[0];
  return <><div className="metrics"><Metric label="Pending tankers" value={data.analytics.tankerStats.pending} icon={Truck} hint="Awaiting dispatch review" /><Metric label="Unresolved leaks" value={data.analytics.leakageStats.total - data.analytics.leakageStats.resolved} icon={Wrench} hint="Reports awaiting repair" /><Metric label="Estimated water saved" value={number.format(data.analytics.leakageStats.waterSavedLiters)} unit="L" icon={Droplets} hint="24-hour estimate for resolved leaks" /></div><div className="workflow">
    {ward && <TaskForm key={ward.id} title="Update ward conditions" submitLabel="Save ward" onSubmit={(body) => mutate(`wards/${ward.id}`, 'PATCH', body)}><label>Ward<select value={wardId} onChange={(event) => setWardId(event.target.value)}><WardOptions wards={data.wards} /></select></label><label>Status<select name="status" defaultValue={ward.status}>{wardStatuses.map((value) => <option key={value}>{value}</option>)}</select></label><label>Reservoir level (%)<input name="reservoirLevel" type="number" min="0" max="100" defaultValue={ward.reservoirLevel} required /></label><label>Pressure (PSI)<input name="pressurePsi" type="number" min="0" max="70" defaultValue={ward.pressurePsi} required /></label><label>Daily supply (MLD)<input name="dailySupplyMLD" type="number" min="0" step="0.1" defaultValue={ward.dailySupplyMLD} required /></label><label>Morning window<input name="morningSchedule" defaultValue={ward.morningSchedule} required /></label><label>Evening window<input name="eveningSchedule" defaultValue={ward.eveningSchedule} required /></label></TaskForm>}
    {request && <TaskForm key={request.id} title="Tanker dispatch" submitLabel="Save dispatch" onSubmit={(body) => mutate(`tanker-requests/${request.id}`, 'PATCH', body)}><label>Request<select value={request.id} onChange={(event) => setSelectedTanker(event.target.value)}>{data.tankerRequests.map((item) => <option key={item.id} value={item.id}>{item.citizenName} · {item.wardName} · {item.capacityLiters} L</option>)}</select></label><label>Tanker<select name="assignedTankerId" defaultValue={request.assignedTankerId ?? ''}><option value="">Unassigned</option>{data.tankers.map((item) => <option key={item.id} value={item.id}>{item.id} · {item.capacityLiters} L · {item.status}</option>)}</select></label><label>Status<select name="status" defaultValue={request.status}>{tankerStatuses.map((value) => <option key={value}>{value}</option>)}</select></label><label>ETA<input name="eta" defaultValue={request.eta ?? ''} /></label><label>Internal notes<textarea name="adminNotes" defaultValue={request.adminNotes} /></label></TaskForm>}
    {leak && <TaskForm key={leak.id} title="Leak repair queue" submitLabel="Save repair status" onSubmit={(body) => mutate(`leakages/${leak.id}`, 'PATCH', body)}><label>Report<select value={leak.id} onChange={(event) => setSelectedLeak(event.target.value)}>{data.leakages.map((item) => <option key={item.id} value={item.id}>{item.wardName} · {item.location}</option>)}</select></label><p>{leak.description}</p>{leak.imageUrl && <a href={leak.imageUrl} target="_blank" rel="noreferrer">View evidence <ArrowUpRight size={13} /></a>}<label>Status<select name="status" defaultValue={leak.status}>{leakStatuses.map((value) => <option key={value}>{value}</option>)}</select></label><label>Assigned crew<input name="assignedCrew" defaultValue={leak.assignedCrew ?? ''} /></label><label>Internal notes<textarea name="adminNotes" defaultValue={leak.adminNotes} /></label></TaskForm>}
    <TaskForm title="Publish supply advisory" submitLabel="Publish advisory" onSubmit={(body, values) => mutate('notifications', 'POST', { ...body, affectedWards: values.getAll('affectedWards') })}><label>Title<input name="title" required maxLength="150" /></label><label>Affected wards<select name="affectedWards" multiple required size="4"><WardOptions wards={data.wards} /></select></label><label>Severity<select name="severity" defaultValue="Warning"><option>Advisory</option><option>Warning</option><option>Critical</option></select></label><label>Expected duration<input name="expectedDuration" required /></label><label>Reason<textarea name="reason" required /></label><label>Public advisory<textarea name="advisory" /></label></TaskForm>
    <section className="panel"><h2>Manage advisories</h2><div className="records">{data.notifications.map((alert) => <TaskForm key={alert.id} title={alert.title} submitLabel={alert.active ? 'Resolve alert' : 'Reopen alert'} onSubmit={() => mutate(`notifications/${alert.id}`, 'PATCH', { active: !alert.active })}><Badge value={alert.active ? alert.severity : 'Resolved'} /></TaskForm>)}</div></section>
  </div></>;
}

function Account({ user, mode, setMode, invite, onChange }) {
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const titles = { login: 'Sign in', signup: 'Create an account', invite: 'Accept your invitation', recovery: 'Set a new password', forgot: 'Reset your password' };
  async function submit(event) {
    event.preventDefault();
    const { email, password } = Object.fromEntries(new FormData(event.currentTarget));
    setMessage(null);
    setBusy(true);
    try {
      if (mode === 'forgot') {
        await requestPasswordRecovery(email);
        setMessage({ text: 'If the account exists, check your email for a recovery link.' });
      } else if (mode === 'signup') {
        const account = await signup(email, password);
        if (account.confirmedAt || account.emailVerified) await onChange();
        else setMessage({ text: 'Check your email for your confirmation link.' });
      } else {
        if (mode === 'invite') await acceptInvite(invite, password);
        else if (mode === 'recovery') await updateUser({ password });
        else await login(email, password);
        await onChange();
      }
    } catch (error) {
      setMessage({ error: true, text: error.status === 401 ? 'The credentials or link are invalid or expired.' : error.message });
    } finally { setBusy(false); }
  }
  if (user && mode === 'login') return <section className="panel task-form"><h2>Account</h2><p>{user.email}</p><button className="primary" disabled={busy} onClick={async () => {
    setBusy(true);
    try { await logout(); await onChange(); }
    catch { setMessage({ error: true, text: 'Could not sign out. Please retry.' }); }
    finally { setBusy(false); }
  }}>Sign out</button>{message && <p role="alert" className="error">{message.text}</p>}</section>;
  return <form className="panel task-form account" onSubmit={submit}><h2>{titles[mode]}</h2><p className="muted">Ward conditions, advisories and the calculator do not require an account.</p>
    {!['invite', 'recovery'].includes(mode) && <label>Email<input name="email" type="email" autoComplete="email" required /></label>}
    {mode !== 'forgot' && <label>Password<input name="password" type="password" minLength={mode === 'login' ? undefined : 8} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required /></label>}
    <button className="primary" disabled={busy}>{busy ? 'Please wait…' : mode === 'forgot' ? 'Send recovery link' : titles[mode]}</button>
    {message && <p role={message.error ? 'alert' : 'status'} className={message.error ? 'error' : 'success'}>{message.text}</p>}
    <div className="auth-links">{mode !== 'login' ? <button type="button" onClick={() => setMode('login')}>Back to sign in</button> : <><button type="button" onClick={() => setMode('signup')}>Create an account</button><button type="button" onClick={() => setMode('forgot')}>Forgot password?</button></>}</div>
  </form>;
}

function App() {
  const [page, setPage] = useState('overview');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [mode, setMode] = useState('login');
  const [invite, setInvite] = useState('');
  const [callbackError, setCallbackError] = useState('');

  async function load(signal) {
    setBusy(true);
    setError('');
    try { setData(await api('bootstrap', { signal })); }
    catch (failure) { if (!signal?.aborted) setError(failure.message); }
    finally { if (!signal?.aborted) setBusy(false); }
  }
  useEffect(() => {
    const controller = new AbortController();
    handleAuthCallback().then((result) => {
      if (result?.type === 'invite') { setInvite(result.token); setMode('invite'); setPage('account'); }
      if (result?.type === 'recovery') { setMode('recovery'); setPage('account'); }
    }).catch(() => { setCallbackError('This account link is invalid or expired.'); setPage('account'); })
      .finally(() => { if (!controller.signal.aborted) load(controller.signal); });
    return () => controller.abort();
  }, []);

  async function mutate(path, method, body) {
    await api(path, { method, body });
    await load();
  }
  async function accountChanged() {
    setData(null);
    setMode('login');
    setPage('overview');
    await load();
  }
  function openAuth() {
    setMode('login');
    setPage('account');
  }

  const title = menu.find(([id]) => id === page)?.[1] ?? 'Account';
  return <div className="app-shell"><a className="skip" href="#content">Skip to content</a><aside className="sidebar"><div className="brand"><div className="brand-mark"><Droplets size={24} aria-hidden="true" /></div><div><strong>AquaGrid</strong><span>WARD WATER NETWORK</span></div></div><nav aria-label="Main navigation">{menu.filter(([id]) => id !== 'operations' || data?.user?.admin).map(([id, label, Icon]) => <button key={id} aria-current={page === id ? 'page' : undefined} onClick={() => setPage(id)}><Icon size={17} aria-hidden="true" />{label}</button>)}</nav><p className="sidebar-note">Every drop connected.<br />Every ward protected.</p></aside>
    <main id="content"><header className="topbar"><span className="demo"><span /> SIMULATED MUNICIPAL DATA</span><button onClick={openAuth} aria-current={page === 'account' ? 'page' : undefined}><LogIn size={16} aria-hidden="true" /> {data?.user ? 'Account' : 'Sign in'}</button></header><div className="content"><div className="page-heading"><div><p className="eyebrow">AQUAGRID / NETWORK CONSOLE</p><h1>{title}</h1><p className="muted">{page === 'overview' ? 'Track water availability and supply schedules across ten wards.' : 'AquaGrid smart water management demonstration.'}</p></div>{data && page !== 'account' && page !== 'calculator' && <button className="refresh" disabled={busy} onClick={() => load()}><RefreshCw size={16} aria-hidden="true" /> Refresh</button>}</div>
      {error && <div className="error-panel" role="alert"><p>{error}</p><button onClick={() => load()}>Retry</button></div>}
      {busy && !data && !['account', 'calculator'].includes(page) && <section className="panel" role="status">Loading the ward network…</section>}
      {page === 'calculator' && <CalculatorPanel />}
      {page === 'account' && <>{callbackError && <p className="error" role="alert">{callbackError}</p>}<Account key={mode} user={data?.user} mode={mode} setMode={setMode} invite={invite} onChange={accountChanged} /></>}
      {data && page === 'overview' && <Overview data={data} showAlerts={() => setPage('alerts')} />}
      {data && page === 'tankers' && <Reports key="tankers" data={data} mutate={mutate} openAuth={openAuth} />}
      {data && page === 'leaks' && <Reports key="leaks" data={data} mutate={mutate} openAuth={openAuth} leak />}
      {data && page === 'alerts' && <Alerts notifications={data.notifications} />}
      {data?.user?.admin && page === 'operations' && <Operations data={data} mutate={mutate} />}
    </div><footer>AquaGrid · Hackathon demonstration. Not an emergency or municipal reporting service.</footer></main>
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);
