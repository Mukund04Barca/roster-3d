// src/pages/MonthlyRosterCalendar.jsx
import React, { useMemo, useState, useEffect } from "react";
import { buildAutoOffMap, computeDayMarkers, getSaturdayIndex, calculateCompOffLedger, checkSixDayCompliance } from "../utils/rosterEngine";
import "../pages/MonthlyRosterCalendar.css";
import { formatRosterAsText } from "../utils/rosterTextFormatter";
import { getMonthlyRoster, updateUserShift, deleteUserShift, createShiftRequest, SHIFTS, getPublicHolidays, savePublicHolidays } from "../services/rosterService"; // Added imports
import { useAuth } from "../contexts/AuthContext";
import { getAllUsers } from "../services/userService";
import * as XLSX from "xlsx";
import { format } from "date-fns";
import { getShiftCode, generateExcelHeaders } from "../utils/excelUtils";

// Helper to format date key
function keyFromDate(date) {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, "0");
  const d = `${date.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function startOfMonth(year, monthIndex) {
  return new Date(year, monthIndex, 1);
}

function daysInMonth(year, monthIndex) {
  return new Date(year, monthIndex + 1, 0).getDate();
}

export default function MonthlyRosterCalendar() {
  const { currentUser, userProfile, isManager } = useAuth(); // Use auth context

  // state: month/year to display
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth()); // 0-index

  const [monthlyRoster, setMonthlyRoster] = useState({}); // { "2025-12-01": { uid: shiftData } }
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);

  // public holidays
  const [publicHolidays, setPublicHolidays] = useState([]);
  const [showHolidayModal, setShowHolidayModal] = useState(false);
  const [holidayInputs, setHolidayInputs] = useState([]); // local editing state


  // modal state
  const [editingDate, setEditingDate] = useState(null);
  const [editUserId, setEditUserId] = useState("");
  const [editShiftData, setEditShiftData] = useState({});
  const [isNewShift, setIsNewShift] = useState(true); // Track if adding or editing
  const [isRequestMode, setIsRequestMode] = useState(false); // New state for non-managers requesting change
  const [requestType, setRequestType] = useState("CHANGE_MODE"); // "CHANGE_MODE" or "SWAP"
  const [swapTargetUserId, setSwapTargetUserId] = useState("");
  const [requestReason, setRequestReason] = useState("");

  // Ledger state for the currently selected user in modal
  const [userLedger, setUserLedger] = useState({ earned: 0, taken: 0, balance: 0, history: [] });

  // Fetch users on mount
  useEffect(() => {
    getAllUsers().then(setUsers);
  }, []);

  // Fetch roster on month change
  useEffect(() => {
    setLoading(true);
    getMonthlyRoster(viewYear, viewMonth).then(data => {
      setMonthlyRoster(data.days || {});
      setLoading(false);
    });
  }, [viewYear, viewMonth]);

  // Fetch holidays on year change
  useEffect(() => {
    getPublicHolidays(viewYear).then(hols => {
      setPublicHolidays(hols);
      setHolidayInputs(hols);
    });
  }, [viewYear]);

  // Recalculate ledger when user or roster changes (triggered when opening modal usually)
  useEffect(() => {
    if (editUserId && monthlyRoster) {
      const ledger = calculateCompOffLedger(monthlyRoster, editUserId, publicHolidays);
      // We might need to adjust 'taken' if we are currently EDITING a node that is 'comp-off'
      // so we don't double count it or count it against itself?
      // Actually calculateCompOffLedger counts what is SAVED in monthlyRoster.
      // If we are editing, we are proposing a change.
      setUserLedger(ledger);
    } else {
      setUserLedger({ earned: 0, taken: 0, balance: 0, history: [] });
    }
  }, [editUserId, monthlyRoster, publicHolidays]);


  // compute grid
  const calendarGrid = useMemo(() => {
    const first = startOfMonth(viewYear, viewMonth);
    const firstDow = first.getDay();
    const total = daysInMonth(viewYear, viewMonth);
    const weeks = [];
    let week = new Array(7).fill(null);
    let day = 1;
    for (let i = firstDow; i < 7; i++) {
      week[i] = new Date(viewYear, viewMonth, day++);
    }
    weeks.push(week);
    while (day <= total) {
      week = new Array(7).fill(null);
      for (let i = 0; i < 7 && day <= total; i++) {
        week[i] = new Date(viewYear, viewMonth, day++);
      }
      weeks.push(week);
    }
    return weeks;
  }, [viewYear, viewMonth]);

  // MARKERS logic needs adaptation to new data shape
  const markers = useMemo(() => {
    const rosterForEngine = {};
    Object.entries(monthlyRoster).forEach(([k, v]) => {
      rosterForEngine[k] = Object.values(v);
    });
    return computeDayMarkers(rosterForEngine, publicHolidays);
  }, [monthlyRoster, publicHolidays]);

  function prevMonth() {
    let m = viewMonth - 1;
    let y = viewYear;
    if (m < 0) { m = 11; y -= 1; }
    setViewMonth(m);
    setViewYear(y);
  }
  function nextMonth() {
    let m = viewMonth + 1;
    let y = viewYear;
    if (m > 11) { m = 0; y += 1; }
    setViewMonth(m);
    setViewYear(y);
  }

  // --- EDIT LOGIC ---

  // Open modal for NEW shift
  function openAddModal(date) {
    const key = keyFromDate(date);
    setEditingDate(key);
    setEditUserId("");
    setIsNewShift(true);
    // Default to General WFO
    setEditShiftData({ shiftKey: "GENERAL", mode: "WFO", compOffSourceDate: null }); // Keys match SHIFTS const
  }

  // Open modal for EXISTING shift
  function openEditBox(date, shiftEntry) {
    const key = keyFromDate(date);
    setEditingDate(key);
    setEditUserId(shiftEntry.uid);
    setIsNewShift(false);

    // If NOT manager, and clicking OWN shift -> Request Mode
    if (!isManager) {
      if (shiftEntry.uid !== currentUser.uid) return; // Cannot edit others
      setIsRequestMode(true);
      setRequestType("CHANGE_MODE");
      setSwapTargetUserId("");
      setRequestReason("");
    } else {
      setIsRequestMode(false);
    }

    // Find key from label or just use stored key if available
    // We stored `shiftKey` in lower case or upper depending on previous code.
    // Let's normalize. Ideally we store uppercase match to SHIFTS keys.
    // Use stored shiftKey if matches SHIFTS, else find by value.
    let sKey = shiftEntry.shiftKey ? shiftEntry.shiftKey.toUpperCase() : "GENERAL";

    setEditShiftData({
      shiftKey: sKey,
      mode: shiftEntry.mode || "WFO",
      compOffSourceDate: shiftEntry.compOffSourceDate || null,
      // store existing mode to show current vs requested
      currentMode: shiftEntry.mode || "WFO"
    });
  }

  async function handleSaveShift() {
    if (!editUserId) return;
    const user = users.find(u => u.uid === editUserId);

    // REQUEST MODE HANDLING
    if (isRequestMode) {
      if (!requestReason) {
        alert("Please provide a reason for this request.");
        return;
      }

      if (requestType === "SWAP" && !swapTargetUserId) {
        alert("Please select a colleague to swap with.");
        return;
      }

      const targetUser = users.find(u => u.uid === swapTargetUserId);

      try {
        await createShiftRequest({
          uid: currentUser.uid,
          name: userProfile?.displayName || currentUser.email,
          team: userProfile?.team || "FCMS",
          date: editingDate,
          currentMode: editShiftData.currentMode,
          currentShiftKey: editShiftData.shiftKey, // Pass current shift info for swapping

          type: requestType, // "CHANGE_MODE" or "SWAP"
          requestedMode: requestType === "CHANGE_MODE" ? editShiftData.mode : null,
          targetUid: requestType === "SWAP" ? swapTargetUserId : null,
          targetName: requestType === "SWAP" ? (targetUser?.displayName || targetUser?.email) : null,

          reason: requestReason
        });
        alert("Request submitted successfully!");
        setEditingDate(null);
      } catch (e) {
        alert("Failed to submit request: " + e.message);
      }
      return;
    }

    // MANAGER EDIT HANDLING

    // Get details from SHIFTS constant
    const shiftDef = SHIFTS[editShiftData.shiftKey] || SHIFTS.GENERAL;

    const shiftPayload = {
      name: user.displayName || user.email,
      uid: user.uid,
      shiftKey: editShiftData.shiftKey,
      shift: shiftDef.label, // Legacy support
      start: (editShiftData.mode === "Comp-off" && editShiftData.compOffSourceDate)
        ? `For: ${editShiftData.compOffSourceDate}`
        : (shiftDef.time.split(" - ")[0] || "N/A"),
      end: (editShiftData.mode === "Comp-off") ? "" : (shiftDef.time.split(" - ")[1] || "N/A"),
      mode: editShiftData.mode,
      team: user.team,
      isCompoff: editShiftData.mode === "Comp-off",
      compOffSourceDate: editShiftData.compOffSourceDate || null
    };

    // update local state
    const newRoster = { ...monthlyRoster };
    if (!newRoster[editingDate]) newRoster[editingDate] = {};
    newRoster[editingDate][editUserId] = shiftPayload;
    setMonthlyRoster(newRoster);

    // update remote
    await updateUserShift(editingDate, editUserId, shiftPayload);

    setEditingDate(null); // Close modal
  }

  async function handleDeleteShift() {
    console.log("Delete button clicked for:", editingDate, editUserId);
    if (!window.confirm("Are you sure you want to remove this shift? This action cannot be undone.")) {
      console.log("Delete cancelled by user");
      return;
    }

    try {
      console.log("Proceeding with delete...");
      // update local
      const newRoster = { ...monthlyRoster };
      if (newRoster[editingDate]) {
        delete newRoster[editingDate][editUserId];
        if (Object.keys(newRoster[editingDate]).length === 0) {
          delete newRoster[editingDate];
        }
      }
      setMonthlyRoster(newRoster);

      // update remote
      await deleteUserShift(editingDate, editUserId);
      console.log("Remote delete successful");
      setEditingDate(null);
    } catch (err) {
      console.error("Error deleting shift:", err);
      alert("Failed to delete shift: " + err.message);
    }
  }


  function exportDayText(key) {
    const dayMap = monthlyRoster[key] || {};
    const shiftsArray = Object.values(dayMap);

    const groups = {};
    shiftsArray.forEach(s => {
      const w = `${s.start} - ${s.end}`;
      if (!groups[w]) groups[w] = [];
      groups[w].push({ name: s.name, mode: s.mode });
    });

    const formattedShifts = Object.entries(groups).map(([w, entries]) => ({
      window: w,
      entries
    }));

    const rosterForDay = {
      dateLabel: key,
      shifts: formattedShifts,
      leave: [],
    };
    const text = formatRosterAsText(rosterForDay);
    navigator.clipboard?.writeText?.(text).then(
      () => alert("Copied roster text to clipboard"),
      () => alert("Could not copy to clipboard. Text:\n\n" + text)
    );
  }

  function exportToExcel() {
    const totalDays = daysInMonth(viewYear, viewMonth);
    const dateHeaders = [];
    for (let i = 1; i <= totalDays; i++) {
      const d = new Date(viewYear, viewMonth, i);
      dateHeaders.push({
        key: `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`,
        label: format(d, "dd MMM")
      });
    }

    // 1. Get all unique users who have shifts OR are in the users list
    // We want to list all active users to make it a full team roster
    const allUsers = [...users].sort((a, b) => (a.displayName || "").localeCompare(b.displayName || ""));

    // 2. Prepare Header Rows (AOA)
    const headerRows = generateExcelHeaders(dateHeaders);
    // Add summary column headers to Header Row 1
    headerRows[0].push("Total WFO", "Total WFH", "Total Working");

    // 3. Prepare Data Rows
    const dataRows = allUsers.map(user => {
      const row = [user.displayName || user.email];
      let wfoCount = 0;
      let wfhCount = 0;
      let totalWorking = 0;

      dateHeaders.forEach(h => {
        const shift = monthlyRoster[h.key]?.[user.uid];
        const code = getShiftCode(shift);

        // Handle "Off" for weekends if no shift
        const date = new Date(h.key);
        const day = date.getDay();
        const isWeekend = day === 0 || day === 6;

        if (code) {
          row.push(code);
          // Stats
          const mode = (shift.mode || "").toUpperCase();
          if (mode === "WFO") wfoCount++;
          if (mode === "WFH") wfhCount++;
          if (mode !== "LEAVE") totalWorking++;
        } else {
          row.push(isWeekend ? "Off" : "");
        }
      });

      // Add summary stats to the end of the row
      row.push(wfoCount, wfhCount, totalWorking);
      return row;
    });

    const aoa = [...headerRows, ...dataRows];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    const wb = XLSX.utils.book_new();

    // Set column widths (optional but helpful)
    const wscols = [
      { wch: 25 }, // Associate Name
      ...dateHeaders.map(() => ({ wch: 10 })), // Dates
      { wch: 12 }, { wch: 12 }, { wch: 12 } // Summaries
    ];
    ws["!cols"] = wscols;

    XLSX.utils.book_append_sheet(wb, ws, "Monthly Roster");
    XLSX.writeFile(wb, `Team_Roster_${format(new Date(viewYear, viewMonth), "MMM_yyyy")}.xlsx`);
  }

  return (
    <div className="monthly-roster-page">
      <div className="topbar">
        <div>
          <div className="title">Monthly Roster</div>
          <div className="subtitle">{loading ? "Loading..." : "Team: FCMS / AppSupport"}</div>
        </div>

        <div className="controls">
          <button onClick={prevMonth}>Prev</button>
          <div className="month">{new Date(viewYear, viewMonth, 1).toLocaleString(undefined, { month: "long", year: "numeric" })}</div>
          <button onClick={nextMonth}>Next</button>

          {isManager && (
            <button className="btn outline" onClick={() => {
              setHolidayInputs([...publicHolidays]); // sync
              setShowHolidayModal(true);
            }}>
              Holidays
            </button>
          )}

          <button className="btn outline" onClick={exportToExcel}>Excel Export</button>
        </div>
      </div>

      <div className="calendar-grid">
        <div className="weekdays">
          <div>Sun</div><div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div>
        </div>

        <div className="weeks">
          {calendarGrid.map((week, wi) => (
            <div className="week" key={`w${wi}`}>
              {week.map((dt, di) => {
                if (!dt) return <div key={di} className="day empty" />;
                const key = keyFromDate(dt);
                const dayMap = monthlyRoster[key] || {};
                const dayRoster = Object.values(dayMap);
                const m = markers[key] || {};

                return (
                  <div key={key} className="day">
                    <div className="day-header">
                      <div className="day-number">{dt.getDate()}</div>
                      <div className="day-markers">
                        {m.compOff && <span className="badge green">C</span>}
                        {m.sixDay && <span className="badge yellow">6</span>}
                      </div>
                    </div>

                    <div className="day-body">
                      {dayRoster.map((e, idx) => (
                        <div
                          key={idx}
                          className={`shift ${e.shiftKey ? e.shiftKey.toLowerCase() : "day"}`}
                          onClick={() => {
                            // Manager can edit anyone. User can click ONLY their own shift.
                            if (isManager || e.uid === currentUser.uid) {
                              openEditBox(dt, e);
                            }
                          }}
                          style={{
                            cursor: (isManager || e.uid === currentUser.uid) ? 'pointer' : 'default',
                            // Highlight user's own shift slightly differently? optional
                            boxShadow: (e.uid === currentUser.uid) ? '0 0 0 1px #38bdf8' : 'none'
                          }}
                        >
                          <div className="shift-time">{e.start}</div>
                          <div className="shift-main">
                            {e.name} {e.mode}
                          </div>
                          {/* 6-Day Badge */}
                          {m.sixDay && checkSixDayCompliance(monthlyRoster, key, e.uid, publicHolidays) && (
                            <div className="absolute top-1 right-1 bg-amber-500 text-black text-[9px] font-bold px-1 rounded-sm shadow-sm" title="6-Day Working Allowance">
                              6D
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="day-actions">
                      {isManager && <button className="btn small" onClick={() => openAddModal(dt)}>+</button>}
                      <button className="btn small" onClick={() => exportDayText(key)}>Exp</button>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Edit Modal */}
      {editingDate && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              {isRequestMode ? "Request Shift Change" : (isNewShift ? "Add Shift" : "Edit Shift")} : {editingDate}
            </div>
            <div className="modal-body">
              <label>User</label>
              <select
                value={editUserId}
                onChange={e => setEditUserId(e.target.value)}
                disabled={!isNewShift || isRequestMode} // Lock user if editing existing OR requesting
              >
                <option value="">Select User...</option>
                {users.map(u => (
                  <option key={u.uid} value={u.uid}>{u.displayName || u.email}</option>
                ))}
              </select>

              {/* REQUEST TYPE TOGGLE */}
              {isRequestMode && (
                <div style={{ marginBottom: '8px' }}>
                  <label>Request Type</label>
                  <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                    <button
                      className={`btn small ${requestType === "CHANGE_MODE" ? "primary" : ""}`}
                      onClick={() => setRequestType("CHANGE_MODE")}
                      style={{ flex: 1 }}
                    >
                      Change Mode
                    </button>
                    <button
                      className={`btn small ${requestType === "SWAP" ? "primary" : ""}`}
                      onClick={() => setRequestType("SWAP")}
                      style={{ flex: 1 }}
                    >
                      Swap Shift
                    </button>
                  </div>
                </div>
              )}

              {/* Hide Shift Time dropdown if Request Mode - usually users just ask for WFH/Leave, not specific timing changes directly? 
                  Or keep it? Let's hide 'Shift' type changing for users to keep it simple, only Mode. 
               */}
              {!isRequestMode && (
                <>
                  <label>Shift</label>
                  <select
                    value={editShiftData.shiftKey}
                    onChange={e => setEditShiftData({ ...editShiftData, shiftKey: e.target.value })}
                  >
                    {/* Dynamically build options from SHIFTS constant */}
                    {Object.entries(SHIFTS).map(([k, v]) => (
                      <option key={k} value={k}>{v.label} ({v.time})</option>
                    ))}
                  </select>
                </>
              )}

              {/* MODE SELECTOR (Only if Change Mode) */}
              {(!isRequestMode || requestType === "CHANGE_MODE") && (
                <>
                  <label>Mode</label>
                  <select value={editShiftData.mode} onChange={e => setEditShiftData({ ...editShiftData, mode: e.target.value })}>
                    <option value="WFO">WFO</option>
                    <option value="WFH">WFH</option>
                    <option value="Comp-off">Comp-off</option>
                    <option value="Leave">Leave</option>
                  </select>
                </>
              )}

              {/* SWAP TARGET SELECTOR */}
              {isRequestMode && requestType === "SWAP" && (
                <>
                  <label>Swap with (Colleagues on {editingDate})</label>
                  <select
                    value={swapTargetUserId}
                    onChange={e => setSwapTargetUserId(e.target.value)}
                  >
                    <option value="">Select Colleague...</option>
                    {/* Filter users who have a shift on this day, excluding self */}
                    {Object.entries(monthlyRoster[editingDate] || {})
                      .filter(([uid, shift]) => uid !== currentUser.uid)
                      .map(([uid, shift]) => (
                        <option key={uid} value={uid}>
                          {shift.name} ({shift.shift} - {shift.mode})
                        </option>
                      ))
                    }
                  </select>
                </>
              )}

              {/* Ledger / Warning Section */}
              {editUserId && (
                <div style={{ marginTop: '12px', padding: '10px', background: 'rgba(255,255,255,0.03)', borderRadius: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#9aa5b1', marginBottom: '4px' }}>
                    <span>Comp-offs Earned: <strong style={{ color: '#10b981' }}>{userLedger.earned}</strong></span>
                    <span>Taken: <strong style={{ color: '#f43f5e' }}>{userLedger.taken}</strong></span>
                    <span>Balance: <strong style={{ color: userLedger.balance > 0 ? '#38bdf8' : '#94a3b8' }}>{userLedger.balance}</strong></span>
                  </div>

                  {editShiftData.mode === "Comp-off" && (
                    <div style={{ fontSize: '11px', color: '#cbd5e1', marginBottom: '8px' }}>
                      Selected Source: <strong style={{ color: '#10b981' }}>{editShiftData.compOffSourceDate || "None"}</strong>
                    </div>
                  )}

                  {editShiftData.mode === "Comp-off" && userLedger.balance <= 0 && (
                    <div style={{ fontSize: '12px', color: '#fbbf24', marginTop: '6px', borderLeft: '2px solid #fbbf24', paddingLeft: '8px' }}>
                      Warning: This user has 0 comp-off balance.
                    </div>
                  )}

                  {/* Request Reason Input */}
                  {isRequestMode && (
                    <div style={{ marginTop: '12px' }}>
                      <label>Reason for Request</label>
                      <input
                        type="text"
                        value={requestReason}
                        onChange={e => setRequestReason(e.target.value)}
                        placeholder="e.g. Personal work, Sick leave..."
                        style={{ width: '100%', padding: '8px', borderRadius: '6px', background: '#020610', border: '1px solid #1e293b', color: '#e2e8f0' }}
                      />
                    </div>
                  )}

                  {/* List Earned Dates */}
                  <div style={{ marginTop: '8px', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '6px' }}>
                    <div style={{ fontSize: '11px', color: '#9aa5b1', marginBottom: '4px' }}>Available Sources:</div>
                    {userLedger.history.filter(h => h.type === 'EARNED').length === 0 ? (
                      <div style={{ fontSize: '11px', color: '#64748b', fontStyle: 'italic' }}>None</div>
                    ) : (
                      <div style={{ maxHeight: '60px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        {userLedger.history.filter(h => h.type === 'EARNED').map((h, i) => (
                          <div
                            key={i}
                            style={{
                              fontSize: '11px',
                              color: editShiftData.compOffSourceDate === h.date ? '#fff' : '#94a3b8',
                              display: 'flex',
                              justifyContent: 'space-between',
                              cursor: 'pointer',
                              padding: '2px 4px',
                              backgroundColor: editShiftData.compOffSourceDate === h.date ? '#10b981' : 'transparent',
                              borderRadius: '4px'
                            }}
                            onClick={() => setEditShiftData({ ...editShiftData, compOffSourceDate: h.date })}
                          >
                            <span>{h.date}</span>
                            <span style={{ opacity: 0.7 }}>{h.reason}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

            </div>
            <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
              <div>
                {!isNewShift && !isRequestMode && (
                  <button className="btn delete" style={{ backgroundColor: '#e11d48', marginRight: 'auto' }} onClick={handleDeleteShift}>
                    Delete
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button className="btn" onClick={() => setEditingDate(null)}>Cancel</button>
                <button className="btn primary" onClick={handleSaveShift}>
                  {isRequestMode ? "Submit Request" : "Save"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* HOLIDAY MANAGER MODAL */}
      {showHolidayModal && (
        <div className="modal-backdrop">
          <div className="modal" style={{ width: '400px' }}>
            <div className="modal-header">Manage Public Holidays ({viewYear})</div>
            <div className="modal-body">
              <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                {holidayInputs.map((h, i) => (
                  <div key={i} style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                    <input
                      type="date"
                      value={h}
                      onChange={e => {
                        const copy = [...holidayInputs];
                        copy[i] = e.target.value;
                        setHolidayInputs(copy);
                      }}
                      className="p-1 rounded bg-slate-900 border border-slate-700 text-slate-100 text-xs"
                    />
                    <button
                      className="text-rose-400 hover:text-rose-200"
                      onClick={() => {
                        const copy = [...holidayInputs];
                        copy.splice(i, 1);
                        setHolidayInputs(copy);
                      }}
                    >&times;</button>
                  </div>
                ))}
                <button
                  className="text-xs text-sky-400 hover:text-sky-300 mt-2"
                  onClick={() => setHolidayInputs([...holidayInputs, ""])}
                >
                  + Add Holiday
                </button>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => setShowHolidayModal(false)}>Cancel</button>
              <button className="btn primary" onClick={async () => {
                // filter valid dates
                const valid = holidayInputs.filter(d => d && d.length > 0 && !isNaN(new Date(d).getTime()));
                // save
                await savePublicHolidays(viewYear, valid);
                setPublicHolidays(valid);
                setShowHolidayModal(false);
              }}>Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
