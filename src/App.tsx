import { FormEvent, ReactNode, useEffect, useMemo, useRef, useState } from "react";

type Role = "Fleet Manager" | "Driver" | "Maintenance Officer";
type VehicleStatus = "Active" | "In service" | "Maintenance" | "Out of service";
type Vehicle = {
  id: number;
  unit: string;
  make: string;
  model: string;
  year: number;
  plate: string;
  type: string;
  status: VehicleStatus;
  driver: string;
  driverId?: number;
  mileage: number;
  nextService: string;
};

type RecordStatus = "Open" | "Scheduled" | "Completed" | "Pending approval" | "Approved" | "Rejected" | "In progress";
type OperationalRecord = {
  id: number;
  workspace: string;
  title: string;
  detail: string;
  category: string;
  owner: string;
  date: string;
  status: RecordStatus;
  vehicleId?: number;
  driverId?: number;
  amount?: number;
  price?: number;
  cost?: number;
  mileage?: number;
  origin?: string;
  destination?: string;
  departure?: string;
  endMileage?: number;
  notes?: string;
  completedDate?: string;
  routeReviewed?: boolean;
  loadConfirmed?: boolean;
};

const dateAt = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const formatDate = (date: string) => new Date(`${date}T12:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const fuelTotal = (amount: number, price: number) => Math.round((amount * price + Number.EPSILON) * 100) / 100;
const FUEL = "Fleet Manager:Fuel & costs", TRIPS = "Fleet Manager:Trips", DRIVERS = "Fleet Manager:Drivers";
const ORDERS = "Maintenance Officer:Work orders", INCIDENTS = "Driver:Incidents", INSPECTIONS = "Driver:Inspections";
const maintenanceSpaces = [ORDERS, "Fleet Manager:Maintenance", "Maintenance Officer:Service schedule", "Maintenance Officer:Vehicle health"];
const statuses: VehicleStatus[] = ["Active", "In service", "Maintenance", "Out of service"];
const technicians = ["Ethan Cole", "Luis Ramirez", "Maya Chen"];
const dueForService = (v: Vehicle) => v.status === "Maintenance" || v.status === "Out of service" || v.nextService <= dateAt(14);

const roleAccounts: Record<Role, { email: string; password: string; name: string; subtitle: string }> = {
  "Fleet Manager": {
    email: "manager@northstarfleet.com",
    password: "Fleet@2025",
    name: "Olivia Bennett",
    subtitle: "Operations & fleet control",
  },
  Driver: {
    email: "driver@northstarfleet.com",
    password: "Driver@2025",
    name: "Marcus Reed",
    subtitle: "Unit TRK-204",
  },
  "Maintenance Officer": {
    email: "service@northstarfleet.com",
    password: "Service@2025",
    name: "Ethan Cole",
    subtitle: "Maintenance operations",
  },
};

const initialVehicles: Vehicle[] = [
  { id: 1, unit: "TRK-204", make: "Freightliner", model: "Cascadia", year: 2023, plate: "TX-84K-29", type: "Heavy-duty truck", status: "Active", driver: "Marcus Reed", mileage: 84291, nextService: "2025-03-18" },
  { id: 2, unit: "TRK-187", make: "Volvo", model: "VNL 860", year: 2022, plate: "IL-73P-16", type: "Heavy-duty truck", status: "Maintenance", driver: "Amelia Hart", mileage: 126840, nextService: "2025-02-28" },
  { id: 3, unit: "DLV-092", make: "Isuzu", model: "NPR-HD", year: 2024, plate: "CA-19N-58", type: "Delivery truck", status: "Active", driver: "Noah Ellis", mileage: 32108, nextService: "2025-04-06" },
  { id: 4, unit: "TRK-219", make: "Kenworth", model: "T680", year: 2023, plate: "TX-40J-71", type: "Commercial truck", status: "In service", driver: "Sophia Grant", mileage: 68942, nextService: "2025-03-09" },
  { id: 5, unit: "DLV-076", make: "Hino", model: "L7", year: 2021, plate: "NY-55D-02", type: "Delivery truck", status: "Out of service", driver: "Unassigned", mileage: 154377, nextService: "2025-02-25" },
  { id: 6, unit: "TRK-231", make: "Peterbilt", model: "579", year: 2024, plate: "AZ-62F-93", type: "Heavy-duty truck", status: "Active", driver: "James Walker", mileage: 22184, nextService: "2025-05-12" },
];

const initialRecords: OperationalRecord[] = [
  { id: 101, workspace: "Fleet Manager:Drivers", title: "Marcus Reed", detail: "CDL verified · Assigned to TRK-204", category: "Regional driver", owner: "Olivia Bennett", date: "2025-03-31", status: "Open" },
  { id: 102, workspace: "Fleet Manager:Drivers", title: "Amelia Hart", detail: "CDL verified · Assigned to TRK-187", category: "Long-haul driver", owner: "Olivia Bennett", date: "2025-05-18", status: "Open" },
  { id: 103, workspace: "Fleet Manager:Maintenance", title: "TRK-187 · Brake inspection", detail: "Brake system inspection overdue", category: "Safety inspection", owner: "Ethan Cole", date: "2025-02-25", status: "Open" },
  { id: 104, workspace: "Fleet Manager:Fuel & costs", title: "TRK-204 · 82.4 gal", detail: "Pilot Travel Center · $312.48", category: "Diesel", owner: "Marcus Reed", date: "2025-02-24", status: "Completed" },
  { id: 202, workspace: INSPECTIONS, title: "Pre-trip inspection", detail: "All safety systems passed", category: "Pre-trip", owner: "Marcus Reed", vehicleId: 1, driverId: 101, date: dateAt(-1), status: "Completed" },
  ...initialVehicles.slice(2).filter(v => v.driver !== "Unassigned").map(v => ({ id: 110 + v.id, workspace: DRIVERS, title: v.driver, detail: "CDL verified", category: "Commercial driver", owner: "Olivia Bennett", date: dateAt(90), status: "Open" as const })),
  { id: 401, workspace: TRIPS, title: "Dallas to Austin", detail: "Regional freight delivery", category: "Trip", owner: "Marcus Reed", vehicleId: 1, driverId: 101, date: dateAt(), origin: "Dallas Distribution Center", destination: "Austin Freight Terminal", departure: "08:15", status: "Approved" },
  { id: 402, workspace: TRIPS, title: "Austin to Dallas", detail: "Return freight", category: "Trip", owner: "Marcus Reed", vehicleId: 1, driverId: 101, date: dateAt(1), origin: "Austin Freight Terminal", destination: "Dallas Distribution Center", departure: "11:45", status: "Pending approval" },
  { id: 301, workspace: "Maintenance Officer:Work orders", title: "WO-1048 · TRK-187", detail: "Brake system inspection", category: "Critical", owner: "Ethan Cole", date: "2025-02-25", status: "Open" },
  { id: 302, workspace: "Maintenance Officer:Work orders", title: "WO-1051 · TRK-219", detail: "B-service & oil change", category: "Preventive maintenance", owner: "Luis Ramirez", date: "2025-03-02", status: "Scheduled" },
  { id: 303, workspace: "Maintenance Officer:Service schedule", title: "TRK-219 · B-service", detail: "Bay 3 reserved", category: "Preventive maintenance", owner: "Luis Ramirez", date: "2025-03-02", status: "Scheduled" },
  { id: 304, workspace: "Maintenance Officer:Vehicle health", title: "TRK-187 · Brake system", detail: "Critical wear threshold detected", category: "Critical", owner: "Ethan Cole", date: "2025-02-25", status: "Open" },
  { id: 305, workspace: "Maintenance Officer:Parts inventory", title: "Air brake chamber · Type 30", detail: "4 units on hand · Reorder at 5", category: "Braking", owner: "Ethan Cole", date: "2025-03-01", status: "Open" },
];

const navByRole: Record<Role, { label: string; icon: string }[]> = {
  "Fleet Manager": [
    { label: "Overview", icon: "grid" },
    { label: "Vehicles", icon: "truck" },
    { label: "Drivers", icon: "users" },
    { label: "Trips", icon: "calendar" },
    { label: "Maintenance", icon: "wrench" },
    { label: "Fuel & costs", icon: "fuel" },
    { label: "Reports", icon: "chart" },
  ],
  Driver: [
    { label: "My day", icon: "grid" },
    { label: "My vehicle", icon: "truck" },
    { label: "My trips", icon: "calendar" },
    { label: "Trip history", icon: "clipboard" },
    { label: "Inspections", icon: "clipboard" },
    { label: "Fuel log", icon: "fuel" },
    { label: "Incidents", icon: "pulse" },
  ],
  "Maintenance Officer": [
    { label: "Workshop", icon: "grid" },
    { label: "Work orders", icon: "clipboard" },
    { label: "Service schedule", icon: "calendar" },
    { label: "Vehicle health", icon: "pulse" },
    { label: "Parts inventory", icon: "box" },
  ],
};

const paths: Record<string, ReactNode> = {
  grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
  truck: <><path d="M10 17h4V5H2v12h3"/><path d="M14 9h4l4 4v4h-3"/><circle cx="7.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="17.5" r="2.5"/></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
  wrench: <path d="M14.7 6.3a4 4 0 0 0-5-5l2.1 2.1-2.4 2.4-2.1-2.1a4 4 0 0 0 5 5l-7.8 7.8a2.1 2.1 0 0 0 3 3l7.8-7.8a4 4 0 0 0 5-5l-2.1 2.1-2.4-2.4 2.1-2.1Z"/>,
  fuel: <><path d="M3 22V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v17"/><path d="M2 22h14M6 7h5v5H6zM14 8h2l3 3v7a2 2 0 0 0 4 0V9l-2-2"/></>,
  chart: <><path d="M3 3v18h18"/><path d="m7 16 4-5 4 3 5-8"/></>,
  clipboard: <><rect x="4" y="4" width="16" height="18" rx="2"/><path d="M9 4V2h6v2M8 11h8M8 15h6"/></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/></>,
  pulse: <><path d="M3 12h4l2-6 4 12 2-6h6"/></>,
  box: <><path d="m21 8-9 5-9-5 9-5 9 5Z"/><path d="m3 8 9 5 9-5v9l-9 5-9-5V8ZM12 13v9"/></>,
  search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  edit: <><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></>,
  trash: <><path d="M3 6h18M8 6V4h8v2M19 6l-1 15H6L5 6M10 11v6M14 11v6"/></>,
  chevron: <path d="m9 18 6-6-6-6"/>,
  menu: <path d="M4 6h16M4 12h16M4 18h16"/>,
  close: <path d="M18 6 6 18M6 6l12 12"/>,
  check: <path d="m5 12 4 4L19 6"/>,
  logout: <><path d="M10 17l5-5-5-5M15 12H3M21 19V5a2 2 0 0 0-2-2h-6"/></>,
};

function Icon({ name, size = 18, className = "" }: { name: string; size?: number; className?: string }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function useStoredVehicles() {
  const [vehicles, setVehicles] = useState<Vehicle[]>(() => {
    try {
      const saved = window.localStorage.getItem("vumm-vehicles");
      const parsed = saved ? JSON.parse(saved) : null;
      if (Array.isArray(parsed)) return parsed;
    } catch { /* Use demo vehicles. */ }
    return initialVehicles.map((v, i) => ({ ...v, nextService: dateAt([21, -2, 40, 8, -5, 72][i]) }));
  });
  const [storageState, setStorageState] = useState<"saving" | "saved" | "unavailable">("saving");
  useEffect(() => {
    setStorageState("saving");
    try {
      window.localStorage.setItem("vumm-vehicles", JSON.stringify(vehicles));
      setStorageState("saved");
    } catch {
      setStorageState("unavailable");
    }
  }, [vehicles]);
  return [vehicles, setVehicles, storageState] as const;
}

function useStoredRecords(vehicles: Vehicle[]) {
  const [records, setRecords] = useState<OperationalRecord[]>(() => {
    let entries = initialRecords;
    let isDemo = true;
    try {
      const saved = window.localStorage.getItem("vumm-operational-records");
      const parsed = saved ? JSON.parse(saved) : null;
      if (Array.isArray(parsed)) { entries = parsed; isDemo = false; }
    } catch { /* Use demo records. */ }
    const knownDrivers = entries.filter(r => r.workspace === DRIVERS);
    const hadServiceModule = entries.some(r => r.workspace === "Driver:Service requests" || r.workspace === "Driver:My vehicle" || r.workspace === "Fleet Manager:Reports" || r.workspace === "Driver:Fuel log");
    const missingDrivers = hadServiceModule ? [...new Set(vehicles.map(v => v.driver))].filter(name => name !== "Unassigned" && !knownDrivers.some(d => d.title === name)).map((name, i): OperationalRecord => ({
      id: -(i + 1), workspace: DRIVERS, title: name, detail: "Imported from fleet assignment", category: "Commercial driver", owner: "Olivia Bennett", date: dateAt(), status: "Open",
    })) : [];
    return [...entries, ...missingDrivers].flatMap(r => {
      if (["Driver:Service requests", "Driver:My vehicle", "Fleet Manager:Reports"].includes(r.workspace) || (r.id === 203 && r.workspace === "Driver:Fuel log" && entries.some(item => item.id === 104 && item.workspace === FUEL))) return [];
      const vehicleId = r.vehicleId ?? vehicles.find(v => r.title.includes(v.unit))?.id;
      const driverId = r.driverId ?? [...knownDrivers, ...missingDrivers].find(d => d.title === r.owner)?.id;
      const sampleDate = ({ 103: -2, 104: -1, 301: -2, 302: 4, 303: 4, 304: -2 } as Record<number, number>)[r.id];
      const date = isDemo && sampleDate !== undefined ? dateAt(sampleDate) : r.date;
      if (r.workspace === FUEL || r.workspace === "Driver:Fuel log") {
        const amount = r.amount ?? Number(r.title.match(/([\d.]+)\s*gal\b/i)?.[1] || 0);
        const cost = r.cost ?? Number(r.detail.match(/\$\s*([\d,.]+)/)?.[1].replaceAll(",", "") || 0);
        return [{ ...r, workspace: FUEL, vehicleId, driverId, date, amount: amount || undefined, cost: r.cost ?? (cost || undefined), price: r.price ?? (amount && cost ? Number((cost / amount).toFixed(4)) : undefined) }];
      }
      return [{ ...r, vehicleId, driverId, date }];
    });
  });
  const [saved, setSaved] = useState(true);
  useEffect(() => {
    try { window.localStorage.setItem("vumm-operational-records", JSON.stringify(records)); setSaved(true); } catch { setSaved(false); }
  }, [records]);
  return [records, setRecords, saved] as const;
}

function Dialog({ children, label, onClose, drawer = false }: { children: ReactNode; label: string; onClose: () => void; drawer?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = ref.current;
    const previous = document.activeElement;
    element?.showModal();
    return () => { element?.close(); if (previous instanceof HTMLElement && previous.isConnected) previous.focus(); };
  }, []);
  return <dialog ref={ref} aria-label={label} className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-transparent backdrop:bg-transparent" onCancel={e => { e.preventDefault(); onClose(); }}>
    <div className={`overlay ${drawer ? "" : "modal-overlay"}`} onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      {children}
    </div>
  </dialog>;
}

function Logo({ light = false }: { light?: boolean }) {
  return (
    <div className="brand-lockup">
      <div className="brand-mark"><span/><span/><span/></div>
      <div className={light ? "text-white" : "text-slate-950"}>
        <div className="brand-name">VEHICLE UTILIZATION</div>
        <div className="brand-sub">AND MAINTENANCE MANAGEMENT</div>
      </div>
    </div>
  );
}

function Login({ onLogin }: { onLogin: (role: Role, remember: boolean) => void }) {
  const [role, setRole] = useState<Role>("Fleet Manager");
  const [email, setEmail] = useState(roleAccounts[role].email);
  const [password, setPassword] = useState(roleAccounts[role].password);
  const [showPassword, setShowPassword] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");
  const chooseRole = (next: Role) => {
    setRole(next);
    setEmail(roleAccounts[next].email);
    setPassword(roleAccounts[next].password);
    setError("");
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (email.trim().toLowerCase() !== roleAccounts[role].email || password !== roleAccounts[role].password) return setError("Use the demo credentials for this workspace.");
    onLogin(role, remember);
  };
  return (
    <main className="login-shell">
      <section className="login-story">
        <div className="story-overlay"/>
        <div className="story-content">
          <Logo light />
          <div className="story-copy">
            <span className="eyebrow light">Fleet intelligence, refined</span>
            <h1>Every vehicle.<br/>Every mile.<br/><em>Fully in command.</em></h1>
            <p>One operational view for safer vehicles, smarter utilization, and maintenance that stays ahead.</p>
          </div>
          <div className="story-stats">
            <div><strong>98.4%</strong><span>Fleet availability</span></div>
            <div><strong>−18%</strong><span>Service downtime</span></div>
            <div><strong>24/7</strong><span>Operational visibility</span></div>
          </div>
        </div>
      </section>
      <section className="login-panel">
        <div className="login-card">
          <div className="mobile-logo"><Logo /></div>
          <span className="eyebrow">Demo workspace</span>
          <h2>Welcome back</h2>
          <p className="muted">Select a demo workspace to continue.</p>
          <div className="role-tabs" role="group" aria-label="Demo role">
            {(Object.keys(roleAccounts) as Role[]).map((item) => (
              <button key={item} aria-pressed={role === item} className={role === item ? "active" : ""} onClick={() => chooseRole(item)}>
                {item === "Maintenance Officer" ? "Maintenance" : item}
              </button>
            ))}
          </div>
          <div className="role-note">
            <div className="avatar small">{roleAccounts[role].name.split(" ").map(n => n[0]).join("")}</div>
            <div><strong>{roleAccounts[role].name}</strong><span>{roleAccounts[role].subtitle}</span></div>
          </div>
          <form onSubmit={submit} className="login-form">
            <label>Work email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
            <label>Password<div className="password-wrap"><input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required/><button type="button" onClick={() => setShowPassword(!showPassword)}>{showPassword ? "Hide" : "Show"}</button></div></label>
            <div className="form-meta"><label className="check-row"><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)}/> Keep me signed in</label><button type="button" onClick={() => setHelpOpen(true)}>Need help?</button></div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="primary-btn login-btn" type="submit">Enter workspace <Icon name="chevron" size={17}/></button>
          </form>
          <p className="security-note">Demo access · Records are saved in this browser</p>
        </div>
      </section>
      {helpOpen && <Dialog label="Demo access help" onClose={() => setHelpOpen(false)}><div className="modal"><div className="modal-icon help-icon">?</div><h2>Demo access help</h2><p>Select any role to load its access details automatically, then choose Enter workspace.</p><div><button className="primary-btn" onClick={() => setHelpOpen(false)}>Got it</button></div></div></Dialog>}
    </main>
  );
}

function Status({ value }: { value: VehicleStatus | RecordStatus | "Critical" }) {
  return <span className={`status status-${value.toLowerCase().replaceAll(" ", "-")}`}><i/>{value}</span>;
}

function Metric({ label, value, detail, trend, icon }: { label: string; value: string; detail: string; trend?: string; icon: string }) {
  return <div className="metric-card"><div className="metric-head"><span>{label}</span><div className="metric-icon"><Icon name={icon}/></div></div><strong>{value}</strong><div className="metric-foot">{trend && <b>{trend}</b>} {detail}</div></div>;
}

function UtilizationChart({ values }: { values: { date: string; percent: number }[] }) {
  const points = values.map((v, i) => [i * 700 / (values.length - 1), 210 - 2 * v.percent]);
  const line = points.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ");
  return (
    <div className="chart-wrap">
      <div className="y-axis"><span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0</span></div>
      <svg viewBox="0 0 700 220" preserveAspectRatio="none" role="img" aria-label={`Fleet utilization ranged from ${Math.round(Math.min(...values.map(v => v.percent)))} to ${Math.round(Math.max(...values.map(v => v.percent)))} percent over ${values.length} days`}>
        <defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#174b44" stopOpacity=".22"/><stop offset="1" stopColor="#174b44" stopOpacity="0"/></linearGradient></defs>
        <g className="gridlines"><path d="M0 10H700M0 60H700M0 110H700M0 160H700M0 210H700"/></g>
        <path className="area" d={`${line} V210H0Z`}/>
        <path className="line" d={line}/>
        {points.map(([cx, cy], i) => <circle key={cx} cx={cx} cy={cy} r="4"><title>{formatDate(values[i].date)}: {values[i].percent.toFixed(1)}%</title></circle>)}
      </svg>
      <div className="x-axis">{values.filter((_, i) => i === 0 || i === values.length - 1 || (values.length === 7 ? i % 2 === 0 : i === 14)).map(v => <span key={v.date}>{new Date(`${v.date}T12:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>)}</div>
    </div>
  );
}

function ManagerOverview({ vehicles, records, goVehicles, createVehicle, openSection }: { vehicles: Vehicle[]; records: OperationalRecord[]; goVehicles: () => void; createVehicle: () => void; openSection: (section: string) => void }) {
  const [period, setPeriod] = useState(7);
  const due = vehicles.filter(dueForService);
  const pending = records.filter(r => r.workspace === TRIPS && r.status === "Pending approval").length;
  const underway = records.filter(r => r.workspace === TRIPS && r.status === "In progress").length;
  const fuel = records.filter(r => r.workspace === FUEL && r.date.startsWith(dateAt().slice(0, 7)) && r.date <= dateAt());
  const values = Array.from({ length: period }, (_, i) => {
    const date = dateAt(i - period + 1);
    const used = new Set(records.filter(r => r.workspace === TRIPS && r.date <= date && (r.status === "Completed" ? (r.completedDate ?? r.date) >= date : r.status === "In progress") && vehicles.some(v => v.id === r.vehicleId)).map(r => r.vehicleId)).size;
    return { date, percent: vehicles.length ? used / vehicles.length * 100 : 0 };
  });
  const utilization = values.reduce((sum, v) => sum + v.percent, 0) / period;
  return <>
    <div className="page-intro"><div><span className="eyebrow">{formatDate(dateAt())}</span><h1>Good morning, Olivia.</h1><p>{pending} trips awaiting approval · {underway} in progress</p></div><button className="primary-btn" onClick={createVehicle}><Icon name="plus"/> Add vehicle</button></div>
    <div className="metrics-grid">
      <Metric label="Fleet utilization" value={`${utilization.toFixed(1)}%`} detail={`daily average over ${period} days`} icon="chart"/>
      <Metric label="Vehicles active" value={`${vehicles.filter(v => v.status === "Active").length} / ${vehicles.length}`} detail="ready or in transit" icon="truck"/>
      <Metric label="Maintenance due" value={String(due.length)} detail="due within 14 days or unavailable" icon="wrench"/>
      <Metric label="Monthly fuel cost" value={dollars.format(fuel.reduce((sum, r) => sum + (r.cost ?? 0), 0))} detail={`${fuel.reduce((sum, r) => sum + (r.amount ?? 0), 0).toLocaleString()} gal purchased`} icon="fuel"/>
    </div>
    <div className="dashboard-grid">
      <section className="panel chart-panel"><div className="panel-head"><div><h3>Fleet utilization</h3><p>Percentage of registered trucks on trips each day</p></div><select aria-label="Utilization period" value={period} onChange={e => setPeriod(Number(e.target.value))}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option></select></div><UtilizationChart values={values}/><div className="chart-summary"><span><i className="green-dot"/>Utilized <b>{utilization.toFixed(1)}%</b></span><span><i className="pale-dot"/>Not on trips <b>{vehicles.length ? (100 - utilization).toFixed(1) : "0.0"}%</b></span></div></section>
      <section className="panel attention"><div className="panel-head"><div><h3>Needs attention</h3><p>Priority operational items</p></div><button onClick={() => openSection("Maintenance")}>View all</button></div>
        <DataTable label="Maintenance attention" headers={["Vehicle", "Status", "Next service"]} rows={due.slice(0, 3).map(v => ({ id: v.id, cells: [v.unit, <Status value={v.status}/>, formatDate(v.nextService)] }))}/>
      </section>
    </div>
    <section className="panel table-panel"><div className="panel-head"><div><h3>Fleet status</h3><p>Live overview of active commercial units</p></div><button onClick={goVehicles}>View fleet <Icon name="chevron" size={15}/></button></div><VehicleTable vehicles={vehicles.slice(0, 4)} compact/></section>
  </>;
}

function VehicleTable({ vehicles, onEdit, onDelete, compact = false }: { vehicles: Vehicle[]; onEdit?: (v: Vehicle) => void; onDelete?: (v: Vehicle) => void; compact?: boolean }) {
  return <DataTable label="Vehicles" headers={["Vehicle", "Type", "Driver", "Status", "Mileage", "Next service", ...(!compact ? ["Actions"] : [])]} rows={vehicles.map(v => {
    const cells: ReactNode[] = [<div className="vehicle-cell"><div className="truck-thumb"><Icon name="truck"/></div><div><strong>{v.unit}</strong><span>{v.year} {v.make} {v.model} · {v.plate}</span></div></div>, v.type, v.driver, <Status value={v.status}/>, `${v.mileage.toLocaleString()} mi`, formatDate(v.nextService)];
    if (!compact) cells.push(<div className="row-actions"><button aria-label={`Edit vehicle ${v.unit}`} onClick={() => onEdit?.(v)}><Icon name="edit" size={16}/></button><button aria-label={`Delete vehicle ${v.unit}`} onClick={() => onDelete?.(v)}><Icon name="trash" size={16}/></button></div>);
    return { id: v.id, cells };
  })}/>;
}

const blankVehicle: Omit<Vehicle, "id"> = { unit: "", make: "", model: "", year: new Date().getFullYear(), plate: "", type: "Heavy-duty truck", status: "Active", driver: "Unassigned", mileage: 0, nextService: dateAt(30) };

function VehicleDrawer({ vehicle, drivers, onClose, onSave }: { vehicle: Vehicle | null | undefined; drivers: OperationalRecord[]; onClose: () => void; onSave: (v: Vehicle) => string | null }) {
  const [form, setForm] = useState<Omit<Vehicle, "id">>(vehicle ? vehicle : blankVehicle);
  const [error, setError] = useState("");
  const set = (key: keyof Omit<Vehicle, "id">, value: string | number) => setForm(prev => ({ ...prev, [key]: value }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const message = onSave({ ...form, unit: form.unit.trim(), plate: form.plate.trim(), make: form.make.trim(), model: form.model.trim(), id: vehicle?.id ?? Date.now() });
    if (message) setError(message);
  };
  return <Dialog drawer label={vehicle ? `Edit ${vehicle.unit}` : "Add vehicle"} onClose={onClose}><aside className="drawer">
    <div className="drawer-head"><div><span className="eyebrow">{vehicle ? "Update fleet record" : "New fleet record"}</span><h2>{vehicle ? `Edit ${vehicle.unit}` : "Add vehicle"}</h2><p>Keep your fleet inventory accurate and current.</p></div><button className="icon-btn" aria-label="Close drawer" onClick={onClose}><Icon name="close"/></button></div>
    <form className="drawer-form" onSubmit={submit}>
      <div className="form-section"><h3>Vehicle identity</h3><div className="form-grid"><label>Unit number<input required placeholder="e.g. TRK-245" value={form.unit} onChange={e => set("unit", e.target.value.toUpperCase())}/></label><label>License plate<input required placeholder="TX-00A-00" value={form.plate} onChange={e => set("plate", e.target.value.toUpperCase())}/></label><label>Manufacturer<input required placeholder="Freightliner" value={form.make} onChange={e => set("make", e.target.value)}/></label><label>Model<input required placeholder="Cascadia" value={form.model} onChange={e => set("model", e.target.value)}/></label><label>Model year<input required type="number" min="1900" max={new Date().getFullYear() + 1} value={form.year} onChange={e => set("year", Number(e.target.value))}/></label><label>Vehicle class<select value={form.type} onChange={e => set("type", e.target.value)}><option>Heavy-duty truck</option><option>Commercial truck</option><option>Delivery truck</option></select></label></div></div>
      <div className="form-section"><h3>Operations</h3><div className="form-grid"><label>Current status<select value={form.status} onChange={e => set("status", e.target.value)}>{statuses.map(s => <option key={s}>{s}</option>)}</select></label><label>Assigned driver<select value={form.driverId ?? drivers.find(d => d.title === form.driver)?.id ?? ""} onChange={e => {
        const driver = drivers.find(d => d.id === Number(e.target.value));
        setForm(prev => ({ ...prev, driverId: driver?.id, driver: driver?.title ?? "Unassigned" }));
      }}><option value="">Unassigned</option>{drivers.map(d => <option key={d.id} value={d.id}>{d.title}</option>)}</select></label><label>Current mileage<input required type="number" min="0" value={form.mileage} onChange={e => set("mileage", Number(e.target.value))}/></label><label>Next service date<input required type="date" value={form.nextService} onChange={e => set("nextService", e.target.value)}/></label></div></div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="drawer-actions"><button type="button" className="secondary-btn" onClick={onClose}>Cancel</button><button type="submit" className="primary-btn"><Icon name="check"/> {vehicle ? "Save changes" : "Add to fleet"}</button></div>
    </form>
  </aside></Dialog>;
}

function VehiclesPage({ vehicles, drivers, setVehicles, startCreate, hasActiveTrip }: { vehicles: Vehicle[]; drivers: OperationalRecord[]; setVehicles: (v: Vehicle[]) => void; startCreate?: boolean; hasActiveTrip: (id: number) => boolean }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All statuses");
  const [drawer, setDrawer] = useState<Vehicle | null | undefined>(startCreate ? null : undefined);
  const [deleting, setDeleting] = useState<Vehicle | null>(null);
  const [toast, setToast] = useState("");
  const [more, setMore] = useState(false);
  const [classFilter, setClassFilter] = useState("");
  const filtered = useMemo(() => vehicles.filter(v => {
    const haystack = `${v.unit} ${v.make} ${v.model} ${v.driver} ${v.plate}`.toLowerCase();
    return haystack.includes(search.trim().toLowerCase()) && (status === "All statuses" || v.status === status) && (!classFilter || v.type === classFilter);
  }), [vehicles, search, status, classFilter]);
  const save = (vehicle: Vehicle) => {
    if (!vehicle.unit || !vehicle.plate || !vehicle.make || !vehicle.model) return "Enter the vehicle identity fields.";
    if (vehicles.some(v => v.id !== vehicle.id && v.unit.toLowerCase() === vehicle.unit.toLowerCase())) return `Unit ${vehicle.unit} already exists.`;
    if (vehicles.some(v => v.id !== vehicle.id && v.plate.toLowerCase() === vehicle.plate.toLowerCase())) return `License plate ${vehicle.plate} is already assigned.`;
    if (!Number.isFinite(vehicle.mileage) || vehicle.mileage < 0) return "Enter a valid non-negative mileage.";
    if (hasActiveTrip(vehicle.id) && vehicle.driver !== vehicles.find(v => v.id === vehicle.id)?.driver) return "Finish or remove the active trip before changing the truck's driver.";
    const exists = vehicles.some(v => v.id === vehicle.id);
    setVehicles(exists ? vehicles.map(v => v.id === vehicle.id ? vehicle : v) : [vehicle, ...vehicles]);
    setDrawer(undefined);
    setToast(exists ? "Vehicle record updated" : "Vehicle added to fleet");
    window.setTimeout(() => setToast(""), 2800);
    return null;
  };
  const remove = () => {
    if (!deleting) return;
    if (hasActiveTrip(deleting.id)) setToast("This truck has an active trip and cannot be removed.");
    else { setVehicles(vehicles.filter(v => v.id !== deleting.id)); setToast("Vehicle removed from fleet"); }
    setDeleting(null);
    window.setTimeout(() => setToast(""), 2800);
  };
  return <>
    <div className="page-intro"><div><span className="eyebrow">Fleet inventory</span><h1>Vehicles</h1><p>Manage assignments, service readiness, and utilization across {vehicles.length} fleet units.</p></div><button className="primary-btn" onClick={() => setDrawer(null)}><Icon name="plus"/> Add vehicle</button></div>
    <div className="fleet-summary"><div><span>Active fleet</span><strong>{vehicles.filter(v => v.status === "Active").length}</strong></div><div><span>In service</span><strong>{vehicles.filter(v => v.status === "In service").length}</strong></div><div><span>Maintenance</span><strong>{vehicles.filter(v => v.status === "Maintenance").length}</strong></div><div><span>Average mileage</span><strong>{vehicles.length ? Math.round(vehicles.reduce((a,v) => a + v.mileage, 0) / vehicles.length).toLocaleString() : "0"} mi</strong></div></div>
    <section className="panel table-panel fleet-table">
      <div className="toolbar flex-wrap"><div className="search-box"><Icon name="search"/><input type="search" aria-label="Search vehicles" placeholder="Search unit, model, driver, or plate..." value={search} onChange={e => setSearch(e.target.value)}/></div><select aria-label="Vehicle status" value={status} onChange={e => setStatus(e.target.value)}><option>All statuses</option>{statuses.map(s => <option key={s}>{s}</option>)}</select><button className="secondary-btn" aria-expanded={more} onClick={() => { setMore(!more); if (more) setClassFilter(""); }}>More filters</button>{more && <select aria-label="Filter by vehicle class" value={classFilter} onChange={e => setClassFilter(e.target.value)}><option value="">All vehicle classes</option>{[...new Set(vehicles.map(v => v.type))].map(type => <option key={type}>{type}</option>)}</select>}</div>
      <div className="result-count">{filtered.length} vehicle{filtered.length === 1 ? "" : "s"} <span>· Updated moments ago</span></div>
      <VehicleTable vehicles={filtered} onEdit={setDrawer} onDelete={setDeleting}/>
    </section>
    {drawer !== undefined && <VehicleDrawer vehicle={drawer} drivers={drivers} onClose={() => setDrawer(undefined)} onSave={save}/>}
    {deleting && <Dialog label={`Remove ${deleting.unit}?`} onClose={() => setDeleting(null)}><div className="modal"><div className="modal-icon"><Icon name="trash"/></div><h2>Remove {deleting.unit}?</h2><p>This vehicle will be removed from your active fleet inventory. This action cannot be undone.</p><div><button className="secondary-btn" onClick={() => setDeleting(null)}>Cancel</button><button className="danger-btn" onClick={remove}>Remove vehicle</button></div></div></Dialog>}
    {toast && <div className="toast" role="status"><span><Icon name="check" size={15}/></span>{toast}</div>}
  </>;
}

function DriverDashboard({ vehicles, records, driver, name, saveRecord, openTrips }: {
  vehicles: Vehicle[]; records: OperationalRecord[]; driver?: OperationalRecord; name: string;
  saveRecord: (r: OperationalRecord) => string | void; openTrips: () => void;
}) {
  const [inspection, setInspection] = useState(false);
  const [toast, setToast] = useState("");
  const [routeOpen, setRouteOpen] = useState(false);
  const [checks, setChecks] = useState<Record<string, string>>({});
  const [odometer, setOdometer] = useState("");
  const [vehicleId, setVehicleId] = useState<number>();
  const [notes, setNotes] = useState("");
  const trip = records.filter(r => r.workspace === TRIPS && ["In progress", "Approved"].includes(r.status)).sort((a, b) => Number(b.status === "In progress") - Number(a.status === "In progress") || a.date.localeCompare(b.date))[0];
  const truck = vehicles.find(v => v.id === trip?.vehicleId) ?? vehicles[0];
  const inspecting = vehicles.find(v => v.id === vehicleId);
  const passed = records.some(r => r.workspace === INSPECTIONS && r.vehicleId === truck?.id && r.date === dateAt() && r.status === "Completed");
  const checklist = Number(trip?.routeReviewed ?? false) + Number(trip?.loadConfirmed ?? false) + Number(passed);
  const inspectionItems = ["Tires, wheels & rims", "Brakes & air system", "Lights & reflectors", "Fluid levels", "Mirrors & windshield"];
  const complete = (e: FormEvent) => {
    e.preventDefault();
    if (!inspecting) return;
    const issues = inspectionItems.filter(item => checks[item] === "Issue found");
    const reading = Number(odometer);
    const text = issues.length ? `Issues: ${issues.join(", ")}` : "All systems passed";
    const error = saveRecord({ id: Date.now(), workspace: INSPECTIONS, title: `Pre-trip inspection · ${inspecting.unit}`, detail: `${text} · Odometer ${reading.toLocaleString()}${notes ? ` · ${notes}` : ""}`, category: "Pre-trip", owner: name, driverId: driver?.id, vehicleId: inspecting.id, mileage: reading, date: dateAt(), status: issues.length ? "Open" : "Completed" });
    if (error) { setToast(error); return; }
    setInspection(false); setChecks({}); setNotes(""); setToast(issues.length ? "Inspection submitted with issues reported" : "Inspection submitted successfully"); window.setTimeout(() => setToast(""), 2800);
  };
  return <>
    <div className="page-intro"><div><span className="eyebrow">{formatDate(dateAt())}</span><h1>Ready for the road, {name.split(" ")[0]}?</h1><p>{truck ? "Complete your pre-trip check before departure." : "No truck is currently assigned to you."}</p></div>{truck && <button className="primary-btn" onClick={() => { setVehicleId(truck.id); setOdometer(String(truck.mileage)); setInspection(true); }}><Icon name="clipboard"/> Start inspection</button>}</div>
    <div className="driver-hero">
      <div className="driver-truck"><div className="truck-illustration"><Icon name="truck" size={86}/></div><div><span className="eyebrow light">Assigned vehicle</span><h2>{truck?.unit ?? "No assignment"}</h2>{truck && <><p>{truck.year} {truck.make} {truck.model} · {truck.plate}</p><Status value={truck.status}/></>}</div></div>
      {truck && <div className="trip-data"><div><span>Current mileage</span><strong>{truck.mileage.toLocaleString()} <small>mi</small></strong></div><div><span>Logged fuel</span><strong>{records.filter(r => r.workspace === FUEL && r.vehicleId === truck.id).reduce((sum, r) => sum + (r.amount ?? 0), 0).toLocaleString()} <small>gal</small></strong></div><div><span>Next service</span><strong>{formatDate(truck.nextService)}</strong></div></div>}
    </div>
    <div className="metrics-grid three"><Metric label="Completed trips" value={String(records.filter(r => r.workspace === TRIPS && r.status === "Completed").length)} detail="in your trip history" icon="chart"/><Metric label="Current assignment" value={trip?.title ?? "None"} detail={trip ? `${formatDate(trip.date)} · ${trip.departure}` : "No approved route"} icon="truck"/><Metric label="Safety check" value={passed ? "Complete" : "Not complete"} detail="for this truck today" icon="pulse"/></div>
    <div className="dashboard-grid">
      <section className="panel route-card"><div className="panel-head"><div><h3>{trip?.date === dateAt() ? "Today’s route" : "Assigned route"}</h3><p>{trip ? formatDate(trip.date) : "No approved trip to display"}</p></div>{trip && <Status value={trip.status}/>}</div>{trip && <div className="route"><div><i/><span>{trip.departure}</span><div><strong>{trip.origin}</strong></div></div><div className="route-line"/><div><i/><span>To</span><div><strong>{trip.destination}</strong></div></div></div>}<div className="route-footer"><button onClick={trip ? () => setRouteOpen(true) : openTrips}>{trip ? "View route" : "View trips"} <Icon name="chevron" size={15}/></button></div></section>
      <section className="panel checklist"><div className="panel-head"><div><h3>Before you depart</h3><p>{checklist} of 3 items ready</p></div><div className="progress-ring">{Math.round(checklist / 3 * 100)}%</div></div><label><input type="checkbox" checked={!!trip?.routeReviewed} disabled={!trip} onChange={e => { if (trip) saveRecord({ ...trip, routeReviewed: e.target.checked }); }}/><span><strong>Review route assignment</strong></span></label><label><input type="checkbox" checked={!!trip?.loadConfirmed} disabled={!trip} onChange={e => { if (trip) saveRecord({ ...trip, loadConfirmed: e.target.checked }); }}/><span><strong>Confirm load documentation</strong></span></label><label><input type="checkbox" checked={passed} disabled/><span><strong>Complete pre-trip inspection</strong></span></label></section>
    </div>
    {inspection && <Dialog label="Safety check" onClose={() => setInspection(false)}><form className="modal inspection-modal" onSubmit={complete}><span className="eyebrow">Pre-trip inspection</span><h2>Safety check</h2><p>Confirm each system is in safe operating condition.</p><label className="inspection-row">Vehicle<select required value={vehicleId ?? ""} onChange={e => { const v = vehicles.find(v => v.id === Number(e.target.value)); setVehicleId(v?.id); setOdometer(String(v?.mileage ?? "")); }}>{vehicles.map(v => <option key={v.id} value={v.id}>{v.unit}</option>)}</select></label>{inspectionItems.map(x => <label className="inspection-row" key={x}><span>{x}</span><select value={checks[x] || "Pass"} onChange={e => setChecks(prev => ({ ...prev, [x]: e.target.value }))}><option>Pass</option><option>Issue found</option></select></label>)}<label className="modal-field">Current odometer<input type="number" min={inspecting?.mileage ?? 0} required value={odometer} onChange={e => setOdometer(e.target.value)}/></label><label className="modal-field">Driver notes<textarea placeholder="Optional notes or issue details" value={notes} onChange={e => setNotes(e.target.value)}/></label><div><button type="button" className="secondary-btn" onClick={() => setInspection(false)}>Cancel</button><button className="primary-btn" type="submit">Submit inspection</button></div></form></Dialog>}
    {routeOpen && trip && <Dialog label="Route details" onClose={() => setRouteOpen(false)}><div className="modal route-modal"><h2>{trip.title}</h2><div className="route-detail"><strong>{trip.origin} → {trip.destination}</strong><span>Departure: {formatDate(trip.date)} · {trip.departure}</span><span>{trip.detail}</span></div><div><button className="secondary-btn" onClick={() => setRouteOpen(false)}>Close route</button><button className="primary-btn" onClick={openTrips}>View trips</button></div></div></Dialog>}
    {toast && <div className="toast"><span><Icon name="check" size={15}/></span>{toast}</div>}
  </>;
}

function MaintenanceDashboard({ records, saveRecord, vehicles, go }: { records: OperationalRecord[]; saveRecord: (record: OperationalRecord) => string | void; vehicles: Vehicle[]; go: (page: string, options?: { date?: string; view?: number }) => void }) {
  const current = records.filter(r => maintenanceSpaces.includes(r.workspace));
  const orders = current.filter(r => r.workspace === ORDERS && r.status !== "Completed").sort((a, b) => Number(b.category === "Critical") - Number(a.category === "Critical") || a.date.localeCompare(b.date));
  const workshop = vehicles.filter(v => v.status === "Maintenance").length;
  const [orderOpen, setOrderOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [orderForm, setOrderForm] = useState({ vehicle: "", service: "Preventive maintenance", description: "", technician: "Unassigned", due: dateAt(), priority: "Open" });
  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(""), 2800); };
  const create = (e: FormEvent) => {
    e.preventDefault();
    const id = Date.now();
    const vehicle = vehicles.find(v => v.id === Number(orderForm.vehicle));
    if (!vehicle || !orderForm.description.trim()) return;
    const error = saveRecord({ id, workspace: ORDERS, title: `WO-${id.toString().slice(-7)} · ${vehicle.unit}`, vehicleId: vehicle.id, detail: orderForm.description.trim(), category: orderForm.service, owner: orderForm.technician, date: orderForm.due, status: orderForm.priority as RecordStatus });
    if (!error) { setOrderOpen(false); setOrderForm(prev => ({ ...prev, description: "" })); }
    notify(error || "Work order created");
  };
  return <>
    <div className="page-intro"><div><span className="eyebrow">Workshop operations</span><h1>Good morning, Ethan.</h1><p>{vehicles.filter(dueForService).length} trucks need service review · {orders.filter(r => r.category === "Critical").length} critical orders</p></div><button className="primary-btn" onClick={() => setOrderOpen(true)}><Icon name="plus"/> New work order</button></div>
    <div className="metrics-grid"><Metric label="Open work orders" value={String(orders.length)} detail="open or scheduled work orders" icon="clipboard"/><Metric label="In the workshop" value={String(workshop)} detail="trucks marked for maintenance" icon="wrench"/><Metric label="Completed work" value={String(current.filter(r => r.status === "Completed").length)} detail="completed service records" icon="check"/><Metric label="Maintenance cost" value={dollars.format(current.reduce((sum, r) => sum + (r.cost ?? 0), 0))} detail="across recorded maintenance" icon="wrench"/></div>
    <div className="maintenance-grid">
      <section className="panel work-orders min-w-0"><div className="panel-head"><div><h3>Priority work orders</h3><p>Sorted by urgency and due date</p></div><button onClick={() => go("Work orders")}>View all</button></div><DataTable label="Priority work orders" headers={["Work order", "Status", "Technician", "Due", "Actions"]} rows={orders.slice(0, 4).map(r => ({ id: r.id, cells: [r.title, <Status value={r.status}/>, r.owner, formatDate(r.date), <button className="secondary-btn" aria-label={`Open ${r.title}`} onClick={() => go("Work orders", { view: r.id })}><Icon name="chevron"/></button>] }))}/></section>
      <section className="panel service-load"><div className="panel-head"><div><h3>Workshop capacity</h3><p>Based on trucks marked for maintenance</p></div><strong>{workshop} / 6 bays</strong></div><div className="bay-visual">{[1,2,3,4,5,6].map(x => <div className={x <= workshop ? "occupied" : ""} key={x}><Icon name="truck"/><span>Bay {x}</span></div>)}</div><div className="capacity-legend"><span><i className="green-dot"/>In service</span><span><i className="pale-dot"/>Available</span></div></section>
    </div>
    <section className="panel schedule"><div className="panel-head"><div><h3>Upcoming service schedule</h3><p>Next seven days</p></div><button onClick={() => go("Service schedule")}><Icon name="calendar"/> Calendar view</button></div><div className="schedule-days">{Array.from({ length: 7 }, (_, i) => {
      const date = dateAt(i);
      return <button className={!i ? "current" : ""} key={date} aria-label={`Service schedule for ${formatDate(date)}`} onClick={() => go("Service schedule", { date })}><span>{i ? new Date(`${date}T12:00`).toLocaleDateString("en-US", { weekday: "short" }) : "Today"}</span><strong>{Number(date.slice(-2))}</strong>{current.some(r => r.date === date && r.status === "Scheduled") && <i/>}</button>;
    })}</div></section>
    {orderOpen && <Dialog label="Create work order" onClose={() => setOrderOpen(false)}><form className="modal order-modal" onSubmit={create}><span className="eyebrow">Workshop intake</span><h2>Create work order</h2><p>Assign a vehicle and describe the required service.</p><label>Vehicle<select required value={orderForm.vehicle} onChange={e => setOrderForm({ ...orderForm, vehicle: e.target.value })}><option value="">Select a registered truck</option>{vehicles.map(v => <option key={v.id} value={v.id}>{v.unit} · {v.make} {v.model}</option>)}</select></label><label>Service type<select required value={orderForm.service} onChange={e => setOrderForm({ ...orderForm, service: e.target.value })}><option>Preventive maintenance</option><option>Safety inspection</option><option>Repair request</option><option>Mechanical repair</option><option>Diagnostic</option></select></label><div className="modal-grid"><label>Technician<select value={orderForm.technician} onChange={e => setOrderForm({ ...orderForm, technician: e.target.value })}>{["Unassigned", ...technicians].map(name => <option key={name}>{name}</option>)}</select></label><label>Due date<input type="date" required value={orderForm.due} onChange={e => setOrderForm({ ...orderForm, due: e.target.value })}/></label></div><label>Status<select value={orderForm.priority} onChange={e => setOrderForm({ ...orderForm, priority: e.target.value })}><option>Open</option><option>Scheduled</option></select></label><label>Work description<textarea required placeholder="Describe the work required..." value={orderForm.description} onChange={e => setOrderForm({ ...orderForm, description: e.target.value })}/></label><div><button type="button" className="secondary-btn" onClick={() => setOrderOpen(false)}>Cancel</button><button className="primary-btn" type="submit">Create work order</button></div></form></Dialog>}
    {toast && <div className="toast"><span><Icon name="check" size={15}/></span>{toast}</div>}
  </>;
}

const recordLabels: Record<string, { name: string; detail: string; category: string }> = {
  [DRIVERS]: { name: "Driver name", detail: "License and qualification details", category: "Driver type" },
  [ORDERS]: { name: "Work order title", detail: "Work description", category: "Service type" },
  [INCIDENTS]: { name: "Incident title", detail: "Incident description", category: "Incident type" },
  [INSPECTIONS]: { name: "Inspection name", detail: "Inspection findings", category: "Inspection type" },
};

function RecordDrawer({ workspace, record, vehicles, drivers, role, scheduled = false, onClose, onSave }: {
  workspace: string; record: OperationalRecord | null; vehicles: Vehicle[]; drivers: OperationalRecord[]; role: Role;
  scheduled?: boolean;
  onClose: () => void; onSave: (record: OperationalRecord) => string | void;
}) {
  const labels = recordLabels[workspace] || { name: workspace === TRIPS ? "Trip name" : "Part name", detail: workspace === FUEL ? "Vendor / purchase details" : "Details", category: "Part category" };
  const fuel = workspace === FUEL, trip = workspace === TRIPS, driver = workspace === DRIVERS, order = workspace === ORDERS;
  const vehicleField = fuel || trip || order || workspace === INCIDENTS || workspace === INSPECTIONS;
  const [form, setForm] = useState<OperationalRecord>(() => record ?? {
    id: Date.now(), workspace, title: "", detail: "", category: fuel ? "Diesel" : trip ? "Trip" : "", owner: order && role !== "Maintenance Officer" ? "Unassigned" : roleAccounts[role].name, date: dateAt(), status: fuel ? "Completed" : trip ? "Pending approval" : scheduled ? "Scheduled" : "Open",
  });
  const [error, setError] = useState("");
  const set = <K extends keyof OperationalRecord>(key: K, value: OperationalRecord[K]) => setForm(prev => ({ ...prev, [key]: value }));
  const selectedVehicle = vehicles.find(v => v.id === form.vehicleId);
  const activeDriver = drivers.find(d => d.id === form.driverId);
  const needsDriver = trip || (fuel && role === "Fleet Manager");
  const title = record ? `Edit ${record.title}` : fuel ? "Record fuel purchase" : trip ? "Schedule trip" : order ? "Create work order" : driver ? "Add driver" : workspace === INCIDENTS ? "Report incident" : "Add record";
  const total = form.amount !== undefined && form.price !== undefined ? fuelTotal(form.amount, form.price) : undefined;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if ((vehicleField && !selectedVehicle) || (needsDriver && trip && !activeDriver)) return setError("Choose an existing vehicle and driver where required.");
    if ((!fuel && !form.title.trim()) || !form.detail.trim() || !form.category.trim()) return setError("Complete all required details.");
    if (fuel && (!form.amount || !form.price || total === undefined || !Number.isFinite(total))) return setError("Enter a positive fuel amount and price.");
    const profile = role === "Driver" ? drivers.find(d => d.id === 101 || d.title === roleAccounts.Driver.name) : undefined;
    const changedSchedule = trip && record && (["title", "vehicleId", "driverId", "date", "departure", "origin", "destination", "detail"] as const).some(key => record[key] !== form[key]);
    const next: OperationalRecord = {
      ...form, workspace, title: fuel ? `${selectedVehicle?.unit} · Fuel purchase` : form.title.trim(),
      detail: form.detail.trim(), category: form.category.trim(), owner: activeDriver?.title ?? profile?.title ?? form.owner,
      driverId: profile?.id ?? form.driverId, cost: fuel ? total : form.cost,
      status: changedSchedule ? "Pending approval" : form.status,
      completedDate: order && form.status === "Completed" ? form.completedDate || dateAt() : form.completedDate,
    };
    const message = onSave(next);
    if (message) setError(message);
  };
  const categoryOptions = fuel ? ["Diesel", "Renewable diesel", "Biodiesel"] : order ? ["Repair request", "Mechanical repair", "Preventive maintenance", "Safety inspection", "Diagnostic", "Critical"] : workspace === INCIDENTS ? ["Accident", "Breakdown", "Incident"] : workspace === INSPECTIONS ? ["Pre-trip", "Post-trip"] : [];
  const numberField = (label: string, key: "amount" | "price" | "mileage" | "cost", step: string, min = "0", required = false) => <label>{label}<input type="number" min={min} step={step} required={required} value={form[key] ?? ""} onChange={e => set(key, e.target.value === "" ? undefined : Number(e.target.value))}/></label>;
  return <Dialog drawer label={title} onClose={onClose}><aside className="drawer">
    <div className="drawer-head"><div><span className="eyebrow">{record ? "Update operational record" : "New operational record"}</span><h2>{title}</h2><p>Complete the required information before saving.</p></div><button type="button" className="icon-btn" aria-label="Close drawer" onClick={onClose}><Icon name="close"/></button></div>
    <form className="drawer-form" onSubmit={submit}>
      <div className="form-section"><h3>Record details</h3><div className="form-grid">
        {vehicleField && <label>Vehicle<select required value={form.vehicleId ?? ""} onChange={e => set("vehicleId", e.target.value ? Number(e.target.value) : undefined)}><option value="">{vehicles.length ? "Select a registered truck" : "No eligible trucks"}</option>{vehicles.map(v => <option key={v.id} value={v.id}>{v.unit} · {v.make} {v.model}</option>)}</select></label>}
        {!fuel && <label>{labels.name}<input required value={form.title} onChange={e => set("title", e.target.value)}/></label>}
        {!trip && (categoryOptions.length ? <label>{fuel ? "Fuel type" : labels.category}<select required value={form.category} onChange={e => set("category", e.target.value)}><option value="">Select a type</option>{[...new Set([...categoryOptions, ...(form.category ? [form.category] : [])])].map(option => <option key={option}>{option}</option>)}</select></label> : <label>{labels.category}<input required value={form.category} onChange={e => set("category", e.target.value)}/></label>)}
        {needsDriver && <label>Driver<select required={trip} value={form.driverId ?? ""} onChange={e => set("driverId", e.target.value ? Number(e.target.value) : undefined)}><option value="">{trip ? "Select a registered driver" : "Not specified"}</option>{drivers.map(d => <option key={d.id} value={d.id}>{d.title}</option>)}</select></label>}
        {order && <label>Technician<select value={form.owner} onChange={e => set("owner", e.target.value)}>{[...new Set(["Unassigned", ...technicians, form.owner])].map(option => <option key={option}>{option}</option>)}</select></label>}
        <label>{driver ? "License expiry" : trip ? "Trip date" : order ? "Service date" : "Date"}<input required type="date" value={form.date} onChange={e => set("date", e.target.value)}/></label>
        {trip && <><label>Departure time<input required type="time" value={form.departure ?? ""} onChange={e => set("departure", e.target.value)}/></label><label>Origin<input required value={form.origin ?? ""} onChange={e => set("origin", e.target.value)}/></label><label>Destination<input required value={form.destination ?? ""} onChange={e => set("destination", e.target.value)}/></label></>}
        {fuel && <>{numberField("Fuel Amount (gal)", "amount", "any", "0.0001", true)}{numberField("Price per Unit ($/gal)", "price", "any", "0.0001", true)}<label>Total Cost<input readOnly aria-live="polite" value={total === undefined ? "" : dollars.format(total)}/></label>{numberField("Odometer (mi)", "mileage", "1")}</>}
        {!fuel && !trip && <label>Status<select value={form.status} onChange={e => set("status", e.target.value as RecordStatus)}><option>Open</option><option>Scheduled</option><option>Completed</option></select></label>}
        {order && numberField("Maintenance cost ($)", "cost", "0.01", "0", form.status === "Completed")}
        {order && form.status === "Completed" && <label>Completion date<input type="date" required max={dateAt()} value={form.completedDate ?? dateAt()} onChange={e => set("completedDate", e.target.value)}/></label>}
      </div></div>
      <div className="form-section"><label className="wide-field">{labels.detail}<textarea required value={form.detail} onChange={e => set("detail", e.target.value)}/></label></div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="drawer-actions"><button type="button" className="secondary-btn" onClick={onClose}>Cancel</button><button type="submit" className="primary-btn"><Icon name="check"/> {record ? "Save changes" : "Create record"}</button></div>
    </form>
  </aside></Dialog>;
}

function DataTable({ label, headers, rows }: { label: string; headers: string[]; rows: { id: number | string; cells: ReactNode[] }[] }) {
  return <div className="table-scroll" role="region" aria-label={`${label} table`} tabIndex={0}><table aria-label={label}><thead><tr>{headers.map(h => <th scope="col" key={h}>{h}</th>)}</tr></thead><tbody>
    {rows.map(r => <tr key={r.id}>{r.cells.map((cell, i) => <td key={i}>{cell}</td>)}</tr>)}
    {!rows.length && <tr><td colSpan={headers.length} className="!p-6 text-center">No matching records.</td></tr>}
  </tbody></table></div>;
}

function recordValues(record: OperationalRecord, vehicles: Vehicle[], drivers: OperationalRecord[]) {
  const unit = vehicles.find(v => v.id === record.vehicleId)?.unit ?? (record.vehicleId ? "Removed vehicle" : "—");
  const owner = drivers.find(d => d.id === record.driverId)?.title ?? (record.owner || "—");
  return { unit, owner };
}

function matchesRecord(r: OperationalRecord, query: string, vehicles: Vehicle[], drivers: OperationalRecord[]) {
  const { unit, owner } = recordValues(r, vehicles, drivers);
  return [unit, owner, r.title, r.detail, r.category, r.status, r.origin, r.destination, r.notes].join(" ").toLowerCase().includes(query.trim().toLowerCase());
}

function OperationalTable({ label, entries, workspace, vehicles, drivers, actions }: {
  label: string; entries: OperationalRecord[]; workspace: string; vehicles: Vehicle[]; drivers: OperationalRecord[]; actions?: (r: OperationalRecord) => ReactNode;
}) {
  const columns = workspace === FUEL ? ["Vehicle", "Date", "Fuel type", "Fuel Amount (gal)", "Price per Unit", "Total Cost", "Odometer", "Driver", "Details"]
    : workspace === TRIPS ? ["Trip", "Vehicle", "Driver", "Date", "Departure", "Route", "Status", "Trip mileage"]
    : workspace === DRIVERS ? ["Driver", "Driver type", "License expiry", "Assigned trucks", "Status", "Details"]
    : workspace === ORDERS ? ["Work order", "Vehicle", "Service type", "Service date", "Technician", "Status", "Cost", "Completed"]
    : ["Record", "Vehicle", "Type", "Date", "Owner", "Status", "Details"];
  return <DataTable label={label} headers={actions ? [...columns, "Actions"] : columns} rows={entries.map(r => {
    const { unit, owner } = recordValues(r, vehicles, drivers);
    const distance = tripMiles(r);
    const cells: ReactNode[] = workspace === FUEL ? [unit, formatDate(r.date), r.category, r.amount ?? "—", r.price === undefined ? "—" : `$${r.price.toFixed(4).replace(/0{1,2}$/, "")}`, r.cost === undefined ? "—" : dollars.format(r.cost), r.mileage?.toLocaleString() ?? "—", owner, <span className="block max-w-64 whitespace-normal">{r.detail}</span>]
      : workspace === TRIPS ? [r.title, unit, owner, formatDate(r.date), r.departure ?? "—", `${r.origin ?? "—"} → ${r.destination ?? "—"}`, <Status value={r.status}/>, distance === undefined ? "—" : `${distance.toLocaleString()} mi`]
      : workspace === DRIVERS ? [r.title, r.category, formatDate(r.date), vehicles.filter(v => v.driverId === r.id || (v.driverId == null && v.driver === r.title)).map(v => v.unit).join(", ") || "Unassigned", <Status value={r.status}/>, r.detail]
      : workspace === ORDERS ? [r.title, unit, r.category, formatDate(r.date), owner, <Status value={r.status}/>, r.cost === undefined ? "—" : dollars.format(r.cost), r.completedDate ? formatDate(r.completedDate) : "—"]
      : [r.title, unit, r.category, formatDate(r.date), owner, <Status value={r.status}/>, <span className="block max-w-64 whitespace-normal">{r.detail}</span>];
    return { id: r.id, cells: actions ? [...cells, actions(r)] : cells };
  })}/>;
}

const tripMiles = (r: OperationalRecord) => r.mileage === undefined || r.endMileage === undefined ? undefined : r.endMileage - r.mileage;

function TripProgress({ record, vehicle, onClose, onSave }: { record: OperationalRecord; vehicle?: Vehicle; onClose: () => void; onSave: (r: OperationalRecord) => string | void }) {
  const starting = record.status === "Approved";
  const [miles, setMiles] = useState(String(Math.max(vehicle?.mileage ?? 0, record.mileage ?? 0)));
  const [notes, setNotes] = useState(record.notes ?? "");
  const [error, setError] = useState("");
  const label = starting ? "Start trip" : "Submit trip details";
  return <Dialog label={label} onClose={onClose}><form className="modal inspection-modal" onSubmit={e => {
    e.preventDefault();
    if (!vehicle || !Number.isInteger(Number(miles)) || Number(miles) < Math.max(vehicle.mileage, record.mileage ?? 0)) return setError("Enter an odometer reading at or above the current mileage.");
    const next: OperationalRecord = starting ? { ...record, status: "In progress", mileage: Number(miles) } : { ...record, status: "Completed", endMileage: Number(miles), notes: notes.trim(), completedDate: dateAt() };
    const message = onSave(next);
    if (message) setError(message); else onClose();
  }}><h2>{label}</h2><p>{record.title} · {vehicle?.unit ?? "Unavailable vehicle"}</p><label className="modal-field">{starting ? "Starting odometer (mi)" : "Ending odometer (mi)"}<input required type="number" step="1" min={Math.max(vehicle?.mileage ?? 0, record.mileage ?? 0)} value={miles} onChange={e => setMiles(e.target.value)}/></label>
    {!starting && <label className="modal-field">Trip details<textarea required value={notes} onChange={e => setNotes(e.target.value)}/></label>}{error && <p role="alert">{error}</p>}<div><button type="button" className="secondary-btn" onClick={onClose}>Cancel</button><button className="primary-btn">{label}</button></div></form></Dialog>;
}

function GenericPage({ title, role, entries, workspace, vehicles, editVehicles = vehicles, drivers, onSave, onDelete, readOnly = false, startCreate, startDate, startView }: {
  title: string; role: Role; entries: OperationalRecord[]; workspace: string; vehicles: Vehicle[]; drivers: OperationalRecord[];
  editVehicles?: Vehicle[];
  onSave: (r: OperationalRecord) => string | void; onDelete: (r: OperationalRecord) => string | void;
  readOnly?: boolean; startCreate?: boolean; startDate?: string; startView?: number;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All records");
  const [date, setDate] = useState(startDate ?? "");
  const [editing, setEditing] = useState<OperationalRecord | null | undefined>(startCreate ? null : undefined);
  const [viewing, setViewing] = useState<OperationalRecord | null>(() => entries.find(r => r.id === startView) ?? null);
  const [deleting, setDeleting] = useState<OperationalRecord | null>(null);
  const [progress, setProgress] = useState<OperationalRecord | null>(null);
  const [message, setMessage] = useState("");
  const pageRecords = entries.filter(r => (filter === "All records" || r.status === filter) && (!date || r.date === date) && matchesRecord(r, search, vehicles, drivers));
  const trip = workspace === TRIPS;
  const manager = role === "Fleet Manager";
  const addLabel = workspace === FUEL ? "Record fuel purchase" : trip ? "Schedule trip" : workspace === DRIVERS ? "Add driver" : workspace === ORDERS ? "New work order" : workspace === INCIDENTS ? "Report incident" : "Add record";
  const editAllowed = (r: OperationalRecord) => !readOnly && (!trip || (manager && !["In progress", "Completed"].includes(r.status)));
  const notify = (text: string) => { setMessage(text); window.setTimeout(() => setMessage(""), 2600); };
  const save = (record: OperationalRecord) => {
    const error = onSave(record);
    if (error) return error;
    setEditing(undefined);
    notify("Record saved");
  };
  const remove = () => {
    if (!deleting) return;
    const error = onDelete(deleting);
    setDeleting(null);
    notify(error || "Record deleted successfully");
  };
  const cost = pageRecords.reduce((sum, r) => sum + (r.cost ?? 0), 0);
  return <><div className="page-intro"><div><span className="eyebrow">{role} workspace</span><h1>{title}</h1><p>{readOnly ? "Review existing operational records." : "Review and manage your current operational records."}</p></div>{!readOnly && <button className="primary-btn" onClick={() => setEditing(null)}><Icon name="plus"/> {addLabel}</button>}</div>
    <section className="panel generic-list"><div className="toolbar flex-wrap"><div className="search-box"><Icon name="search"/><input type="search" aria-label={`Search ${title}`} value={search} onChange={e => setSearch(e.target.value)} placeholder={`Search ${title.toLowerCase()}...`}/></div><select aria-label="Filter records" value={filter} onChange={e => setFilter(e.target.value)}><option>All records</option>{(trip ? ["Pending approval", "Approved", "In progress", "Completed", "Rejected"] : ["Open", "Scheduled", "Completed"]).map(s => <option key={s}>{s}</option>)}</select>{title === "Service schedule" && <label className="flex items-center gap-2 text-sm">Service date <input className="min-h-11 rounded-md border border-[#dce2df] px-2" type="date" value={date} onChange={e => setDate(e.target.value)}/></label>}</div>
      <div className="result-count" role="status">{pageRecords.length} record{pageRecords.length === 1 ? "" : "s"} {workspace === FUEL && `· ${pageRecords.reduce((sum, r) => sum + (r.amount ?? 0), 0).toLocaleString()} gal`} {(workspace === FUEL || workspace === ORDERS) && ` · ${dollars.format(cost)} total`}</div>
      <OperationalTable label={title} entries={pageRecords} workspace={workspace} vehicles={vehicles} drivers={drivers} actions={r => <div className="record-actions">
        <button className="secondary-btn" aria-label={`View ${r.title}`} onClick={() => setViewing(r)}>View</button>
        {trip && manager && r.status === "Pending approval" && <>{(["Approved", "Rejected"] as const).map(status => <button className="secondary-btn" key={status} onClick={() => { const error = save({ ...r, status }); if (error) notify(error); }}>{status === "Approved" ? "Approve" : "Reject"}</button>)}</>}
        {trip && role === "Driver" && ["Approved", "In progress"].includes(r.status) && <button className="secondary-btn" onClick={() => setProgress(r)}>{r.status === "Approved" ? "Start trip" : "Submit trip details"}</button>}
        {editAllowed(r) && <><button aria-label={`Edit ${r.title}`} onClick={() => setEditing(r)}><Icon name="edit" size={15}/></button><button aria-label={`Delete ${r.title}`} onClick={() => setDeleting(r)}><Icon name="trash" size={15}/></button></>}
      </div>}/>
    </section>
    {editing !== undefined && <RecordDrawer workspace={workspace} record={editing} vehicles={editVehicles} drivers={drivers} role={role} scheduled={title === "Service schedule"} onClose={() => setEditing(undefined)} onSave={save}/>}
    {viewing && <Dialog label={viewing.title} onClose={() => setViewing(null)}><div className="modal record-modal"><span className="eyebrow">{viewing.category}</span><h2>{viewing.title}</h2><p>{viewing.detail}</p><dl><div><dt>Status</dt><dd><Status value={viewing.status}/></dd></div><div><dt>Owner</dt><dd>{recordValues(viewing, vehicles, drivers).owner}</dd></div><div><dt>Date</dt><dd>{formatDate(viewing.date)}</dd></div>{viewing.notes && <div><dt>Trip details</dt><dd>{viewing.notes}</dd></div>}{viewing.endMileage !== undefined && <div><dt>Ending odometer</dt><dd>{viewing.endMileage.toLocaleString()} mi</dd></div>}{viewing.cost !== undefined && <div><dt>Total cost</dt><dd>{dollars.format(viewing.cost)}</dd></div>}</dl><div>{editAllowed(viewing) && <button className="secondary-btn" onClick={() => { setViewing(null); setEditing(viewing); }}>Edit record</button>}<button className="primary-btn" onClick={() => setViewing(null)}>Close</button></div></div></Dialog>}
    {deleting && <Dialog label="Delete this record?" onClose={() => setDeleting(null)}><div className="modal"><div className="modal-icon"><Icon name="trash"/></div><h2>Delete this record?</h2><p>{deleting.title} will be permanently removed from this device.</p><div><button className="secondary-btn" onClick={() => setDeleting(null)}>Cancel</button><button className="danger-btn" onClick={remove}>Delete record</button></div></div></Dialog>}
    {progress && <TripProgress record={progress} vehicle={vehicles.find(v => v.id === progress.vehicleId)} onClose={() => setProgress(null)} onSave={save}/>}
    {message && <div className="toast" role="status"><span><Icon name="check" size={15}/></span>{message}</div>}
  </>;
}

function ReportsPage({ records, vehicles, drivers }: { records: OperationalRecord[]; vehicles: Vehicle[]; drivers: OperationalRecord[] }) {
  const groups = [{ key: TRIPS, label: "Trips" }, { key: FUEL, label: "Fuel purchases" }, { key: ORDERS, label: "Maintenance" }, { key: INCIDENTS, label: "Incidents" }, { key: INSPECTIONS, label: "Inspections" }];
  const [type, setType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [query, setQuery] = useState("");
  const tables = useRef<HTMLDivElement>(null);
  const invalid = !!(from && to && from > to);
  const dateMatches = (day: string) => (!from || day >= from) && (!to || day <= to);
  const selected = groups.filter(g => !type || g.key === type).map(g => ({
    ...g, entries: invalid ? [] : records.filter(r => (g.key === ORDERS ? maintenanceSpaces.includes(r.workspace) : r.workspace === g.key)
      && dateMatches(r.date) && matchesRecord(r, query, vehicles, drivers)).sort((a, b) => b.date.localeCompare(a.date)),
  }));
  const shown = selected.flatMap(g => g.entries);
  const fuel = shown.filter(r => r.workspace === FUEL);
  const completed = shown.filter(r => r.workspace === TRIPS && r.status === "Completed");
  const maintenance = shown.filter(r => maintenanceSpaces.includes(r.workspace));
  const money = (entries: OperationalRecord[]) => dollars.format(entries.reduce((sum, r) => sum + (r.cost ?? 0), 0));
  const download = () => {
    const lines = [...(tables.current?.querySelectorAll("table") ?? [])].flatMap(table => [
      [table.getAttribute("aria-label") || "Report"],
      ...[...table.rows].map(row => [...row.cells].map(cell => cell.textContent || "")),
      [],
    ]).map(row => row.map(cell => `"${(/^[=+\-@\t\r]/.test(cell) ? `'${cell}` : cell).replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([lines], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = `fleet-report-${dateAt()}.csv`; a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <>
    <div className="page-intro"><div><span className="eyebrow">Fleet Manager workspace</span><h1>Reports</h1><p>View and download reports from existing fleet records. Dates include both endpoints.</p></div><button className="primary-btn" disabled={!shown.length} onClick={download}><Icon name="chart"/> Download CSV</button></div>
    <section className="panel mb-4" aria-label="Report filters"><div className="toolbar flex-wrap items-end">
      <div className="search-box"><Icon name="search"/><input type="search" aria-label="Search reports" placeholder="Search vehicles, drivers, or details..." value={query} onChange={e => setQuery(e.target.value)}/></div>
      <label className="flex flex-col gap-1 text-sm">Report type<select value={type} onChange={e => setType(e.target.value)}><option value="">All reports</option>{groups.map(g => <option key={g.key} value={g.key}>{g.label}</option>)}</select></label>
      <label className="flex flex-col gap-1 text-sm">From Date<input className="min-h-11 rounded-md border border-[#dce2df] px-2" type="date" value={from} onChange={e => setFrom(e.target.value)}/></label>
      <label className="flex flex-col gap-1 text-sm">To Date<input className="min-h-11 rounded-md border border-[#dce2df] px-2" type="date" value={to} onChange={e => setTo(e.target.value)}/></label>
      <button className="secondary-btn" onClick={() => { setType(""); setFrom(""); setTo(""); setQuery(""); }}>Clear filters</button>
    </div>{invalid && <p className="form-error" role="alert">From Date must be on or before To Date.</p>}</section>
    <div className="metrics-grid" role="status">
      <Metric label="Matching records" value={String(shown.length)} detail="within the current filters" icon="clipboard"/>
      <Metric label="Completed trips" value={String(completed.length)} detail={`${completed.reduce((sum, r) => sum + (tripMiles(r) ?? 0), 0).toLocaleString()} mi recorded`} icon="truck"/>
      <Metric label="Fuel cost" value={money(fuel)} detail={`${fuel.reduce((sum, r) => sum + (r.amount ?? 0), 0).toLocaleString()} gal purchased`} icon="fuel"/>
      <Metric label="Maintenance cost" value={money(maintenance)} detail={`${maintenance.length} maintenance records`} icon="wrench"/>
    </div>
    <div ref={tables} className="space-y-4">{selected.map(g => <section className="panel table-panel" key={g.key}><div className="panel-head"><div><h3>{g.label}</h3><p>{g.entries.length} matching records</p></div></div>
      <OperationalTable label={`${g.label} report`} workspace={g.key} entries={g.entries} vehicles={vehicles} drivers={drivers}/>
    </section>)}</div>
  </>;
}

function VehicleHealth({ vehicles, records, save }: { vehicles: Vehicle[]; records: OperationalRecord[]; save: (v: Vehicle) => string | void }) {
  const [all, setAll] = useState(false);
  const [selected, setSelected] = useState<Vehicle | null>(null);
  const [error, setError] = useState("");
  const next = vehicles.filter(v => all || dueForService(v));
  return <>
    <div className="page-intro"><div><span className="eyebrow">Maintenance Officer workspace</span><h1>Vehicle health</h1><p>Review service needs and update truck maintenance status.</p></div></div>
    <section className="panel table-panel"><div className="toolbar"><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={all} onChange={e => setAll(e.target.checked)}/> Show all registered trucks</label></div>
      <DataTable label="Vehicle health" headers={["Vehicle", "Status", "Odometer", "Next service", "Actions"]} rows={next.map(v => ({ id: v.id, cells: [v.unit, <Status value={v.status}/>, `${v.mileage.toLocaleString()} mi`, formatDate(v.nextService), <button className="secondary-btn" aria-label={`Update status for ${v.unit}`} onClick={() => { setError(""); setSelected(v); }}>Update status</button>] }))}/>
    </section>
    <section className="panel table-panel mt-4"><div className="panel-head"><div><h3>Diagnostic findings</h3></div></div>
      <OperationalTable label="Diagnostic findings" workspace="Maintenance Officer:Vehicle health" entries={records} vehicles={vehicles} drivers={[]}/>
    </section>
    {selected && <Dialog label={`Update ${selected.unit} status`} onClose={() => setSelected(null)}><form className="modal order-modal" onSubmit={e => {
      e.preventDefault(); const message = save(selected); if (message) setError(message); else setSelected(null);
    }}><h2>Update {selected.unit} status</h2><label>Maintenance status<select value={selected.status} onChange={e => setSelected({ ...selected, status: e.target.value as VehicleStatus })}>{statuses.map(option => <option key={option}>{option}</option>)}</select></label>
      <label>Next service date<input required type="date" value={selected.nextService} onChange={e => setSelected({ ...selected, nextService: e.target.value })}/></label>
      {error && <p role="alert">{error}</p>}<div><button className="secondary-btn" type="button" onClick={() => setSelected(null)}>Cancel</button><button className="primary-btn">Save status</button></div></form></Dialog>}
  </>;
}

function AppShell({ role, onLogout }: { role: Role; onLogout: () => void }) {
  const [vehicles, setVehicles, vehicleStorage] = useStoredVehicles();
  const [records, setRecords, recordsSaved] = useStoredRecords(vehicles);
  const storageState = recordsSaved ? vehicleStorage : "unavailable";
  const [active, setActive] = useState(navByRole[role][0].label);
  const [mobileNav, setMobileNav] = useState(false);
  const [notifications, setNotifications] = useState(false);
  const [readNotifications, setReadNotifications] = useState(false);
  const [pageOptions, setPageOptions] = useState<{ create?: boolean; date?: string; view?: number }>({});
  const [shellToast, setShellToast] = useState("");
  const account = roleAccounts[role];
  const initials = account.name.split(" ").map(n => n[0]).join("");
  const selectPage = (label: string, options: typeof pageOptions = {}) => { setActive(label); setPageOptions(options); setMobileNav(false); };
  const drivers = records.filter(r => r.workspace === DRIVERS);
  const driver = drivers.find(d => d.id === 101) ?? drivers.find(d => d.title === roleAccounts.Driver.name);
  const driverName = driver?.title ?? roleAccounts.Driver.name;
  const belongsToDriver = (r: OperationalRecord) => r.driverId != null ? r.driverId === driver?.id : [driverName, roleAccounts.Driver.name].includes(r.owner);
  const driverFor = (v: Vehicle) => v.driverId ?? drivers.find(d => d.title === v.driver)?.id;
  const assigned = vehicles.filter(v => driver && driverFor(v) === driver.id);
  const alertTrucks = (role === "Driver" ? assigned : vehicles).filter(v => v.nextService < dateAt());
  const alertTrips = records.filter(r => r.workspace === TRIPS && r.status === (role === "Driver" ? "Approved" : "Pending approval") && (role !== "Driver" || belongsToDriver(r)));
  const focusSearch = () => {
    const input = document.querySelector<HTMLInputElement>(".content input[type=search]");
    if (input) input.focus();
    else selectPage(role === "Fleet Manager" ? "Vehicles" : role === "Driver" ? "My trips" : "Work orders");
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && !document.querySelector("dialog[open]")) {
        e.preventDefault(); focusSearch();
      }
      if (e.key === "Escape") { setMobileNav(false); setNotifications(false); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const hasActiveTrip = (id: number) => records.some(r => r.workspace === TRIPS && r.vehicleId === id && ["Pending approval", "Approved", "In progress"].includes(r.status));
  const saveRecord = (record: OperationalRecord) => {
    const previous = records.find(r => r.id === record.id);
    if (record.workspace === DRIVERS) {
      if (drivers.some(d => d.id !== record.id && d.title.toLowerCase() === record.title.toLowerCase())) return "A driver with that name already exists.";
      if (previous && previous.title !== record.title) {
        setVehicles(items => items.map(v => driverFor(v) === record.id ? { ...v, driver: record.title, driverId: record.id } : v));
      }
    }
    if (record.workspace === TRIPS) {
      if (["Pending approval", "Approved", "In progress"].includes(record.status)) {
        const vehicle = vehicles.find(v => v.id === record.vehicleId);
        if (!vehicle || !drivers.some(d => d.id === record.driverId)) return "Choose a registered truck and driver.";
        if (driverFor(vehicle) !== record.driverId) return "Assign this truck to the selected driver on the Vehicles screen first.";
        if (["Approved", "In progress"].includes(record.status) && ["Maintenance", "Out of service"].includes(vehicle.status)) return "This truck is unavailable. Update its status or select another truck.";
        if (record.status === "In progress" && records.some(r => r.id !== record.id && r.workspace === TRIPS && r.status === "In progress" && (r.vehicleId === record.vehicleId || r.driverId === record.driverId))) return "Finish the active trip before starting another one.";
        if (record.status === "In progress" && previous?.status !== "In progress") record = { ...record, notes: undefined };
      }
      if (record.status === "Completed" && !record.notes?.trim()) return "Enter your trip details before submitting.";
    }
    const mileage = record.endMileage ?? (record.workspace === TRIPS && record.status === "In progress" || record.workspace === INSPECTIONS ? record.mileage : undefined);
    if (mileage !== undefined) setVehicles(items => items.map(v => v.id === record.vehicleId && mileage > v.mileage ? { ...v, mileage } : v));
    setRecords(current => previous ? current.map(r => r.id === record.id ? record : r) : [record, ...current]);
  };
  const deleteRecord = (record: OperationalRecord) => {
    if (record.workspace === DRIVERS) {
      if (records.some(r => r.workspace === TRIPS && r.driverId === record.id && ["Pending approval", "Approved", "In progress"].includes(r.status))) return "This driver has an active trip and cannot be removed.";
      setVehicles(items => items.map(v => driverFor(v) === record.id ? { ...v, driver: "Unassigned", driverId: undefined } : v));
    }
    setRecords(current => current.filter(r => r.id !== record.id));
  };
  const content = () => {
    if (active === "Overview") return <ManagerOverview vehicles={vehicles} records={records} goVehicles={() => selectPage("Vehicles")} createVehicle={() => selectPage("Vehicles", { create: true })} openSection={selectPage}/>;
    if (active === "Vehicles") return <VehiclesPage vehicles={vehicles} drivers={drivers} setVehicles={setVehicles} startCreate={pageOptions.create} hasActiveTrip={hasActiveTrip}/>;
    if (active === "Reports") return <ReportsPage records={records} vehicles={vehicles} drivers={drivers}/>;
    if (active === "My day") return <DriverDashboard vehicles={assigned} records={records.filter(belongsToDriver)} driver={driver} name={driverName} saveRecord={saveRecord} openTrips={() => selectPage("My trips")}/>;
    if (active === "My vehicle") return <><div className="page-intro"><div><span className="eyebrow">Driver workspace</span><h1>My vehicle</h1><p>Trucks assigned to you by the Fleet Manager.</p></div></div><section className="panel table-panel"><VehicleTable vehicles={assigned} compact/></section></>;
    if (active === "Workshop") return <MaintenanceDashboard records={records} saveRecord={saveRecord} vehicles={vehicles} go={selectPage}/>;
    if (active === "Vehicle health") return <VehicleHealth vehicles={vehicles} records={records.filter(r => r.workspace === "Maintenance Officer:Vehicle health")} save={v => {
      if (["Maintenance", "Out of service"].includes(v.status) && records.some(r => r.workspace === TRIPS && r.vehicleId === v.id && r.status === "In progress")) return "The truck is currently on a trip.";
      setVehicles(items => items.map(old => old.id === v.id ? v : old));
    }}/>;
    const tripView = ["Trips", "My trips", "Trip history"].includes(active);
    const maintenanceView = ["Maintenance", "Work orders", "Service schedule"].includes(active);
    const workspace = tripView ? TRIPS : maintenanceView ? ORDERS : ["Fuel & costs", "Fuel log"].includes(active) ? FUEL : `${role}:${active}`;
    const entries = records.filter(r => (maintenanceView ? maintenanceSpaces.includes(r.workspace) : r.workspace === workspace) &&
      (role !== "Driver" || belongsToDriver(r)) &&
      (active !== "Trip history" || r.status === "Completed" || r.status === "Rejected") &&
      (active !== "My trips" || r.status !== "Completed" && r.status !== "Rejected") &&
      (active !== "Service schedule" || r.status === "Scheduled"));
    return <GenericPage key={`${active}-${pageOptions.date ?? ""}-${pageOptions.view ?? ""}`} title={active} role={role} workspace={workspace} entries={entries}
      vehicles={vehicles}
      editVehicles={role === "Driver" ? assigned : vehicles} drivers={drivers} onSave={saveRecord} onDelete={deleteRecord}
      readOnly={role === "Driver" && tripView} startCreate={pageOptions.create} startDate={pageOptions.date} startView={pageOptions.view}/>;
  };
  return <div className="app-shell">
    {mobileNav && <div className="nav-scrim" onClick={() => setMobileNav(false)}/>}
    <aside className={`sidebar ${mobileNav ? "open" : ""}`}>
      <Logo light/>
      <div className="workspace-label">Workspace</div>
      <nav aria-label={`${role} navigation`}>{navByRole[role].map(item => <button key={item.label} aria-current={active === item.label ? "page" : undefined} className={active === item.label ? "active" : ""} onClick={() => selectPage(item.label)}><Icon name={item.icon}/><span>{item.label}</span>{active === item.label && <i/>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="support-card"><span>Fleet support</span><strong>Need assistance?</strong><button onClick={() => { setShellToast("Contact your fleet administrator. This demo does not send messages."); window.setTimeout(() => setShellToast(""), 3500); }}>Contact operations</button></div><button className="user-card" aria-label="Sign out" onClick={onLogout}><div className="avatar">{initials}</div><div><strong>{role === "Driver" ? driverName : account.name}</strong><span>{role}</span></div><Icon name="logout" size={17}/></button></div>
    </aside>
    <div className="main-wrap">
      <header className="topbar"><div className="top-left"><button className="mobile-menu" aria-label="Open navigation" aria-expanded={mobileNav} onClick={() => setMobileNav(!mobileNav)}><Icon name="menu"/></button><div className="breadcrumb"><span>{role}</span><Icon name="chevron" size={13}/><strong>{active}</strong></div></div><div className="top-actions"><div className={`save-state ${storageState}`} title={storageState === "saved" ? "Demo changes are saved on this device" : "Save status"}><Icon name={storageState === "saved" ? "check" : "pulse"} size={13}/><span>{storageState === "saved" ? "Saved on this device" : storageState === "saving" ? "Saving…" : "Saving unavailable"}</span></div><button className="quick-search" onClick={focusSearch}><Icon name="search"/><span>Search workspace</span><kbd>⌘ K</kbd></button><div className="notification-wrap"><button className="icon-btn bell" aria-label="Notifications" aria-expanded={notifications} onClick={() => setNotifications(!notifications)}><Icon name="bell"/>{!readNotifications && !!(alertTrucks.length + alertTrips.length) && <i/>}</button>{notifications && <div className="notifications"><div><strong>Notifications</strong><button onClick={() => { setReadNotifications(true); setNotifications(false); }}>Mark all read</button></div>
      {alertTrucks.slice(0, 3).map(v => <article key={v.id}><span className="alert-icon critical">!</span><p><strong>Service overdue</strong><small>{v.unit} · {formatDate(v.nextService)}</small></p></article>)}
      {role !== "Maintenance Officer" && alertTrips.slice(0, 3).map(r => <article key={r.id}><span className="alert-icon info"><Icon name="calendar" size={14}/></span><p><strong>{r.status}</strong><small>{r.title} · {formatDate(r.date)}</small></p></article>)}
      {!alertTrucks.length && !(role !== "Maintenance Officer" && alertTrips.length) && <article>No fleet alerts.</article>}
      </div>}</div><div className="top-profile"><div className="avatar">{initials}</div><div><strong>{role === "Driver" ? driverName : account.name}</strong><span>{role}</span></div></div></div></header>
      <main className="content">
        {active === navByRole[role][0].label && (
          <div className="mb-4 flex sm:justify-end">
            <p className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg bg-[var(--forest)] px-3 py-2 text-sm text-white">
              <Icon name="clipboard" size={16}/>
              <span>Student registration</span>
              <strong className="tracking-wider pt-[1px]">26RP02478</strong>
            </p>
          </div>
        )}
        {content()}
      </main>
      {shellToast && <div className="toast"><span><Icon name="check" size={15}/></span>{shellToast}</div>}
    </div>
  </div>;
}

export default function App() {
  const sessionKey = "vumm-demo-role";
  const [role, setRole] = useState<Role | null>(() => {
    try {
      const saved = window.localStorage.getItem(sessionKey);
      if (saved && Object.hasOwn(roleAccounts, saved)) return saved as Role;
    } catch { /* Demo access still works without storage. */ }
    return null;
  });
  return role ? <AppShell role={role} onLogout={() => {
    try { window.localStorage.removeItem(sessionKey); } catch { /* Session is still ended in this tab. */ }
    setRole(null);
  }}/> : <Login onLogin={(next, remember) => {
    try { if (remember) window.localStorage.setItem(sessionKey, next); else window.localStorage.removeItem(sessionKey); } catch { /* Role still works in memory. */ }
    setRole(next);
  }}/>;
}
