import { useState, useEffect, useRef } from "react";

// ─── Simulated Data ───────────────────────────────────────────────────────────

const USERS_DB = [
  { id: 1, name: "Admin User", email: "admin@cargo.io", role: "Admin", password: "admin123", avatar: "AU" },
  { id: 2, name: "John Driver", email: "john@cargo.io", role: "Driver", password: "driver123", avatar: "JD" },
  { id: 3, name: "Maria Ops", email: "maria@cargo.io", role: "Operations", password: "ops123", avatar: "MO" },
];

const INITIAL_TRIPS = [
  { id: "TRP-001", driver: "John Driver", origin: "New York, NY", destination: "Philadelphia, PA", cargo: "Electronics", status: "In Transit", progress: 65, startTime: "2025-02-17 08:00", eta: "2025-02-17 14:30", weight: "2,400 kg", lat: 40.1, lng: -74.9, incidents: [] },
  { id: "TRP-002", driver: "Maria Ops", origin: "Boston, MA", destination: "New York, NY", cargo: "Medical Supplies", status: "Completed", progress: 100, startTime: "2025-02-16 06:00", eta: "2025-02-16 13:00", weight: "800 kg", lat: 40.71, lng: -74.00, incidents: ["Minor delay at checkpoint"] },
  { id: "TRP-003", driver: "John Driver", origin: "Newark, NJ", destination: "Baltimore, MD", cargo: "Furniture", status: "Scheduled", progress: 0, startTime: "2025-02-18 09:00", eta: "2025-02-18 16:00", weight: "3,200 kg", lat: 40.74, lng: -74.17, incidents: [] },
  { id: "TRP-004", driver: "Maria Ops", origin: "Washington, DC", destination: "Richmond, VA", cargo: "Auto Parts", status: "In Transit", progress: 30, startTime: "2025-02-17 10:00", eta: "2025-02-17 13:30", weight: "1,800 kg", lat: 38.9, lng: -77.2, incidents: [] },
];

const INCIDENT_TYPES = ["Mechanical Failure", "Traffic Delay", "Weather Conditions", "Route Deviation", "Cargo Damage", "Security Issue", "Medical Emergency", "Other"];

const MOCK_ALERTS = [
  { id: 1, type: "warning", message: "TRP-001 is 15 minutes behind schedule", time: "10:45 AM", read: false },
  { id: 2, type: "info", message: "TRP-002 has arrived at destination", time: "09:30 AM", read: false },
  { id: 3, type: "danger", message: "Incident reported on TRP-002 - Minor delay", time: "08:15 AM", read: true },
];

// ─── Utility Components ───────────────────────────────────────────────────────

function StatusBadge({ status }) {
  const styles = {
    "In Transit": "bg-blue-500/20 text-blue-300 border border-blue-500/40",
    "Completed": "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40",
    "Scheduled": "bg-amber-500/20 text-amber-300 border border-amber-500/40",
    "Cancelled": "bg-red-500/20 text-red-300 border border-red-500/40",
    "Delayed": "bg-orange-500/20 text-orange-300 border border-orange-500/40",
  };
  return (
    <span className={`px-2 py-0.5 rounded text-xs font-mono font-semibold ${styles[status] || "bg-gray-500/20 text-gray-300"}`}>
      {status}
    </span>
  );
}

function StatCard({ icon, label, value, sub, color }) {
  return (
    <div style={{ background: "rgba(255,255,255,0.04)", borderColor: "rgba(255,255,255,0.08)" }}
      className="rounded-xl border p-4 flex items-center gap-4">
      <div className={`w-12 h-12 rounded-lg flex items-center justify-center text-xl ${color}`}>{icon}</div>
      <div>
        <div className="text-2xl font-bold text-white font-mono">{value}</div>
        <div className="text-xs text-gray-400">{label}</div>
        {sub && <div className="text-xs text-gray-500 mt-0.5">{sub}</div>}
      </div>
    </div>
  );
}

// ─── GPS Map Component ─────────────────────────────────────────────────────────

function GPSMap({ trips, selectedTrip, onSelect }) {
  const canvasRef = useRef(null);
  const animFrame = useRef(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const W = canvas.width, H = canvas.height;

    ctx.clearRect(0, 0, W, H);

    // Background gradient
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#0a1628");
    bg.addColorStop(1, "#0d1f3c");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Grid lines
    ctx.strokeStyle = "rgba(100,160,255,0.06)";
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // Route lines between cities
    const cities = [
      { name: "Boston", x: 0.82, y: 0.15 },
      { name: "New York", x: 0.74, y: 0.38 },
      { name: "Newark", x: 0.71, y: 0.42 },
      { name: "Philadelphia", x: 0.67, y: 0.52 },
      { name: "Baltimore", x: 0.60, y: 0.65 },
      { name: "Washington DC", x: 0.57, y: 0.73 },
      { name: "Richmond", x: 0.52, y: 0.85 },
    ];

    ctx.strokeStyle = "rgba(100,160,255,0.15)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    cities.forEach((c, i) => {
      if (i === 0) ctx.moveTo(c.x * W, c.y * H);
      else ctx.lineTo(c.x * W, c.y * H);
    });
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw city dots
    cities.forEach(c => {
      ctx.beginPath();
      ctx.arc(c.x * W, c.y * H, 4, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(100,160,255,0.3)";
      ctx.fill();
      ctx.strokeStyle = "rgba(100,160,255,0.6)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "rgba(180,200,255,0.7)";
      ctx.font = "10px monospace";
      ctx.fillText(c.name, c.x * W + 8, c.y * H + 4);
    });

    // Trip truck icons
    const tripPositions = [
      { id: "TRP-001", x: 0.695, y: 0.44, progress: 0.65, color: "#60a5fa" },
      { id: "TRP-004", x: 0.565, y: 0.72, progress: 0.30, color: "#34d399" },
    ];

    tripPositions.forEach(tp => {
      const isSelected = selectedTrip?.id === tp.id;
      const pulse = Math.sin(tick * 0.15) * 0.5 + 0.5;
      const px = tp.x * W, py = tp.y * H;

      if (isSelected || true) {
        ctx.beginPath();
        ctx.arc(px, py, 18 + pulse * 6, 0, Math.PI * 2);
        ctx.fillStyle = `${tp.color}${isSelected ? "30" : "15"}`;
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(px, py, 10, 0, Math.PI * 2);
      ctx.fillStyle = isSelected ? tp.color : tp.color + "cc";
      ctx.fill();
      ctx.strokeStyle = "white";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "white";
      ctx.font = "bold 8px monospace";
      ctx.textAlign = "center";
      ctx.fillText("▶", px, py + 3);
      ctx.textAlign = "left";

      // Label
      ctx.fillStyle = isSelected ? tp.color : "rgba(200,220,255,0.8)";
      ctx.font = `${isSelected ? "bold " : ""}11px monospace`;
      ctx.fillText(tp.id, px + 14, py - 4);
    });

    // Compass
    ctx.fillStyle = "rgba(100,160,255,0.15)";
    ctx.beginPath(); ctx.arc(40, 40, 20, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ef4444"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center";
    ctx.fillText("N", 40, 28);
    ctx.fillStyle = "rgba(200,220,255,0.5)";
    ctx.fillText("S", 40, 56); ctx.fillText("W", 24, 44); ctx.fillText("E", 56, 44);
    ctx.textAlign = "left";

  }, [tick, selectedTrip, trips]);

  return (
    <div className="relative rounded-xl overflow-hidden" style={{ border: "1px solid rgba(100,160,255,0.15)" }}>
      <canvas ref={canvasRef} width={640} height={360} className="w-full" style={{ display: "block" }} />
      <div className="absolute top-3 right-3 flex flex-col gap-1">
        {[{ id: "TRP-001", color: "#60a5fa" }, { id: "TRP-004", color: "#34d399" }].map(t => (
          <div key={t.id} className="flex items-center gap-2 px-2 py-1 rounded text-xs"
            style={{ background: "rgba(0,0,0,0.6)", border: `1px solid ${t.color}40` }}>
            <div className="w-2 h-2 rounded-full" style={{ background: t.color }} />
            <span style={{ color: t.color }} className="font-mono">{t.id} LIVE</span>
          </div>
        ))}
      </div>
      <div className="absolute bottom-3 left-3 px-2 py-1 rounded text-xs font-mono"
        style={{ background: "rgba(0,0,0,0.6)", color: "rgba(100,160,255,0.8)" }}>
        🛰 GPS ACTIVE · {new Date().toLocaleTimeString()}
      </div>
    </div>
  );
}

// ─── Incident Report Modal ─────────────────────────────────────────────────────

function IncidentModal({ trip, onClose, onSubmit }) {
  const [form, setForm] = useState({ type: INCIDENT_TYPES[0], severity: "Medium", description: "", notify: true });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.75)", backdropFilter: "blur(4px)" }}>
      <div className="w-full max-w-md rounded-2xl p-6" style={{ background: "#111827", border: "1px solid rgba(239,68,68,0.3)" }}>
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-lg flex items-center justify-center text-xl" style={{ background: "rgba(239,68,68,0.15)" }}>⚠️</div>
          <div>
            <h2 className="text-white font-bold text-lg">Report Incident</h2>
            <p className="text-gray-400 text-sm font-mono">{trip.id}</p>
          </div>
          <button onClick={onClose} className="ml-auto text-gray-500 hover:text-white text-xl">✕</button>
        </div>
        <div className="space-y-4">
          <div>
            <label className="text-xs text-gray-400 uppercase tracking-widest mb-1 block">Incident Type</label>
            <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}
              className="w-full rounded-lg px-3 py-2 text-sm text-white"
              style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }}>
              {INCIDENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs text-gray-400 uppercase tracking-widest mb-1 block">Severity</label>
            <div className="flex gap-2">
              {["Low", "Medium", "High", "Critical"].map(s => (
                <button key={s} onClick={() => setForm({ ...form, severity: s })}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all ${form.severity === s
                    ? s === "Critical" ? "bg-red-600 text-white" : s === "High" ? "bg-orange-600 text-white" : s === "Medium" ? "bg-amber-600 text-white" : "bg-blue-600 text-white"
                    : "text-gray-400 hover:text-white"}`}
                  style={form.severity !== s ? { background: "rgba(255,255,255,0.05)" } : {}}>
                  {s}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs text-gray-400 uppercase tracking-widest mb-1 block">Description</label>
            <textarea rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}
              placeholder="Describe the incident..."
              className="w-full rounded-lg px-3 py-2 text-sm text-white resize-none"
              style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }} />
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={form.notify} onChange={e => setForm({ ...form, notify: e.target.checked })} className="accent-blue-500" />
            <span className="text-sm text-gray-300">Send SMS alert to operations team</span>
          </label>
        </div>
        <div className="flex gap-3 mt-6">
          <button onClick={onClose} className="flex-1 py-2 rounded-lg text-sm text-gray-400 hover:text-white transition"
            style={{ background: "rgba(255,255,255,0.05)" }}>Cancel</button>
          <button onClick={() => onSubmit({ ...form, tripId: trip.id, time: new Date().toLocaleTimeString() })}
            className="flex-1 py-2 rounded-lg text-sm font-semibold text-white transition"
            style={{ background: "linear-gradient(135deg,#ef4444,#dc2626)" }}>
            Submit Report
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── SMS Alert Panel ──────────────────────────────────────────────────────────

function SMSPanel({ alerts, onDismiss }) {
  const [phone, setPhone] = useState("+1 (555) 000-0000");
  const [newMsg, setNewMsg] = useState("");
  const [sent, setSent] = useState([
    { id: 1, to: "+1 555-0100", msg: "TRP-001 has departed Newark, ETA 14:30", time: "08:02 AM", status: "delivered" },
    { id: 2, to: "+1 555-0101", msg: "Incident reported: Minor delay at checkpoint", time: "09:15 AM", status: "delivered" },
    { id: 3, to: "+1 555-0102", msg: "TRP-002 arrived at destination safely", time: "09:31 AM", status: "delivered" },
  ]);

  const sendAlert = () => {
    if (!newMsg.trim()) return;
    setSent(prev => [...prev, { id: Date.now(), to: phone, msg: newMsg, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), status: "sent" }]);
    setNewMsg("");
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3">
        {alerts.filter(a => !a.read).map(a => (
          <div key={a.id} className={`flex items-start gap-3 p-3 rounded-xl ${a.type === "danger" ? "bg-red-500/10 border border-red-500/20" : a.type === "warning" ? "bg-amber-500/10 border border-amber-500/20" : "bg-blue-500/10 border border-blue-500/20"}`}>
            <span className="text-lg">{a.type === "danger" ? "🚨" : a.type === "warning" ? "⚠️" : "ℹ️"}</span>
            <div className="flex-1">
              <p className="text-sm text-white">{a.message}</p>
              <p className="text-xs text-gray-500 mt-0.5 font-mono">{a.time}</p>
            </div>
            <button onClick={() => onDismiss(a.id)} className="text-gray-600 hover:text-gray-300 text-xs">✕</button>
          </div>
        ))}
      </div>

      <div className="rounded-xl p-4" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
        <h3 className="text-xs text-gray-400 uppercase tracking-widest mb-3">Send Manual SMS Alert</h3>
        <input value={phone} onChange={e => setPhone(e.target.value)}
          className="w-full rounded-lg px-3 py-2 text-sm text-white mb-2"
          style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }}
          placeholder="Phone number" />
        <div className="flex gap-2">
          <input value={newMsg} onChange={e => setNewMsg(e.target.value)}
            onKeyDown={e => e.key === "Enter" && sendAlert()}
            className="flex-1 rounded-lg px-3 py-2 text-sm text-white"
            style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }}
            placeholder="Type message..." />
          <button onClick={sendAlert} className="px-4 py-2 rounded-lg text-sm font-semibold text-white"
            style={{ background: "linear-gradient(135deg,#3b82f6,#2563eb)" }}>Send</button>
        </div>
      </div>

      <div>
        <h3 className="text-xs text-gray-400 uppercase tracking-widest mb-2">Sent Messages</h3>
        <div className="space-y-2 max-h-52 overflow-y-auto">
          {[...sent].reverse().map(s => (
            <div key={s.id} className="flex items-start gap-3 p-3 rounded-lg" style={{ background: "rgba(255,255,255,0.03)" }}>
              <span className="text-green-400 text-xs mt-0.5 font-mono">✓</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-white truncate">{s.msg}</p>
                <p className="text-xs text-gray-500 font-mono">{s.to} · {s.time} · <span className="text-green-400">{s.status}</span></p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────

export default function CargoSystem() {
  const [currentUser, setCurrentUser] = useState(null);
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [loginError, setLoginError] = useState("");
  const [activeTab, setActiveTab] = useState("dashboard");
  const [trips, setTrips] = useState(INITIAL_TRIPS);
  const [alerts, setAlerts] = useState(MOCK_ALERTS);
  const [selectedTrip, setSelectedTrip] = useState(null);
  const [incidentTrip, setIncidentTrip] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [toast, setToast] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Simulate GPS movement
  useEffect(() => {
    if (!currentUser) return;
    const interval = setInterval(() => {
      setTrips(prev => prev.map(t =>
        t.status === "In Transit" ? { ...t, progress: Math.min(100, t.progress + 0.2), lat: t.lat + 0.001, lng: t.lng + 0.001 } : t
      ));
    }, 3000);
    return () => clearInterval(interval);
  }, [currentUser]);

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const handleLogin = () => {
    const user = USERS_DB.find(u => u.email === loginForm.email && u.password === loginForm.password);
    if (user) { setCurrentUser(user); setLoginError(""); }
    else setLoginError("Invalid credentials. Try admin@cargo.io / admin123");
  };

  const handleIncidentSubmit = (data) => {
    const newIncident = { ...data, id: `INC-${String(incidents.length + 1).padStart(3, "0")}`, reporter: currentUser.name };
    setIncidents(prev => [newIncident, ...prev]);
    setAlerts(prev => [{ id: Date.now(), type: "danger", message: `Incident reported on ${data.tripId}: ${data.type}`, time: data.time, read: false }, ...prev]);
    if (data.notify) showToast(`SMS alert sent to operations team for ${data.tripId}`, "success");
    else showToast("Incident logged successfully", "success");
    setIncidentTrip(null);
  };

  // ─── Login Screen ───────────────────────────────────────────────────────────
  if (!currentUser) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4" style={{ background: "linear-gradient(135deg,#060d1a 0%,#0d1f3c 50%,#060d1a 100%)", fontFamily: "'Courier New',monospace" }}>
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&family=Rajdhani:wght@400;600;700&display=swap');
          * { box-sizing: border-box; }
          input, select, textarea, button, option { font-family: inherit; }
          ::-webkit-scrollbar { width:4px } ::-webkit-scrollbar-track { background:transparent } ::-webkit-scrollbar-thumb { background:rgba(100,160,255,0.3); border-radius:2px }
          .glow-blue { box-shadow: 0 0 30px rgba(59,130,246,0.3) }
          @keyframes pulse-ring { 0%,100%{transform:scale(1);opacity:0.4} 50%{transform:scale(1.05);opacity:0.8} }
        `}</style>

        <div className="w-full max-w-sm">
          <div className="text-center mb-8">
            <div className="w-20 h-20 rounded-2xl mx-auto mb-4 flex items-center justify-center text-4xl glow-blue" style={{ background: "linear-gradient(135deg,#1e3a5f,#2563eb)", border: "1px solid rgba(100,160,255,0.3)" }}>
              🚛
            </div>
            <h1 className="text-3xl font-bold text-white" style={{ fontFamily: "Rajdhani,sans-serif", letterSpacing: "0.1em" }}>CARGO<span style={{ color: "#60a5fa" }}>TRACK</span></h1>
            <p className="text-gray-500 text-sm mt-1">Fleet Management System</p>
          </div>

          <div className="rounded-2xl p-6 space-y-4" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", backdropFilter: "blur(10px)" }}>
            <div>
              <label className="text-xs text-gray-400 uppercase tracking-widest mb-1 block">Email</label>
              <input value={loginForm.email} onChange={e => setLoginForm({ ...loginForm, email: e.target.value })}
                onKeyDown={e => e.key === "Enter" && handleLogin()}
                placeholder="admin@cargo.io"
                className="w-full rounded-xl px-4 py-3 text-white text-sm transition-all outline-none"
                style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }} />
            </div>
            <div>
              <label className="text-xs text-gray-400 uppercase tracking-widest mb-1 block">Password</label>
              <input type="password" value={loginForm.password} onChange={e => setLoginForm({ ...loginForm, password: e.target.value })}
                onKeyDown={e => e.key === "Enter" && handleLogin()}
                placeholder="••••••••"
                className="w-full rounded-xl px-4 py-3 text-white text-sm transition-all outline-none"
                style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }} />
            </div>
            {loginError && <p className="text-red-400 text-xs text-center">{loginError}</p>}
            <button onClick={handleLogin} className="w-full py-3 rounded-xl font-bold text-white text-sm transition-all hover:opacity-90 glow-blue"
              style={{ background: "linear-gradient(135deg,#2563eb,#1d4ed8)", border: "1px solid rgba(100,160,255,0.3)", fontFamily: "Rajdhani,sans-serif", letterSpacing: "0.1em", fontSize: "0.95rem" }}>
              SIGN IN
            </button>
            <div className="text-center text-xs text-gray-600 pt-2">
              Demo: admin@cargo.io / admin123
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ─── Main App Layout ────────────────────────────────────────────────────────
  const tabs = [
    { id: "dashboard", icon: "⬛", label: "Dashboard" },
    { id: "tracking", icon: "🛰", label: "Live Tracking" },
    { id: "trips", icon: "🚛", label: "Trips" },
    { id: "incidents", icon: "⚠️", label: "Incidents" },
    { id: "alerts", icon: "📱", label: "SMS Alerts" },
    { id: "users", icon: "👥", label: "Users" },
  ];

  const unreadAlerts = alerts.filter(a => !a.read).length;
  const activeTrips = trips.filter(t => t.status === "In Transit").length;

  return (
    <div className="flex min-h-screen" style={{ background: "#080f1e", fontFamily: "'Space Mono','Courier New',monospace", color: "white" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&family=Rajdhani:wght@400;600;700&display=swap');
        * { box-sizing:border-box }
        input,select,textarea,button,option { font-family:inherit }
        ::-webkit-scrollbar { width:4px } ::-webkit-scrollbar-track { background:transparent } ::-webkit-scrollbar-thumb { background:rgba(100,160,255,0.25); border-radius:2px }
        @keyframes fadeIn { from{opacity:0;transform:translateY(-8px)} to{opacity:1;transform:translateY(0)} }
        @keyframes slideIn { from{transform:translateX(-10px);opacity:0} to{transform:translateX(0);opacity:1} }
        .tab-btn:hover { background:rgba(255,255,255,0.07) !important }
      `}</style>

      {/* Sidebar */}
      <div className="flex flex-col transition-all duration-300" style={{ width: sidebarOpen ? 220 : 64, minWidth: sidebarOpen ? 220 : 64, background: "#090f1d", borderRight: "1px solid rgba(255,255,255,0.06)" }}>
        <div className="flex items-center gap-2 px-4 py-5 border-b" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
          <span className="text-2xl">🚛</span>
          {sidebarOpen && <span className="font-bold text-blue-400" style={{ fontFamily: "Rajdhani,sans-serif", letterSpacing: "0.08em", fontSize: "1.1rem" }}>CARGOTRACK</span>}
        </div>

        <nav className="flex-1 p-2 space-y-1 mt-2">
          {tabs.map(t => (
            <button key={t.id} onClick={() => setActiveTab(t.id)} className={`tab-btn w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all text-sm ${activeTab === t.id ? "text-white" : "text-gray-500"}`}
              style={activeTab === t.id ? { background: "rgba(59,130,246,0.2)", border: "1px solid rgba(59,130,246,0.3)" } : { background: "transparent", border: "1px solid transparent" }}>
              <span className="text-base flex-shrink-0">{t.icon}</span>
              {sidebarOpen && <span className="truncate">{t.label}</span>}
              {sidebarOpen && t.id === "alerts" && unreadAlerts > 0 && <span className="ml-auto text-xs bg-red-500 text-white rounded-full w-4 h-4 flex items-center justify-center">{unreadAlerts}</span>}
            </button>
          ))}
        </nav>

        <div className="p-3 border-t" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
          <div className="flex items-center gap-2 p-2 rounded-xl" style={{ background: "rgba(255,255,255,0.04)" }}>
            <div className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-white flex-shrink-0" style={{ background: "linear-gradient(135deg,#2563eb,#3b82f6)" }}>{currentUser.avatar}</div>
            {sidebarOpen && (
              <div className="flex-1 min-w-0">
                <p className="text-xs text-white truncate font-bold">{currentUser.name}</p>
                <p className="text-xs text-gray-500 truncate">{currentUser.role}</p>
              </div>
            )}
            {sidebarOpen && <button onClick={() => setCurrentUser(null)} className="text-gray-600 hover:text-red-400 text-xs ml-auto" title="Logout">⏻</button>}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <div className="flex items-center gap-3 px-6 py-4 border-b" style={{ borderColor: "rgba(255,255,255,0.06)", background: "rgba(0,0,0,0.2)" }}>
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="text-gray-400 hover:text-white text-lg">☰</button>
          <div className="flex-1">
            <h1 className="text-base font-bold text-white" style={{ fontFamily: "Rajdhani,sans-serif", letterSpacing: "0.05em" }}>
              {tabs.find(t => t.id === activeTab)?.label.toUpperCase()}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs" style={{ background: "rgba(16,185,129,0.15)", border: "1px solid rgba(16,185,129,0.3)" }}>
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-emerald-400 font-mono">{activeTrips} ACTIVE</span>
            </div>
            <div className="text-xs text-gray-500 font-mono hidden sm:block">{new Date().toLocaleDateString()} {new Date().toLocaleTimeString()}</div>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-6">

          {/* ── DASHBOARD ──────────────────────────────────────────────────── */}
          {activeTab === "dashboard" && (
            <div className="space-y-6" style={{ animation: "slideIn 0.3s ease" }}>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard icon="🚛" label="Active Trips" value={activeTrips} sub="Currently in transit" color="bg-blue-500/20" />
                <StatCard icon="✅" label="Completed Today" value={trips.filter(t => t.status === "Completed").length} sub="All delivered" color="bg-emerald-500/20" />
                <StatCard icon="⚠️" label="Incidents" value={incidents.length} sub={incidents.length > 0 ? "Requires attention" : "All clear"} color="bg-amber-500/20" />
                <StatCard icon="📱" label="SMS Sent" value="3" sub="Alerts dispatched" color="bg-purple-500/20" />
              </div>

              <div className="grid lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-sm font-bold text-gray-300 uppercase tracking-widest">Live Map Overview</h2>
                    <button onClick={() => setActiveTab("tracking")} className="text-xs text-blue-400 hover:text-blue-300">Full View →</button>
                  </div>
                  <GPSMap trips={trips} selectedTrip={selectedTrip} onSelect={setSelectedTrip} />
                </div>

                <div>
                  <h2 className="text-sm font-bold text-gray-300 uppercase tracking-widest mb-3">Recent Activity</h2>
                  <div className="space-y-2">
                    {[
                      { icon: "✅", text: "TRP-002 delivered", sub: "09:31 AM", color: "text-emerald-400" },
                      { icon: "🚛", text: "TRP-001 departed Newark", sub: "08:02 AM", color: "text-blue-400" },
                      { icon: "⚠️", text: "Incident on TRP-002", sub: "08:15 AM", color: "text-amber-400" },
                      { icon: "📱", text: "SMS sent to ops team", sub: "08:16 AM", color: "text-purple-400" },
                      { icon: "🗓", text: "TRP-003 scheduled", sub: "Yesterday", color: "text-gray-400" },
                    ].map((a, i) => (
                      <div key={i} className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                        <span className={`text-base ${a.color}`}>{a.icon}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-white truncate">{a.text}</p>
                          <p className="text-xs text-gray-500 font-mono">{a.sub}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <h2 className="text-sm font-bold text-gray-300 uppercase tracking-widest mb-3">Active Trips Overview</h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  {trips.filter(t => t.status === "In Transit").map(t => (
                    <div key={t.id} className="p-4 rounded-xl" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(59,130,246,0.2)" }}>
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-mono text-blue-400 font-bold text-sm">{t.id}</span>
                        <StatusBadge status={t.status} />
                      </div>
                      <p className="text-xs text-gray-400 mb-1">{t.origin} → {t.destination}</p>
                      <div className="w-full rounded-full h-1.5 mb-1" style={{ background: "rgba(255,255,255,0.1)" }}>
                        <div className="h-1.5 rounded-full bg-blue-500 transition-all" style={{ width: `${t.progress}%` }} />
                      </div>
                      <div className="flex justify-between text-xs text-gray-500">
                        <span>{t.driver}</span>
                        <span>{Math.round(t.progress)}% · ETA {t.eta.split(" ")[1]}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── LIVE TRACKING ────────────────────────────────────────────────── */}
          {activeTab === "tracking" && (
            <div className="space-y-4" style={{ animation: "slideIn 0.3s ease" }}>
              <GPSMap trips={trips} selectedTrip={selectedTrip} onSelect={setSelectedTrip} />
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {trips.filter(t => t.status === "In Transit").map(t => (
                  <div key={t.id} onClick={() => setSelectedTrip(selectedTrip?.id === t.id ? null : t)}
                    className="p-4 rounded-xl cursor-pointer transition-all"
                    style={{ background: selectedTrip?.id === t.id ? "rgba(59,130,246,0.15)" : "rgba(255,255,255,0.04)", border: selectedTrip?.id === t.id ? "1px solid rgba(59,130,246,0.5)" : "1px solid rgba(255,255,255,0.06)" }}>
                    <div className="flex justify-between items-start mb-2">
                      <span className="font-mono text-blue-400 font-bold text-sm">{t.id}</span>
                      <div className="flex items-center gap-1"><div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /><span className="text-xs text-emerald-400">LIVE</span></div>
                    </div>
                    <p className="text-xs text-gray-400 mb-1 truncate">{t.cargo}</p>
                    <p className="text-xs text-gray-500 mb-2 truncate">{t.origin} → {t.destination}</p>
                    <div className="w-full rounded-full h-1 mb-1" style={{ background: "rgba(255,255,255,0.1)" }}>
                      <div className="h-1 rounded-full transition-all" style={{ width: `${t.progress}%`, background: "linear-gradient(90deg,#3b82f6,#60a5fa)" }} />
                    </div>
                    <div className="flex justify-between text-xs text-gray-500">
                      <span>{Math.round(t.progress)}%</span>
                      <span>ETA {t.eta.split(" ")[1]}</span>
                    </div>
                    <div className="text-xs text-gray-600 mt-1 font-mono">GPS: {t.lat.toFixed(3)}, {t.lng.toFixed(3)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── TRIPS ────────────────────────────────────────────────────────── */}
          {activeTab === "trips" && (
            <div className="space-y-4" style={{ animation: "slideIn 0.3s ease" }}>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-gray-300 uppercase tracking-widest">All Trips · {trips.length} Total</h2>
                <div className="flex gap-2">
                  {["All", "In Transit", "Completed", "Scheduled"].map(f => (
                    <button key={f} className="px-3 py-1.5 rounded-lg text-xs transition-all text-gray-400 hover:text-white"
                      style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}>{f}</button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                {trips.map(t => (
                  <div key={t.id} className="p-4 rounded-xl" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}>
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <div className="w-10 h-10 rounded-lg flex items-center justify-center text-lg flex-shrink-0" style={{ background: "rgba(59,130,246,0.15)" }}>🚛</div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-bold text-blue-400">{t.id}</span>
                            <StatusBadge status={t.status} />
                          </div>
                          <p className="text-xs text-gray-400 mt-0.5">{t.origin} → {t.destination}</p>
                        </div>
                      </div>
                      <div className="hidden sm:block text-center">
                        <p className="text-xs text-gray-500">Driver</p>
                        <p className="text-sm text-white">{t.driver}</p>
                      </div>
                      <div className="hidden sm:block text-center">
                        <p className="text-xs text-gray-500">Cargo</p>
                        <p className="text-sm text-white">{t.cargo}</p>
                      </div>
                      <div className="hidden md:block text-center">
                        <p className="text-xs text-gray-500">Weight</p>
                        <p className="text-sm text-white">{t.weight}</p>
                      </div>
                      <div className="text-center">
                        <p className="text-xs text-gray-500">Progress</p>
                        <p className="text-sm text-white font-mono">{Math.round(t.progress)}%</p>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => { setSelectedTrip(t); setActiveTab("tracking"); }}
                          className="px-3 py-1.5 rounded-lg text-xs text-blue-400 hover:bg-blue-500/20 transition"
                          style={{ border: "1px solid rgba(59,130,246,0.3)" }}>Track</button>
                        <button onClick={() => setIncidentTrip(t)}
                          className="px-3 py-1.5 rounded-lg text-xs text-red-400 hover:bg-red-500/20 transition"
                          style={{ border: "1px solid rgba(239,68,68,0.3)" }}>Report</button>
                      </div>
                    </div>

                    {t.status === "In Transit" && (
                      <div className="mt-3">
                        <div className="w-full rounded-full h-1.5" style={{ background: "rgba(255,255,255,0.08)" }}>
                          <div className="h-1.5 rounded-full transition-all" style={{ width: `${t.progress}%`, background: "linear-gradient(90deg,#3b82f6,#60a5fa)" }} />
                        </div>
                        <div className="flex justify-between text-xs text-gray-600 mt-1">
                          <span>{t.startTime}</span>
                          <span>ETA {t.eta}</span>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── INCIDENTS ────────────────────────────────────────────────────── */}
          {activeTab === "incidents" && (
            <div className="space-y-4" style={{ animation: "slideIn 0.3s ease" }}>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-gray-300 uppercase tracking-widest">Incident Reports · {incidents.length} Logged</h2>
                {trips.filter(t => t.status !== "Completed").length > 0 && (
                  <button onClick={() => setIncidentTrip(trips[0])}
                    className="px-4 py-2 rounded-xl text-sm font-bold text-white"
                    style={{ background: "linear-gradient(135deg,#ef4444,#dc2626)", border: "1px solid rgba(239,68,68,0.3)" }}>
                    + New Incident
                  </button>
                )}
              </div>

              {incidents.length === 0 ? (
                <div className="text-center py-20" style={{ border: "1px dashed rgba(255,255,255,0.1)", borderRadius: "1rem" }}>
                  <p className="text-5xl mb-4">✅</p>
                  <p className="text-gray-400">No incidents reported</p>
                  <p className="text-gray-600 text-sm mt-1">All trips are running smoothly</p>
                  <button onClick={() => setIncidentTrip(trips[0])} className="mt-4 px-4 py-2 rounded-xl text-sm text-red-400 hover:bg-red-500/10 transition"
                    style={{ border: "1px solid rgba(239,68,68,0.3)" }}>Report an Incident</button>
                </div>
              ) : (
                <div className="space-y-3">
                  {incidents.map(inc => (
                    <div key={inc.id} className="p-4 rounded-xl" style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.2)" }}>
                      <div className="flex items-start gap-3">
                        <span className="text-2xl">⚠️</span>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-bold text-red-400">{inc.id}</span>
                            <span className="font-mono text-gray-400 text-sm">{inc.tripId}</span>
                            <span className={`px-2 py-0.5 rounded text-xs font-semibold ${inc.severity === "Critical" ? "bg-red-600/30 text-red-300" : inc.severity === "High" ? "bg-orange-600/30 text-orange-300" : inc.severity === "Medium" ? "bg-amber-600/30 text-amber-300" : "bg-blue-600/30 text-blue-300"}`}>{inc.severity}</span>
                          </div>
                          <p className="text-white font-semibold mt-1">{inc.type}</p>
                          {inc.description && <p className="text-gray-400 text-sm mt-0.5">{inc.description}</p>}
                          <div className="flex gap-4 mt-2 text-xs text-gray-600 font-mono">
                            <span>By: {inc.reporter}</span>
                            <span>{inc.time}</span>
                            {inc.notify && <span className="text-purple-400">SMS sent ✓</span>}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── SMS ALERTS ───────────────────────────────────────────────────── */}
          {activeTab === "alerts" && (
            <div style={{ animation: "slideIn 0.3s ease" }}>
              <h2 className="text-sm font-bold text-gray-300 uppercase tracking-widest mb-4">SMS Alerts & Notifications</h2>
              <SMSPanel alerts={alerts} onDismiss={id => setAlerts(prev => prev.map(a => a.id === id ? { ...a, read: true } : a))} />
            </div>
          )}

          {/* ── USERS ────────────────────────────────────────────────────────── */}
          {activeTab === "users" && (
            <div className="space-y-4" style={{ animation: "slideIn 0.3s ease" }}>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-gray-300 uppercase tracking-widest">User Accounts · {USERS_DB.length} Total</h2>
                <button className="px-4 py-2 rounded-xl text-sm font-bold text-white"
                  style={{ background: "linear-gradient(135deg,#2563eb,#1d4ed8)", border: "1px solid rgba(59,130,246,0.3)" }}>
                  + Add User
                </button>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {USERS_DB.map(u => (
                  <div key={u.id} className="p-5 rounded-2xl" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
                    <div className="flex items-center gap-4 mb-4">
                      <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-xl font-bold text-white" style={{ background: "linear-gradient(135deg,#1e3a5f,#2563eb)" }}>{u.avatar}</div>
                      <div>
                        <p className="font-bold text-white">{u.name}</p>
                        <p className="text-xs text-gray-500 font-mono">{u.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className={`px-3 py-1 rounded-lg text-xs font-semibold ${u.role === "Admin" ? "bg-purple-500/20 text-purple-300" : u.role === "Driver" ? "bg-blue-500/20 text-blue-300" : "bg-emerald-500/20 text-emerald-300"}`}>{u.role}</span>
                      <div className="flex items-center gap-1.5 text-xs text-emerald-400">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />Active
                      </div>
                    </div>
                    <div className="mt-3 pt-3 border-t" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
                      <p className="text-xs text-gray-600">Trips: {trips.filter(t => t.driver === u.name).length} · Incidents: {incidents.filter(i => i.reporter === u.name).length}</p>
                    </div>
                    {u.id === currentUser.id && <div className="mt-2 text-xs text-blue-400 font-mono">← You are logged in as this user</div>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Incident Modal */}
      {incidentTrip && <IncidentModal trip={incidentTrip} onClose={() => setIncidentTrip(null)} onSubmit={handleIncidentSubmit} />}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-5 py-3 rounded-xl text-sm font-semibold text-white shadow-2xl"
          style={{ background: toast.type === "success" ? "linear-gradient(135deg,#059669,#047857)" : "linear-gradient(135deg,#dc2626,#b91c1c)", animation: "fadeIn 0.3s ease", border: "1px solid rgba(255,255,255,0.2)" }}>
          {toast.type === "success" ? "✓" : "✕"} {toast.msg}
        </div>
      )}
    </div>
  );
}
