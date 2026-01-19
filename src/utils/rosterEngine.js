// src/utils/rosterEngine.js
// A small rule engine for FCMS/AppSupport comp-off / 6-day / night allowance rules.
// Exports: computeDayMarkers(monthlyRoster, publicHolidays)
//          buildAutoOffMap(monthlyRoster)

function toKey(date) {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, "0");
  const d = `${date.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// Return which saturday index (1..5) this date's saturday is in the month.
// If date is not saturday, returns null.
export function getSaturdayIndex(date) {
  if (date.getDay() !== 6) return null;
  const month = date.getMonth();
  const year = date.getFullYear();
  // find all saturdays before or equal to date
  let count = 0;
  for (let d = 1; d <= date.getDate(); d++) {
    const dt = new Date(year, month, d);
    if (dt.getDay() === 6) count++;
  }
  return count;
}

/**
 * Build a map of dates that should be auto-OFF due to previous-night rules.
 * For our rules:
 * - If a FCMS user works a 'night' shift, next day becomes Auto-OFF (previous night gave off)
 * - If a night occurs on Tuesday -> also mark compOffEligible (we will mark compOff in computeDayMarkers)
 *
 * monthlyRoster: { 'YYYY-MM-DD': [ { name, type: 'night'|'day', mode:'WFO'|'WFH' , team? } ] }
 *
 * Returns: { 'YYYY-MM-DD': { autoOff: true, reason: 'prevNight' } }
 */
export function buildAutoOffMap(monthlyRoster = {}) {
  const map = {};
  Object.keys(monthlyRoster).forEach((key) => {
    const entries = monthlyRoster[key] || [];
    const date = new Date(key + "T00:00:00");
    entries.forEach((e) => {
      if (!e.type) return;
      const team = (e.team || "FCMS").toUpperCase();
      if (e.type === "night" && team === "FCMS") {
        // next day key
        const next = new Date(date);
        next.setDate(next.getDate() + 1);
        map[toKey(next)] = map[toKey(next)] || { autoOff: false, reasons: [] };
        map[toKey(next)].autoOff = true;
        map[toKey(next)].reasons.push({
          sourceDate: key,
          who: e.name,
          reason: "prevNight",
        });
      }
    });
  });
  return map;
}

/**
 * Compute markers per day using the business rules.
 *
 * monthlyRoster: object mapping 'YYYY-MM-DD' -> array of shift entries:
 *   { name, type: 'night'|'day', mode: 'WFO'|'WFH', team: 'FCMS'|'NACH'|'Helpdesk' }
 *
 * publicHolidays: Set or array of 'YYYY-MM-DD' strings (optional)
 *
 * Output:
 * {
 *    'YYYY-MM-DD': {
 *        compOff: boolean,
 *        compOffExpiryDays: number (15 or 60 or 0),
 *        sixDay: boolean,
 *        nightAllowance: boolean,
 *        autoOffPrevNight: boolean,
 *        notes: [...]
 *    }, ...
 * }
 */
export function computeDayMarkers(monthlyRoster = {}, publicHolidays = []) {
  const holidays = new Set((publicHolidays || []).map((d) => d));
  const autoOffMap = buildAutoOffMap(monthlyRoster);
  const markers = {};
  const keys = Object.keys(monthlyRoster);

  // we want to consider days even if roster empty (for calendar rendering),
  // but this function expects roster keys for days that have entries.
  // We'll compute marker defaults for keys present.
  keys.forEach((key) => {
    const entries = monthlyRoster[key] || [];
    const result = {
      compOff: false,
      compOffExpiryDays: 0,
      sixDay: false,
      nightAllowance: false,
      autoOffPrevNight: false,
      notes: [],
    };

    // Public holiday -> comp-off valid 60 days (and mark compOff true)
    if (holidays.has(key)) {
      result.compOff = true;
      result.compOffExpiryDays = 60;
      result.notes.push("public-holiday");
    }

    // Auto-off from previous night
    if (autoOffMap[key] && autoOffMap[key].autoOff) {
      result.autoOffPrevNight = true;
      result.notes.push("auto-off-prev-night");
    }

    // If any FCMS 'night' entry on this day -> nightAllowance true
    entries.forEach((e) => {
      const team = (e.team || "FCMS").toUpperCase();
      if (e.type === "night" && team === "FCMS") {
        result.nightAllowance = true;
        result.notes.push(`night-${e.name || "unknown"}`);
      }
    });

    // Saturday special rules
    try {
      const date = new Date(key + "T00:00:00");
      const dow = date.getDay();
      if (dow === 6) {
        // is there any FCMS night shift on this date?
        const hasNight = entries.some(
          (e) => (e.type === "night" || e.shiftKey === "night") && (e.team || "FCMS").toUpperCase() === "FCMS"
        );
        const satIndex = getSaturdayIndex(date);
        // Day shift on 2nd or 4th saturday -> comp-off (also day shift can get comp-off)
        const hasDayWork = entries.some(
          (e) => (e.type === "day" || e.shiftKey === "day" || e.shiftKey === "GENERAL" || e.shiftKey === "MORNING") && (e.team || "FCMS").toUpperCase() === "FCMS"
        );

        // 2nd / 4th Sat -> Comp-off logic (existing)
        if (satIndex === 2 || satIndex === 4) {
          if (hasNight || hasDayWork) {
            result.compOff = true;
            result.compOffExpiryDays = Math.max(result.compOffExpiryDays, 15);
            result.notes.push("sat-2or4-compoff");
          }
        } else if (satIndex === 1 || satIndex === 3 || satIndex === 5) {
          // 1/3/5 Sat: 6-Day Rule Check
          // We need to check EACH user who worked this Sat if they meet the 6-day streak
          // But computeDayMarkers is generic for the day.
          // If ANYONE meets it, we might want to flag the day, but really this is a per-user calc.
          // The current markers structure is PER DAY (global markers).
          // However, `result.sixDay` implies "Six Day Logic Active" or "Someone Qualifies"?
          // We usually use markers to show badges on the calendar cell.
          // If the user wants to see "6-day" badge, it implies AT LEAST ONE person worked 6 days?
          // OR checks if the CURRENT USER worked 6 days?
          // The `computeDayMarkers` function doesn't know "current user".
          // It runs once for the whole grid.
          // But we typically want to visually indicate "This is a 6-day week Sat".
          // Let's mark `sixDay: true` if it IS a 1/3/5 Sat. 
          // The individual validation happens in reports or when clicking.
          // But wait, user said "lets give badge".
          // I'll mark `result.sixDay = true` for 1/3/5 Saturdays regardless, 
          // as it *is* a 6-day working Saturday potentially.
          result.sixDay = true;
          result.notes.push("sat-135-eligible");
        }
      }
    } catch (e) {
      // ignore
    }

    // ... (rest of function)

    // NEW: We need a way to calculate PER USER if they met the 6-day streak.
    // This function `computeDayMarkers` calculates GLOBAL markers for the cell.
    // So for "Badge", we just show it if it's a 1/3/5 Sat.
    // The actual "Allowance" calculation handles the 6-day check per user.

    // ...

    markers[key] = result;
  });

  return markers;
}

// Helper to check if a specific user worked on a date
function isWorkingDay(roster, dateStr, uid, holidays) {
  const dayData = roster[dateStr] || {};
  const e = dayData[uid];

  // No entry = Off (breaks streak, whether holiday or not)
  if (!e) return false;

  // Mode Checks
  if (e.mode === "Leave") return false;

  // Comp-off counts as working
  if (e.mode === "Comp-off" || e.shiftKey === "COMP_OFF") return true;

  // Normal shifts count as working
  if (e.mode === "WFO" || e.mode === "WFH" || e.shift) return true;

  return false;
}

// Export a function to check 6-day status for a specific user on a specific Saturday
export function checkSixDayCompliance(monthlyRoster, satDateStr, uid, publicHolidays = []) {
  const holidays = new Set(publicHolidays);
  // 1. Check if Sat is 1,3,5
  const satDate = new Date(satDateStr + "T00:00:00");
  const idx = getSaturdayIndex(satDate);
  if (!idx || [2, 4].includes(idx)) return false; // Not eligible Saturday

  // 2. Check if user worked on this Saturday
  if (!isWorkingDay(monthlyRoster, satDateStr, uid, holidays)) return false;

  // 3. Check for 6 consecutive days including this Saturday
  // We scan windows of 6 days that contain the Saturday.
  // e.g. [Sat-5..Sat], [Sat-4..Sat+1] ... [Sat..Sat+5]
  // If ANY window is all-working, return true.

  // Limitation: We typically only have `monthlyRoster` for current month.
  // If streak crosses month boundary, we might miss data.
  // We will assume "false" if data missing, or maybe we can't solve it perfectly without more data.
  // We'll proceed with checking what we have.

  for (let offset = -5; offset <= 0; offset++) {
    // Window starts at Sat + offset
    let streak = true;
    for (let i = 0; i < 6; i++) {
      const d = new Date(satDate);
      d.setDate(d.getDate() + offset + i);
      const dStr = toKey(d);

      if (!isWorkingDay(monthlyRoster, dStr, uid, holidays)) {
        streak = false;
        break;
      }
    }
    if (streak) return true;
  }

  return false;
}




/**
 * Calculate the comp-off ledger for a specific user.
 * 
 * @param {Object} monthlyRoster - The full month roster object
 * @param {string} uid - The user ID to calculate for
 * @param {Array} publicHolidays - List of holiday date strings
 * @returns {Object} { earned: number, taken: number, balance: number, history: Array }
 */
export function calculateCompOffLedger(monthlyRoster = {}, uid, publicHolidays = []) {
  if (!uid) return { earned: 0, taken: 0, balance: 0, history: [] };

  const holidays = new Set((publicHolidays || []));
  const history = [];
  let earned = 0;
  let taken = 0;

  // We need to iterate chronologically to be precise, though for a simple monthly view
  // just summing them up is usually enough validation for THAT month.
  // Note: This only calculates based on the CURRENT loaded month. 
  // CROSS-MONTH banking requires fetching previous months, which we might not have here.
  // We will assume for now we only validate within the current month view context.

  Object.keys(monthlyRoster).sort().forEach(dateStr => {
    const dayData = monthlyRoster[dateStr] || {};
    const userShift = dayData[uid];

    if (!userShift) return;

    // 1. Check if comp-off TAKEN
    if (userShift.mode === "Comp-off" || userShift.shiftKey === "COMP_OFF") {
      taken++;
      history.push({ date: dateStr, type: "TAKEN", reason: "Comp-off Taken" });
    }

    // 2. Check if comp-off EARNED
    // Logic mostly mirrors computeDayMarkers but focused on a specific user
    const date = new Date(dateStr + "T00:00:00");
    const day = date.getDay();
    let isEarned = false;
    let reason = "";

    // A. Public Holiday Work
    if (holidays.has(dateStr)) {
      isEarned = true;
      reason = "Worked on Holiday";
    }

    // B. Sunday Work
    else if (day === 0) {
      isEarned = true;
      reason = "Worked on Sunday";
    }

    // C. 2nd/4th Saturday Work (Day or Night)
    else if (day === 6) {
      const satIdx = getSaturdayIndex(date);
      if (satIdx === 2 || satIdx === 4) {
        isEarned = true;
        reason = "Worked on 2nd/4th Sat";
      }
    }

    // D. Tuesday Night Work
    else if (day === 2) { // Tuesday
      if (userShift.shiftKey === "NIGHT" || (userShift.shift && userShift.shift.toLowerCase().includes("night"))) {
        isEarned = true;
        reason = "Worked Tuesday Night";
      }
    }

    if (isEarned) {
      earned++;
      history.push({ date: dateStr, type: "EARNED", reason });
    }
  });

  return {
    earned,
    taken,
    balance: earned - taken,
    history
  };
}
