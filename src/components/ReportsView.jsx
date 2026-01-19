import React, { useState, useEffect } from "react";
import { getMonthlyRoster, SHIFTS, getPublicHolidays } from "../services/rosterService";
import { getAllUsers } from "../services/userService";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isWeekend, isSameDay } from "date-fns";
import * as XLSX from "xlsx";
import { getShiftCode, generateExcelHeaders } from "../utils/excelUtils";

function ReportsView() {
    const [year, setYear] = useState(new Date().getFullYear());
    const [month, setMonth] = useState(new Date().getMonth());
    const [loading, setLoading] = useState(false);
    const [users, setUsers] = useState([]);
    const [roster, setRoster] = useState({ days: {} });
    const [holidays, setHolidays] = useState([]);
    const [stats, setStats] = useState([]);

    const years = [2024, 2025, 2026];
    const months = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
    ];

    useEffect(() => {
        loadData();
    }, [year, month]);

    async function loadData() {
        setLoading(true);
        try {
            const [usersData, rosterData, holidaysData] = await Promise.all([
                getAllUsers(),
                getMonthlyRoster(year, month),
                getPublicHolidays(year)
            ]);

            setUsers(usersData);
            setRoster(rosterData);
            setHolidays(holidaysData);
            calculateStats(usersData, rosterData, holidaysData);
        } catch (error) {
            console.error("Failed to load report data:", error);
        }
        setLoading(false);
    }

    function calculateStats(usersData, rosterData, holidaysData) {
        const start = startOfMonth(new Date(year, month));
        const end = endOfMonth(new Date(year, month));
        const daysInMonth = eachDayOfInterval({ start, end });
        const holidaySet = new Set(holidaysData);

        // Standard working days (Mon-Fri excluding holidays)
        const targetWorkingDays = daysInMonth.filter(d => !isWeekend(d) && !holidaySet.has(format(d, "yyyy-MM-dd"))).length;

        const calculatedStats = usersData.map(user => {
            let wfo = 0;
            let wfh = 0;
            let totalWorking = 0;

            daysInMonth.forEach(day => {
                const dateStr = format(day, "yyyy-MM-dd");
                const dayData = rosterData.days?.[dateStr]?.[user.uid];

                if (dayData) {
                    if (dayData.mode === "WFO") {
                        wfo++;
                        totalWorking++;
                    } else if (dayData.mode === "WFH") {
                        wfh++;
                        totalWorking++;
                    } else if (dayData.mode === "Comp-off" || dayData.shiftKey === "COMP_OFF") {
                        // User worked on a holiday/weekend to earn this, so we count it as a working day?
                        // Usually comp-off taken is a 'working' day entry for headcount, but let's stick to WFO/WFH for attendance %
                        totalWorking++;
                    }
                }
            });

            const percentage = targetWorkingDays > 0 ? (totalWorking / targetWorkingDays) * 100 : 0;

            return {
                uid: user.uid,
                name: user.displayName || user.email,
                team: user.team,
                wfo,
                wfh,
                totalWorking,
                targetWorkingDays,
                percentage: percentage.toFixed(2) + "%"
            };
        });

        setStats(calculatedStats);
    }

    function handleExportExcel() {
        const totalDays = eachDayOfInterval({
            start: startOfMonth(new Date(year, month)),
            end: endOfMonth(new Date(year, month))
        });

        const dateHeaders = totalDays.map(d => ({
            key: format(d, "yyyy-MM-dd"),
            label: format(d, "dd MMM")
        }));

        const headerRows = generateExcelHeaders(dateHeaders);
        headerRows[0].push("Total WFO", "Total WFH", "Total Working");

        const dataRows = users.map(user => {
            const row = [user.displayName || user.email];
            let wfoCount = 0;
            let wfhCount = 0;
            let totalWorking = 0;

            dateHeaders.forEach(h => {
                const shift = roster.days?.[h.key]?.[user.uid];
                const code = getShiftCode(shift);

                const date = new Date(h.key);
                const day = date.getDay();
                const isWeekend = day === 0 || day === 6;

                if (code) {
                    row.push(code);
                    const mode = (shift.mode || "").toUpperCase();
                    if (mode === "WFO") wfoCount++;
                    if (mode === "WFH") wfhCount++;
                    if (mode !== "LEAVE") totalWorking++;
                } else {
                    row.push(isWeekend ? "Off" : "");
                }
            });

            row.push(wfoCount, wfhCount, totalWorking);
            return row;
        });

        const aoa = [...headerRows, ...dataRows];
        const ws = XLSX.utils.aoa_to_sheet(aoa);
        const wb = XLSX.utils.book_new();

        ws["!cols"] = [
            { wch: 25 },
            ...dateHeaders.map(() => ({ wch: 10 })),
            { wch: 12 }, { wch: 12 }, { wch: 12 }
        ];

        XLSX.utils.book_append_sheet(wb, ws, "Attendance Report");
        XLSX.writeFile(wb, `Roster_Report_${months[month]}_${year}.xlsx`);
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-slate-900/50 border border-slate-800">
                <div className="flex items-center gap-4">
                    <select
                        value={year}
                        onChange={(e) => setYear(parseInt(e.target.value))}
                        className="bg-slate-950 border border-slate-700 text-xs rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-sky-500"
                    >
                        {years.map(y => <option key={y} value={y}>{y}</option>)}
                    </select>
                    <select
                        value={month}
                        onChange={(e) => setMonth(parseInt(e.target.value))}
                        className="bg-slate-950 border border-slate-700 text-xs rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-sky-500"
                    >
                        {months.map((m, i) => <option key={i} value={i}>{m}</option>)}
                    </select>
                </div>
                <button
                    onClick={handleExportExcel}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold transition shadow-lg shadow-emerald-900/20"
                >
                    📥 Export to Excel
                </button>
            </div>

            {loading ? (
                <div className="text-center py-20 text-slate-400 text-xs">Loading report data...</div>
            ) : (
                <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-slate-900 border-b border-slate-800 text-slate-400">
                            <tr>
                                <th className="px-4 py-3 font-semibold">User</th>
                                <th className="px-4 py-3 font-semibold">Team</th>
                                <th className="px-4 py-3 font-semibold text-center">WFO</th>
                                <th className="px-4 py-3 font-semibold text-center">WFH</th>
                                <th className="px-4 py-3 font-semibold text-center">Total Working</th>
                                <th className="px-4 py-3 font-semibold text-center">Target</th>
                                <th className="px-4 py-3 font-semibold text-right">Attendance %</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                            {stats.map((s, idx) => (
                                <tr key={idx} className="hover:bg-slate-900/40 transition">
                                    <td className="px-4 py-3 font-medium text-sky-300">{s.name}</td>
                                    <td className="px-4 py-3 text-slate-400">{s.team}</td>
                                    <td className="px-4 py-3 text-center">{s.wfo}</td>
                                    <td className="px-4 py-3 text-center">{s.wfh}</td>
                                    <td className="px-4 py-3 text-center font-semibold text-slate-200">{s.totalWorking}</td>
                                    <td className="px-4 py-3 text-center text-slate-500">{s.targetWorkingDays}</td>
                                    <td className="px-4 py-3 text-right">
                                        <span className={`px-2 py-0.5 rounded-full ${parseFloat(s.percentage) >= 90 ? "bg-emerald-500/10 text-emerald-400" :
                                            parseFloat(s.percentage) >= 70 ? "bg-amber-500/10 text-amber-400" :
                                                "bg-rose-500/10 text-rose-400"
                                            }`}>
                                            {s.percentage}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

export default ReportsView;
