import { useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  Shield,
  Clock,
  Plus,
  Edit3,
  Trash2,
  X,
  Check,
  SlidersHorizontal,
} from 'lucide-react';
import { ROLE_COLOR_PRESETS } from '../../utils/staffConfig';
import type { StaffMember, StaffRoleOption, StaffShiftOption } from '../../types/billing';

type StudioTab = 'roles' | 'shifts';

interface RolesShiftsStudioModalProps {
  isOpen: boolean;
  initialTab?: StudioTab;
  onClose: () => void;
  staffRoles?: StaffRoleOption[];
  staffShifts?: StaffShiftOption[];
  staffList?: StaffMember[];
  onSaveRole?: (role: { id?: string; name: string; colorKey: string }) => StaffRoleOption | null | void;
  onDeleteRole?: (roleId: string) => void;
  onSaveShift?: (shift: { id?: string; name: string; timeRange: string }) => StaffShiftOption | null | void;
  onDeleteShift?: (shiftId: string) => void;
  onCreatedRole?: (roleName: string) => void;
  onCreatedShift?: (shiftName: string) => void;
}

export default function RolesShiftsStudioModal({
  isOpen,
  initialTab = 'roles',
  onClose,
  staffRoles = [],
  staffShifts = [],
  staffList = [],
  onSaveRole,
  onDeleteRole,
  onSaveShift,
  onDeleteShift,
  onCreatedRole,
  onCreatedShift,
}: RolesShiftsStudioModalProps) {
  const [activeTab, setActiveTab] = useState<StudioTab>(initialTab);

  // Role form state
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [roleName, setRoleName] = useState('');
  const [roleColorKey, setRoleColorKey] = useState('red');
  const [roleError, setRoleError] = useState('');

  // Shift form state
  const [editingShiftId, setEditingShiftId] = useState<string | null>(null);
  const [shiftName, setShiftName] = useState('');
  const [shiftTime, setShiftTime] = useState('');
  const [shiftError, setShiftError] = useState('');

  if (!isOpen || typeof document === 'undefined') return null;

  const resetRoleForm = () => {
    setEditingRoleId(null);
    setRoleName('');
    setRoleColorKey('red');
    setRoleError('');
  };

  const resetShiftForm = () => {
    setEditingShiftId(null);
    setShiftName('');
    setShiftTime('');
    setShiftError('');
  };

  const handleEditRole = (role: StaffRoleOption) => {
    setEditingRoleId(role.id);
    setRoleName(role.name || '');
    setRoleColorKey(role.colorKey || 'indigo');
    setRoleError('');
  };

  const handleSubmitRole = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const clean = roleName.trim();
    if (!clean) {
      setRoleError('Please enter a designation role name.');
      return;
    }
    const duplicate = staffRoles.some(
      (r) => r.name.trim().toLowerCase() === clean.toLowerCase() && r.id !== editingRoleId
    );
    if (duplicate) {
      setRoleError(`"${clean}" already exists.`);
      return;
    }
    const saved = onSaveRole?.({ id: editingRoleId ?? undefined, name: clean, colorKey: roleColorKey });
    if (!editingRoleId && saved && saved.name) {
      onCreatedRole?.(saved.name);
    }
    resetRoleForm();
  };

  const handleEditShift = (shift: StaffShiftOption) => {
    setEditingShiftId(shift.id);
    setShiftName(shift.name || '');
    setShiftTime(shift.timeRange || '');
    setShiftError('');
  };

  const handleSubmitShift = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const clean = shiftName.trim();
    if (!clean) {
      setShiftError('Please enter a shift name.');
      return;
    }
    const duplicate = staffShifts.some(
      (sh) => sh.name.trim().toLowerCase() === clean.toLowerCase() && sh.id !== editingShiftId
    );
    if (duplicate) {
      setShiftError(`"${clean}" already exists.`);
      return;
    }
    const saved = onSaveShift?.({
      id: editingShiftId ?? undefined,
      name: clean,
      timeRange: shiftTime.trim(),
    });
    if (!editingShiftId && saved && saved.name) {
      onCreatedShift?.(saved.name);
    }
    resetShiftForm();
  };

  const selectedPreset =
    ROLE_COLOR_PRESETS.find((p) => p.key === roleColorKey) || ROLE_COLOR_PRESETS[0];

  return createPortal(
    <div
      className="fixed inset-0 z-[10010] bg-black/65 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl shadow-2xl border border-bk-gold/40 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden text-left animate-fadeSlideUp"
      >
        {/* Header */}
        <div
          className="px-6 py-4 flex items-center justify-between border-b border-bk-gold/30 shrink-0"
          style={{ background: 'linear-gradient(135deg, #2A1B1B 0%, #3d2020 100%)' }}
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-bk-gold/15 border border-bk-gold/40 text-bk-gold flex items-center justify-center">
              <SlidersHorizontal size={18} />
            </div>
            <div>
              <h2 className="text-base font-black text-white leading-tight">
                Manage Roles &amp; Shift Schedules
              </h2>
              <p className="text-[11px] text-white/65">
                Customize designation dropdowns, badge colors, and store shift timings
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-white/60 hover:text-white p-1.5 rounded-full hover:bg-white/10 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-6 pt-4 pb-3 bg-[#fffaf2] border-b border-bk-gold/25 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('roles')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
              activeTab === 'roles'
                ? 'bg-gradient-to-r from-bk-red to-bk-red-dark text-white shadow-sm'
                : 'bg-white text-bk-charcoal/75 border border-bk-gold/35 hover:border-bk-gold'
            }`}
          >
            <Shield size={14} />
            <span>Designation Roles</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                activeTab === 'roles' ? 'bg-white/20 text-white' : 'bg-bk-gold/20 text-bk-charcoal'
              }`}
            >
              {staffRoles.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('shifts')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
              activeTab === 'shifts'
                ? 'bg-gradient-to-r from-bk-red to-bk-red-dark text-white shadow-sm'
                : 'bg-white text-bk-charcoal/75 border border-bk-gold/35 hover:border-bk-gold'
            }`}
          >
            <Clock size={14} />
            <span>Shift Schedules</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                activeTab === 'shifts' ? 'bg-white/20 text-white' : 'bg-bk-gold/20 text-bk-charcoal'
              }`}
            >
              {staffShifts.length}
            </span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {activeTab === 'roles' ? (
            <>
              {/* Add / Edit Role Card */}
              <form
                onSubmit={handleSubmitRole}
                className="bg-[#fffaf2] rounded-2xl p-4 border border-bk-gold/35 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-black uppercase tracking-wider text-bk-charcoal">
                    {editingRoleId ? 'Edit Designation Role' : 'Add New Designation Role'}
                  </p>
                  <span
                    className={`inline-flex items-center gap-1 font-extrabold px-2.5 py-0.5 rounded-full border text-[11px] ${selectedPreset.badgeBg}`}
                  >
                    <Shield size={10} />
                    {roleName.trim() || 'Preview Badge'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[1.3fr_auto] gap-3 items-end">
                  <div>
                    <label className="text-[10.5px] font-bold text-bk-charcoal/70 uppercase tracking-wider block mb-1">
                      Role Title <span className="text-bk-red">*</span>
                    </label>
                    <input
                      type="text"
                      value={roleName}
                      onChange={(e) => {
                        setRoleName(e.target.value);
                        setRoleError('');
                      }}
                      placeholder="e.g. Floor Supervisor, Packaging Lead"
                      className="w-full px-3.5 py-2 text-sm bg-white rounded-xl border border-bk-gold/40 outline-none focus:border-bk-red font-semibold"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    {editingRoleId && (
                      <button
                        type="button"
                        onClick={resetRoleForm}
                        className="px-3 py-2 rounded-xl text-xs font-bold text-gray-600 bg-white border border-gray-200 hover:bg-gray-50 transition"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="submit"
                      className="btn-sheen flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold bg-gradient-to-r from-bk-red to-bk-red-dark text-white shadow-sm active:scale-95 transition"
                    >
                      {editingRoleId ? <Check size={14} /> : <Plus size={14} />}
                      <span>{editingRoleId ? 'Save Role' : 'Add Role'}</span>
                    </button>
                  </div>
                </div>

                {/* Color Theme Swatches */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[10.5px] font-bold text-bk-charcoal/65 uppercase tracking-wider mr-1">
                    Badge Color:
                  </span>
                  {ROLE_COLOR_PRESETS.map((preset) => {
                    const selected = roleColorKey === preset.key;
                    return (
                      <button
                        key={preset.key}
                        type="button"
                        onClick={() => setRoleColorKey(preset.key)}
                        title={preset.label}
                        className={`w-7 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer border-2 ${
                          selected
                            ? 'scale-110 border-bk-charcoal shadow-sm'
                            : 'border-white hover:scale-105'
                        }`}
                        style={{ backgroundColor: preset.swatch }}
                      >
                        {selected && <Check size={13} className="text-white" strokeWidth={3} />}
                      </button>
                    );
                  })}
                </div>

                {roleError && <p className="text-xs font-bold text-bk-red">{roleError}</p>}
              </form>

              {/* Roles List */}
              <div className="space-y-2">
                {staffRoles.map((role) => {
                  const preset =
                    ROLE_COLOR_PRESETS.find((p) => p.key === role.colorKey) ||
                    ROLE_COLOR_PRESETS[2];
                  const assignedCount = staffList.filter(
                    (s) => s.role?.trim().toLowerCase() === role.name.trim().toLowerCase()
                  ).length;

                  return (
                    <div
                      key={role.id}
                      className="flex items-center justify-between gap-3 p-3 bg-white rounded-2xl border border-bk-gold/30 hover:border-bk-gold transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0"
                          style={{ backgroundColor: preset.accent }}
                        />
                        <span
                          className={`inline-flex items-center gap-1 font-extrabold px-2.5 py-0.5 rounded-full border text-xs ${preset.badgeBg}`}
                        >
                          <Shield size={11} />
                          {role.name}
                        </span>
                        <span className="text-[11px] font-bold text-gray-400">
                          {assignedCount} {assignedCount === 1 ? 'staff' : 'staff'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEditRole(role)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition cursor-pointer"
                        >
                          <Edit3 size={12} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={staffRoles.length <= 1}
                          onClick={() => {
                            if (editingRoleId === role.id) resetRoleForm();
                            onDeleteRole?.(role.id);
                          }}
                          title={
                            staffRoles.length <= 1
                              ? 'At least one designation role is required'
                              : 'Remove role'
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold text-bk-red bg-red-50 hover:bg-bk-red hover:text-white border border-red-200 transition disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              {/* Add / Edit Shift Card */}
              <form
                onSubmit={handleSubmitShift}
                className="bg-[#fffaf2] rounded-2xl p-4 border border-bk-gold/35 space-y-3"
              >
                <p className="text-[11px] font-black uppercase tracking-wider text-bk-charcoal">
                  {editingShiftId ? 'Edit Shift Schedule' : 'Add New Shift Schedule'}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10.5px] font-bold text-bk-charcoal/70 uppercase tracking-wider block mb-1">
                      Shift Name <span className="text-bk-red">*</span>
                    </label>
                    <input
                      type="text"
                      value={shiftName}
                      onChange={(e) => {
                        setShiftName(e.target.value);
                        setShiftError('');
                      }}
                      placeholder="e.g. Afternoon Shift, Weekend Split"
                      className="w-full px-3.5 py-2 text-sm bg-white rounded-xl border border-bk-gold/40 outline-none focus:border-bk-red font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-[10.5px] font-bold text-bk-charcoal/70 uppercase tracking-wider block mb-1">
                      Timing / Hours (Optional)
                    </label>
                    <input
                      type="text"
                      value={shiftTime}
                      onChange={(e) => setShiftTime(e.target.value)}
                      placeholder="e.g. 12 PM - 8 PM"
                      className="w-full px-3.5 py-2 text-sm bg-white rounded-xl border border-bk-gold/40 outline-none focus:border-bk-red font-semibold"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-[11px] font-semibold text-bk-charcoal/60">
                    Preview:{' '}
                    <strong className="text-bk-charcoal">
                      {shiftName.trim() || 'Shift Name'}
                      {shiftTime.trim() ? ` (${shiftTime.trim()})` : ''}
                    </strong>
                  </span>

                  <div className="flex items-center gap-2">
                    {editingShiftId && (
                      <button
                        type="button"
                        onClick={resetShiftForm}
                        className="px-3 py-2 rounded-xl text-xs font-bold text-gray-600 bg-white border border-gray-200 hover:bg-gray-50 transition"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="submit"
                      className="btn-sheen flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold bg-gradient-to-r from-bk-red to-bk-red-dark text-white shadow-sm active:scale-95 transition"
                    >
                      {editingShiftId ? <Check size={14} /> : <Plus size={14} />}
                      <span>{editingShiftId ? 'Save Shift' : 'Add Shift'}</span>
                    </button>
                  </div>
                </div>

                {shiftError && <p className="text-xs font-bold text-bk-red">{shiftError}</p>}
              </form>

              {/* Shifts List */}
              <div className="space-y-2">
                {staffShifts.map((shift) => {
                  const assignedCount = staffList.filter(
                    (s) => s.shift?.trim().toLowerCase() === shift.name.trim().toLowerCase()
                  ).length;

                  return (
                    <div
                      key={shift.id}
                      className="flex items-center justify-between gap-3 p-3 bg-white rounded-2xl border border-bk-gold/30 hover:border-bk-gold transition"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
                        <div className="w-7 h-7 rounded-xl bg-amber-50 border border-bk-gold/35 text-bk-gold-dark flex items-center justify-center shrink-0">
                          <Clock size={14} />
                        </div>
                        <span className="text-sm font-extrabold text-bk-charcoal">
                          {shift.name}
                        </span>
                        {shift.timeRange && (
                          <span className="text-[11px] font-bold bg-[#fffaf2] text-bk-charcoal/80 border border-bk-gold/35 px-2.5 py-0.5 rounded-full">
                            {shift.timeRange}
                          </span>
                        )}
                        <span className="text-[11px] font-bold text-gray-400">
                          {assignedCount} {assignedCount === 1 ? 'staff' : 'staff'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEditShift(shift)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition cursor-pointer"
                        >
                          <Edit3 size={12} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={staffShifts.length <= 1}
                          onClick={() => {
                            if (editingShiftId === shift.id) resetShiftForm();
                            onDeleteShift?.(shift.id);
                          }}
                          title={
                            staffShifts.length <= 1
                              ? 'At least one shift schedule is required'
                              : 'Remove shift'
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold text-bk-red bg-red-50 hover:bg-bk-red hover:text-white border border-red-200 transition disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-[#fffaf2] border-t border-bk-gold/25 flex items-center justify-between gap-3 shrink-0">
          <p className="text-[11px] font-semibold text-bk-charcoal/60">
            Changes sync immediately to all Staff dropdowns and existing staff badges.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-extrabold bg-[#2A1B1B] hover:bg-black text-white transition cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
