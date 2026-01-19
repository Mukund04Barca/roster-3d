// src/utils/compOffEngine.js

function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function getSaturdayIndex(date) {
  if (date.getDay() !== 6) return null; // not Saturday
  return Math.floor((date.getDate() - 1) / 7) + 1; // 1..5
}

/**
 * shift = {
 *   team: "FCMS",
 *   date: "2025-11-02",            // yyyy-mm-dd
 *   shiftType: "day" | "night",
 *   isPublicHoliday?: boolean
 * }
 *
 * returns:
 * {
 *   earnsCompOff: boolean,
 *   compOffExpiry: Date | null,
 *   sixDayAllowance: boolean,
 *   nightAllowance: boolean,
 *   nextDayAutoOff: boolean,
 *   reasons: string[],
 * }
 */
export function evaluateShiftForCompOff(shift) {
  const {
    team,
    date,
    shiftType,
    isPublicHoliday = false,
  } = shift;

  const d = new Date(date);
  const day = d.getDay(); // 0=Sun ... 6=Sat

  const result = {
    earnsCompOff: false,
    compOffExpiry: null,
    sixDayAllowance: false,
    nightAllowance: false,
    nextDayAutoOff: false,
    reasons: [],
  };

  // Night allowance = all night shifts
  if (shiftType === "night") {
    result.nightAllowance = true;
  }

  // Public holiday → comp-off 60 days for any team
  if (isPublicHoliday) {
    result.earnsCompOff = true;
    result.compOffExpiry = addDays(d, 60);
    result.reasons.push("Public holiday: comp-off valid 60 days");
    return result;
  }

  // FCMS / AppSupport special rules
  if (team === "FCMS" || team === "AppSupport") {
    // Tuesday night: next day off, no comp-off
    if (shiftType === "night" && day === 2) {
      result.nextDayAutoOff = true;
      result.reasons.push(
        "FCMS Tuesday night: Wednesday off, no comp-off"
      );
      return result;
    }

    // Saturday night rules
    if (shiftType === "night" && day === 6) {
      const satIndex = getSaturdayIndex(d);

      // 1/3/5 Sat night: Sunday off + 6-day + night allowance, no comp-off
      if (satIndex === 1 || satIndex === 3 || satIndex === 5) {
        result.nextDayAutoOff = true;
        result.sixDayAllowance = true;
        result.reasons.push(
          "FCMS 1/3/5 Saturday night: Sunday off + 6-day allowance + night allowance, no comp-off"
        );
        return result;
      }

      // 2/4 Sat night: Sunday off + comp-off 15 days + night allowance
      if (satIndex === 2 || satIndex === 4) {
        result.nextDayAutoOff = true;
        result.earnsCompOff = true;
        result.compOffExpiry = addDays(d, 15);
        result.reasons.push(
          "FCMS 2/4 Saturday night: Sunday off + comp-off (15 days)"
        );
        return result;
      }
    }

    // Saturday day rules
    if (shiftType === "day" && day === 6) {
      const satIndex = getSaturdayIndex(d);

      // 1/3/5 Sat day: 6-day allowance, no comp-off
      if (satIndex === 1 || satIndex === 3 || satIndex === 5) {
        result.sixDayAllowance = true;
        result.reasons.push(
          "FCMS 1/3/5 Saturday day: 6-day allowance, no comp-off"
        );
        return result;
      }

      // 2/4 Sat day: comp-off 15 days
      if (satIndex === 2 || satIndex === 4) {
        result.earnsCompOff = true;
        result.compOffExpiry = addDays(d, 15);
        result.reasons.push(
          "FCMS 2/4 Saturday day: comp-off (15 days)"
        );
        return result;
      }
    }

    // Sunday day: comp-off 15 days
    if (shiftType === "day" && day === 0) {
      result.earnsCompOff = true;
      result.compOffExpiry = addDays(d, 15);
      result.reasons.push("FCMS Sunday day: comp-off (15 days)");
      return result;
    }
  }

  // Default: no special comp-off
  result.reasons.push("No special comp-off rule matched");
  return result;
}
