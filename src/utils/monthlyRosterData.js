// src/utils/monthlyRosterData.js

// Month config: November 2025
export const MONTH_CONFIG = {
  year: 2025,
  month: 10, // 0-based (0 = Jan, 10 = Nov)
  label: "November 2025",
};

// Shift data per date (only a few example days filled)
export const SHIFT_DATA = {
  // Example: your sample 04-Nov-2025
  "2025-11-04": {
    note: "Sample from client format",
    shifts: [
      { member: "Priyanka", shiftCode: "M", mode: "WFO" },
      { member: "Datta", shiftCode: "M", mode: "WFO" },

      { member: "Abhiram", shiftCode: "G", mode: "WFO" },
      { member: "Sampada", shiftCode: "G", mode: "WFO" },
      { member: "Bhargav", shiftCode: "G", mode: "WFO" },
      { member: "Sunil", shiftCode: "G", mode: "WFO" },

      { member: "Sumeet", shiftCode: "G1", mode: "WFO" },
      { member: "Asif", shiftCode: "G1", mode: "WFO" },
      { member: "Mukund", shiftCode: "G1", mode: "WFO" },
      { member: "Krishna", shiftCode: "G1", mode: "WFO" },
      { member: "Sagnik", shiftCode: "G1", mode: "WFO" },
      { member: "Avishkar", shiftCode: "G1", mode: "WFO" },

      { member: "Pinaki", shiftCode: "A", mode: "WFO" },
      { member: "Swapnil", shiftCode: "A", mode: "WFO" },
      { member: "Akshay", shiftCode: "A", mode: "WFO" },

      { member: "Rahul", shiftCode: "N", mode: "WFH" },
    ],
    leave: ["Monika"],
    compOff: [], // none earned that day
    sixDayAllowance: [],
  },

  // Example: 2nd Saturday (comp-off day)
  "2025-11-08": {
    note: "2nd Saturday - comp-off eligible",
    shifts: [
      { member: "Mukund", shiftCode: "M", mode: "WFO" },
      { member: "Priyanka", shiftCode: "G", mode: "WFO" },
      { member: "Abhiram", shiftCode: "N", mode: "WFH" },
    ],
    compOff: ["Abhiram"], // worked 2nd Saturday night
    sixDayAllowance: [],
  },

  // Example: 1st Saturday (6-day allowance)
  "2025-11-01": {
    note: "1st Saturday - 6 day allowance",
    shifts: [
      { member: "Mukund", shiftCode: "G", mode: "WFH" },
      { member: "Priyanka", shiftCode: "G", mode: "WFH" },
    ],
    compOff: [],
    sixDayAllowance: ["Mukund", "Priyanka"],
  },

  // Example: Sunday work → comp-off
  "2025-11-02": {
    note: "Sunday support",
    shifts: [
      { member: "Mukund", shiftCode: "M", mode: "WFH" },
      { member: "Sampada", shiftCode: "A", mode: "WFH" },
      { member: "Datta", shiftCode: "N", mode: "WFH" },
    ],
    compOff: ["Mukund", "Sampada", "Datta"],
    sixDayAllowance: [],
  },
};

// Helper: get key "YYYY-MM-DD"
export function makeDateKey(year, month, day) {
  const mm = String(month + 1).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}
