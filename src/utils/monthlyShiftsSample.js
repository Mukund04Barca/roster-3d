// src/utils/monthlyShiftsSample.js

// Very small sample just to show calendar behaviour.
// Later this can be generated from your real roster.

export const SAMPLE_FCMS_SHIFTS = [
  // Normal weekday general shift (no comp-off)
  {
    date: "2025-11-03",
    employee: "Mukund",
    team: "FCMS",
    shiftType: "day",
    label: "09:30–18:30 WFO",
  },
  {
    date: "2025-11-03",
    employee: "Priyanka",
    team: "FCMS",
    shiftType: "day",
    label: "09:30–18:30 WFO",
  },

  // Sunday day: comp-off 15 days
  {
    date: "2025-11-02", // Sunday
    employee: "Mukund",
    team: "FCMS",
    shiftType: "day",
    label: "09:30–18:30 WFH (Sunday)",
  },

  // 2nd Saturday day: comp-off 15 days
  {
    date: "2025-11-08", // assume 2nd Saturday
    employee: "Mukund",
    team: "FCMS",
    shiftType: "day",
    label: "09:30–18:30 WFO (2nd Sat)",
  },

  // 2nd Saturday night: comp-off + Sunday off
  {
    date: "2025-11-08",
    employee: "Asif",
    team: "FCMS",
    shiftType: "night",
    label: "22:30–07:30 Night",
  },

  // 1st Saturday night: 6-day + night allowance, no comp-off
  {
    date: "2025-11-01", // assume 1st Saturday
    employee: "Mukund",
    team: "FCMS",
    shiftType: "night",
    label: "22:30–07:30 Night (1st Sat)",
  },

  // Tuesday night: Wed off, no comp-off
  {
    date: "2025-11-04", // Tuesday
    employee: "Abhiram",
    team: "FCMS",
    shiftType: "night",
    label: "22:30–07:30 Night (Tue)",
  },

  // Public holiday example
  {
    date: "2025-11-14",
    employee: "Mukund",
    team: "FCMS",
    shiftType: "day",
    isPublicHoliday: true,
    label: "09:30–18:30 WFO (Holiday)",
  },
];
