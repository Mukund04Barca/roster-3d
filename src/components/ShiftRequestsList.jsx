import React, { useState, useEffect } from "react";
import { getPendingRequests, updateRequestStatus, updateUserShift, getMonthlyRoster } from "../services/rosterService";
import { SHIFTS } from "../services/rosterService";

export default function ShiftRequestsList({ isOpen, onClose, onUpdate }) {
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [actionId, setActionId] = useState(null); // Track which request is being processed

    useEffect(() => {
        if (isOpen) {
            fetchRequests();
        }
    }, [isOpen]);

    async function fetchRequests() {
        setLoading(true);
        try {
            const data = await getPendingRequests();
            data.sort((a, b) => new Date(a.date) - new Date(b.date));
            setRequests(data);
        } catch (error) {
            console.error("Error fetching requests:", error);
        }
        setLoading(false);
    }

    async function handleApprove(req) {
        setActionId(req.id);
        try {
            const [y, mStr] = req.date.split("-");
            const year = parseInt(y);
            const monthIndex = parseInt(mStr) - 1;
            const rosterData = await getMonthlyRoster(year, monthIndex);
            const dayData = rosterData.days ? (rosterData.days[req.date] || {}) : {};

            if (req.type === "SWAP") {
                const userAShift = dayData[req.uid];
                const userBShift = dayData[req.targetUid];

                if (!userAShift || !userBShift) {
                    alert("Shift data missing. Swap cannot be completed.");
                    setActionId(null);
                    return;
                }

                const newShiftA = {
                    ...userAShift,
                    shiftKey: userBShift.shiftKey || "GENERAL",
                    shift: userBShift.shift || "General",
                    start: userBShift.start || "N/A",
                    end: userBShift.end || "N/A",
                    mode: userBShift.mode || "WFO"
                };
                const newShiftB = {
                    ...userBShift,
                    shiftKey: userAShift.shiftKey || "GENERAL",
                    shift: userAShift.shift || "General",
                    start: userAShift.start || "N/A",
                    end: userAShift.end || "N/A",
                    mode: userAShift.mode || "WFO"
                };

                await updateUserShift(req.date, req.uid, newShiftA);
                await updateUserShift(req.date, req.targetUid, newShiftB);
            } else {
                const currentShift = dayData[req.uid];
                let shiftKey = currentShift?.shiftKey || req.currentShiftKey || "GENERAL";
                const mode = req.requestedMode;

                if (mode === "Leave") shiftKey = "LEAVE";
                if (mode === "Comp-off") shiftKey = "COMP_OFF";

                const shiftDef = SHIFTS[shiftKey] || SHIFTS.GENERAL;
                const shiftPayload = {
                    ...(currentShift || {}),
                    name: req.name,
                    uid: req.uid,
                    shiftKey: shiftKey,
                    shift: shiftDef.label,
                    start: (shiftDef.time && shiftDef.time.includes(" - ")) ? shiftDef.time.split(" - ")[0] : "N/A",
                    end: (shiftDef.time && shiftDef.time.includes(" - ")) ? shiftDef.time.split(" - ")[1] : "N/A",
                    mode: mode,
                    team: req.team || "General",
                    isCompoff: mode === "Comp-off"
                };

                await updateUserShift(req.date, req.uid, shiftPayload);
            }

            await updateRequestStatus(req.id, "APPROVED", "Approved by manager");
            await fetchRequests();
            if (onUpdate) onUpdate();
        } catch (err) {
            console.error("Approval error:", err);
            alert("Error: " + err.message);
        }
        setActionId(null);
    }

    async function handleReject(req) {
        setActionId(req.id);
        try {
            await updateRequestStatus(req.id, "REJECTED", "Rejected by manager");
            await fetchRequests();
        } catch (err) {
            alert("Error: " + err.message);
        }
        setActionId(null);
    }

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={onClose} />

            <div className="relative w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
                <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-900/50">
                    <div>
                        <h2 className="text-lg font-bold text-white">Shift Change Requests</h2>
                        <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Instant Review Panel</p>
                    </div>
                    <button onClick={onClose} className="p-2 rounded-lg hover:bg-slate-800 transition text-slate-400 hover:text-white">&times;</button>
                </div>

                <div className="max-h-[70vh] overflow-y-auto p-4 space-y-3 custom-scrollbar">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-12 space-y-3">
                            <div className="w-8 h-8 border-2 border-sky-500/20 border-t-sky-500 rounded-full animate-spin" />
                            <p className="text-xs text-slate-500 font-medium">Fetching pending requests...</p>
                        </div>
                    ) : requests.length === 0 ? (
                        <div className="text-center py-12">
                            <div className="text-slate-600 mb-2">✨</div>
                            <p className="text-sm text-slate-500 italic">No pending requests to review</p>
                        </div>
                    ) : (
                        requests.map(req => (
                            <div key={req.id} className="bg-slate-950/40 border border-slate-800 rounded-xl p-4 hover:border-slate-700 transition">
                                <div className="flex justify-between items-start mb-3">
                                    <div>
                                        <div className="text-sm font-bold text-slate-100">{req.name}</div>
                                        <div className="text-[10px] text-slate-500 font-medium">{req.team}</div>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-sm font-bold text-sky-400">{req.date}</div>
                                        <div className="text-[10px] text-slate-500 uppercase">Current: {req.currentMode}</div>
                                    </div>
                                </div>

                                <div className="bg-slate-900/50 border border-slate-800 rounded-lg p-3 mb-4">
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${req.type === 'SWAP' ? 'bg-amber-500/10 text-amber-400' : 'bg-emerald-500/10 text-emerald-500'}`}>
                                            {req.type === 'SWAP' ? 'SWAP' : 'MODE CHANGE'}
                                        </span>
                                        <span className="text-xs text-slate-400">Requesting:</span>
                                        <span className="text-xs font-bold text-slate-200">{req.type === 'SWAP' ? `Swap with ${req.targetName}` : req.requestedMode}</span>
                                    </div>
                                    {req.reason && <p className="text-[11px] text-slate-500 italic mt-2 border-t border-slate-800/50 pt-2">"{req.reason}"</p>}
                                </div>

                                <div className="flex justify-end gap-2">
                                    <button
                                        onClick={() => handleReject(req)}
                                        disabled={actionId === req.id}
                                        className="px-4 py-1.5 rounded-lg text-xs font-bold text-rose-400 hover:bg-rose-400/10 transition border border-rose-400/20 disabled:opacity-50"
                                    >
                                        Reject
                                    </button>
                                    <button
                                        onClick={() => handleApprove(req)}
                                        disabled={actionId === req.id}
                                        className="px-4 py-1.5 rounded-lg text-xs font-bold bg-sky-500 text-white hover:bg-sky-400 shadow-lg shadow-sky-500/20 transition active:scale-95 disabled:opacity-50"
                                    >
                                        {actionId === req.id ? "Updating..." : "Approve"}
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                <div className="p-3 bg-slate-950/30 text-center border-t border-slate-800/50">
                    <p className="text-[10px] text-slate-500 font-medium uppercase tracking-widest">Total Pending: {requests.length}</p>
                </div>
            </div>
        </div>
    );
}
