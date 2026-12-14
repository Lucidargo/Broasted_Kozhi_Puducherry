import { useState, useMemo, type CSSProperties, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { useBilling } from '../../context/useBilling';
import type { StaffMember } from '../../types/billing';
import {
  Users,
  UserPlus,
  Shield,
  ShieldCheck,
  Clock,
  Search,
  Menu,
  Edit3,
  Trash2,
  Phone,
  Mail,
  UserCheck,
  UserX,
  X,
  AlertTriangle,
  Award,
  Sparkles,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  Wand2,
  Copy,
  Check,
  SlidersHorizontal,
  AtSign,
} from 'lucide-react';
import RolesShiftsStudioModal from './RolesShiftsStudioModal';
import {
  getRoleTheme,
  formatShiftLabel,
  generateStrongPassword,
  getPasswordStrength,
} from '../../utils/staffConfig';

function getInitials(name: string): string {
  const parts = String(name || 'S')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return (parts[0] || 'S').slice(0, 2).toUpperCase();
}

function suggestUsername(name: string): string {
  const clean = String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '');
  return clean.split('.')[0] || '';
}

interface DutyCircleGaugeProps {
  percent: number;
  color?: string;
  size?: number;
  strokeWidth?: number;
  label?: string | number;
}

function DutyCircleGauge({
  percent,
  color = '#10B981',
  size = 42,
  strokeWidth = 4.5,
  label,
}: DutyCircleGaugeProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference - (clamped / 100) * circumference;

  const ringStyle = {
    '--ring-circ': circumference,
    '--ring-offset': offset,
  } as CSSProperties;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#f3ede4"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="animate-circle-ring"
          style={ringStyle}
        />
      </svg>
      <span
        className="absolute inset-0 flex items-center justify-center text-[10px] font-black tabular-nums leading-none"
        style={{ color }}
      >
        {label ?? `${Math.round(clamped)}%`}
      </span>
    </div>
  );
}

function PasswordStrengthMeter({ password }: { password: string }) {
  const strength = getPasswordStrength(password);
  return (
    <div className="space-y-1">
      <div className="grid grid-cols-4 gap-1.5">
        {[1, 2, 3, 4].map((seg) => (
          <div
            key={seg}
            className={`h-1.5 rounded-full transition-all duration-200 ${
              strength.score >= seg ? strength.barColor : 'bg-white/15'
            }`}
          />
        ))}
      </div>
      <div className="flex items-center justify-between text-[10px] font-bold">
        <span className="text-white/55">Password strength</span>
        <span className={strength.score > 0 ? 'text-bk-gold' : 'text-white/40'}>
          {strength.label}
        </span>
      </div>
    </div>
  );
}

type StaffFilterTab = 'All' | 'Active' | 'Login Access' | 'On Leave' | 'Managers';
type StudioTab = 'roles' | 'shifts';

interface StaffFormState {
  name: string;
  role: string;
  shift: string;
  status: 'Active' | 'On Leave';
  phone: string;
  email: string;
  canLogin: boolean;
  username: string;
  password: string;
}

interface CredentialsFormState {
  username: string;
  password: string;
  canLogin: boolean;
}

interface StaffManagementPageProps {
  onToggleSidebar: () => void;
  collapsed?: boolean;
}

export default function StaffManagementPage({ onToggleSidebar }: StaffManagementPageProps) {
  const {
    staffList,
    staffRoles,
    staffShifts,
    currentUser,
    addStaffMember,
    updateStaffMember,
    deleteStaffMember,
    toggleStaffStatus,
    saveStaffRole,
    deleteStaffRole,
    saveStaffShift,
    deleteStaffShift,
  } = useBilling();

  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<StaffFilterTab>('All');

  // Card UI states (per-card password reveal & copy feedback)
  const [revealedCards, setRevealedCards] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Add / Edit Staff Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [formError, setFormError] = useState('');
  const [showFormPassword, setShowFormPassword] = useState(false);
  const [copiedFormPass, setCopiedFormPass] = useState(false);

  // Quick Login Credentials Modal states
  const [credentialsTarget, setCredentialsTarget] = useState<StaffMember | null>(null);
  const [credForm, setCredForm] = useState<CredentialsFormState>({
    username: '',
    password: '',
    canLogin: true,
  });
  const [credError, setCredError] = useState('');
  const [showCredPassword, setShowCredPassword] = useState(false);

  // Roles & Shifts Studio Modal states
  const [studioOpen, setStudioOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<StudioTab>('roles');
  const [studioLaunchKey, setStudioLaunchKey] = useState(0);

  // Delete confirmation & status lockout safeguard
  const [deleteConfirmStaff, setDeleteConfirmStaff] = useState<StaffMember | null>(null);
  const [statusWarning, setStatusWarning] = useState('');

  const handleSafeToggleStatus = (staff: StaffMember) => {
    if (staff.status === 'Active') {
      if (currentUser?.id === staff.id) {
        setStatusWarning('Protected: You cannot set your currently signed-in account to On Leave.');
        setTimeout(() => setStatusWarning(''), 4000);
        return;
      }
      const activeLoginsCount = (staffList || []).filter(
        (s) => s.status === 'Active' && s.canLogin !== false && Boolean(s.username) && Boolean(s.password)
      ).length;
      const targetHasLogin =
        staff.canLogin !== false && Boolean(staff.username) && Boolean(staff.password);
      if (targetHasLogin && activeLoginsCount <= 1) {
        setStatusWarning('Protected: Keep at least one Active login account so you are never locked out.');
        setTimeout(() => setStatusWarning(''), 4000);
        return;
      }
    }
    setStatusWarning('');
    toggleStaffStatus(staff.id);
  };

  const defaultRoleName = staffRoles[0]?.name || 'Counter Assistant';
  const defaultShiftName = staffShifts[0]?.name || 'Morning Shift';

  const [form, setForm] = useState<StaffFormState>({
    name: '',
    role: defaultRoleName,
    shift: defaultShiftName,
    status: 'Active',
    phone: '',
    email: '',
    canLogin: true,
    username: '',
    password: '',
  });

  const openStudio = (tab: StudioTab = 'roles') => {
    setStudioTab(tab);
    setStudioLaunchKey((k) => k + 1);
    setStudioOpen(true);
  };

  const handleOpenAddModal = () => {
    setEditingStaff(null);
    setFormError('');
    setShowFormPassword(false);
    setForm({
      name: '',
      role: staffRoles[2]?.name || defaultRoleName,
      shift: defaultShiftName,
      status: 'Active',
      phone: '',
      email: '',
      canLogin: true,
      username: '',
      password: generateStrongPassword(),
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (staff: StaffMember) => {
    setEditingStaff(staff);
    setFormError('');
    setShowFormPassword(false);
    setForm({
      name: staff.name || '',
      role: staff.role || defaultRoleName,
      shift: staff.shift || defaultShiftName,
      status: staff.status === 'On Leave' ? 'On Leave' : 'Active',
      phone: staff.phone || '',
      email: staff.email || '',
      canLogin: Boolean(staff.canLogin && staff.username && staff.password),
      username: staff.username || suggestUsername(staff.name),
      password: staff.password || '',
    });
    setIsModalOpen(true);
  };

  const findUsernameConflict = (candidateUsername: string, excludeId: string | null = null) => {
    const clean = String(candidateUsername || '').trim().toLowerCase();
    if (!clean) return null;
    return (staffList || []).find(
      (s) =>
        s.id !== excludeId &&
        String(s.username || '').trim().toLowerCase() === clean &&
        s.canLogin !== false
    );
  };

  const formUsernameConflict = form.canLogin
    ? findUsernameConflict(form.username, editingStaff?.id ?? null)
    : null;

  const handleSaveForm = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError('');
    if (!form.name.trim()) {
      setFormError('Please enter staff member full name.');
      return;
    }

    const cleanUsername = form.username.trim();
    const cleanPassword = form.password;

    if (form.canLogin) {
      if (!cleanUsername) {
        setFormError('Please enter a Login Username or turn off POS Login Access.');
        return;
      }
      if (!cleanPassword || cleanPassword.length < 4) {
        setFormError('Password must be at least 4 characters long.');
        return;
      }
      if (formUsernameConflict) {
        setFormError(`Username "@${cleanUsername}" is already assigned to ${formUsernameConflict.name}.`);
        return;
      }
    }

    const cleanData: Omit<StaffMember, 'id' | 'ordersHandled'> = {
      name: form.name.trim(),
      role: form.role,
      shift: form.shift,
      status: form.status,
      phone: form.phone.trim(),
      email: form.email.trim(),
      canLogin: Boolean(form.canLogin),
      username: cleanUsername,
      password: cleanPassword,
    };

    if (editingStaff) {
      updateStaffMember(editingStaff.id, cleanData);
    } else {
      addStaffMember(cleanData);
    }

    setIsModalOpen(false);
  };

  const handleOpenCredentialsModal = (staff: StaffMember) => {
    setCredentialsTarget(staff);
    setCredError('');
    setShowCredPassword(false);
    setCredForm({
      username: staff.username || suggestUsername(staff.name),
      password: staff.password || generateStrongPassword(),
      canLogin: staff.canLogin !== undefined ? Boolean(staff.canLogin) : true,
    });
  };

  const credUsernameConflict = credForm.canLogin
    ? findUsernameConflict(credForm.username, credentialsTarget?.id ?? null)
    : null;

  const handleSaveCredentials = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!credentialsTarget) return;
    setCredError('');

    const cleanUsername = credForm.username.trim();
    const cleanPassword = credForm.password;

    if (credForm.canLogin) {
      if (!cleanUsername) {
        setCredError('Please enter a login username.');
        return;
      }
      if (!cleanPassword || cleanPassword.length < 4) {
        setCredError('Password must be at least 4 characters.');
        return;
      }
      if (credUsernameConflict) {
        setCredError(`"@${cleanUsername}" is already used by ${credUsernameConflict.name}.`);
        return;
      }
    }

    updateStaffMember(credentialsTarget.id, {
      username: cleanUsername,
      password: cleanPassword,
      canLogin: Boolean(credForm.canLogin),
    });
    setCredentialsTarget(null);
  };

  const handleCopyCredentials = (id: string, username?: string, password?: string) => {
    const text = `Username: ${username || ''}\nPassword: ${password || ''}`;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const handleConfirmDelete = () => {
    if (deleteConfirmStaff) {
      deleteStaffMember(deleteConfirmStaff.id);
      setDeleteConfirmStaff(null);
    }
  };

  const counts = useMemo(() => {
    const safeList = staffList || [];
    const active = safeList.filter((s) => s.status === 'Active').length;
    const onLeave = safeList.filter((s) => s.status === 'On Leave').length;
    const loginEnabled = safeList.filter(
      (s) => s.canLogin !== false && Boolean(s.username) && Boolean(s.password)
    ).length;
    const managers = safeList.filter((s) => s.role.toLowerCase().includes('manager')).length;
    const cashiers = safeList.filter(
      (s) => s.role.toLowerCase().includes('cashier') || s.role.toLowerCase().includes('counter')
    ).length;
    const totalBills = safeList.reduce((sum, s) => sum + (Number(s.ordersHandled) || 0), 0);
    const topStaff = safeList.reduce<StaffMember | null>(
      (best, cur) =>
        (Number(cur.ordersHandled) || 0) > (Number(best?.ordersHandled) || 0) ? cur : best,
      null
    );
    return {
      total: safeList.length,
      active,
      onLeave,
      loginEnabled,
      managers,
      cashiers,
      totalBills,
      topStaff,
    };
  }, [staffList]);

  const filteredStaff = (staffList || []).filter((s) => {
    const q = query.toLowerCase();
    const matchesQuery =
      s.name.toLowerCase().includes(q) ||
      s.role.toLowerCase().includes(q) ||
      (s.username && s.username.toLowerCase().includes(q)) ||
      (s.phone && s.phone.includes(query)) ||
      (s.email && s.email.toLowerCase().includes(q)) ||
      s.shift.toLowerCase().includes(q);

    if (!matchesQuery) return false;
    if (activeTab === 'Active') return s.status === 'Active';
    if (activeTab === 'Login Access')
      return s.canLogin !== false && Boolean(s.username) && Boolean(s.password);
    if (activeTab === 'On Leave') return s.status === 'On Leave';
    if (activeTab === 'Managers') return s.role.toLowerCase().includes('manager');

    return true;
  });

  const activeRatioPct = counts.total > 0 ? Math.round((counts.active / counts.total) * 100) : 0;
  const topSharePct =
    counts.topStaff && counts.totalBills > 0
      ? Math.round(((Number(counts.topStaff.ordersHandled) || 0) / counts.totalBills) * 100)
      : 0;

  const modalRoleTheme = getRoleTheme(form.role, staffRoles);
  const modalFormStrengthTarget = form.password;

  const filterTabs: Array<{ id: StaffFilterTab; count: number }> = [
    { id: 'All', count: counts.total },
    { id: 'Active', count: counts.active },
    { id: 'Login Access', count: counts.loginEnabled },
    { id: 'On Leave', count: counts.onLeave },
    { id: 'Managers', count: counts.managers },
  ];

  const statusButtons: Array<{ val: 'Active' | 'On Leave'; label: string }> = [
    { val: 'Active', label: 'Active' },
    { val: 'On Leave', label: 'On Leave' },
  ];

  return (
    <div className="flex-1 h-full overflow-y-auto bg-gradient-to-b from-[#fffaf2] to-[#fbf3e6] p-3 sm:p-6 flex flex-col gap-4 animate-pos-enter">
      {/* ── Flagship Header Banner ── */}
      <div className="relative bg-white p-4 sm:p-5 rounded-3xl shadow-sm border border-bk-gold/30 shrink-0 overflow-hidden">
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-bk-red via-bk-gold to-bk-red" />
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3 sm:gap-4 pt-0.5">
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={onToggleSidebar}
              className="flex md:hidden p-2.5 rounded-xl bg-[#181818] hover:bg-black text-white transition-all duration-200 active:scale-95 shadow-sm shrink-0 items-center justify-center border border-bk-gold/25"
              title="Toggle Navigation Menu"
            >
              <Menu size={20} />
            </button>
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#2A1B1B] to-[#4a2b2b] text-bk-gold flex items-center justify-center shadow-md shrink-0 border border-bk-gold/30">
              <Users size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black text-bk-charcoal tracking-tight">
                  Staff Management
                </h1>
                <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                  <Sparkles size={10} /> {counts.active} On Duty
                </span>
                <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold bg-amber-50 text-amber-800 border border-bk-gold/45 px-2.5 py-0.5 rounded-full">
                  <ShieldCheck size={11} /> POS Login Linked
                </span>
              </div>
              <p className="text-xs text-bk-charcoal/60 mt-0.5">
                Team roster, customizable roles &amp; shifts, live duty status, and Sign-In credentials.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
            <button
              type="button"
              onClick={() => openStudio('roles')}
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-[#2A1B1B] hover:bg-black text-bk-gold font-extrabold text-xs sm:text-sm px-4 py-2.5 rounded-xl border border-bk-gold/40 shadow-sm hover:-translate-y-0.5 transition-all duration-200 active:scale-95 cursor-pointer"
            >
              <SlidersHorizontal size={16} />
              <span>Roles &amp; Shifts</span>
            </button>

            <button
              type="button"
              onClick={handleOpenAddModal}
              className="btn-sheen flex-1 sm:flex-none flex items-center justify-center gap-2 bg-gradient-to-r from-bk-red to-bk-red-dark text-white font-extrabold text-xs sm:text-sm px-5 py-2.5 rounded-xl shadow-[0_6px_16px_rgba(228,33,43,0.28)] hover:shadow-[0_10px_22px_rgba(228,33,43,0.36)] hover:-translate-y-0.5 transition-all duration-200 active:scale-95 shrink-0 cursor-pointer"
            >
              <UserPlus size={17} />
              <span>Add Staff Member</span>
            </button>
          </div>
        </div>
      </div>

      {statusWarning && (
        <div className="bg-amber-50 border border-amber-300 text-amber-900 px-4 py-2.5 rounded-2xl text-xs font-extrabold flex items-center justify-between gap-3 shadow-sm animate-fadeSlideUp shrink-0">
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="text-amber-600 shrink-0" />
            <span>{statusWarning}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusWarning('')}
            className="text-amber-700 hover:text-amber-950 p-1 rounded-lg cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* ── Symmetrical KPI Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 shrink-0">
        <div className="bg-white px-4 py-3.5 rounded-2xl border border-bk-gold/25 border-l-4 border-l-indigo-600 shadow-sm flex flex-col justify-between hover:-translate-y-0.5 hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[10.5px] font-bold text-gray-400 uppercase tracking-widest">
                Total Team
              </p>
              <h3 className="text-2xl font-black text-bk-charcoal mt-0.5 tabular-nums">
                {counts.total} Members
              </h3>
            </div>
            <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center shrink-0 border border-indigo-100">
              <Users size={20} />
            </div>
          </div>
          <p className="text-[11px] font-semibold text-gray-500 mt-2 pt-1.5 border-t border-gray-100 truncate">
            {staffRoles.length} Roles · {staffShifts.length} Shifts configured
          </p>
        </div>

        <div className="bg-white px-4 py-3.5 rounded-2xl border border-bk-gold/25 border-l-4 border-l-emerald-500 shadow-sm flex flex-col justify-between hover:-translate-y-0.5 hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[10.5px] font-bold text-gray-400 uppercase tracking-widest">
                On Duty Now
              </p>
              <h3 className="text-2xl font-black text-emerald-600 mt-0.5 tabular-nums">
                {counts.active} Active
              </h3>
            </div>
            <DutyCircleGauge percent={activeRatioPct} color="#10B981" />
          </div>
          <p className="text-[11px] font-semibold text-gray-500 mt-2 pt-1.5 border-t border-gray-100 truncate">
            {counts.onLeave} currently on leave
          </p>
        </div>

        <div className="bg-white px-4 py-3.5 rounded-2xl border border-bk-gold/25 border-l-4 border-l-amber-500 shadow-sm flex flex-col justify-between hover:-translate-y-0.5 hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[10.5px] font-bold text-gray-400 uppercase tracking-widest">
                POS Login Access
              </p>
              <h3 className="text-2xl font-black text-amber-600 mt-0.5 tabular-nums">
                {counts.loginEnabled} Logins
              </h3>
            </div>
            <div className="w-10 h-10 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center shrink-0 border border-amber-100">
              <KeyRound size={20} />
            </div>
          </div>
          <p className="text-[11px] font-semibold text-gray-500 mt-2 pt-1.5 border-t border-gray-100 truncate">
            {currentUser?.name
              ? `Signed in: @${currentUser.username || currentUser.name}`
              : 'Synced with Login Screen'}
          </p>
        </div>

        <div className="bg-white px-4 py-3.5 rounded-2xl border border-bk-gold/25 border-l-4 border-l-bk-red shadow-sm flex flex-col justify-between hover:-translate-y-0.5 hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[10.5px] font-bold text-gray-400 uppercase tracking-widest">
                Orders Handled
              </p>
              <h3 className="text-2xl font-black text-bk-red mt-0.5 tabular-nums">
                {counts.totalBills} Bills
              </h3>
            </div>
            <DutyCircleGauge percent={topSharePct} color="#E4212B" label={`${topSharePct}%`} />
          </div>
          <p className="text-[11px] font-semibold text-gray-500 mt-2 pt-1.5 border-t border-gray-100 truncate">
            {counts.topStaff
              ? `Top: ${counts.topStaff.name} (${counts.topStaff.ordersHandled || 0})`
              : 'Combined team output'}
          </p>
        </div>
      </div>

      {/* ── Filter Tabs + Search Bar ── */}
      <div className="bg-white p-3.5 rounded-2xl border border-bk-gold/30 shadow-sm flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3 shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all duration-200 shrink-0 flex items-center gap-1.5 cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-gradient-to-r from-bk-red to-bk-red-dark text-white shadow-sm'
                  : 'bg-[#fffaf2] text-bk-charcoal/70 border border-bk-gold/35 hover:bg-bk-gold/15'
              }`}
            >
              <span>{tab.id}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  activeTab === tab.id ? 'bg-white/20 text-white' : 'bg-bk-gold/20 text-bk-charcoal/65'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-bk-charcoal/40" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, @username, role, shift…"
            className="w-full pl-9 pr-8 py-2 text-xs bg-[#fffaf2] focus:bg-white rounded-xl border border-bk-gold/40 outline-none focus:border-bk-red transition font-semibold text-bk-charcoal"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-bk-red transition"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* ── Redesigned Staff Roster Grid ── */}
      {filteredStaff.length === 0 ? (
        <div className="bg-white p-12 rounded-3xl border border-bk-gold/30 text-center space-y-3 shadow-sm">
          <div className="w-16 h-16 rounded-2xl bg-[#fffaf2] border border-bk-gold/30 flex items-center justify-center mx-auto text-bk-gold-dark">
            <Users size={30} />
          </div>
          <h3 className="font-extrabold text-bk-charcoal text-base">No Staff Members Found</h3>
          <p className="text-xs text-gray-400 max-w-sm mx-auto">
            No employees match your search query or selected filter tab.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-4">
          {filteredStaff.map((staff, idx) => {
            const theme = getRoleTheme(staff.role, staffRoles);
            const isActive = staff.status === 'Active';
            const bills = Number(staff.ordersHandled) || 0;
            const sharePct =
              counts.totalBills > 0 ? Math.round((bills / counts.totalBills) * 100) : 0;
            const isTopPerformer = counts.topStaff && counts.topStaff.id === staff.id && bills > 0;
            const hasLogin = staff.canLogin !== false && Boolean(staff.username) && Boolean(staff.password);
            const isPassVisible = Boolean(revealedCards[staff.id]);
            const isCurrentOperator = currentUser?.id === staff.id;
            const shiftText = formatShiftLabel(staff.shift, staffShifts);

            return (
              <div
                key={staff.id}
                className="relative bg-white rounded-3xl border border-bk-gold/30 shadow-sm hover:shadow-[0_12px_28px_rgba(42,27,27,0.08)] hover:-translate-y-0.5 transition-all duration-300 overflow-hidden flex flex-col justify-between group animate-fadeSlideUp"
                style={{ animationDelay: `${Math.min(idx, 8) * 45}ms` }}
              >
                {/* Role-colored top accent strip */}
                <div className="h-1.5 w-full" style={{ background: theme.accent }} />

                <div className="p-5 flex-1 space-y-3.5">
                  {/* Profile Top Row */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="relative shrink-0">
                        <div
                          className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${theme.avatarBg} font-black text-lg flex items-center justify-center shadow-md`}
                        >
                          {getInitials(staff.name)}
                        </div>
                        <span
                          className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white ${
                            isActive ? 'bg-emerald-500' : 'bg-amber-400'
                          }`}
                          title={staff.status}
                        />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-black text-bk-charcoal text-base truncate">
                            {staff.name}
                          </h3>
                          {isTopPerformer && (
                            <span className="inline-flex items-center gap-0.5 text-[9.5px] font-extrabold bg-amber-50 text-amber-800 border border-bk-gold/50 px-1.5 py-0.5 rounded-full">
                              <Award size={10} className="text-bk-gold-dark" /> Top
                            </span>
                          )}
                          {isCurrentOperator && (
                            <span className="inline-flex items-center gap-1 text-[9.5px] font-extrabold bg-emerald-600 text-white px-2 py-0.5 rounded-full">
                              You
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span
                            className={`inline-flex items-center gap-1 font-extrabold px-2.5 py-0.5 rounded-full border text-[11px] ${theme.badgeBg}`}
                          >
                            <Shield size={11} />
                            {staff.role}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-bk-charcoal/75 bg-[#fffaf2] border border-bk-gold/30 px-2.5 py-0.5 rounded-full">
                            <Clock size={10.5} className="text-bk-gold-dark shrink-0" />
                            {shiftText}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Interactive Status Pill */}
                    <button
                      type="button"
                      onClick={() => handleSafeToggleStatus(staff)}
                      title="Click to toggle duty status"
                      className={`inline-flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase px-2.5 py-1 rounded-full border transition active:scale-95 shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                          : 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isActive ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                        }`}
                      />
                      {isActive ? 'Active' : 'On Leave'}
                    </button>
                  </div>

                  {/* Contact & Output Showcase */}
                  <div className="grid grid-cols-1 sm:grid-cols-[1.35fr_0.9fr] gap-2.5">
                    <div className="bg-[#fffaf2] rounded-2xl p-3 border border-bk-gold/25 space-y-1.5 min-w-0">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-bk-charcoal/45">
                        Contact Info
                      </p>
                      <div className="flex items-center gap-2 text-xs text-bk-charcoal font-semibold truncate">
                        <Phone size={12.5} className="text-bk-red shrink-0" />
                        <span className="truncate">{staff.phone || 'Not provided'}</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-bk-charcoal/80 font-medium truncate">
                        <Mail size={12.5} className="text-indigo-600 shrink-0" />
                        <span className="truncate">{staff.email || 'No email'}</span>
                      </div>
                    </div>

                    <div className="bg-white rounded-2xl p-3 border border-bk-gold/30 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400">
                          Bills Handled
                        </p>
                        <p className="text-lg font-black text-bk-charcoal tabular-nums leading-tight mt-0.5">
                          {bills}
                        </p>
                        <p className="text-[10px] font-bold text-gray-400">Team share</p>
                      </div>
                      <DutyCircleGauge
                        percent={sharePct}
                        color={theme.accent}
                        size={40}
                        strokeWidth={4}
                        label={`${sharePct}%`}
                      />
                    </div>
                  </div>

                  {/* POS Sign-In Credentials Strip */}
                  {hasLogin ? (
                    <div className="rounded-2xl px-3.5 py-2.5 bg-gradient-to-r from-[#2A1B1B] to-[#3a2424] text-white border border-bk-gold/35 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-400/35 px-2 py-0.5 rounded-full">
                          <ShieldCheck size={11} /> Login Active
                        </span>
                        <span className="text-xs font-extrabold text-bk-gold truncate">
                          @{staff.username}
                        </span>
                        <span className="text-xs font-mono text-white/85 bg-white/10 px-2 py-0.5 rounded-md">
                          {isPassVisible ? staff.password : '••••••••'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedCards((prev) => ({
                              ...prev,
                              [staff.id]: !prev[staff.id],
                            }))
                          }
                          title={isPassVisible ? 'Hide password' : 'Show password'}
                          className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition cursor-pointer"
                        >
                          {isPassVisible ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyCredentials(staff.id, staff.username, staff.password)
                          }
                          title="Copy username & password"
                          className="p-1.5 rounded-lg text-white/70 hover:text-bk-gold hover:bg-white/10 transition cursor-pointer"
                        >
                          {copiedId === staff.id ? (
                            <Check size={14} className="text-emerald-400" />
                          ) : (
                            <Copy size={14} />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenCredentialsModal(staff)}
                          className="ml-1 inline-flex items-center gap-1 text-[11px] font-extrabold bg-bk-gold text-[#2A1B1B] hover:bg-amber-300 px-2.5 py-1 rounded-lg transition active:scale-95 cursor-pointer"
                        >
                          <KeyRound size={11} />
                          <span>Update</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl px-3.5 py-2.5 bg-[#faf6ef] border border-dashed border-bk-gold/45 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-bk-charcoal/65">
                        <Lock size={13} className="text-bk-gold-dark shrink-0" />
                        <span>Roster Only · POS Login not enabled</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenCredentialsModal(staff)}
                        className="inline-flex items-center gap-1 text-[11px] font-extrabold text-bk-red bg-white hover:bg-red-50 border border-red-200 px-2.5 py-1 rounded-lg transition active:scale-95 cursor-pointer shrink-0"
                      >
                        <KeyRound size={11} />
                        <span>Create Login</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Card Footer Actions */}
                <div className="px-5 py-3 bg-[#fffcf7] border-t border-bk-gold/20 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleSafeToggleStatus(staff)}
                    className="flex items-center gap-1.5 text-xs font-extrabold text-bk-charcoal/75 hover:text-bk-charcoal bg-white hover:bg-amber-50 border border-bk-gold/35 px-3 py-1.5 rounded-xl transition active:scale-95 cursor-pointer"
                  >
                    {isActive ? (
                      <>
                        <UserX size={13.5} className="text-amber-600" />
                        <span>Set On Leave</span>
                      </>
                    ) : (
                      <>
                        <UserCheck size={13.5} className="text-emerald-600" />
                        <span>Set Active</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpenCredentialsModal(staff)}
                      className="flex items-center gap-1 text-xs font-extrabold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-bk-gold/45 px-3 py-1.5 rounded-xl transition active:scale-95 cursor-pointer"
                    >
                      <KeyRound size={13.5} />
                      <span>Login</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenEditModal(staff)}
                      className="flex items-center gap-1 text-xs font-extrabold text-indigo-700 bg-indigo-50/70 hover:bg-indigo-100 border border-indigo-200 px-3 py-1.5 rounded-xl transition active:scale-95 cursor-pointer"
                    >
                      <Edit3 size={13.5} />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteConfirmStaff(staff)}
                      className="flex items-center gap-1 text-xs font-extrabold text-bk-red bg-red-50/70 hover:bg-bk-red hover:text-white border border-red-200 hover:border-bk-red px-3 py-1.5 rounded-xl transition active:scale-95 cursor-pointer"
                    >
                      <Trash2 size={13.5} />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Add / Edit Staff Member Modal (Stunning 2-Panel Layout) ── */}
      {isModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setIsModalOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl shadow-2xl border border-bk-gold/40 max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden text-left animate-fadeSlideUp"
            >
              {/* Modal Top Hero Bar */}
              <div
                className="px-6 py-4 flex items-center justify-between border-b border-bk-gold/30 shrink-0"
                style={{ background: 'linear-gradient(135deg, #2A1B1B 0%, #3d2020 100%)' }}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${modalRoleTheme.avatarBg} font-black text-base flex items-center justify-center shadow-md shrink-0`}
                  >
                    {getInitials(form.name || 'Staff')}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-extrabold text-white leading-tight">
                        {editingStaff ? 'Edit Staff & Login Access' : 'Add Staff Member'}
                      </h2>
                      <span
                        className={`inline-flex items-center gap-1 font-extrabold px-2 py-0.5 rounded-full border text-[10px] ${modalRoleTheme.badgeBg}`}
                      >
                        <Shield size={10} />
                        {form.role}
                      </span>
                    </div>
                    <p className="text-[11px] text-white/65 truncate mt-0.5">
                      Configure profile, designation role, shift schedule &amp; POS login credentials
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="text-white/60 hover:text-white p-1.5 rounded-full hover:bg-white/10 transition shrink-0"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveForm} className="overflow-y-auto flex-1 p-5 sm:p-6 space-y-4">
                <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.95fr] gap-5 items-start">
                  {/* Left Panel: Profile, Role & Shift */}
                  <div className="space-y-4">
                    <div>
                      <label className="text-[11px] font-extrabold text-bk-charcoal/75 uppercase tracking-wider block mb-1.5">
                        Full Name <span className="text-bk-red">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={form.name}
                        onChange={(e) => {
                          const nextName = e.target.value;
                          setForm((prev) => ({
                            ...prev,
                            name: nextName,
                            username:
                              !editingStaff &&
                              (!prev.username || prev.username === suggestUsername(prev.name))
                                ? suggestUsername(nextName)
                                : prev.username,
                          }));
                          setFormError('');
                        }}
                        placeholder="e.g. Rahul Sharma"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#fffaf2] rounded-xl border border-bk-gold/40 outline-none focus:border-bk-red font-semibold transition"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <label className="text-[11px] font-extrabold text-bk-charcoal/75 uppercase tracking-wider">
                            Designation Role
                          </label>
                          <button
                            type="button"
                            onClick={() => openStudio('roles')}
                            className="inline-flex items-center gap-1 text-[10px] font-extrabold text-bk-red bg-red-50 hover:bg-bk-red hover:text-white border border-red-200 px-2 py-0.5 rounded-full transition cursor-pointer"
                          >
                            <SlidersHorizontal size={9.5} />
                            <span>Manage</span>
                          </button>
                        </div>
                        <select
                          value={form.role}
                          onChange={(e) => setForm({ ...form, role: e.target.value })}
                          className="w-full px-3 py-2.5 text-sm bg-[#fffaf2] rounded-xl border border-bk-gold/40 outline-none focus:border-bk-red font-semibold transition"
                        >
                          {staffRoles.map((r) => (
                            <option key={r.id} value={r.name}>
                              {r.name}
                            </option>
                          ))}
                          {!staffRoles.some((r) => r.name === form.role) && form.role && (
                            <option value={form.role}>{form.role}</option>
                          )}
                        </select>
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <label className="text-[11px] font-extrabold text-bk-charcoal/75 uppercase tracking-wider">
                            Shift Schedule
                          </label>
                          <button
                            type="button"
                            onClick={() => openStudio('shifts')}
                            className="inline-flex items-center gap-1 text-[10px] font-extrabold text-bk-red bg-red-50 hover:bg-bk-red hover:text-white border border-red-200 px-2 py-0.5 rounded-full transition cursor-pointer"
                          >
                            <SlidersHorizontal size={9.5} />
                            <span>Manage</span>
                          </button>
                        </div>
                        <select
                          value={form.shift}
                          onChange={(e) => setForm({ ...form, shift: e.target.value })}
                          className="w-full px-3 py-2.5 text-sm bg-[#fffaf2] rounded-xl border border-bk-gold/40 outline-none focus:border-bk-red font-semibold transition"
                        >
                          {staffShifts.map((sh) => (
                            <option key={sh.id} value={sh.name}>
                              {sh.timeRange ? `${sh.name} (${sh.timeRange})` : sh.name}
                            </option>
                          ))}
                          {!staffShifts.some((sh) => sh.name === form.shift) && form.shift && (
                            <option value={form.shift}>{form.shift}</option>
                          )}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="text-[11px] font-extrabold text-bk-charcoal/75 uppercase tracking-wider block mb-1.5">
                          Phone Number
                        </label>
                        <input
                          type="text"
                          value={form.phone}
                          onChange={(e) => setForm({ ...form, phone: e.target.value })}
                          placeholder="e.g. 9876543210"
                          className="w-full px-3.5 py-2.5 text-sm bg-[#fffaf2] rounded-xl border border-bk-gold/40 outline-none focus:border-bk-red font-semibold transition"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] font-extrabold text-bk-charcoal/75 uppercase tracking-wider block mb-1.5">
                          Duty Status
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          {statusButtons.map((opt) => (
                            <button
                              key={opt.val}
                              type="button"
                              onClick={() => setForm({ ...form, status: opt.val })}
                              className={`py-2.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                                form.status === opt.val
                                  ? opt.val === 'Active'
                                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                    : 'bg-amber-500 text-white border-amber-500 shadow-xs'
                                  : 'bg-[#fffaf2] text-gray-600 border-bk-gold/40'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-extrabold text-bk-charcoal/75 uppercase tracking-wider block mb-1.5">
                        Email Address (Optional)
                      </label>
                      <input
                        type="email"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        placeholder="e.g. rahul@brostedkozhi.com"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#fffaf2] rounded-xl border border-bk-gold/40 outline-none focus:border-bk-red font-semibold transition"
                      />
                    </div>
                  </div>

                  {/* Right Panel: Sign-In Credentials Card */}
                  <div
                    className="rounded-2xl p-4 sm:p-5 text-white border border-bk-gold/40 shadow-md space-y-4"
                    style={{
                      background: 'linear-gradient(155deg, #241717 0%, #352020 55%, #1e1414 100%)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-bk-gold/15 border border-bk-gold/40 text-bk-gold flex items-center justify-center shrink-0">
                          <KeyRound size={16} />
                        </div>
                        <div>
                          <h3 className="text-xs font-black uppercase tracking-wider text-white">
                            POS Login Access
                          </h3>
                          <p className="text-[10px] text-white/60">Linked with Sign-In screen</p>
                        </div>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={form.canLogin}
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            canLogin: !prev.canLogin,
                            username: prev.username || suggestUsername(prev.name),
                            password: prev.password || generateStrongPassword(),
                          }))
                        }
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                          form.canLogin ? 'bg-emerald-500' : 'bg-white/20'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                            form.canLogin ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>

                    {form.canLogin ? (
                      <div className="space-y-3.5">
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <label className="text-[10.5px] font-extrabold text-bk-gold uppercase tracking-wider">
                              Login Username <span className="text-rose-400">*</span>
                            </label>
                            {form.username.trim() && (
                              <span
                                className={`text-[10px] font-bold ${
                                  formUsernameConflict ? 'text-rose-300' : 'text-emerald-300'
                                }`}
                              >
                                {formUsernameConflict
                                  ? `Used by ${formUsernameConflict.name}`
                                  : 'Available'}
                              </span>
                            )}
                          </div>
                          <div className="relative">
                            <AtSign
                              size={14}
                              className="absolute left-3 top-1/2 -translate-y-1/2 text-bk-gold/80"
                            />
                            <input
                              type="text"
                              value={form.username}
                              onChange={(e) => {
                                setForm({ ...form, username: e.target.value });
                                setFormError('');
                              }}
                              placeholder="e.g. admin or rahul"
                              className="w-full pl-8 pr-3 py-2.5 text-sm bg-white/10 focus:bg-white/15 text-white placeholder:text-white/35 rounded-xl border border-white/20 focus:border-bk-gold outline-none font-bold transition"
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <label className="text-[10.5px] font-extrabold text-bk-gold uppercase tracking-wider">
                              Login Password <span className="text-rose-400">*</span>
                            </label>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  const pw = generateStrongPassword();
                                  setForm((prev) => ({ ...prev, password: pw }));
                                  setShowFormPassword(true);
                                  setFormError('');
                                }}
                                className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-bk-gold text-[#2A1B1B] hover:bg-amber-300 px-2 py-0.5 rounded-md transition cursor-pointer"
                              >
                                <Wand2 size={10} />
                                <span>Generate</span>
                              </button>
                              {form.password && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (navigator?.clipboard?.writeText) {
                                      navigator.clipboard
                                        .writeText(
                                          `Username: ${form.username}\nPassword: ${form.password}`
                                        )
                                        .catch(() => {});
                                    }
                                    setCopiedFormPass(true);
                                    setTimeout(() => setCopiedFormPass(false), 1400);
                                  }}
                                  className="inline-flex items-center gap-1 text-[10px] font-bold bg-white/10 hover:bg-white/20 text-white px-2 py-0.5 rounded-md transition cursor-pointer"
                                >
                                  {copiedFormPass ? <Check size={10} /> : <Copy size={10} />}
                                  <span>{copiedFormPass ? 'Copied' : 'Copy'}</span>
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="relative">
                            <Lock
                              size={14}
                              className="absolute left-3 top-1/2 -translate-y-1/2 text-bk-gold/80"
                            />
                            <input
                              type={showFormPassword ? 'text' : 'password'}
                              value={form.password}
                              onChange={(e) => {
                                setForm({ ...form, password: e.target.value });
                                setFormError('');
                              }}
                              placeholder="Enter login password"
                              className="w-full pl-8 pr-10 py-2.5 text-sm bg-white/10 focus:bg-white/15 text-white placeholder:text-white/35 rounded-xl border border-white/20 focus:border-bk-gold outline-none font-bold transition"
                            />
                            <button
                              type="button"
                              onClick={() => setShowFormPassword((v) => !v)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-white/60 hover:text-bk-gold transition cursor-pointer"
                              title={showFormPassword ? 'Hide password' : 'Show password'}
                            >
                              {showFormPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                            </button>
                          </div>
                        </div>

                        <PasswordStrengthMeter password={modalFormStrengthTarget} />

                        <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/30 px-3 py-2 flex items-start gap-2 text-[11px] text-emerald-100 leading-snug">
                          <ShieldCheck size={14} className="text-emerald-300 shrink-0 mt-0.5" />
                          <span>
                            Saving updates the Sign-In page immediately. Staff marked{' '}
                            <strong>On Leave</strong> cannot log in until set Active.
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="py-6 text-center space-y-3">
                        <div className="w-11 h-11 rounded-2xl bg-white/10 text-bk-gold flex items-center justify-center mx-auto">
                          <Lock size={20} />
                        </div>
                        <p className="text-xs text-white/75 leading-relaxed">
                          POS sign-in is disabled for this staff member. Enable it above if they
                          need a username &amp; password for the Login Screen.
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {formError && (
                  <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 text-xs font-bold px-3.5 py-2.5 rounded-xl">
                    <AlertTriangle size={15} className="shrink-0 text-bk-red" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="pt-3 flex items-center justify-end gap-3 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-gray-500 hover:bg-gray-100 transition cursor-pointer"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="btn-sheen px-6 py-2.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-bk-red to-bk-red-dark text-white shadow-md transition active:scale-95 cursor-pointer"
                  >
                    {editingStaff ? 'Save Staff & Credentials' : 'Add Staff Member'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* ── Quick Login Credentials Modal (Direct Password & Username Update) ── */}
      {credentialsTarget &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[10005] bg-black/65 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setCredentialsTarget(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl shadow-2xl border border-bk-gold/40 max-w-md w-full overflow-hidden text-left animate-fadeSlideUp"
            >
              <div
                className="px-6 py-4 flex items-center justify-between border-b border-bk-gold/30"
                style={{ background: 'linear-gradient(135deg, #2A1B1B 0%, #3d2020 100%)' }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-bk-gold/15 border border-bk-gold/40 text-bk-gold flex items-center justify-center shrink-0">
                    <KeyRound size={18} />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-black text-white truncate">
                      Login Credentials — {credentialsTarget.name}
                    </h2>
                    <p className="text-[11px] text-white/65 truncate">
                      {credentialsTarget.role} · Syncs directly with Login Screen
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCredentialsTarget(null)}
                  className="text-white/60 hover:text-white p-1.5 rounded-full hover:bg-white/10 transition"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveCredentials} className="p-6 space-y-4">
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#fffaf2] border border-bk-gold/35">
                  <div>
                    <p className="text-xs font-extrabold text-bk-charcoal">
                      Allow POS Sign-In
                    </p>
                    <p className="text-[11px] text-bk-charcoal/60">
                      Turn on to let {credentialsTarget.name} log in
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={credForm.canLogin}
                    onClick={() =>
                      setCredForm((prev) => ({
                        ...prev,
                        canLogin: !prev.canLogin,
                      }))
                    }
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                      credForm.canLogin ? 'bg-emerald-600' : 'bg-gray-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                        credForm.canLogin ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {credForm.canLogin && (
                  <div
                    className="rounded-2xl p-4 text-white space-y-3.5 border border-bk-gold/35"
                    style={{
                      background: 'linear-gradient(155deg, #241717 0%, #352020 100%)',
                    }}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[10.5px] font-extrabold text-bk-gold uppercase tracking-wider">
                          Username
                        </label>
                        {credForm.username.trim() && (
                          <span
                            className={`text-[10px] font-bold ${
                              credUsernameConflict ? 'text-rose-300' : 'text-emerald-300'
                            }`}
                          >
                            {credUsernameConflict
                              ? `Used by ${credUsernameConflict.name}`
                              : 'Available'}
                          </span>
                        )}
                      </div>
                      <div className="relative">
                        <AtSign
                          size={14}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-bk-gold/80"
                        />
                        <input
                          type="text"
                          value={credForm.username}
                          onChange={(e) => {
                            setCredForm({ ...credForm, username: e.target.value });
                            setCredError('');
                          }}
                          placeholder="e.g. admin"
                          className="w-full pl-8 pr-3 py-2.5 text-sm bg-white/10 focus:bg-white/15 text-white placeholder:text-white/35 rounded-xl border border-white/20 focus:border-bk-gold outline-none font-bold transition"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[10.5px] font-extrabold text-bk-gold uppercase tracking-wider">
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setCredForm((prev) => ({
                              ...prev,
                              password: generateStrongPassword(),
                            }));
                            setShowCredPassword(true);
                            setCredError('');
                          }}
                          className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-bk-gold text-[#2A1B1B] hover:bg-amber-300 px-2 py-0.5 rounded-md transition cursor-pointer"
                        >
                          <Wand2 size={10} />
                          <span>Generate Strong</span>
                        </button>
                      </div>
                      <div className="relative">
                        <Lock
                          size={14}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-bk-gold/80"
                        />
                        <input
                          type={showCredPassword ? 'text' : 'password'}
                          value={credForm.password}
                          onChange={(e) => {
                            setCredForm({ ...credForm, password: e.target.value });
                            setCredError('');
                          }}
                          placeholder="Enter password"
                          className="w-full pl-8 pr-10 py-2.5 text-sm bg-white/10 focus:bg-white/15 text-white placeholder:text-white/35 rounded-xl border border-white/20 focus:border-bk-gold outline-none font-bold transition"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCredPassword((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-white/60 hover:text-bk-gold transition cursor-pointer"
                        >
                          {showCredPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                    </div>

                    <PasswordStrengthMeter password={credForm.password} />
                  </div>
                )}

                {credError && (
                  <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 text-xs font-bold px-3.5 py-2.5 rounded-xl">
                    <AlertTriangle size={15} className="shrink-0 text-bk-red" />
                    <span>{credError}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-3 pt-2 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setCredentialsTarget(null)}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-gray-500 hover:bg-gray-100 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-sheen px-5 py-2.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-bk-red to-bk-red-dark text-white shadow-md transition active:scale-95 cursor-pointer"
                  >
                    Update Login Credentials
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* ── Roles & Shift Schedules Studio Modal ── */}
      {studioOpen && (
        <RolesShiftsStudioModal
          key={studioLaunchKey}
          isOpen={studioOpen}
          initialTab={studioTab}
          onClose={() => setStudioOpen(false)}
          staffRoles={staffRoles}
          staffShifts={staffShifts}
          staffList={staffList}
          onSaveRole={saveStaffRole}
          onDeleteRole={deleteStaffRole}
          onSaveShift={saveStaffShift}
          onDeleteShift={deleteStaffShift}
          onCreatedRole={(name) => {
            if (isModalOpen) setForm((prev) => ({ ...prev, role: name }));
          }}
          onCreatedShift={(name) => {
            if (isModalOpen) setForm((prev) => ({ ...prev, shift: name }));
          }}
        />
      )}

      {/* ── Delete Confirmation Modal ── */}
      {deleteConfirmStaff &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setDeleteConfirmStaff(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl shadow-2xl border border-bk-gold/40 max-w-sm w-full p-6 text-center space-y-4 animate-fadeSlideUp"
            >
              <div className="w-14 h-14 rounded-2xl bg-red-50 border border-red-100 text-bk-red flex items-center justify-center mx-auto">
                <AlertTriangle size={28} />
              </div>

              <div>
                <h3 className="text-base font-extrabold text-bk-charcoal">Remove Staff Member?</h3>
                <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                  Are you sure you want to delete{' '}
                  <span className="font-bold text-bk-charcoal">{deleteConfirmStaff.name}</span>?
                  This will also remove their POS login access.
                </p>
              </div>

              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteConfirmStaff(null)}
                  className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-gray-100 hover:bg-gray-200 text-gray-700 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="flex-1 py-2.5 rounded-xl text-xs font-extrabold bg-bk-red hover:bg-bk-red-dark text-white shadow-md transition active:scale-95 cursor-pointer"
                >
                  Yes, Delete
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
