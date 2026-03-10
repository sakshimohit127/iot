import { useState, useEffect, useRef } from "react";

const SENSOR_COUNT = 4;
const HISTORY_LEN = 30;

function generateSensorData(prev) {
  const heartRate = Math.round(60 + Math.random() * 40 + (prev?.heartRate ? (prev.heartRate - 80) * 0.3 : 0));
  const accelX = parseFloat((Math.random() * 4 - 2).toFixed(2));
  const accelY = parseFloat((Math.random() * 4 - 2).toFixed(2));
  const accelZ = parseFloat((9.8 + Math.random() * 0.4 - 0.2).toFixed(2));
  const magnitude = parseFloat(Math.sqrt(accelX ** 2 + accelY ** 2 + accelZ ** 2).toFixed(2));
  const temperature = parseFloat((36.5 + Math.random() * 1.5 - 0.5).toFixed(1));
  const fallDetected = magnitude > 11.5 || magnitude < 7.5;
  const stepCount = (prev?.stepCount || 0) + (Math.random() > 0.7 ? Math.floor(Math.random() * 3) : 0);
  return { heartRate, accelX, accelY, accelZ, magnitude, temperature, fallDetected, stepCount, timestamp: Date.now() };
}

function Sparkline({ data, color, min, max }) {
  const w = 120, h = 36;
  if (!data || data.length < 2) return null;
  const range = max - min || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((v - min) / range) * h;
    return `${x},${y}`;
  }).join(" ");
  return (
    <svg width={w} height={h} style={{ display: "block" }}>
      <defs>
        <linearGradient id={`sg-${color}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Ring({ value, max, color, size = 56 }) {
  const r = (size - 8) / 2;
  const circ = 2 * Math.PI * r;
  const filled = (value / max) * circ;
  return (
    <svg width={size} height={size}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="5" />
      <circle
        cx={size / 2} cy={size / 2} r={r}
        fill="none" stroke={color} strokeWidth="5"
        strokeDasharray={`${filled} ${circ}`}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: "stroke-dasharray 0.5s ease" }}
      />
    </svg>
  );
}

const PALETTE = {
  bg: "#0a0c10",
  card: "#111318",
  border: "#1e2229",
  accent1: "#00e5ff",
  accent2: "#ff4f7b",
  accent3: "#7fff6e",
  accent4: "#ffb830",
  muted: "#4a5568",
  text: "#e2e8f0",
  textDim: "#718096",
};

export default function FallGuardDashboard() {
  const [data, setData] = useState(generateSensorData(null));
  const [history, setHistory] = useState({ hr: [], mag: [], temp: [] });
  const [alerts, setAlerts] = useState([]);
  const [live, setLive] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const intervalRef = useRef(null);
  const elapsedRef = useRef(null);

  useEffect(() => {
    elapsedRef.current = setInterval(() => setElapsed(e => e + 1), 1000);
    return () => clearInterval(elapsedRef.current);
  }, []);

  useEffect(() => {
    if (!live) { clearInterval(intervalRef.current); return; }
    intervalRef.current = setInterval(() => {
      setData(prev => {
        const next = generateSensorData(prev);
        setHistory(h => ({
          hr: [...h.hr.slice(-HISTORY_LEN + 1), next.heartRate],
          mag: [...h.mag.slice(-HISTORY_LEN + 1), next.magnitude],
          temp: [...h.temp.slice(-HISTORY_LEN + 1), next.temperature],
        }));
        if (next.fallDetected) {
          const msg = `⚠ Fall detected! Accel: ${next.magnitude}g`;
          setAlerts(a => [{ msg, time: new Date().toLocaleTimeString() }, ...a.slice(0, 4)]);
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(intervalRef.current);
  }, [live]);

  const uptime = `${String(Math.floor(elapsed / 3600)).padStart(2, "0")}:${String(Math.floor((elapsed % 3600) / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;

  return (
    <div style={{
      minHeight: "100vh", background: PALETTE.bg, fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
      color: PALETTE.text, padding: "0", margin: 0, boxSizing: "border-box",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@300;400;600;700&family=Syne:wght@700;800&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 4px; } ::-webkit-scrollbar-track { background: #111; } ::-webkit-scrollbar-thumb { background: #333; }
        @keyframes pulse { 0%,100% { opacity:1; } 50% { opacity:0.3; } }
        @keyframes blink { 0%,100% { opacity:1; } 50% { opacity:0; } }
        @keyframes fadeIn { from { opacity:0; transform:translateY(-6px); } to { opacity:1; transform:none; } }
        @keyframes scanline {
          0% { transform: translateY(-100%); }
          100% { transform: translateY(100vh); }
        }
        .live-dot { animation: pulse 1.4s ease-in-out infinite; }
        .alert-row { animation: fadeIn 0.3s ease; }
        .card-hover { transition: border-color 0.2s, box-shadow 0.2s; }
        .card-hover:hover { border-color: rgba(0,229,255,0.2) !important; box-shadow: 0 0 24px rgba(0,229,255,0.05); }
      `}</style>

      {/* Scanline overlay */}
      <div style={{
        position: "fixed", top: 0, left: 0, right: 0, bottom: 0, pointerEvents: "none", zIndex: 999,
        background: "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.03) 2px, rgba(0,0,0,0.03) 4px)",
      }} />

      {/* Header */}
      <div style={{
        borderBottom: `1px solid ${PALETTE.border}`, padding: "16px 28px",
        display: "flex", alignItems: "center", justifyContent: "space-between",
        background: "rgba(17,19,24,0.9)", backdropFilter: "blur(10px)",
        position: "sticky", top: 0, zIndex: 100,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 8,
            background: `linear-gradient(135deg, ${PALETTE.accent1}22, ${PALETTE.accent1}44)`,
            border: `1px solid ${PALETTE.accent1}44`,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 18
          }}>🛡</div>
          <div>
            <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 17, fontWeight: 800, letterSpacing: "0.04em", color: "#fff" }}>
              FALL<span style={{ color: PALETTE.accent1 }}>GUARD</span>
            </div>
            <div style={{ fontSize: 9, color: PALETTE.textDim, letterSpacing: "0.15em", textTransform: "uppercase" }}>IoT Patient Monitor · STM32</div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 9, color: PALETTE.textDim, letterSpacing: "0.1em" }}>UPTIME</div>
            <div style={{ fontSize: 13, color: PALETTE.accent1, fontWeight: 600 }}>{uptime}</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div className="live-dot" style={{
              width: 8, height: 8, borderRadius: "50%",
              background: live ? PALETTE.accent3 : PALETTE.muted,
            }} />
            <button onClick={() => setLive(l => !l)} style={{
              background: "none", border: `1px solid ${live ? PALETTE.accent3 + "44" : PALETTE.border}`,
              color: live ? PALETTE.accent3 : PALETTE.textDim, padding: "4px 12px",
              borderRadius: 4, cursor: "pointer", fontSize: 10, letterSpacing: "0.12em", fontFamily: "inherit",
            }}>
              {live ? "LIVE" : "PAUSED"}
            </button>
          </div>
        </div>
      </div>

      <div style={{ padding: "20px 28px", maxWidth: 1100, margin: "0 auto" }}>

        {/* Fall Alert Banner */}
        {data.fallDetected && (
          <div style={{
            background: `${PALETTE.accent2}18`, border: `1px solid ${PALETTE.accent2}55`,
            borderRadius: 8, padding: "12px 18px", marginBottom: 20,
            display: "flex", alignItems: "center", gap: 12,
            animation: "fadeIn 0.3s ease",
          }}>
            <span style={{ fontSize: 20 }}>🚨</span>
            <div>
              <div style={{ color: PALETTE.accent2, fontWeight: 700, fontSize: 13, letterSpacing: "0.08em" }}>FALL DETECTED</div>
              <div style={{ color: PALETTE.textDim, fontSize: 11, marginTop: 2 }}>Acceleration threshold exceeded · Magnitude: {data.magnitude}g</div>
            </div>
            <div style={{ marginLeft: "auto", fontSize: 10, color: PALETTE.textDim }}>{new Date().toLocaleTimeString()}</div>
          </div>
        )}

        {/* Primary Metrics */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, marginBottom: 20 }}>
          {[
            { label: "HEART RATE", value: data.heartRate, unit: "bpm", color: PALETTE.accent2, spark: history.hr, min: 55, max: 110, icon: "♥", ring: data.heartRate, ringMax: 120 },
            { label: "ACCEL MAG", value: data.magnitude, unit: "g", color: PALETTE.accent1, spark: history.mag, min: 6, max: 14, icon: "◈", ring: data.magnitude, ringMax: 15 },
            { label: "BODY TEMP", value: data.temperature, unit: "°C", color: PALETTE.accent4, spark: history.temp, min: 36, max: 38.5, icon: "⊕", ring: (data.temperature - 35), ringMax: 5 },
            { label: "STEPS", value: data.stepCount, unit: "steps", color: PALETTE.accent3, spark: null, icon: "⬡", ring: data.stepCount % 1000, ringMax: 1000 },
          ].map((m, i) => (
            <div key={i} className="card-hover" style={{
              background: PALETTE.card, border: `1px solid ${PALETTE.border}`,
              borderRadius: 10, padding: "16px", position: "relative", overflow: "hidden",
            }}>
              <div style={{
                position: "absolute", top: 0, left: 0, right: 0, height: 2,
                background: `linear-gradient(90deg, transparent, ${m.color}88, transparent)`,
              }} />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                <div>
                  <div style={{ fontSize: 9, color: PALETTE.textDim, letterSpacing: "0.15em", marginBottom: 6 }}>{m.label}</div>
                  <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
                    <span style={{ fontSize: 28, fontWeight: 700, color: m.color, lineHeight: 1 }}>{m.value}</span>
                    <span style={{ fontSize: 11, color: PALETTE.textDim }}>{m.unit}</span>
                  </div>
                </div>
                <Ring value={m.ring} max={m.ringMax} color={m.color} size={52} />
              </div>
              {m.spark && <Sparkline data={m.spark} color={m.color} min={m.min} max={m.max} />}
              {!m.spark && (
                <div style={{ fontSize: 10, color: PALETTE.textDim, marginTop: 6 }}>
                  Today's goal: <span style={{ color: m.color }}>1,000 steps</span>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Middle Row */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14, marginBottom: 20 }}>

          {/* Accelerometer XYZ */}
          <div className="card-hover" style={{ background: PALETTE.card, border: `1px solid ${PALETTE.border}`, borderRadius: 10, padding: 18 }}>
            <div style={{ fontSize: 9, color: PALETTE.textDim, letterSpacing: "0.15em", marginBottom: 14 }}>ACCELEROMETER · XYZ AXIS</div>
            {[
              { axis: "X", val: data.accelX, color: PALETTE.accent2 },
              { axis: "Y", val: data.accelY, color: PALETTE.accent1 },
              { axis: "Z", val: data.accelZ, color: PALETTE.accent3 },
            ].map(({ axis, val, color }) => (
              <div key={axis} style={{ marginBottom: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
                  <span style={{ fontSize: 10, color: PALETTE.textDim }}>AXIS {axis}</span>
                  <span style={{ fontSize: 11, color, fontWeight: 600 }}>{val > 0 ? "+" : ""}{val} m/s²</span>
                </div>
                <div style={{ background: "rgba(255,255,255,0.06)", borderRadius: 2, height: 4, overflow: "hidden" }}>
                  <div style={{
                    height: "100%", width: `${Math.min(100, Math.abs(val) / 12 * 100)}%`,
                    background: color, borderRadius: 2,
                    transition: "width 0.4s ease",
                    marginLeft: val < 0 ? "auto" : 0,
                  }} />
                </div>
              </div>
            ))}
            <div style={{ marginTop: 14, paddingTop: 12, borderTop: `1px solid ${PALETTE.border}` }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ fontSize: 9, color: PALETTE.textDim }}>RESULTANT MAGNITUDE</span>
                <span style={{ fontSize: 12, color: data.fallDetected ? PALETTE.accent2 : PALETTE.accent1, fontWeight: 700 }}>
                  {data.magnitude}g {data.fallDetected ? "⚠" : "✓"}
                </span>
              </div>
            </div>
          </div>

          {/* Patient Status */}
          <div className="card-hover" style={{ background: PALETTE.card, border: `1px solid ${PALETTE.border}`, borderRadius: 10, padding: 18 }}>
            <div style={{ fontSize: 9, color: PALETTE.textDim, letterSpacing: "0.15em", marginBottom: 14 }}>PATIENT STATUS</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {[
                { label: "Fall Risk", value: data.fallDetected ? "HIGH" : data.magnitude > 10 ? "MEDIUM" : "LOW", color: data.fallDetected ? PALETTE.accent2 : data.magnitude > 10 ? PALETTE.accent4 : PALETTE.accent3 },
                { label: "Activity", value: data.magnitude > 10.5 ? "Active" : data.magnitude > 9.5 ? "Walking" : "Resting", color: PALETTE.accent1 },
                { label: "Fever", value: data.temperature > 37.5 ? "Yes" : "No", color: data.temperature > 37.5 ? PALETTE.accent2 : PALETTE.accent3 },
                { label: "HR Status", value: data.heartRate > 100 ? "Elevated" : data.heartRate < 65 ? "Low" : "Normal", color: data.heartRate > 100 ? PALETTE.accent4 : PALETTE.accent3 },
              ].map(({ label, value, color }) => (
                <div key={label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 11, color: PALETTE.textDim }}>{label}</span>
                  <span style={{
                    fontSize: 10, color, fontWeight: 700, letterSpacing: "0.08em",
                    background: `${color}18`, padding: "3px 8px", borderRadius: 3,
                    border: `1px solid ${color}33`,
                  }}>{value}</span>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 16, textAlign: "center" }}>
              <div style={{ fontSize: 32 }}>
                {data.fallDetected ? "🚨" : data.magnitude > 10 ? "🟡" : "🟢"}
              </div>
              <div style={{ fontSize: 9, color: PALETTE.textDim, marginTop: 4, letterSpacing: "0.1em" }}>
                {data.fallDetected ? "EMERGENCY" : "MONITORING ACTIVE"}
              </div>
            </div>
          </div>

          {/* Alert Log */}
          <div className="card-hover" style={{ background: PALETTE.card, border: `1px solid ${PALETTE.border}`, borderRadius: 10, padding: 18 }}>
            <div style={{ fontSize: 9, color: PALETTE.textDim, letterSpacing: "0.15em", marginBottom: 14 }}>ALERT LOG</div>
            {alerts.length === 0 ? (
              <div style={{ color: PALETTE.textDim, fontSize: 11, textAlign: "center", marginTop: 30 }}>
                <div style={{ fontSize: 24, marginBottom: 8 }}>✓</div>
                No alerts recorded
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {alerts.map((a, i) => (
                  <div key={i} className="alert-row" style={{
                    background: `${PALETTE.accent2}0f`, border: `1px solid ${PALETTE.accent2}22`,
                    borderRadius: 6, padding: "8px 10px",
                  }}>
                    <div style={{ fontSize: 10, color: PALETTE.accent2 }}>{a.msg}</div>
                    <div style={{ fontSize: 9, color: PALETTE.textDim, marginTop: 2 }}>{a.time}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div style={{
          borderTop: `1px solid ${PALETTE.border}`, paddingTop: 14,
          display: "flex", justifyContent: "space-between", alignItems: "center",
        }}>
          <div style={{ fontSize: 9, color: PALETTE.muted, letterSpacing: "0.1em" }}>
            FALLGUARD v1.0 · STM32-BASED IoT SYSTEM · SIMULATED DATA STREAM
          </div>
          <div style={{ fontSize: 9, color: PALETTE.muted }}>
            Last update: <span style={{ color: PALETTE.accent1 }}>{new Date(data.timestamp).toLocaleTimeString()}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
