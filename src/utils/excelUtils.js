// src/utils/excelUtils.js
import { format } from "date-fns";

/**
 * Maps a shift entry to its compact code for Excel export.
 * @param {Object} shift - The shift object from the roster.
 * @returns {string} The compact code.
 */
export function getShiftCode(shift) {
    if (!shift) return "";

    const mode = (shift.mode || "").toUpperCase();
    const shiftKey = (shift.shiftKey || "").toUpperCase();
    const shiftLabel = (shift.shift || "").toUpperCase();

    // Comp-off handling
    if (mode === "COMP-OFF" || shiftKey === "COMP_OFF") {
        if (shift.compOffSourceDate) {
            try {
                const sourceDate = new Date(shift.compOffSourceDate);
                return `CO ${format(sourceDate, "dd MMM")}`;
            } catch (e) {
                return "CO";
            }
        }
        return "CO";
    }

    // Leave handling
    if (mode === "LEAVE") return "L";

    // Shift type mapping
    if (shiftKey === "MORNING" || shiftLabel === "MORNING") return "M";
    if (shiftKey === "GENERAL1" || shiftLabel === "GENERAL 1") return "G1";
    if (shiftKey === "GENERAL" || shiftLabel === "GENERAL") return "G";
    if (shiftKey === "AFTERNOON" || shiftLabel === "AFTERNOON") return "A";
    if (shiftKey === "NIGHT" || shiftLabel === "NIGHT") return "N";

    // WFH/WFO distinctions if needed (user preferred codes)
    // According to screenshot, they use M, G1, A, N, G
    // If we need to distinguish WFH, we could use G(H) etc, but screenshot doesn't show that.

    return mode === "WFO" ? "WFO" : (mode === "WFH" ? "WFH" : shiftLabel);
}

/**
 * Generates the header rows for the Excel sheet.
 * @param {Array} dateHeaders - Array of { key, label } objects for the days in month.
 * @returns {Array[]} Array of arrays representing the header rows.
 */
export function generateExcelHeaders(dateHeaders) {
    const dateRow = ["DATE"];
    const weekdayRow = ["WEEKDAY"];
    const associateRow = ["ASSOCIATE NAME"];

    dateHeaders.forEach(h => {
        const d = new Date(h.key);
        dateRow.push(format(d, "dd-MMM-yy"));
        weekdayRow.push(format(d, "EEEE"));
        associateRow.push(""); // Leave empty as per screenshot structure (Row 3 is empty for dates)
    });

    return [dateRow, weekdayRow, associateRow];
}
