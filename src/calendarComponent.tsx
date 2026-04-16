import * as React from "react";

export interface PipelineEvent {
  pipeline_id: string;
  pipeline_name: string;
  domain: string;
  sub_domain: string;
  schedule_id: string;
  frequency: string;
  start_time_utc: string;
  estimated_minutes: number;
  end_time_utc: string;
  source_timezone: string;
  run_status: string;
  schedule_end_date: string | null;
}

interface CalendarProps {
  data: PipelineEvent[];
  width: number;
  height: number;
}

// ── Timezone Options ──
const TZ_OPTIONS = [
  { label: "Atlantic (AST/ADT)", value: "America/Halifax" },
  { label: "Eastern (EST/EDT)", value: "America/New_York" },
  { label: "Central (CST/CDT)", value: "America/Chicago" },
  { label: "Mountain (MST/MDT)", value: "America/Denver" },
  { label: "Pacific (PST/PDT)", value: "America/Los_Angeles" },
  { label: "UTC", value: "UTC" },
  { label: "London (GMT/BST)", value: "Europe/London" },
  { label: "Paris (CET/CEST)", value: "Europe/Paris" },
  { label: "India (IST)", value: "Asia/Kolkata" },
  { label: "Tokyo (JST)", value: "Asia/Tokyo" },
  { label: "Sydney (AEST/AEDT)", value: "Australia/Sydney" },
];

// ── Color Schemes ──
const FREQ_COLORS = {
  Cron:    { bg: "#EDE9FE", border: "#8B5CF6", text: "#5B21B6" },
  Daily:   { bg: "#ECFEFF", border: "#0891B2", text: "#155E75" },
  Weekly:  { bg: "#F1F5F9", border: "#64748B", text: "#1E293B" },
  Monthly: { bg: "#EFEBE9", border: "#92400E", text: "#78350F" },
};

const STATUS_COLORS = {
  Scheduled: { bg: "#F3F4F6", border: "#9CA3AF", text: "#4B5563", dot: "#9CA3AF" },
  Success:   { bg: "#D1FAE5", border: "#10B981", text: "#065F46", dot: "#10B981" },
  Failed:    { bg: "#FEE2E2", border: "#EF4444", text: "#991B1B", dot: "#EF4444" },
  Overrun:   { bg: "#FEF3C7", border: "#F59E0B", text: "#92400E", dot: "#F59E0B" },
};
const LEGEND_STATUSES = ["Success", "Failed", "Overrun"];

// ── Helpers ──
const formatTime = (utcStr, tz) => {
  const d = new Date(utcStr);
  return d.toLocaleTimeString("en-US", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false });
};

const formatDate = (utcStr, tz) => {
  const d = new Date(utcStr);
  return d.toLocaleDateString("en-US", { timeZone: tz, month: "short", day: "numeric" });
};

const getDateInTz = (utcStr, tz) => {
  const d = new Date(utcStr);
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d);
  const y = parts.find(p => p.type === "year").value;
  const m = parts.find(p => p.type === "month").value;
  const day = parts.find(p => p.type === "day").value;
  return `${y}-${m}-${day}`;
};

const getHourFraction = (utcStr, tz) => {
  const d = new Date(utcStr);
  const h = parseInt(d.toLocaleTimeString("en-US", { timeZone: tz, hour: "2-digit", hour12: false }));
  const m = parseInt(d.toLocaleTimeString("en-US", { timeZone: tz, minute: "2-digit" }));
  return h + m / 60;
};

const getDaysInRange = (startDate, count) => {
  const days = [];
  const d = new Date(startDate + "T12:00:00Z");
  for (let i = 0; i < count; i++) {
    const nd = new Date(d);
    nd.setUTCDate(nd.getUTCDate() + i);
    days.push(nd.toISOString().slice(0, 10));
  }
  return days;
};

const getMonthDays = (yearMonth) => {
  const [y, m] = yearMonth.split("-").map(Number);
  const firstDay = new Date(Date.UTC(y, m - 1, 1));
  let startDow = firstDay.getUTCDay();
  startDow = startDow === 0 ? 6 : startDow - 1;
  const startDate = new Date(firstDay);
  startDate.setUTCDate(startDate.getUTCDate() - startDow);
  return getDaysInRange(startDate.toISOString().slice(0, 10), 42);
};

const today = new Date().toISOString().slice(0, 10);

// ── Expiring Schedules Detection ──
const getExpiringSchedules = (data) => {
  const now = new Date();
  const thirtyDays = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const seen = new Map();
  data.forEach(d => {
    if (d.schedule_end_date) {
      const key = `${d.pipeline_id}_${d.schedule_id}`;
      if (!seen.has(key)) {
        const endDate = new Date(d.schedule_end_date);
        if (endDate <= thirtyDays && endDate > now) {
          const daysLeft = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
          seen.set(key, { ...d, daysLeft, endDate });
        }
      }
    }
  });
  return Array.from(seen.values()).sort((a, b) => a.daysLeft - b.daysLeft);
};

// ── Expiring Alert Banner ──
const ExpiringBanner = ({ expiring, onDismiss }) => {
  if (!expiring.length) return null;

  return (
    <div style={{
      background: "#FFFBF5",
      border: "1px solid #F5D0A9",
      borderRadius: 10,
      padding: "14px 18px",
      marginBottom: 16,
      fontFamily: "'Segoe UI', sans-serif",
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontWeight: 700, fontSize: 14, color: "#92400E" }}>
            Schedules Expiring Within 30 Days
          </span>
          <span style={{
            background: "#92400E", color: "#fff", fontSize: 11, fontWeight: 700,
            padding: "2px 8px", borderRadius: 10
          }}>
            {expiring.length}
          </span>
        </div>
        <button onClick={onDismiss} style={{
          background: "none", border: "none", cursor: "pointer",
          fontSize: 18, color: "#9CA3AF", padding: 4
        }}>×</button>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {expiring.map((item, i) => (
          <div key={i} style={{
            display: "flex", alignItems: "center", gap: 10,
            background: "#FEF2F2", border: "1px solid #FECACA",
            borderRadius: 7, padding: "8px 12px", fontSize: 13,
          }}>
            <span style={{ fontWeight: 600, color: "#1F2937", minWidth: 120 }}>{item.pipeline_name}</span>
            <span style={{ color: "#6B7280" }}>
              {item.frequency} schedule ends in <strong style={{ color: "#DC2626" }}>{item.daysLeft} days</strong>
            </span>
            <span style={{ color: "#9CA3AF", fontSize: 11, marginLeft: "auto" }}>
              {new Date(item.schedule_end_date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

// ── Detail Panel ──
const DetailPanel = ({ event, tz, onClose }) => {
  const freqC = FREQ_COLORS[event.frequency] || FREQ_COLORS.Daily;
  const statusC = STATUS_COLORS[event.run_status] || STATUS_COLORS.Scheduled;
  return (
    <div style={{
      position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
      background: "rgba(0,0,0,0.3)", zIndex: 100,
      display: "flex", alignItems: "center", justifyContent: "center",
    }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{
        background: "#fff", borderRadius: 14, padding: 28, width: 400, maxWidth: "90vw",
        boxShadow: "0 20px 60px rgba(0,0,0,0.15)", fontFamily: "'Segoe UI', sans-serif",
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 18 }}>
          <div>
            <div style={{ fontSize: 20, fontWeight: 700, color: "#1F2937" }}>{event.pipeline_name}</div>
            <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
              <span style={{ background: freqC.bg, color: freqC.text, border: `1px solid ${freqC.border}`, padding: "2px 10px", borderRadius: 5, fontSize: 11, fontWeight: 600 }}>{event.frequency}</span>
              <span style={{ background: statusC.bg, color: statusC.text, border: `1px solid ${statusC.border}`, padding: "2px 10px", borderRadius: 5, fontSize: 11, fontWeight: 600 }}>{event.run_status}</span>
            </div>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 22, color: "#9CA3AF" }}>×</button>
        </div>
        {[
          ["Domain", `${event.domain} → ${event.sub_domain}`],
          ["Start Time", `${formatDate(event.start_time_utc, tz)} ${formatTime(event.start_time_utc, tz)}`],
          ["End Time", `${formatDate(event.end_time_utc, tz)} ${formatTime(event.end_time_utc, tz)}`],
          ["Duration", `${event.estimated_minutes} min`],
          ["Source Timezone", event.source_timezone],
          ["Schedule ID", event.schedule_id],
          ["Pipeline ID", event.pipeline_id],
          ...(event.schedule_end_date ? [["Schedule Ends", new Date(event.schedule_end_date).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })]] : []),
        ].map(([label, val], i) => (
          <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #F3F4F6", fontSize: 13 }}>
            <span style={{ color: "#6B7280", fontWeight: 500 }}>{label}</span>
            <span style={{ color: "#1F2937", fontWeight: 500, textAlign: "right", maxWidth: 220, wordBreak: "break-all" }}>{val}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

// ── Time Grid (Day / Week view) ──
const TimeGrid = ({ days, eventsByDate, tz, onEventClick, height }) => {
  const HOUR_H = Math.max(Math.floor((height - 120) / 24), 28);
  const HEADER_H = 52;

  const computeOverlaps = (events) => {
    if (!events.length) return [];
    const sorted = [...events].sort((a, b) => getHourFraction(a.start_time_utc, tz) - getHourFraction(b.start_time_utc, tz));
    const placed = [];
    sorted.forEach(ev => {
      const start = getHourFraction(ev.start_time_utc, tz);
      const end = start + ev.estimated_minutes / 60;
      let col = 0;
      for (const p of placed) {
        const pStart = getHourFraction(p.event.start_time_utc, tz);
        const pEnd = pStart + p.event.estimated_minutes / 60;
        if (start < pEnd && end > pStart && p.col === col) col++;
      }
      placed.push({ event: ev, col });
    });
    const maxCol = Math.max(...placed.map(p => p.col)) + 1;
    return placed.map(p => ({ ...p, totalCols: maxCol }));
  };

  return (
    <div style={{ display: "flex", border: "1px solid #E5E7EB", borderRadius: 10 }}>
      <div style={{ width: 52, flexShrink: 0, borderRight: "1px solid #E5E7EB", background: "#FAFAF9" }}>
        <div style={{ height: HEADER_H, borderBottom: "1px solid #E5E7EB", position: "sticky", top: 0, zIndex: 5, background: "#FAFAF9" }} />
        {Array.from({ length: 24 }, (_, h) => (
          <div key={h} style={{
            height: HOUR_H, borderBottom: "1px solid #D1D5DB", boxSizing: "border-box",
            display: "flex", alignItems: "flex-start", justifyContent: "flex-end",
            paddingRight: 8, paddingTop: 2, fontSize: 10, color: "#6B7280",
            fontWeight: 500, fontFamily: "'Consolas', monospace",
          }}>
            {String(h).padStart(2, "0")}:00
          </div>
        ))}
      </div>
      {days.map((day, di) => {
        const events = eventsByDate[day] || [];
        const overlaps = computeOverlaps(events);
        const isToday = day === today;
        return (
          <div key={di} style={{ flex: 1, minWidth: 110, borderRight: di < days.length - 1 ? "1px solid #E5E7EB" : "none" }}>
            <div style={{
              height: HEADER_H, position: "sticky", top: 0, zIndex: 5, textAlign: "center",
              background: isToday ? "#EDE9FE" : "#FAFAF9",
              borderBottom: "1px solid #E5E7EB", fontSize: 12, fontWeight: 600,
              color: isToday ? "#5B21B6" : "#4B5563",
              display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
            }}>
              {new Date(day + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short" })}
              <div style={{ fontSize: 18, fontWeight: 700 }}>{new Date(day + "T12:00:00Z").getUTCDate()}</div>
            </div>
            <div style={{ position: "relative", height: 24 * HOUR_H }}>
              {Array.from({ length: 24 }, (_, h) => (
                <div key={h} style={{ height: HOUR_H, borderBottom: "1px solid #D1D5DB", boxSizing: "border-box" }} />
              ))}
              {overlaps.map(({ event, col, totalCols }, ei) => {
                const top = getHourFraction(event.start_time_utc, tz) * HOUR_H;
                const evHeight = Math.max((event.estimated_minutes / 60) * HOUR_H, 18);
                const freqC = FREQ_COLORS[event.frequency] || FREQ_COLORS.Daily;
                const isPast = event.run_status !== "Scheduled";
                const statusC = STATUS_COLORS[event.run_status] || STATUS_COLORS.Scheduled;
                const bgColor = isPast ? statusC.bg : freqC.bg;
                const textColor = isPast ? statusC.text : freqC.text;
                const borderColor = isPast ? statusC.border : freqC.border;
                const w = `${(1 / totalCols) * 100}%`;
                const l = `${(col / totalCols) * 100}%`;
                return (
                  <div key={ei} onClick={() => onEventClick(event)} style={{
                    position: "absolute", top, height: evHeight, width: w, left: l, padding: "1px 4px",
                    background: bgColor, border: `1.5px solid ${borderColor}`,
                    borderRadius: 4, fontSize: 9, cursor: "pointer", overflow: "hidden",
                    boxSizing: "border-box", zIndex: 2,
                    transition: "filter 0.15s",
                  }}
                  >
                    <div style={{ fontWeight: 600, color: textColor, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", display: "flex", gap: 4 }}>
                      <span>{event.pipeline_name}</span>
                      <span style={{ opacity: 0.6, fontWeight: 400 }}>{formatTime(event.start_time_utc, tz)}</span>
                    </div>
                    {evHeight > 28 && (
                      <div style={{ color: textColor, opacity: 0.6, fontSize: 8 }}>
                        {event.estimated_minutes}m
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ── Month Grid ──
const MonthGrid = ({ days, eventsByDate, tz, currentMonth, onEventClick, onDayClick }) => (
  <div style={{ border: "1px solid #E5E7EB", borderRadius: 10, overflow: "hidden", width: "100%" }}>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", borderBottom: "1px solid #E5E7EB", background: "#FAFAF9", borderRadius: "10px 10px 0 0" }}>
      {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(d => (
        <div key={d} style={{ padding: 8, textAlign: "center", fontSize: 11, fontWeight: 600, color: "#9CA3AF", textTransform: "uppercase", letterSpacing: 0.5 }}>{d}</div>
      ))}
    </div>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gridAutoRows: "minmax(70px, auto)" }}>
      {days.map((d, i) => {
        const events = eventsByDate[d] || [];
        const inMonth = d.slice(0, 7) === currentMonth;
        const isT = d === today;
        const dayNum = new Date(d + "T12:00:00Z").getUTCDate();
        return (
          <div key={i} style={{
            minHeight: 70, minWidth: 0, overflow: "hidden",
            borderRight: (i + 1) % 7 !== 0 ? "1px solid #F3F4F6" : "none",
            borderBottom: "1px solid #F3F4F6", padding: 4, opacity: inMonth ? 1 : 0.3,
          }}>
            <div onClick={() => onDayClick(d)} style={{
              fontSize: 12, fontWeight: 600, marginBottom: 3, cursor: "pointer",
              color: isT ? "#fff" : "#4B5563",
              background: isT ? "#5B21B6" : "transparent",
              width: 24, height: 24, borderRadius: "50%",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              {dayNum}
            </div>
            {events.slice(0, 3).map((ev, ei) => {
              const freqC = FREQ_COLORS[ev.frequency] || FREQ_COLORS.Daily;
              const isPast = ev.run_status !== "Scheduled";
              const statusC = STATUS_COLORS[ev.run_status] || STATUS_COLORS.Scheduled;
              const bgColor = isPast ? statusC.bg : freqC.bg;
              const textColor = isPast ? statusC.text : freqC.text;
              const borderColor = isPast ? statusC.border : freqC.border;
              return (
                <div key={ei} onClick={() => onEventClick(ev)} style={{
                  background: bgColor, border: `1px solid ${borderColor}`,
                  borderRadius: 4, padding: "2px 5px", marginBottom: 2,
                  fontSize: 10, cursor: "pointer", overflow: "hidden",
                  whiteSpace: "nowrap", textOverflow: "ellipsis",
                  display: "flex", alignItems: "center", gap: 4,
                }}>
                  <span style={{ fontWeight: 600, color: textColor }}>{ev.pipeline_name}</span>
                  <span style={{ color: textColor, opacity: 0.6 }}>{formatTime(ev.start_time_utc, tz)}</span>
                </div>
              );
            })}
            {events.length > 3 && (
              <div onClick={() => onDayClick(d)} style={{ fontSize: 10, color: "#5B21B6", padding: "0 5px", fontWeight: 600, cursor: "pointer" }}>+{events.length - 3} more</div>
            )}
          </div>
        );
      })}
    </div>
  </div>
);

// ── Day View (Gantt-style pipeline lanes) ──
const DayView = ({ date, eventsByDate, tz, onEventClick }) => {
  const events = eventsByDate[date] || [];
  const LANE_H = 36;
  const LABEL_W = 170;
  const HOUR_W = 35;
  const TOTAL_W = 24 * HOUR_W;

  const freqOrder = ["Cron", "Daily", "Weekly", "Monthly"];
  const grouped = React.useMemo(() => {
    const map = {};
    events.forEach(ev => {
      if (!map[ev.frequency]) map[ev.frequency] = {};
      if (!map[ev.frequency][ev.pipeline_name]) map[ev.frequency][ev.pipeline_name] = [];
      map[ev.frequency][ev.pipeline_name].push(ev);
    });
    return freqOrder.filter(f => map[f]).map(f => ({ frequency: f, pipelines: map[f] }));
  }, [events]);

  const isToday = date === today;
  const nowFraction = React.useMemo(() => {
    if (!isToday) return 0;
    const now = new Date();
    const h = parseInt(now.toLocaleTimeString("en-US", { timeZone: tz, hour: "2-digit", hour12: false }));
    const m = parseInt(now.toLocaleTimeString("en-US", { timeZone: tz, minute: "2-digit" }));
    return h + m / 60;
  }, [isToday, tz]);

  if (events.length === 0) {
    return (
      <div style={{ border: "1px solid #E5E7EB", borderRadius: 10, padding: 40, textAlign: "center", color: "#9CA3AF", fontSize: 14 }}>
        No pipelines scheduled for this day
      </div>
    );
  }

  return (
    <div>
      <div style={{ border: "1px solid #E5E7EB", borderRadius: 10, overflow: "auto", position: "relative" }}>
        <div style={{ minWidth: LABEL_W + TOTAL_W, position: "relative" }}>
          {/* Time axis header */}
          <div style={{ display: "flex", position: "sticky", top: 0, zIndex: 5, background: "#FAFAF9", borderBottom: "1px solid #E5E7EB" }}>
            <div style={{ width: LABEL_W, minWidth: LABEL_W, padding: "10px 12px", fontSize: 11, fontWeight: 600, color: "#9CA3AF", borderRight: "1px solid #E5E7EB" }}>
              PIPELINE
            </div>
            <div style={{ display: "flex", width: TOTAL_W, minWidth: TOTAL_W }}>
              {Array.from({ length: 24 }, (_, h) => (
                <div key={h} style={{
                  width: HOUR_W, minWidth: HOUR_W, textAlign: "center", padding: "10px 0",
                  fontSize: 10, fontWeight: 500, color: "#6B7280", borderRight: "1px solid #F3F4F6",
                  fontFamily: "'Consolas', monospace",
                }}>
                  {String(h).padStart(2, "0")}
                </div>
              ))}
            </div>
          </div>

          {/* Pipeline lanes grouped by frequency */}
          {grouped.map(({ frequency, pipelines }) => {
            const freqC = FREQ_COLORS[frequency] || FREQ_COLORS.Daily;
            return (
              <div key={frequency}>
                <div style={{ display: "flex", background: freqC.bg, borderBottom: "1px solid #E5E7EB" }}>
                  <div style={{
                    width: LABEL_W, minWidth: LABEL_W, padding: "5px 12px",
                    fontSize: 10, fontWeight: 700, color: freqC.text, textTransform: "uppercase", letterSpacing: 0.5,
                    borderRight: "1px solid #E5E7EB",
                  }}>
                    {frequency}
                  </div>
                  <div style={{ width: TOTAL_W, minWidth: TOTAL_W }} />
                </div>

                {Object.entries(pipelines).map(([pName, pEvents]: [string, any]) => (
                  <div key={pName} style={{ display: "flex", borderBottom: "1px solid #F3F4F6" }}>
                    <div style={{
                      width: LABEL_W, minWidth: LABEL_W, padding: "0 12px",
                      fontSize: 11, fontWeight: 500, color: "#374151",
                      borderRight: "1px solid #E5E7EB",
                      display: "flex", alignItems: "center", height: LANE_H,
                      overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis",
                    }}>
                      {pName}
                    </div>

                    <div style={{ position: "relative", width: TOTAL_W, minWidth: TOTAL_W, height: LANE_H }}>
                      {Array.from({ length: 24 }, (_, h) => (
                        <div key={h} style={{
                          position: "absolute", left: h * HOUR_W, top: 0, bottom: 0,
                          width: 1, background: h % 6 === 0 ? "#E5E7EB" : "#F3F4F6",
                        }} />
                      ))}

                      {pEvents.map((ev, ei) => {
                        const startH = getHourFraction(ev.start_time_utc, tz);
                        const durH = ev.estimated_minutes / 60;
                        const left = startH * HOUR_W;
                        const width = Math.max(durH * HOUR_W, 6);
                        const isPast = ev.run_status !== "Scheduled";
                        const statusC = STATUS_COLORS[ev.run_status] || STATUS_COLORS.Scheduled;
                        const colors = isPast ? statusC : freqC;

                        return (
                          <div key={ei} onClick={() => onEventClick(ev)} style={{
                            position: "absolute", left, top: 6, height: LANE_H - 12,
                            width, borderRadius: 4,
                            background: colors.bg, border: `1.5px solid ${colors.border}`,
                            cursor: "pointer", overflow: "hidden",
                            display: "flex", alignItems: "center", padding: "0 4px",
                            fontSize: 8, fontWeight: 600, color: colors.text,
                            transition: "filter 0.15s",
                          }}
                          title={`${ev.pipeline_name} · ${formatTime(ev.start_time_utc, tz)} · ${ev.estimated_minutes}m · ${ev.run_status}`}
                          >
                            {width > 30 && <span>{formatTime(ev.start_time_utc, tz)}</span>}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            );
          })}

          {isToday && (
            <div style={{
              position: "absolute", top: 37, bottom: 0,
              left: LABEL_W + nowFraction * HOUR_W,
              width: 1.5, background: "#FCA5A5", zIndex: 4, pointerEvents: "none",
            }}>
              <div style={{
                position: "absolute", top: -3, left: -16, background: "#FCA5A5",
                color: "#fff", fontSize: 8, fontWeight: 700, padding: "1px 5px",
                borderRadius: 3, fontFamily: "'Consolas', monospace", letterSpacing: 0.5,
              }}>
                NOW
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ── MultiSelect Checkbox Dropdown ──
const MultiSelect = ({ label, options, selected, onChange, searchable = false }) => {
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const ref = React.useRef(null);
  const allSelected = selected.size === 0;

  React.useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) { setOpen(false); setSearch(""); } };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const toggleAll = () => { onChange(new Set()); setSearch(""); };
  const toggleItem = (item) => {
    const next = new Set(selected);
    if (next.has(item)) { next.delete(item); } else { next.add(item); }
    if (next.size === options.length) return onChange(new Set());
    onChange(next);
  };

  const filteredOptions = searchable && search
    ? options.filter(opt => opt.toLowerCase().includes(search.toLowerCase()))
    : options;

  const displayLabel = allSelected
    ? label
    : selected.size === 1
      ? Array.from(selected)[0]
      : `${selected.size} selected`;

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button onClick={() => { setOpen(!open); if (open) setSearch(""); }} style={{
        padding: "6px 10px", borderRadius: 7, border: "1px solid #D1D5DB",
        fontSize: 12, background: allSelected ? "#fff" : "#EDE9FE", cursor: "pointer",
        color: allSelected ? "#374151" : "#5B21B6", fontFamily: "'Segoe UI', sans-serif",
        fontWeight: allSelected ? 400 : 600, display: "flex", alignItems: "center", gap: 6,
        minWidth: 100,
      }}>
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 120 }}>{displayLabel}</span>
        <span style={{ fontSize: 8, marginLeft: "auto" }}>{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div style={{
          position: "absolute", top: "calc(100% + 4px)", left: 0, zIndex: 50,
          background: "#fff", border: "1px solid #D1D5DB", borderRadius: 8,
          boxShadow: "0 8px 24px rgba(0,0,0,0.12)", minWidth: 220, maxHeight: 280, overflowY: "auto",
        }}>
          {searchable && (
            <div style={{ padding: "6px 8px", borderBottom: "1px solid #F3F4F6", position: "sticky", top: 0, background: "#fff", zIndex: 1 }}>
              <input
                type="text" value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Search pipelines..."
                autoFocus
                style={{
                  width: "100%", padding: "5px 8px", borderRadius: 5, border: "1px solid #D1D5DB",
                  fontSize: 11, outline: "none", boxSizing: "border-box", color: "#374151",
                  fontFamily: "'Segoe UI', sans-serif",
                }}
              />
            </div>
          )}
          <label style={{
            display: "flex", alignItems: "center", gap: 8, padding: "8px 12px",
            fontSize: 12, cursor: "pointer", borderBottom: "1px solid #F3F4F6",
            fontWeight: 600, color: "#1F2937", background: "#FAFAF9",
          }}>
            <input type="checkbox" checked={allSelected} onChange={toggleAll} style={{ accentColor: "#5B21B6" }} />
            All
          </label>
          {filteredOptions.map(opt => (
            <label key={opt} style={{
              display: "flex", alignItems: "center", gap: 8, padding: "7px 12px",
              fontSize: 12, cursor: "pointer", color: "#374151",
              background: (selected.has(opt) || allSelected) ? "#F5F3FF" : "transparent",
            }}>
              <input type="checkbox" checked={allSelected || selected.has(opt)} onChange={() => toggleItem(opt)} style={{ accentColor: "#5B21B6" }} />
              {opt}
            </label>
          ))}
          {searchable && search && filteredOptions.length === 0 && (
            <div style={{ padding: "12px", fontSize: 11, color: "#9CA3AF", textAlign: "center" }}>No matches</div>
          )}
        </div>
      )}
    </div>
  );
};

// ── Main Component ──
export const PipelineCalendar: React.FC<CalendarProps> = ({ data, width, height }) => {
  const [view, setView] = React.useState("week");
  const [tz, setTz] = React.useState("America/Halifax");
  const [filterFreq, setFilterFreq] = React.useState(new Set());
  const [filterDomain, setFilterDomain] = React.useState(new Set());
  const [filterSubDomain, setFilterSubDomain] = React.useState(new Set());
  const [filterPipeline, setFilterPipeline] = React.useState(new Set());
  const [anchorDate, setAnchorDate] = React.useState(today);
  const [selectedEvent, setSelectedEvent] = React.useState(null);
  const [showExpiring, setShowExpiring] = React.useState(true);

  const currentMonth = anchorDate.slice(0, 7);

  const allFreqs = React.useMemo(() => {
    let f = data;
    if (filterDomain.size > 0) f = f.filter(d => filterDomain.has(d.domain));
    if (filterSubDomain.size > 0) f = f.filter(d => filterSubDomain.has(d.sub_domain));
    if (filterPipeline.size > 0) f = f.filter(d => filterPipeline.has(d.pipeline_name));
    return [...new Set(f.map(d => d.frequency))];
  }, [filterDomain, filterSubDomain, filterPipeline, data]);
  const allDomains = React.useMemo(() => {
    let f = data;
    if (filterFreq.size > 0) f = f.filter(d => filterFreq.has(d.frequency));
    if (filterSubDomain.size > 0) f = f.filter(d => filterSubDomain.has(d.sub_domain));
    if (filterPipeline.size > 0) f = f.filter(d => filterPipeline.has(d.pipeline_name));
    return [...new Set(f.map(d => d.domain))];
  }, [filterFreq, filterSubDomain, filterPipeline, data]);
  const allSubDomains = React.useMemo(() => {
    let f = data;
    if (filterFreq.size > 0) f = f.filter(d => filterFreq.has(d.frequency));
    if (filterDomain.size > 0) f = f.filter(d => filterDomain.has(d.domain));
    if (filterPipeline.size > 0) f = f.filter(d => filterPipeline.has(d.pipeline_name));
    return [...new Set(f.map(d => d.sub_domain))];
  }, [filterFreq, filterDomain, filterPipeline, data]);
  const allPipelines = React.useMemo(() => {
    let f = data;
    if (filterFreq.size > 0) f = f.filter(d => filterFreq.has(d.frequency));
    if (filterDomain.size > 0) f = f.filter(d => filterDomain.has(d.domain));
    if (filterSubDomain.size > 0) f = f.filter(d => filterSubDomain.has(d.sub_domain));
    return [...new Set(f.map(d => d.pipeline_name))];
  }, [filterFreq, filterDomain, filterSubDomain, data]);

  const filtered = React.useMemo(() => data.filter(d =>
    (filterFreq.size === 0 || filterFreq.has(d.frequency)) &&
    (filterDomain.size === 0 || filterDomain.has(d.domain)) &&
    (filterSubDomain.size === 0 || filterSubDomain.has(d.sub_domain)) &&
    (filterPipeline.size === 0 || filterPipeline.has(d.pipeline_name))
  ), [data, filterFreq, filterDomain, filterSubDomain, filterPipeline]);

  const visibleDays = React.useMemo(() => {
    if (view === "month") return getMonthDays(currentMonth);
    if (view === "week") {
      const d = new Date(anchorDate + "T12:00:00Z");
      let dow = d.getUTCDay();
      dow = dow === 0 ? 6 : dow - 1;
      const start = new Date(d);
      start.setUTCDate(start.getUTCDate() - dow);
      return getDaysInRange(start.toISOString().slice(0, 10), 7);
    }
    return [anchorDate];
  }, [view, anchorDate, currentMonth]);

  const eventsByDate = React.useMemo(() => {
    const map = {};
    filtered.forEach(ev => {
      const dateKey = getDateInTz(ev.start_time_utc, tz);
      if (!map[dateKey]) map[dateKey] = [];
      map[dateKey].push(ev);
    });
    return map;
  }, [filtered, tz]);

  const expiringSchedules = React.useMemo(() => getExpiringSchedules(data), [data]);

  const navigate = (dir) => {
    const d = new Date(anchorDate + "T12:00:00Z");
    if (view === "month") d.setUTCMonth(d.getUTCMonth() + dir);
    else if (view === "week") d.setUTCDate(d.getUTCDate() + dir * 7);
    else d.setUTCDate(d.getUTCDate() + dir);
    setAnchorDate(d.toISOString().slice(0, 10));
  };

  const navLabel = React.useMemo(() => {
    if (view === "month") {
      const [y, m] = currentMonth.split("-");
      return new Date(Date.UTC(+y, +m - 1, 1)).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
    }
    if (view === "week") {
      const s = visibleDays[0], e = visibleDays[6];
      const sd = new Date(s + "T12:00:00Z"), ed = new Date(e + "T12:00:00Z");
      return `${sd.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })} – ${ed.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}`;
    }
    return new Date(anchorDate + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
  }, [view, currentMonth, visibleDays, anchorDate]);

  // ── Stats (scoped to visible range) ──
  const visibleStats = React.useMemo(() => {
    const visibleSet = new Set(visibleDays);
    const inView = filtered.filter(d => visibleSet.has(getDateInTz(d.start_time_utc, tz)));
    return {
      pipelineCount: new Set(inView.map(d => d.pipeline_name)).size,
      totalRuns: inView.length,
      successCount: inView.filter(d => d.run_status === "Success").length,
      failedCount: inView.filter(d => d.run_status === "Failed").length,
      overrunCount: inView.filter(d => d.run_status === "Overrun").length,
      scheduledCount: inView.filter(d => d.run_status === "Scheduled").length,
    };
  }, [filtered, visibleDays, tz]);
  const { pipelineCount, totalRuns, successCount, failedCount, overrunCount, scheduledCount } = visibleStats;

  const sel = { padding: "6px 10px", borderRadius: 7, border: "1px solid #D1D5DB", fontSize: 12, background: "#fff", cursor: "pointer", color: "#374151", fontFamily: "'Segoe UI', sans-serif" };
  const navBtn = { background: "none", border: "1px solid #D1D5DB", borderRadius: 7, cursor: "pointer", padding: "6px 12px", fontSize: 14, color: "#4B5563" };
  const viewBtn = (active) => ({
    padding: "6px 14px", borderRadius: 7, border: "none", fontSize: 12, fontWeight: 600, cursor: "pointer",
    background: active ? "#5B21B6" : "#F3F4F6", color: active ? "#fff" : "#6B7280",
    transition: "all 0.15s",
  });

  return (
    <div style={{ fontFamily: "'Segoe UI', sans-serif", padding: 20, maxWidth: 1100, margin: "0 auto" }}>

      {/* Header */}
      <div style={{ marginBottom: 18 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: "#1F2937", margin: 0, letterSpacing: -0.3 }}>
          Pipeline Schedule Calendar
        </h1>
        <p style={{ fontSize: 13, color: "#6B7280", margin: "4px 0 0" }}>
          {pipelineCount} pipelines · {totalRuns} runs · {scheduledCount} upcoming · {successCount} success · {failedCount} failed · {overrunCount} overrun
        </p>
      </div>

      {/* Expiring Schedules Banner */}
      {showExpiring && <ExpiringBanner expiring={expiringSchedules} onDismiss={() => setShowExpiring(false)} />}

      {/* Controls — Row 1: View + Navigation */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginBottom: 10 }}>
        <div style={{ display: "flex", gap: 4 }}>
          {["day", "week", "month"].map(v => (
            <button key={v} onClick={() => setView(v)} style={viewBtn(view === v)}>
              {v.charAt(0).toUpperCase() + v.slice(1)}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button onClick={() => navigate(-1)} style={navBtn}>‹</button>
          <span style={{ fontSize: 14, fontWeight: 600, color: "#1F2937", minWidth: 180, textAlign: "center" }}>{navLabel}</span>
          <button onClick={() => navigate(1)} style={navBtn}>›</button>
          <button onClick={() => setAnchorDate(today)} style={{ ...navBtn, fontSize: 11, fontWeight: 600 }}>Today</button>
        </div>
      </div>

      {/* Controls — Row 2: Timezone + Filters */}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 16 }}>
        <select value={tz} onChange={e => setTz(e.target.value)} style={sel}>
          {TZ_OPTIONS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        <MultiSelect label="Frequency" options={allFreqs} selected={filterFreq} onChange={setFilterFreq} />
        <MultiSelect label="Domain" options={allDomains} selected={filterDomain} onChange={setFilterDomain} />
        <MultiSelect label="Sub-domain" options={allSubDomains} selected={filterSubDomain} onChange={setFilterSubDomain} />
        <MultiSelect label="Pipeline" options={allPipelines} selected={filterPipeline} onChange={setFilterPipeline} searchable />
        {(filterFreq.size > 0 || filterDomain.size > 0 || filterSubDomain.size > 0 || filterPipeline.size > 0) && (
          <button onClick={() => { setFilterFreq(new Set()); setFilterDomain(new Set()); setFilterSubDomain(new Set()); setFilterPipeline(new Set()); }}
            style={{ background: "none", border: "none", cursor: "pointer", fontSize: 11, color: "#EF4444", fontWeight: 600, padding: "6px 4px", whiteSpace: "nowrap" }}
            title="Clear all filters"
          >✕ Clear</button>
        )}
      </div>

      {/* Legend */}
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginBottom: 14, alignItems: "center" }}>
        <span style={{ fontSize: 11, color: "#9CA3AF", fontWeight: 600 }}>Scheduled:</span>
        {Object.entries(FREQ_COLORS).map(([freq, c]) => (
          <div key={freq} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, color: "#6B7280" }}>
            <div style={{ width: 14, height: 14, borderRadius: 3, background: c.bg, border: `1.5px solid ${c.border}` }} />
            {freq}
          </div>
        ))}
        <div style={{ width: 1, height: 16, background: "#E5E7EB" }} />
        <span style={{ fontSize: 11, color: "#9CA3AF", fontWeight: 600 }}>Completed:</span>
        {LEGEND_STATUSES.map(status => {
          const c = STATUS_COLORS[status];
          return (
            <div key={status} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, color: "#6B7280" }}>
              <div style={{ width: 14, height: 14, borderRadius: 3, background: c.bg, border: `1.5px solid ${c.border}` }} />
              {status}
            </div>
          );
        })}
      </div>

      {/* Calendar */}
      {view === "month" ? (
        <MonthGrid days={visibleDays} eventsByDate={eventsByDate} tz={tz} currentMonth={currentMonth} onEventClick={setSelectedEvent} onDayClick={(d) => { setAnchorDate(d); setView("day"); }} />
      ) : view === "day" ? (
        <DayView date={anchorDate} eventsByDate={eventsByDate} tz={tz} onEventClick={setSelectedEvent} />
      ) : (
        <TimeGrid days={visibleDays} eventsByDate={eventsByDate} tz={tz} onEventClick={setSelectedEvent} height={height} />
      )}

      {/* Detail Modal */}
      {selectedEvent && <DetailPanel event={selectedEvent} tz={tz} onClose={() => setSelectedEvent(null)} />}
    </div>
  );
}
