import React, { useState, useEffect, useMemo } from "react";
import { LayoutDashboard, Calendar, Users, PieChart, Bell, Settings, LogOut, ChevronRight } from "lucide-react";
import DeskScene from "./three/DeskScene";
import TodayRoster from "./components/TodayRoster";
import { formatRosterAsText } from "./utils/rosterTextFormatter";
import MonthlyRosterCalendar from "./pages/MonthlyRosterCalendar";
import ShiftRequestsList from "./components/ShiftRequestsList";
import ReportsView from "./components/ReportsView";
import TeamManagement from "./components/TeamManagement";
import ChangePasswordModal from "./components/ChangePasswordModal";
import { useAuth } from "./contexts/AuthContext";
import { getAllUsers, upsertUserProfile } from "./services/userService";
import { getMonthlyRoster, SHIFTS, getPublicHolidays } from "./services/rosterService";
import { format } from "date-fns";
import "./index.css";

function roleLabel(role) {
  if (role === "admin") return "Owner / Admin";
  if (role === "manager") return "Manager";
  if (role === "team_lead") return "Team Lead";
  return "Member";
}

export default function App() {
  const { currentUser, userProfile, logout, isManager, isAdmin } = useAuth();
  const [exportText, setExportText] = useState("");
  const [copied, setCopied] = useState(false);
  const [loadingExport, setLoadingExport] = useState(false);
  const [showRequestsModal, setShowRequestsModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [currentView, setCurrentView] = useState("dashboard");

  // Dashboard Live Stats
  const [monthHolidays, setMonthHolidays] = useState([]);
  const [teamStats, setTeamStats] = useState({ wfo: 0, wfh: 0 });
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    async function loadStats() {
      if (currentView !== "dashboard") return;
      try {
        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth();
        const dateStr = format(now, "yyyy-MM-dd");

        // 1. Fetch Holidays
        let rawHolidays = await getPublicHolidays(year);
        if (!rawHolidays || rawHolidays.length === 0) {
          rawHolidays = [`${year}-01-26`, `${year}-08-15`, `${year}-10-02`, `${year}-12-25`];
        }
        const filtered = rawHolidays
          .filter(h => {
            const [y, m, d] = h.split("-").map(Number);
            const hd = new Date(y, m - 1, d);
            return hd.getMonth() === month && hd.getDate() >= now.getDate();
          })
          .sort((a, b) => new Date(a) - new Date(b));
        setMonthHolidays(filtered);

        // 2. Fetch Presence
        const roster = await getMonthlyRoster(year, month);
        const dayData = roster.days?.[dateStr] || {};
        let wfo = 0, wfh = 0;
        Object.values(dayData).forEach(s => {
          const m = (s.mode || "").toUpperCase().trim();
          if (m === "WFO") wfo++;
          if (m === "WFH") wfh++;
        });
        setTeamStats({ wfo, wfh });
      } catch (err) {
        console.error("Stats load failed:", err);
      }
    }
    loadStats();
  }, [currentView, refreshKey, userProfile]);

  async function handleExportTodayText() {
    setLoadingExport(true);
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
      const groups = {};
      const leave = [];

      users.forEach(user => {
        const userShift = dayEntries[user.uid];
        if (userShift) {
          if (userShift.mode === "Leave") {
            leave.push(user.displayName || user.email);
          } else {
            const shiftInfo = Object.values(SHIFTS).find(s => s.label === userShift.shift);
            const window = shiftInfo ? shiftInfo.time : "Unknown";
            if (!groups[window]) groups[window] = [];
            groups[window].push({ name: user.displayName || user.email, mode: userShift.mode });
          }
        }
      });

      const rosterForDay = { dateLabel, shifts: Object.entries(groups).map(([w, entries]) => ({ window: w, entries })), leave };
      const text = formatRosterAsText(rosterForDay);
      setExportText(text);
      if (navigator.clipboard) await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch (err) { alert(err.message); }
    setLoadingExport(false);
  }

  if (!currentUser) return <LoginScreen />;

  return (
    <div className="min-h-screen bg-[#020617] text-slate-100 flex flex-col relative overflow-hidden font-sans">
      {/* TOP HEADER */}
      <header className="h-16 border-b border-white/5 flex items-center justify-between px-8 bg-[#020617]/80 backdrop-blur-xl z-50">
        <div className="flex items-center gap-4">
          <div className="flex flex-col">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-[0.2em]">Bank Project</span>
            <span className="text-sm font-black text-white hover:text-sky-400 transition-colors cursor-default">ROSTER 3D DASHBOARD</span>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <div className="flex items-center gap-3 px-4 py-1.5 rounded-full bg-white/5 border border-white/10">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[11px] font-bold text-slate-300">Live Environment</span>
          </div>

          <div className="h-8 w-[1px] bg-white/10" />

          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <div className="text-sm font-bold text-white">{userProfile?.displayName || currentUser.email}</div>
              <div className="text-[10px] font-medium text-sky-400 uppercase tracking-wider">{roleLabel(userProfile?.role)}</div>
            </div>
            <button
              onClick={() => logout()}
              className="p-2 rounded-xl border border-white/10 bg-white/5 hover:bg-rose-500/10 hover:border-rose-500/50 hover:text-rose-400 transition-all active:scale-90"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* SIDEBAR */}
        <aside className="w-64 border-r border-white/5 bg-[#020617] flex flex-col z-40 p-4">
          <div className="mb-8 px-2 flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-400 to-indigo-600 flex items-center justify-center shadow-lg shadow-sky-500/20 ring-1 ring-white/20">
              <span className="text-xl font-black text-white italic">R</span>
            </div>
            <div>
              <div className="text-xs font-black text-white">ROSTER 3.0</div>
              <div className="text-[9px] font-bold text-slate-500">WORKSPACE V1.2</div>
            </div>
          </div>

          <nav className="flex-1 space-y-2">
            <NavItem icon={<LayoutDashboard size={18} />} label="Dashboard" active={currentView === "dashboard"} onClick={() => setCurrentView("dashboard")} />
            <NavItem icon={<Calendar size={18} />} label="Month Calendar" active={currentView === "calendar"} onClick={() => setCurrentView("calendar")} />
            <NavItem icon={<Users size={18} />} label="Team Management" active={currentView === "team"} onClick={() => setCurrentView("team")} />
            <NavItem icon={<PieChart size={18} />} label="Analytic Reports" active={currentView === "reports"} onClick={() => setCurrentView("reports")} />

            <div className="pt-4 mt-4 border-t border-white/5">
              <button
                onClick={() => setShowPasswordModal(true)}
                className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition-all text-sm group"
              >
                <div className="p-1.5 rounded-lg bg-white/5 group-hover:bg-sky-500/20 group-hover:text-sky-400 transition-colors">
                  <Settings size={16} />
                </div>
                <span className="font-semibold">Security Settings</span>
              </button>
            </div>
          </nav>

          <div className="bg-white/5 border border-white/10 rounded-2xl p-4 mt-auto">
            <div className="text-[10px] font-bold text-slate-500 uppercase mb-2">Policy Overview</div>
            <p className="text-[11px] leading-relaxed text-slate-400">
              Shift changes require manager approval. All night shifts accrue night allowance.
            </p>
          </div>
        </aside>

        {/* MAIN CONTAINER */}
        <main className="flex-1 overflow-y-auto bg-[#020617] p-8 space-y-10 custom-scrollbar">
          {currentView === "dashboard" && (
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
              {/* HEADER ACTION */}
              <div className="flex items-center justify-between mb-8">
                <div>
                  <h1 className="text-3xl font-black text-white tracking-tight">Main Dashboard</h1>
                  <p className="text-slate-500 text-sm mt-1">Welcome back, {userProfile?.displayName?.split(" ")[0] || "User"}. Here's what's happening today.</p>
                </div>
                <div className="flex gap-3">
                  <button onClick={() => setRefreshKey(k => k + 1)} className="p-2.5 rounded-xl bg-white/5 border border-white/10 hover:border-white/20 transition-all active:rotate-180 duration-500">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" /><path d="M3 21v-5h5" /></svg>
                  </button>
                </div>
              </div>

              {/* TOP GRID */}
              <section className="grid grid-cols-12 gap-6">
                <div className="col-span-8 rounded-3xl border border-white/10 bg-[#0d111c] shadow-2xl shadow-sky-500/5 overflow-hidden group">
                  <div className="h-[400px] relative">
                    <DeskScene />
                    <div className="absolute top-6 left-6 px-4 py-2 rounded-2xl bg-[#020617]/60 backdrop-blur-md border border-white/10 text-[11px] font-bold text-sky-400 z-10 pointer-events-none">
                      Interactive Workspace View
                    </div>
                  </div>
                </div>

                <div className="col-span-4 flex flex-col gap-6">
                  {/* HOLIDAYS CARD */}
                  <div className="flex-1 rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900 to-slate-950 p-6 flex flex-col">
                    <div className="flex items-center justify-between mb-6">
                      <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Upcoming Holidays</span>
                      <Calendar className="text-sky-500 opacity-50" size={18} />
                    </div>
                    <div className="flex-1 space-y-3 overflow-y-auto custom-scrollbar pr-1">
                      {monthHolidays.length > 0 ? (
                        monthHolidays.map((h, i) => (
                          <div key={i} className="flex items-center gap-4 p-3 rounded-2xl bg-white/5 border border-white/5 hover:bg-white/10 hover:border-white/10 transition-all group">
                            <div className="text-center bg-sky-500/10 rounded-xl px-2 py-1.5 min-w-[40px] group-hover:bg-sky-500/20 transition-colors">
                              <div className="text-[9px] font-black text-sky-400 uppercase leading-none">{format(new Date(h), "MMM")}</div>
                              <div className="text-lg font-black text-white leading-none mt-1">{format(new Date(h), "dd")}</div>
                            </div>
                            <div>
                              <div className="text-xs font-bold text-white">Public Holiday</div>
                              <div className="text-[10px] text-slate-500 font-medium">Standard Off Day</div>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="text-center py-6">
                          <div className="text-2xl opacity-20 mb-2">🏖️</div>
                          <p className="text-xs text-slate-500 italic">No more holidays this {format(new Date(), "MMMM")}</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* PRESENCE CARD */}
                  <div className="rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900 to-slate-950 p-6">
                    <div className="flex items-center justify-between mb-8 text-[10px] font-black text-slate-500 uppercase tracking-widest">
                      <span>Presence Live Status</span>
                      <div className="w-2 h-2 rounded-full bg-emerald-500" />
                    </div>
                    <div className="grid grid-cols-2 gap-4 mb-6">
                      <div className="p-4 rounded-2xl bg-emerald-500/5 border border-emerald-500/10">
                        <div className="text-3xl font-black text-emerald-400">{teamStats.wfo}</div>
                        <div className="text-[10px] font-bold text-slate-500 mt-1">OFFICE (WFO)</div>
                      </div>
                      <div className="p-4 rounded-2xl bg-indigo-500/5 border border-indigo-500/10">
                        <div className="text-3xl font-black text-indigo-400">{teamStats.wfh}</div>
                        <div className="text-[10px] font-bold text-slate-500 mt-1">REMOTE (WFH)</div>
                      </div>
                    </div>
                    <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden flex ring-1 ring-white/5">
                      <div className="bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.3)] transition-all duration-1000" style={{ width: `${(teamStats.wfo / (teamStats.wfo + teamStats.wfh || 1)) * 100}%` }} />
                      <div className="bg-indigo-400 shadow-[0_0_10px_rgba(129,140,248,0.3)] transition-all duration-1000" style={{ width: `${(teamStats.wfh / (teamStats.wfo + teamStats.wfh || 1)) * 100}%` }} />
                    </div>
                  </div>
                </div>
              </section>

              {/* QUICK ACTIONS BAR */}
              <section>
                <div className="text-xs font-black text-slate-500 uppercase tracking-widest mb-4">Core Commander</div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <ActionButton onClick={() => setCurrentView("calendar")} icon={<Calendar size={20} />} label="Full Roster View" subtext="Edit & manage monthly plan" />
                  <ActionButton onClick={handleExportTodayText} isLoading={loadingExport} icon={<PieChart size={20} />} label="Export Text" subtext={copied ? "Copied to clipboard!" : "Get today's text format"} />
                  <ActionButton onClick={() => setCurrentView("reports")} icon={<PieChart size={20} />} label="View Analytics" subtext="Check WFH/WFO percentages" />
                  <ActionButton onClick={() => setShowRequestsModal(true)} icon={<Bell size={20} />} label="Review Changes" subtext="Approve pending shift requests" accent="sky" />
                </div>
              </section>

              {/* TODAY ROSTER */}
              <section className="animate-in slide-in-from-bottom-8 duration-1000">
                <TodayRoster currentUser={userProfile} />
              </section>
            </div>
          )}

          {currentView === "calendar" && <MonthlyRosterCalendar />}
          {currentView === "team" && <TeamManagement />}
          {currentView === "reports" && <ReportsView />}
        </main>
      </div>

      <ShiftRequestsList isOpen={showRequestsModal} onClose={() => setShowRequestsModal(false)} onUpdate={() => setRefreshKey(k => k + 1)} />
      <ChangePasswordModal isOpen={showPasswordModal} onClose={() => setShowPasswordModal(false)} />
    </div>
  );
}

function NavItem({ icon, label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center justify-between px-4 py-3.5 rounded-2xl transition-all duration-300 group ${active
        ? "bg-sky-500/10 text-sky-400 ring-1 ring-sky-500/20 shadow-lg shadow-sky-500/5"
        : "text-slate-500 hover:text-slate-200 hover:bg-white/5"
        }`}
    >
      <div className="flex items-center gap-3">
        <div className={`${active ? "text-sky-400" : "group-hover:text-white transition-colors"}`}>{icon}</div>
        <span className="text-xs font-bold tracking-wide">{label}</span>
      </div>
      {active && <ChevronRight size={14} className="opacity-50" />}
    </button>
  );
}

function ActionButton({ onClick, icon, label, subtext, accent = "white", isLoading = false }) {
  return (
    <button
      onClick={onClick}
      disabled={isLoading}
      className={`relative overflow-hidden group text-left p-5 rounded-3xl border border-white/10 bg-[#0d111c] hover:border-sky-500/30 transition-all active:scale-95 disabled:opacity-50`}
    >
      <div className="relative z-10">
        <div className={`w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center text-slate-400 mb-4 group-hover:scale-110 group-hover:text-sky-400 transition-all duration-500`}>
          {isLoading ? <div className="w-5 h-5 border-2 border-sky-500/20 border-t-sky-500 rounded-full animate-spin" /> : icon}
        </div>
        <div className="text-sm font-black text-white mb-1">{label}</div>
        <div className="text-[10px] font-medium text-slate-500 group-hover:text-slate-400 transition-colors uppercase tracking-tight">{subtext}</div>
      </div>
      <div className="absolute top-0 right-0 w-32 h-32 bg-sky-500/5 blur-3xl rounded-full -mr-16 -mt-16 group-hover:bg-sky-500/10 transition-colors" />
    </button>
  );
}

function LoginScreen() {
  const { login, signup } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignup, setIsSignup] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [team, setTeam] = useState("FCMS");
  const [role, setRole] = useState("user");
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    try {
      if (isSignup) {
        const cred = await signup(email, password);
        await upsertUserProfile(cred.user.uid, { email, displayName, team, role, designation: "Associate" });
      } else {
        await login(email, password);
      }
    } catch (err) { setError(err.message); }
  }

  return (
    <div className="min-h-screen bg-[#020617] flex items-center justify-center p-6 bg-[radial-gradient(circle_at_50%_50%,rgba(56,189,248,0.1),transparent)]">
      <div className="w-full max-w-sm">
        <div className="text-center mb-10">
          <div className="inline-flex w-20 h-20 rounded-[2.5rem] bg-gradient-to-br from-sky-400 to-indigo-600 items-center justify-center shadow-2xl shadow-sky-500/30 ring-4 ring-white/10 mb-6">
            <span className="text-4xl font-black text-white italic">R</span>
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight italic">ROSTER 3.0</h1>
          <p className="text-slate-500 text-sm mt-2 font-medium">Enterprise Workforce Management</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="p-8 rounded-[2.5rem] border border-white/10 bg-[#0d111c]/80 backdrop-blur-xl shadow-2xl space-y-4">
            {isSignup && (
              <input className="w-full px-5 py-3.5 rounded-2xl bg-white/5 border border-white/10 text-white text-sm outline-none focus:ring-2 focus:ring-sky-500/50 transition-all font-semibold" placeholder="Display Name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
            )}
            <input className="w-full px-5 py-3.5 rounded-2xl bg-white/5 border border-white/10 text-white text-sm outline-none focus:ring-2 focus:ring-sky-500/50 transition-all font-semibold" placeholder="Email Address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <input className="w-full px-5 py-3.5 rounded-2xl bg-white/5 border border-white/10 text-white text-sm outline-none focus:ring-2 focus:ring-sky-500/50 transition-all font-semibold" placeholder="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />

            {error && <div className="text-rose-400 text-[10px] font-bold text-center uppercase tracking-wider">{error}</div>}

            <button className="w-full py-4 rounded-2xl bg-sky-500 text-[#020617] font-black text-sm tracking-widest hover:bg-sky-400 transition-all shadow-xl shadow-sky-500/20 active:scale-95">
              {isSignup ? "CREATE ACCOUNT" : "SIGN IN NOW"}
            </button>
          </div>
        </form>

        <button onClick={() => setIsSignup(!isSignup)} className="w-full mt-8 text-xs font-bold text-slate-500 hover:text-sky-400 transition-colors uppercase tracking-[0.2em]">
          {isSignup ? "Already registered? Login" : "New here? Create Workspace"}
        </button>
      </div>
    </div>
  );
}
