// src/components/ChangePasswordModal.jsx
import React, { useState } from "react";
import { useAuth } from "../contexts/AuthContext";

export default function ChangePasswordModal({ isOpen, onClose }) {
    const { updateUserPassword } = useAuth();
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState(false);

    if (!isOpen) return null;

    async function handleSubmit(e) {
        e.preventDefault();
        setError("");
        setSuccess(false);

        if (newPassword.length < 6) {
            return setError("Password must be at least 6 characters.");
        }

        if (newPassword !== confirmPassword) {
            return setError("Passwords do not match.");
        }

        setLoading(true);
        try {
            await updateUserPassword(newPassword);
            setSuccess(true);
            setTimeout(() => {
                onClose();
                setSuccess(false);
                setNewPassword("");
                setConfirmPassword("");
            }, 2000);
        } catch (err) {
            console.error(err);
            if (err.code === 'auth/requires-recent-login') {
                setError("For security, please log out and log in again before changing your password.");
            } else {
                setError("Failed to update password. Try again later.");
            }
        }
        setLoading(false);
    }

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
            <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
                <div className="p-6 border-b border-slate-800 flex justify-between items-center">
                    <div>
                        <h3 className="text-lg font-semibold text-slate-100">Change Password</h3>
                        <p className="text-xs text-slate-400">Secure your account with a new password.</p>
                    </div>
                    <button onClick={onClose} className="p-2 text-slate-400 hover:text-white transition">
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    {error && (
                        <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-400 text-xs text-center animate-in slide-in-from-top-2">
                            {error}
                        </div>
                    )}

                    {success && (
                        <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400 text-xs text-center">
                            Password updated successfully!
                        </div>
                    )}

                    <div className="space-y-1.5">
                        <label className="text-[11px] font-medium text-slate-400 ml-1">New Password</label>
                        <input
                            type="password"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-200 outline-none focus:ring-1 focus:ring-sky-500 focus:border-sky-500 transition"
                            placeholder="Min 6 characters"
                            disabled={loading || success}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-[11px] font-medium text-slate-400 ml-1">Confirm New Password</label>
                        <input
                            type="password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-200 outline-none focus:ring-1 focus:ring-sky-500 focus:border-sky-500 transition"
                            placeholder="Repeat new password"
                            disabled={loading || success}
                        />
                    </div>

                    <div className="pt-4 flex gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex-1 py-2.5 border border-slate-700 text-slate-300 rounded-xl text-xs font-semibold hover:bg-slate-800 transition"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={loading || success}
                            className="flex-1 py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-semibold transition shadow-lg shadow-sky-900/20 disabled:opacity-50"
                        >
                            {loading ? "Updating..." : "Update Password"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
