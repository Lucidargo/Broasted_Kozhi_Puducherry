import { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Tag, X, Plus, Pencil, Trash2, RotateCcw, Check } from 'lucide-react';
import { CATEGORY_EMOJI_OPTIONS } from '../../utils/expenseStockDefaults';
import type { StockExpenseCategory } from '../../types/billing';

interface CategoryManageModalProps {
  open: boolean;
  onClose: () => void;
  categories: StockExpenseCategory[];
  onSaveCategory: (payload: { id?: string; name: string; icon: string }) => void;
  onDeleteCategory: (id: string) => void;
  onResetDefaults: () => void;
}

export default function CategoryManageModal({
  open,
  onClose,
  categories,
  onSaveCategory,
  onDeleteCategory,
  onResetDefaults,
}: CategoryManageModalProps) {
  const [newIcon, setNewIcon] = useState('📦');
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editIcon, setEditIcon] = useState('📦');
  const [editName, setEditName] = useState('');

  const handleClose = () => {
    setEditingId(null);
    setNewName('');
    onClose();
  };

  if (typeof document === 'undefined') return null;

  const handleAdd = () => {
    const clean = newName.trim();
    if (!clean) return;
    onSaveCategory({ name: clean, icon: newIcon });
    setNewName('');
  };

  const handleStartEdit = (cat: StockExpenseCategory) => {
    setEditingId(cat.id);
    setEditIcon(cat.icon || '📦');
    setEditName(cat.name);
  };

  const handleCommitEdit = (id: string) => {
    const clean = editName.trim();
    if (!clean) return;
    onSaveCategory({ id, name: clean, icon: editIcon });
    setEditingId(null);
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 z-[120] bg-black/45 backdrop-blur-xs cursor-pointer"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            className="fixed inset-4 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-[490px] z-[130] rounded-3xl bg-white border border-rose-200 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-[#DF0E1B] via-[#C90915] to-[#B00610] px-5 py-3.5 text-white flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <Tag size={17} className="text-white" />
                <h3 className="text-sm sm:text-base font-black tracking-tight">
                  Manage Stock Expense Categories
                </h3>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition cursor-pointer"
                aria-label="Close modal"
              >
                <X size={15} />
              </button>
            </div>

            {/* Body */}
            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
              {/* Add New Category Bar */}
              <div className="rounded-2xl bg-[#FFF6F7] border border-rose-200/80 p-3 space-y-2">
                <p className="text-[10px] font-black uppercase tracking-wider text-[#B00610]">
                  ADD NEW CATEGORY
                </p>
                <div className="flex items-center gap-2">
                  <select
                    value={newIcon}
                    onChange={(e) => setNewIcon(e.target.value)}
                    className="h-10 px-2 rounded-xl border border-amber-200 bg-white text-base outline-none focus:border-[#DC0914] cursor-pointer"
                    aria-label="Select category emoji"
                  >
                    {CATEGORY_EMOJI_OPTIONS.map((emoji) => (
                      <option key={emoji} value={emoji}>
                        {emoji}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAdd();
                      }
                    }}
                    placeholder="e.g. Seafood, Bakery, Gas..."
                    className="flex-1 h-10 px-3 rounded-xl border border-amber-200 bg-white text-xs font-bold text-[#1B1717] outline-none focus:border-[#DC0914]"
                  />
                  <button
                    type="button"
                    disabled={!newName.trim()}
                    onClick={handleAdd}
                    className="h-10 px-4 rounded-xl bg-gradient-to-r from-[#EA1D2A] to-[#C80815] disabled:opacity-45 text-white text-xs font-black flex items-center gap-1 shadow-xs transition cursor-pointer shrink-0"
                  >
                    <Plus size={14} strokeWidth={3} />
                    <span>Add</span>
                  </button>
                </div>
              </div>

              {/* Existing Categories List */}
              <div className="space-y-2 max-h-[290px] overflow-y-auto pr-1">
                {categories.map((cat) => {
                  const isEditing = editingId === cat.id;
                  return (
                    <div
                      key={cat.id}
                      className="rounded-2xl border border-rose-100 bg-white hover:bg-[#FFF9FA] px-3 py-2 flex items-center justify-between gap-2.5 transition"
                    >
                      {isEditing ? (
                        <div className="flex-1 flex items-center gap-2">
                          <select
                            value={editIcon}
                            onChange={(e) => setEditIcon(e.target.value)}
                            className="h-8 px-1.5 rounded-lg border border-rose-200 bg-white text-sm outline-none"
                          >
                            {CATEGORY_EMOJI_OPTIONS.map((emoji) => (
                              <option key={emoji} value={emoji}>
                                {emoji}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleCommitEdit(cat.id);
                              }
                            }}
                            autoFocus
                            className="flex-1 h-8 px-2.5 rounded-lg border border-rose-300 text-xs font-bold outline-none focus:border-[#DC0914]"
                          />
                          <button
                            type="button"
                            onClick={() => handleCommitEdit(cat.id)}
                            className="w-8 h-8 rounded-lg bg-emerald-500 text-white flex items-center justify-center cursor-pointer"
                            title="Save category"
                          >
                            <Check size={14} strokeWidth={3} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="w-8 h-8 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center cursor-pointer"
                            title="Cancel"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-8 h-8 rounded-xl bg-rose-50/80 border border-rose-100 flex items-center justify-center text-base shrink-0">
                              {cat.icon || '📦'}
                            </span>
                            <span className="text-xs sm:text-[13px] font-extrabold text-[#1B1717] truncate">
                              {cat.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleStartEdit(cat)}
                              className="w-8 h-8 rounded-lg border border-amber-200 bg-amber-50/50 hover:bg-amber-100 text-amber-700 flex items-center justify-center transition cursor-pointer"
                              title="Edit category"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteCategory(cat.id)}
                              disabled={categories.length <= 1}
                              className="w-8 h-8 rounded-lg border border-rose-200 bg-rose-50/60 hover:bg-[#DC0914] text-[#DC0914] hover:text-white disabled:opacity-35 flex items-center justify-center transition cursor-pointer"
                              title="Delete category"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 py-3 bg-[#FFF9FA] border-t border-rose-100 flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={onResetDefaults}
                className="h-9 px-3.5 rounded-xl bg-white hover:bg-rose-50 border border-rose-200 text-xs font-extrabold text-gray-700 flex items-center gap-1.5 transition cursor-pointer"
              >
                <RotateCcw size={13} />
                <span>Reset Defaults</span>
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="h-9 px-5 rounded-xl bg-[#1B1717] hover:bg-black text-white text-xs font-black transition cursor-pointer"
              >
                Done
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body
  );
}
