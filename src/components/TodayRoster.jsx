// src/components/TodayRoster.jsx
import React, { useState, useEffect } from "react";
import { getMonthlyRoster, SHIFTS } from "../services/rosterService";
import { getAllUsers } from "../services/userService";
import { format } from "date-fns";

export default function TodayRoster({ currentUser }) {
  const [loading, setLoading] = useState(true);
  const [todayData, setTodayData] = useState({ dateLabel: "", shifts: [], leave: [] });

  useEffect(() => {
    fetchTodayData();
  }, []);

  async function fetchTodayData() {
    setLoading(true);
    try {
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth();
      const dateStr = format(now, "yyyy-MM-dd");
      const dateLabel = format(now, "dd-MMM-yyyy");

      const [rosterData, users] = await Promise.all([
        getMonthlyRoster(year, month),
        getAllUsers()
      ]);

      const dayEntries = rosterData.days?.[dateStr] || {};

      // Group by shift windows
      const groups = [
        { window: "07:00 AM - 04:00 PM", entries: [] },
        { window: "09:30 AM - 06:30 PM", entries: [] },
        { window: "11:30 AM - 08:30 PM", entries: [] },
        { window: "02:00 PM - 11:00 PM", entries: [] },
        { window: "10:30 PM - 07:30 AM", entries: [] }
      ];

      const leave = [];

      users.forEach(user => {
        const userShift = dayEntries[user.uid];
        if (userShift) {
          if (userShift.mode === "Leave") {
            leave.push(user.displayName || user.email);
          } else {
            // Find which group this shift belongs to
            const shiftInfo = Object.values(SHIFTS).find(s => s.label === userShift.shift);
            const window = shiftInfo ? shiftInfo.time : "Unknown";

            let group = groups.find(g => g.window === window);
            if (!group && window !== "N/A") {
              group = { window, entries: [] };
              groups.push(group);
            }

            if (group) {
              group.entries.push({
                name: user.displayName || user.email,
                mode: userShift.mode,
                uid: user.uid
              });
            }
          }
        }
      });

      // Filter empty groups and sort by window time if needed
      const activeGroups = groups.filter(g => g.entries.length > 0);

      setTodayData({
        dateLabel,
        shifts: activeGroups,
        leave
      });
    } catch (error) {
      console.error("Failed to fetch today roster:", error);
    }
    setLoading(false);
  }

  function isMe(uid) {
    return currentUser && currentUser.uid === uid;
  }

  if (loading) {
    return (
      <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-center text-xs text-slate-400">
        Loading today's roster...
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
      <div className="flex items-center justify-between mb-2">
        <div>
          <div className="text-xs text-slate-400">Daily Shift Roster</div>
          <div className="text-sm font-semibold text-slate-100">
            {todayData.dateLabel}
          </div>
        </div>
        <div className="text-[11px] text-slate-400">
          Highlighted = you ({currentUser?.displayName || currentUser?.email})
        </div>
      </div>

      <div className="space-y-3 text-xs">
        {todayData.shifts.length === 0 ? (
          <div className="py-4 text-center text-slate-500 italic">No shifts scheduled for today</div>
        ) : (
          todayData.shifts.map((block) => (
            <div key={block.window}>
              <div className="text-[11px] font-semibold text-sky-300 mb-1">
                {block.window}
              </div>
              <div className="flex flex-wrap gap-2">
                {block.entries.map((e) => (
                  <span
                    key={`${block.window}-${e.uid}`}
                    className={
                      "px-2 py-1 rounded-full border text-[11px] " +
                      (isMe(e.uid)
                        ? "border-emerald-400 bg-emerald-500/10 text-emerald-200"
                        : e.mode === "WFO"
                          ? "border-sky-500/40 bg-sky-500/10 text-sky-100"
                          : "border-violet-500/40 bg-violet-500/10 text-violet-100")
                    }
                  >
                    {e.name} {e.mode}
                  </span>
                ))}
              </div>
            </div>
          ))
        )}
      </div>

      {todayData.leave && todayData.leave.length > 0 && (
        <div className="mt-4 text-[11px]">
          <span className="font-semibold text-rose-300">Leave: </span>
          <span className="text-slate-200">{todayData.leave.join(", ")}</span>
        </div>
      )}
    </div>
  );
}
