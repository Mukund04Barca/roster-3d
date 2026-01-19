// src/components/TeamManagement.jsx
import React, { useState, useEffect } from "react";
import { getAllUsers, deleteUserProfile } from "../services/userService";
import { useAuth } from "../contexts/AuthContext";

export default function TeamManagement() {
    const { userProfile, isAdmin } = useAuth();
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [deletingId, setDeletingId] = useState(null);

    useEffect(() => {
        fetchUsers();
    }, []);

    async function fetchUsers() {
        setLoading(true);
        try {
            const data = await getAllUsers();
            // Sort: Admin first, then managers, then alphabetical
            const sorted = [...data].sort((a, b) => {
                const roles = { admin: 0, manager: 1, user: 2 };
                if (roles[a.role] !== roles[b.role]) return roles[a.role] - roles[b.role];
                return (a.displayName || a.email).localeCompare(b.displayName || b.email);
            });
            setUsers(sorted);
        } catch (error) {
            console.error("Failed to fetch users:", error);
        }
        setLoading(false);
    }

    async function handleDelete(uid, name) {
        console.log("handleDelete initiated for:", name, "ID:", uid);
        console.log("Current user ID from context:", userProfile?.uid);

        if (!userProfile?.uid) {
            alert("Auth state pending. Please try again in a moment.");
            return;
        }

        if (uid === userProfile.uid) {
            alert("You cannot delete your own account.");
            return;
        }

        if (!window.confirm(`Are you sure you want to delete ${name}? This will remove their roster profile.`)) {
            return;
        }

        setDeletingId(uid);
        try {
            await deleteUserProfile(uid);
            setUsers(prev => prev.filter(u => u.uid !== uid));
        } catch (error) {
            console.error("Delete failed:", error);
            alert("Failed to delete user: " + error.message);
        }
        setDeletingId(null);
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-900/50 border border-slate-800">
                <div>
                    <h2 className="text-sm font-semibold text-slate-100">Team Management</h2>
                    <p className="text-[11px] text-slate-400">View and manage team access and roles.</p>
                </div>
                <div className="px-3 py-1 rounded-full bg-sky-500/10 border border-sky-500/30 text-[10px] text-sky-400 font-medium uppercase tracking-wider">
                    {users.length} Total Users
                </div>
            </div>

            {loading ? (
                <div className="text-center py-20 text-slate-400 text-xs">Loading team data...</div>
            ) : (
                <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-slate-900 border-b border-slate-800 text-slate-400">
                            <tr>
                                <th className="px-4 py-3 font-semibold">User</th>
                                <th className="px-4 py-3 font-semibold">Role</th>
                                <th className="px-4 py-3 font-semibold">Team</th>
                                {isAdmin && <th className="px-4 py-3 font-semibold text-right">Actions</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                            {users.map((u) => (
                                <tr key={u.uid} className="hover:bg-slate-900/40 transition group">
                                    <td className="px-4 py-3">
                                        <div className="font-medium text-slate-200">{u.displayName || u.email}</div>
                                        <div className="text-[10px] text-slate-500">{u.email}</div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] ${u.role === 'admin' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                                            u.role === 'manager' ? 'bg-sky-500/10 text-sky-400 border border-sky-500/20' :
                                                'bg-slate-800 text-slate-400'
                                            }`}>
                                            {u.role || 'user'}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-slate-400">{u.team || "-"}</td>
                                    {isAdmin && (
                                        <td className="px-4 py-3 text-right">
                                            {u.uid !== userProfile?.uid && (
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleDelete(u.uid, u.displayName || u.email);
                                                    }}
                                                    disabled={deletingId === u.uid}
                                                    className="relative z-10 p-2 rounded-lg text-rose-500 hover:bg-rose-500/10 opacity-0 group-hover:opacity-100 transition-all duration-200 disabled:opacity-50"
                                                    title="Delete User Profile"
                                                >
                                                    <svg className="pointer-events-none" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /><line x1="10" y1="11" x2="10" y2="17" /><line x1="14" y1="11" x2="14" y2="17" /></svg>
                                                </button>
                                            )}
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
