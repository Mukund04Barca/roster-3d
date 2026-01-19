// src/utils/rosterTextFormatter.js

export function formatRosterAsText(roster) {
  if (!roster) return "";

  const lines = [];
  lines.push("Shift Roster");
  lines.push(roster.dateLabel || "");
  lines.push("");

  (roster.shifts || []).forEach((block) => {
    lines.push(block.window);
    (block.entries || []).forEach((e) => {
      lines.push(`${e.name} ${e.mode}`);
    });
    lines.push(""); // blank line between shift blocks
  });

  if (roster.leave && roster.leave.length > 0) {
    lines.push("Leave");
    lines.push(roster.leave.join(", "));
  }

  return lines.join("\n");
}
