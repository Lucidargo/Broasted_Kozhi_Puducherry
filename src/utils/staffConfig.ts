import type { StaffMember, StaffRoleOption, StaffShiftOption } from '../types/billing';

export interface RoleColorPreset {
  key: string;
  label: string;
  accent: string;
  swatch: string;
  badgeBg: string;
  avatarBg: string;
}

export interface PasswordStrengthInfo {
  score: number;
  label: string;
  barColor: string;
  textColor: string;
}

export type AuthStaffResult =
  | { ok: true; staff: StaffMember }
  | { ok: false; reason: 'missing' | 'invalid' | 'on_leave'; message: string };

export const ROLE_COLOR_PRESETS: RoleColorPreset[] = [
  {
    key: 'red',
    label: 'BK Red',
    accent: '#E4212B',
    swatch: '#E4212B',
    badgeBg: 'bg-red-50 text-bk-red border-red-200',
    avatarBg: 'from-[#E4212B] to-[#9E1119] text-white',
  },
  {
    key: 'amber',
    label: 'BK Gold',
    accent: '#D97706',
    swatch: '#F4B324',
    badgeBg: 'bg-amber-50 text-amber-800 border-amber-200',
    avatarBg: 'from-[#F4B324] to-[#D97706] text-[#2A1B1B]',
  },
  {
    key: 'indigo',
    label: 'Royal Indigo',
    accent: '#4F46E5',
    swatch: '#4F46E5',
    badgeBg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    avatarBg: 'from-indigo-600 to-indigo-800 text-white',
  },
  {
    key: 'emerald',
    label: 'Emerald',
    accent: '#059669',
    swatch: '#10B981',
    badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    avatarBg: 'from-emerald-600 to-teal-700 text-white',
  },
  {
    key: 'sky',
    label: 'Ocean Blue',
    accent: '#0284C7',
    swatch: '#0EA5E9',
    badgeBg: 'bg-sky-50 text-sky-700 border-sky-200',
    avatarBg: 'from-sky-500 to-blue-700 text-white',
  },
  {
    key: 'purple',
    label: 'Plum Purple',
    accent: '#7C3AED',
    swatch: '#8B5CF6',
    badgeBg: 'bg-purple-50 text-purple-700 border-purple-200',
    avatarBg: 'from-purple-600 to-violet-800 text-white',
  },
  {
    key: 'rose',
    label: 'Crimson Rose',
    accent: '#E11D48',
    swatch: '#F43F5E',
    badgeBg: 'bg-rose-50 text-rose-700 border-rose-200',
    avatarBg: 'from-rose-500 to-rose-700 text-white',
  },
];

export const DEFAULT_STAFF_ROLES: StaffRoleOption[] = [
  { id: 'role-manager', name: 'Store Manager', colorKey: 'red' },
  { id: 'role-cashier', name: 'Head Cashier', colorKey: 'amber' },
  { id: 'role-counter', name: 'Counter Assistant', colorKey: 'indigo' },
  { id: 'role-kitchen', name: 'Kitchen Chief', colorKey: 'emerald' },
  { id: 'role-delivery', name: 'Delivery Executive', colorKey: 'sky' },
];

export const DEFAULT_STAFF_SHIFTS: StaffShiftOption[] = [
  { id: 'shift-morning', name: 'Morning Shift', timeRange: '8 AM - 4 PM' },
  { id: 'shift-evening', name: 'Evening Shift', timeRange: '4 PM - 11 PM' },
  { id: 'shift-night', name: 'Night Shift', timeRange: '11 PM - 7 AM' },
  { id: 'shift-allday', name: 'All Day', timeRange: 'Full Shift' },
];

export function getRoleTheme(roleName: string, staffRoles: StaffRoleOption[] = DEFAULT_STAFF_ROLES): RoleColorPreset {
  const normalized = String(roleName || '').trim().toLowerCase();
  const matched = (staffRoles || []).find(
    (r) => String(r?.name || '').trim().toLowerCase() === normalized
  );
  const preset =
    ROLE_COLOR_PRESETS.find((p) => p.key === matched?.colorKey) ||
    ROLE_COLOR_PRESETS[2];
  return preset;
}

export function formatShiftLabel(shiftName: string, staffShifts: StaffShiftOption[] = DEFAULT_STAFF_SHIFTS): string {
  const cleanName = String(shiftName || '').trim();
  if (!cleanName) return '';
  const matched = (staffShifts || []).find(
    (s) => String(s?.name || '').trim().toLowerCase() === cleanName.toLowerCase()
  );
  if (matched?.timeRange) {
    return `${matched.name} (${matched.timeRange})`;
  }
  return cleanName;
}

export function generateStrongPassword(length = 8): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghjkmnpqrstuvwxyz';
  const digits = '23456789';
  const symbols = '@#$!';
  const all = upper + lower + digits + symbols;
  const pick = (pool: string): string => pool[Math.floor(Math.random() * pool.length)];

  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  while (chars.length < length) {
    chars.push(pick(all));
  }
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export function getPasswordStrength(password = ''): PasswordStrengthInfo {
  const val = String(password || '');
  if (!val) {
    return { score: 0, label: 'None', barColor: 'bg-gray-200', textColor: 'text-gray-400' };
  }
  let score = 0;
  if (val.length >= 6) score += 1;
  if (/[A-Za-z]/.test(val) && /\d/.test(val)) score += 1;
  if (/[A-Z]/.test(val) && /[a-z]/.test(val)) score += 1;
  if (/[^A-Za-z0-9]/.test(val) || val.length >= 10) score += 1;

  if (score <= 1) {
    return { score: 1, label: 'Weak', barColor: 'bg-rose-500', textColor: 'text-rose-600' };
  }
  if (score === 2) {
    return { score: 2, label: 'Fair', barColor: 'bg-amber-500', textColor: 'text-amber-600' };
  }
  if (score === 3) {
    return { score: 3, label: 'Good', barColor: 'bg-sky-500', textColor: 'text-sky-600' };
  }
  return { score: 4, label: 'Strong', barColor: 'bg-emerald-500', textColor: 'text-emerald-600' };
}

export function normalizeStaffList(list: StaffMember[] | unknown): StaffMember[] {
  if (!Array.isArray(list) || list.length === 0) return [];
  const typedList = list as StaffMember[];
  const hasAnyCredentials = typedList.some(
    (s) => Boolean(String(s?.username || '').trim()) && Boolean(String(s?.password || ''))
  );

  return typedList.map((member, index) => {
    const cleanUsername = String(member?.username || '').trim();
    const hasPass = Boolean(String(member?.password || ''));
    if (!hasAnyCredentials && (member?.id === 'st-1' || index === 0)) {
      return {
        ...member,
        username: 'admin',
        password: 'bk@2024',
        canLogin: true,
      };
    }
    return {
      ...member,
      username: cleanUsername,
      password: String(member?.password || ''),
      canLogin:
        typeof member?.canLogin === 'boolean'
          ? member.canLogin
          : Boolean(cleanUsername && hasPass),
    };
  });
}

export function authenticateStaffMember(
  staffList: StaffMember[] = [],
  usernameInput = '',
  passwordInput = ''
): AuthStaffResult {
  const targetUser = String(usernameInput || '').trim().toLowerCase();
  const targetPass = String(passwordInput || '');
  if (!targetUser || !targetPass) {
    return {
      ok: false,
      reason: 'missing',
      message: 'Please enter both username and password.',
    };
  }

  const normalizedList = normalizeStaffList(staffList);
  const account = normalizedList.find(
    (s) =>
      s.canLogin !== false &&
      String(s.username || '').trim().toLowerCase() === targetUser &&
      Boolean(s.password)
  );

  if (!account || account.password !== targetPass) {
    return {
      ok: false,
      reason: 'invalid',
      message: 'Invalid username or password. Please try again.',
    };
  }

  if (account.status === 'On Leave') {
    return {
      ok: false,
      reason: 'on_leave',
      message: `${account.name}'s account is currently marked On Leave. Ask your Store Manager to set it Active.`,
    };
  }

  return { ok: true, staff: account };
}

export const DEFAULT_RECOVERY_PHONE = '9894846478';
export const DEFAULT_ADMIN_USER = 'admin';
export const DEFAULT_ADMIN_PASS = 'bk@2024';

export function normalizePhoneDigits(val = ''): string {
  const digits = String(val || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function isRecoveryPhoneMatch(phoneInput = '', storePhone = ''): boolean {
  const cleanInput = normalizePhoneDigits(phoneInput);
  if (cleanInput.length !== 10) return false;
  if (cleanInput === DEFAULT_RECOVERY_PHONE) return true;
  const cleanStore = normalizePhoneDigits(storePhone);
  return cleanStore.length === 10 && cleanInput === cleanStore;
}

