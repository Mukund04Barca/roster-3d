import { db } from "../firebase";
import { doc, getDoc, setDoc, updateDoc, deleteField, collection, query, where, getDocs } from "firebase/firestore";
import { format, getDay, isSaturday, isSunday, getDate } from "date-fns";

const ROSTER_COLL = "rosters";

// Shifts Definition
export const SHIFTS = {
    MORNING: { label: "Morning", time: "07:00 AM - 04:00 PM" },
    GENERAL: { label: "General", time: "09:30 AM - 06:30 PM" },
    GENERAL1: { label: "General 1", time: "11:30 AM - 08:30 PM" },
    AFTERNOON: { label: "Afternoon", time: "02:00 PM - 11:00 PM" },
    NIGHT: { label: "Night", time: "10:30 PM - 07:30 AM" },
    LEAVE: { label: "Leave", time: "N/A" },
    COMP_OFF: { label: "Comp-off", time: "N/A" },
    WFH_FULL: { label: "WFH Full", time: "09:30 AM - 06:30 PM" }
};

// Fetch Monthly Roster
export async function getMonthlyRoster(year, monthIndex) {
    const y = year;
    const m = `${monthIndex + 1}`.padStart(2, "0");
    const rosterId = `${y}-${m}`;
    const docRef = doc(db, ROSTER_COLL, rosterId);

    const snap = await getDoc(docRef);
    if (snap.exists()) {
        return snap.data();
    }
    return { month: rosterId, days: {} };
}

// Update User Shift for a Specific Day
export async function updateUserShift(dateStr, uid, shiftData) {
    const [y, mStr] = dateStr.split("-"); // "2025", "12"
    const rosterId = `${y}-${mStr}`;
    const fieldPath = `days.${dateStr}.${uid}`;
    const docRef = doc(db, ROSTER_COLL, rosterId);

    const snap = await getDoc(docRef);
    if (!snap.exists()) {
        await setDoc(docRef, {
            month: rosterId,
            days: {
                [dateStr]: { [uid]: shiftData }
            }
        });
    } else {
        await updateDoc(docRef, {
            [fieldPath]: shiftData
        });
    }
}

export async function deleteUserShift(dateStr, uid) {
    const [y, mStr] = dateStr.split("-");
    const rosterId = `${y}-${mStr}`;
    const fieldPath = `days.${dateStr}.${uid}`;
    const docRef = doc(db, ROSTER_COLL, rosterId);

    const snap = await getDoc(docRef);
    if (!snap.exists()) return; // Nothing to delete

    await updateDoc(docRef, {
        [fieldPath]: deleteField()
    });
}

// --- RULES ENGINE HELPERS ---

export function getDefaultModeForDate(dateObj) {
    const day = getDay(dateObj); // 0=Sun, 1=Mon...6=Sat
    const date = getDate(dateObj);

    if (day >= 1 && day <= 5) return "WFO"; // Mon-Fri default WFO

    // Saturdays
    if (day === 6) {
        // Check which Saturday it is
        // Math way: ceil(date / 7) gives week number roughly
        const weekNum = Math.ceil(date / 7);
        if ([1, 3, 5].includes(weekNum)) return "WFH"; // 1st, 3rd, 5th Sat
        return "OFF"; // 2nd, 4th usually off or need specific logic
    }

    return "OFF"; // Sunday
}

export function calculateAllowances(rosterData, uid) {
    // rosterData is the full month object
    // TODO: Iterate through days and calc 6-day allowance
    // Rule: Work on 1,3,5 Sat = extra pay but ONLY if no holiday taken in next week
    // This is complex and might need a separate function when generating reports
    return {};
}

// --- SHIFT REQUESTS SERVICE ---

const REQUESTS_COLL = "shift_requests";

// Create a new request
export async function createShiftRequest(requestData) {
    // requestData: { uid, name, team, date, currentShift, requestedMode, reason, status: 'PENDING', timestamp }
    const id = `${requestData.date}-${requestData.uid}-${Date.now()}`;
    await setDoc(doc(db, REQUESTS_COLL, id), {
        ...requestData,
        id,
        status: "PENDING",
        createdAt: new Date().toISOString()
    });
}

// Get all pending requests (Manager view)
export async function getPendingRequests(teamFilter = null) {
    let q = query(collection(db, REQUESTS_COLL), where("status", "==", "PENDING"));
    // if (teamFilter) q = query(q, where("team", "==", teamFilter)); // Optional enhancement

    const snap = await getDocs(q);
    return snap.docs.map(d => d.data());
}

// Update Request Status (Approve/Reject)
export async function updateRequestStatus(requestId, status, managerNotes = "") {
    const ref = doc(db, REQUESTS_COLL, requestId);
    await updateDoc(ref, {
        status,
        managerNotes,
        updatedAt: new Date().toISOString()
    });
}

// --- PUBLIC HOLIDAYS ---
// Document: dictionaries/calendar_{year} -> { holidays: ["YYYY-MM-DD", ...] }
const DICT_COLL = "dictionaries";

export async function getPublicHolidays(year) {
    const docId = `calendar_${year}`;
    const snap = await getDoc(doc(db, DICT_COLL, docId));
    if (snap.exists() && snap.data().holidays) {
        return snap.data().holidays;
    }
    return [];
}

export async function savePublicHolidays(year, holidays) {
    const docId = `calendar_${year}`;
    await setDoc(doc(db, DICT_COLL, docId), { holidays }, { merge: true });
}

