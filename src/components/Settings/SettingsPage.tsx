import { useState, useEffect, type FormEvent } from 'react';
import { useBilling } from '../../context/useBilling';
import { WAVE_DIVIDER_PATH, WAVE_DIVIDER_VIEWBOX } from '../../utils/invoiceUtils';
import { buildThermalReceiptHtml, getThermalLogoDataUrl } from '../../utils/thermalReceipt';
import type { PrinterDevice, StoreSettings } from '../../types/billing';
import {
  SlidersHorizontal,
  Save,
  Building,
  Receipt,
  Phone,
  FileText,
  CheckCircle2,
  Eye,
  Menu,
  Database,
  Download,
  Upload,
  HardDrive,
  Sparkles,
  RefreshCw,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import logo2 from '../../assets/Logo/Logo_2.png';

const CURRENCY_QUICK_PICKS = ['₹', '$', '€', '£'] as const;

type SettingsSection = 'all' | 'store' | 'printer' | 'system';

interface SettingsForm {
  storeName: string;
  address: string;
  phone: string;
  billTitle: string;
  currencySymbol: string;
  footerNote: string;
  selectedPrinter: string;
}

interface SettingsPageProps {
  onToggleSidebar: () => void;
  collapsed?: boolean;
}

function toSettingsForm(settings?: StoreSettings): SettingsForm {
  return {
    storeName: settings?.storeName || 'Broasted Kozhi',
    address: settings?.address || '',
    phone: settings?.phone || '',
    billTitle: settings?.billTitle || 'Bill of Supply',
    currencySymbol: settings?.currencySymbol || '₹',
    footerNote: settings?.footerNote || '',
    selectedPrinter: settings?.selectedPrinter || '',
  };
}

export default function SettingsPage({ onToggleSidebar }: SettingsPageProps) {
  const { storeSettings, updateStoreSettings, exportBackup, importBackup } = useBilling();

  const [form, setForm] = useState<SettingsForm>(() => toSettingsForm(storeSettings));

  const [activeSection, setActiveSection] = useState<SettingsSection>('all');
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [backupMsg, setBackupMsg] = useState('');
  const [currentAppVersion, setCurrentAppVersion] = useState('1.0.5');
  const [printers, setPrinters] = useState<PrinterDevice[]>([]);
  const [testPrintStatus, setTestPrintStatus] = useState('');

  useEffect(() => {
    if (window.electronAPI?.getAppVersion) {
      window.electronAPI.getAppVersion().then((v) => {
        if (v) setCurrentAppVersion(v);
      });
    }

    if (window.electronAPI?.getPrinters) {
      window.electronAPI.getPrinters().then((list) => {
        if (Array.isArray(list)) setPrinters(list);
      });
    }
  }, []);

  const [prevStoreSettings, setPrevStoreSettings] = useState<StoreSettings | undefined>(storeSettings);

  if (storeSettings && storeSettings !== prevStoreSettings) {
    setPrevStoreSettings(storeSettings);
    setForm(toSettingsForm(storeSettings));
  }

  const hasUnsavedChanges =
    form.storeName !== (storeSettings?.storeName || 'Broasted Kozhi') ||
    form.address !== (storeSettings?.address || '') ||
    form.phone !== (storeSettings?.phone || '') ||
    form.billTitle !== (storeSettings?.billTitle || 'Bill of Supply') ||
    form.currencySymbol !== (storeSettings?.currencySymbol || '₹') ||
    form.footerNote !== (storeSettings?.footerNote || '') ||
    form.selectedPrinter !== (storeSettings?.selectedPrinter || '');

  const handleTestPrint = async () => {
    if (window.electronAPI?.printSilent) {
      setTestPrintStatus('Sending direct print to printer...');
      try {
        const logoDataUrl = await getThermalLogoDataUrl(logo2);
        const html = buildThermalReceiptHtml({
          storeSettings: { ...storeSettings, ...form },
          logoDataUrl,
          isTestPrint: true,
        });
        const res = await window.electronAPI.printSilent({
          deviceName: form.selectedPrinter || undefined,
          html,
        });
        if (res?.success) {
          setTestPrintStatus('Direct print successful! Bill sent to ' + (res.printer || 'Printer'));
        } else {
          setTestPrintStatus('Print error: ' + (res?.failureReason || 'Could not reach printer'));
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setTestPrintStatus('Print exception: ' + msg);
      }
      setTimeout(() => setTestPrintStatus(''), 4000);
    }
  };

  const handleExportBackup = async () => {
    const res = await exportBackup();
    if (res?.success) {
      setBackupMsg('Backup file exported successfully!');
      setTimeout(() => setBackupMsg(''), 4000);
    }
  };

  const handleImportBackup = async () => {
    const res = await importBackup();
    if (res) {
      setBackupMsg('Database restored successfully!');
      setTimeout(() => setBackupMsg(''), 4000);
    }
  };

  const handleChange = <K extends keyof SettingsForm>(field: K, value: SettingsForm[K]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = (e?: FormEvent) => {
    e?.preventDefault();
    updateStoreSettings(form);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const previewAddressLines = form.address
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const sectionTabs: Array<{ id: SettingsSection; label: string; icon: typeof SlidersHorizontal }> = [
    { id: 'all', label: 'All Settings', icon: SlidersHorizontal },
    { id: 'store', label: 'Store & Receipt', icon: Building },
    { id: 'printer', label: 'Thermal Printer', icon: Printer },
    { id: 'system', label: 'Backup & Updates', icon: Database },
  ];

  return (
    <div className="flex-1 h-full overflow-y-auto bg-gradient-to-b from-[#fffaf2] to-[#fbf3e6] p-3 sm:p-6 flex flex-col gap-5 animate-pos-enter">
      {/* ── Flagship Header ── */}
      <div className="relative bg-white p-4 sm:p-5 rounded-3xl shadow-sm border border-bk-gold/30 shrink-0 overflow-hidden">
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-bk-red via-bk-gold to-bk-red" />

        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 pt-0.5">
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={onToggleSidebar}
              className="flex md:hidden p-2.5 rounded-xl bg-[#181818] hover:bg-black text-white transition active:scale-95 shadow-sm shrink-0"
              title="Toggle Navigation Menu"
            >
              <Menu size={20} />
            </button>
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-bk-red to-bk-red-dark text-white flex items-center justify-center shadow-[0_6px_16px_rgba(228,33,43,0.28)] shrink-0">
              <SlidersHorizontal size={21} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black text-bk-charcoal tracking-tight">
                  POS &amp; Invoice Settings
                </h1>
                {hasUnsavedChanges && !savedSuccess && (
                  <span className="text-[10.5px] font-extrabold bg-amber-50 text-amber-800 border border-amber-300 px-2.5 py-0.5 rounded-full animate-fadeSlideUp">
                    Unsaved Changes
                  </span>
                )}
              </div>
              <p className="text-xs text-bk-charcoal/60 mt-0.5">
                Configure store address, phone number, receipt titles, thermal printer &amp; backups with real-time bill preview.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-end sm:self-auto">
            {savedSuccess && (
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3.5 py-2 rounded-xl animate-fadeSlideUp">
                <CheckCircle2 size={15} /> Saved &amp; Synced!
              </span>
            )}
            <button
              type="button"
              onClick={() => handleSave()}
              className="btn-sheen flex items-center gap-2 bg-gradient-to-r from-bk-red to-bk-red-dark text-white font-extrabold text-xs sm:text-sm px-5 py-2.5 rounded-xl shadow-[0_6px_16px_rgba(228,33,43,0.28)] hover:shadow-[0_10px_22px_rgba(228,33,43,0.36)] hover:-translate-y-0.5 transition-all duration-200 active:scale-95"
            >
              <Save size={16} />
              <span>Save Settings</span>
            </button>
          </div>
        </div>

        {/* Section Filter Bar */}
        <div className="flex items-center gap-1.5 mt-4 pt-3 border-t border-bk-gold/20 overflow-x-auto no-scrollbar">
          {sectionTabs.map((sec) => {
            const SecIcon = sec.icon;
            const active = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveSection(sec.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#181818] text-bk-gold shadow-xs'
                    : 'bg-[#fffaf2] text-bk-charcoal/70 border border-bk-gold/30 hover:bg-bk-gold/15'
                }`}
              >
                <SecIcon size={13} />
                <span>{sec.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Main Split Grid ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start pb-6">
        {/* Left Side: Config Studio (7 Cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Store Branding & Address */}
          {(activeSection === 'all' || activeSection === 'store') && (
            <>
              <div className="bg-white p-5 sm:p-6 rounded-3xl border border-bk-gold/30 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                  <h3 className="font-extrabold text-bk-charcoal text-base flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-red-50 text-bk-red flex items-center justify-center">
                      <Building size={16} />
                    </div>
                    <span>Store Header &amp; Address Details</span>
                  </h3>
                  <span className="text-[10.5px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                    Syncs Login + Bills
                  </span>
                </div>

                <div>
                  <label className="text-[11px] font-extrabold text-bk-charcoal/75 uppercase tracking-wider block mb-1.5">
                    Store Name
                  </label>
                  <input
                    type="text"
                    value={form.storeName}
                    onChange={(e) => handleChange('storeName', e.target.value)}
                    placeholder="e.g. Broasted Kozhi"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#fffaf2] focus:bg-white rounded-xl border border-bk-gold/40 outline-none focus:border-bk-red focus:ring-2 focus:ring-bk-red/15 transition font-semibold text-bk-charcoal"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-extrabold text-bk-charcoal/75 uppercase tracking-wider block mb-1.5">
                    Store Address (Printed on Invoice &amp; Login Page)
                  </label>
                  <textarea
                    rows={4}
                    value={form.address}
                    onChange={(e) => handleChange('address', e.target.value)}
                    placeholder="Door No, Street Name, Area, City, Pin Code..."
                    className="w-full px-3.5 py-2.5 text-sm bg-[#fffaf2] focus:bg-white rounded-xl border border-bk-gold/40 outline-none focus:border-bk-red focus:ring-2 focus:ring-bk-red/15 transition font-medium resize-y leading-relaxed text-bk-charcoal"
                  />
                  <p className="text-[11px] text-gray-400 mt-1">
                    Each line break prints on a new line in the thermal receipt preview.
                  </p>
                </div>

                <div>
                  <label className="text-[11px] font-extrabold text-bk-charcoal/75 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                    <Phone size={12.5} className="text-bk-red" /> Contact Phone Number
                  </label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => handleChange('phone', e.target.value)}
                    placeholder="e.g. 9894846478"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#fffaf2] focus:bg-white rounded-xl border border-bk-gold/40 outline-none focus:border-bk-red focus:ring-2 focus:ring-bk-red/15 transition font-semibold text-bk-charcoal"
                  />
                </div>
              </div>

              {/* Invoice Header & Footer Preferences */}
              <div className="bg-white p-5 sm:p-6 rounded-3xl border border-bk-gold/30 shadow-sm space-y-4">
                <h3 className="font-extrabold text-bk-charcoal text-base flex items-center gap-2 border-b border-gray-100 pb-3">
                  <div className="w-8 h-8 rounded-xl bg-amber-50 text-bk-gold-dark flex items-center justify-center">
                    <Receipt size={16} />
                  </div>
                  <span>Bill Header &amp; Currency Config</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[11px] font-extrabold text-bk-charcoal/75 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                      <FileText size={12.5} className="text-bk-red" /> Invoice Title
                    </label>
                    <input
                      type="text"
                      value={form.billTitle}
                      onChange={(e) => handleChange('billTitle', e.target.value)}
                      placeholder="Bill of Supply"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#fffaf2] focus:bg-white rounded-xl border border-bk-gold/40 outline-none focus:border-bk-red focus:ring-2 focus:ring-bk-red/15 transition font-semibold text-bk-charcoal"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-extrabold text-bk-charcoal/75 uppercase tracking-wider block mb-1.5">
                      Currency Symbol
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={form.currencySymbol}
                        onChange={(e) => handleChange('currencySymbol', e.target.value)}
                        placeholder="₹"
                        className="w-20 px-3.5 py-2.5 text-sm bg-[#fffaf2] focus:bg-white rounded-xl border border-bk-gold/40 outline-none focus:border-bk-red text-center font-black text-bk-charcoal"
                      />
                      <div className="flex items-center gap-1">
                        {CURRENCY_QUICK_PICKS.map((sym) => (
                          <button
                            key={sym}
                            type="button"
                            onClick={() => handleChange('currencySymbol', sym)}
                            className={`w-9 h-9 rounded-xl text-xs font-black border transition ${
                              form.currencySymbol === sym
                                ? 'bg-bk-red text-white border-bk-red shadow-xs'
                                : 'bg-[#fffaf2] text-bk-charcoal border-bk-gold/35 hover:border-bk-gold'
                            }`}
                          >
                            {sym}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-extrabold text-bk-charcoal/75 uppercase tracking-wider block mb-1.5">
                    Receipt Footer Note
                  </label>
                  <textarea
                    rows={2}
                    value={form.footerNote}
                    onChange={(e) => handleChange('footerNote', e.target.value)}
                    placeholder="Thank you for visiting Broasted Kozhi! Come back soon!"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#fffaf2] focus:bg-white rounded-xl border border-bk-gold/40 outline-none focus:border-bk-red focus:ring-2 focus:ring-bk-red/15 transition font-medium resize-none text-bk-charcoal"
                  />
                </div>
              </div>
            </>
          )}

          {/* Thermal Receipt Printer */}
          {(activeSection === 'all' || activeSection === 'printer') && (
            <div className="bg-white p-5 sm:p-6 rounded-3xl border border-bk-gold/30 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <h3 className="font-extrabold text-bk-charcoal text-base flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <Printer size={16} />
                  </div>
                  <span>Thermal Receipt Printer &amp; Silent Print</span>
                </h3>
                <span className="text-[10.5px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 px-2.5 py-0.5 rounded-full">
                  80mm POS80 Ready
                </span>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-[11px] font-extrabold text-bk-charcoal/75 uppercase tracking-wider block mb-1.5">
                    Selected POS Printer
                  </label>
                  <select
                    value={form.selectedPrinter}
                    onChange={(e) => handleChange('selectedPrinter', e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#fffaf2] rounded-xl border border-bk-gold/40 outline-none focus:border-bk-red font-semibold text-bk-charcoal transition"
                  >
                    <option value="">Auto-Detect Thermal Printer (POS80 / Default)</option>
                    {printers.map((p) => (
                      <option key={p.name} value={p.name}>
                        {p.name} {p.isDefault ? '(Default)' : ''}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-gray-500 mt-1">
                    Leave on &quot;Auto-Detect&quot; to route bills directly to your POS80 receipt printer.
                  </p>
                </div>

                <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-3.5 rounded-2xl text-xs flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                    <span>
                      <strong>Direct Silent Print Active:</strong> Bills print immediately without opening a Windows print dialog.
                    </span>
                  </div>
                  {window.electronAPI?.printSilent && (
                    <button
                      type="button"
                      onClick={handleTestPrint}
                      className="shrink-0 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs px-3.5 py-1.5 rounded-xl transition active:scale-95 shadow-xs"
                    >
                      Test Print
                    </button>
                  )}
                </div>

                {testPrintStatus && (
                  <div className="text-xs font-bold text-bk-charcoal bg-[#fffaf2] border border-bk-gold/40 p-2.5 rounded-xl text-center animate-fadeSlideUp">
                    {testPrintStatus}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Data Storage & Software Version */}
          {(activeSection === 'all' || activeSection === 'system') && (
            <>
              <div className="bg-white p-5 sm:p-6 rounded-3xl border border-bk-gold/30 shadow-sm space-y-4">
                <h3 className="font-extrabold text-bk-charcoal text-base flex items-center gap-2 border-b border-gray-100 pb-3">
                  <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <Database size={16} />
                  </div>
                  <span>Data Storage &amp; Backup Manager</span>
                </h3>

                <div className="bg-[#fffaf2] p-3.5 rounded-2xl border border-bk-gold/30 text-xs text-bk-charcoal space-y-1.5">
                  <p className="font-bold flex items-center gap-1.5 text-bk-charcoal">
                    <HardDrive size={14} className="text-emerald-600" /> Windows Safe Storage Path
                  </p>
                  <p className="font-mono text-[11px] bg-white p-2.5 rounded-xl border border-bk-gold/30 text-gray-700 break-all select-all">
                    %AppData%\Brosted Kozhi Billing\Data
                  </p>
                  <p className="text-[11px] text-gray-500 leading-relaxed">
                    Orders, invoices, staff, and menu data stay locally backed up in your Windows User AppData directory.
                  </p>
                </div>

                {backupMsg && (
                  <div className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 p-2.5 rounded-xl text-center animate-fadeSlideUp">
                    {backupMsg}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleExportBackup}
                    className="flex-1 flex items-center justify-center gap-2 bg-[#181818] hover:bg-black text-white font-extrabold text-xs px-4 py-3 rounded-xl transition active:scale-95 shadow-sm"
                  >
                    <Download size={15} className="text-bk-gold" /> Export Backup (.json)
                  </button>

                  <button
                    type="button"
                    onClick={handleImportBackup}
                    className="flex-1 flex items-center justify-center gap-2 bg-[#fffaf2] hover:bg-amber-50 text-bk-charcoal font-extrabold text-xs px-4 py-3 rounded-xl border border-bk-gold/45 transition active:scale-95 shadow-2xs"
                  >
                    <Upload size={15} className="text-bk-red" /> Restore Backup (.json)
                  </button>
                </div>
              </div>

              <div className="bg-white p-5 sm:p-6 rounded-3xl border border-bk-gold/30 shadow-sm space-y-4">
                <h3 className="font-extrabold text-bk-charcoal text-base flex items-center gap-2 border-b border-gray-100 pb-3">
                  <div className="w-8 h-8 rounded-xl bg-amber-50 text-bk-gold-dark flex items-center justify-center">
                    <Sparkles size={16} />
                  </div>
                  <span>Software Version &amp; Auto-Update</span>
                </h3>

                <div className="flex items-center justify-between p-4 bg-gradient-to-r from-[#181818] to-[#2b1f1f] text-white rounded-2xl shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-bk-gold">
                      <ShieldCheck size={20} />
                    </div>
                    <div>
                      <p className="text-xs font-extrabold text-white">Installed POS Software</p>
                      <p className="text-[11px] text-white/70 mt-0.5">
                        {form.storeName || 'Broasted Kozhi'} Billing v{currentAppVersion} (Windows x64)
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-extrabold bg-emerald-500/20 text-emerald-300 px-3 py-1 rounded-full border border-emerald-400/30 flex items-center gap-1">
                    <CheckCircle2 size={12} /> Active
                  </span>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    if (window.electronAPI?.checkForUpdates) {
                      const res = await window.electronAPI.checkForUpdates();
                      if (res?.available) {
                        alert(
                          `New Version Available: v${res.version}!\n\nClick "Update Now" on the notification popup to update automatically.`
                        );
                      } else if (res?.error) {
                        alert(
                          `Unable to check for updates: ${res.error}\nPlease check your internet connection.`
                        );
                      } else {
                        alert(`You are running the latest version (v${currentAppVersion}).`);
                      }
                    } else {
                      alert(`You are running the latest version (v${currentAppVersion}).`);
                    }
                  }}
                  className="btn-sheen w-full flex items-center justify-center gap-2 bg-gradient-to-r from-bk-red to-bk-red-dark text-white font-extrabold text-xs py-3 px-4 rounded-xl shadow-md transition active:scale-95"
                >
                  <RefreshCw size={15} /> Check for Software Updates
                </button>

                <p className="text-center text-[11px] font-bold text-bk-charcoal/60 pt-1">
                  Developed by <span className="text-bk-red font-extrabold">Lucidargo</span> · Copyright &copy; {new Date().getFullYear()} Lucidargo. All rights reserved.
                </p>
              </div>
            </>
          )}
        </div>

        {/* Right Side: Live Thermal Invoice Studio Preview (5 Cols) */}
        <div className="lg:col-span-5 sticky top-4 space-y-3">
          <div className="bg-white rounded-2xl px-4 py-2.5 border border-bk-gold/30 shadow-2xs flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-widest text-bk-charcoal/75 flex items-center gap-1.5">
              <Eye size={15} className="text-bk-red" /> Live Invoice Bill Preview
            </span>
            <span className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Real-time Sync
            </span>
          </div>

          <div className="relative bg-white rounded-3xl shadow-xl border border-bk-gold/45 overflow-hidden">
            {/* Top dark terminal receipt slot accent */}
            <div className="h-2.5 bg-gradient-to-r from-[#181818] via-[#2b1f1f] to-[#181818]" />

            <div className="p-6 font-sans text-black">
              <div className="flex flex-col items-center text-center mb-3">
                <img src={logo2} alt={form.storeName} className="h-14 w-auto object-contain mb-2" />
                {previewAddressLines.length > 0 ? (
                  previewAddressLines.map((line, i) => (
                    <p key={i} className="text-[11px] leading-snug font-bold text-black text-center">
                      {line}
                    </p>
                  ))
                ) : (
                  <p className="text-[11px] text-gray-400">[Enter store address on the left]</p>
                )}

                {form.phone && (
                  <p className="text-[11px] leading-tight font-extrabold text-black mt-1.5 text-center">
                    Phone: {form.phone}
                  </p>
                )}
              </div>

              <div className="border-t border-dashed border-black my-2.5" />
              <div className="flex justify-center mb-3">
                <span className="inline-block border-[1.5px] border-black px-3.5 py-0.5 text-[11px] font-black tracking-[0.14em] uppercase text-black">
                  {(form.billTitle || 'Bill of Supply').toUpperCase()}
                </span>
              </div>

              <div className="grid grid-cols-3 items-end gap-1.5 pb-1.5 text-black">
                <div className="text-left min-w-0">
                  <p className="text-[10px] font-bold text-black leading-tight">Invoice no</p>
                  <p className="text-[11.5px] font-black text-black leading-tight mt-0.5 truncate">
                    #BK-{new Date().getFullYear()}-1
                  </p>
                </div>
                <div className="text-center min-w-0">
                  <p className="text-[10px] font-bold text-black leading-tight">Date</p>
                  <p className="text-[11.5px] font-black text-black leading-tight mt-0.5 tabular-nums">
                    {new Date().toLocaleDateString('en-GB')}
                  </p>
                </div>
                <div className="text-right min-w-0">
                  <p className="text-[10px] font-bold text-black leading-tight">Time</p>
                  <p className="text-[11.5px] font-black text-black leading-tight mt-0.5 tabular-nums">
                    {new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
                  </p>
                </div>
              </div>

              <div className="w-full py-0.5">
                <svg
                  viewBox={WAVE_DIVIDER_VIEWBOX}
                  preserveAspectRatio="none"
                  className="w-full h-[9px] block"
                  aria-hidden="true"
                >
                  <path
                    d={WAVE_DIVIDER_PATH}
                    fill="none"
                    stroke="#000000"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
              </div>

              <div className="flex justify-between items-end gap-2 pt-1.5 pb-2 border-b-[1.5px] border-black text-black">
                <div className="text-left">
                  <p className="text-[10px] font-bold text-black leading-tight">Billed to</p>
                  <p className="text-[11.5px] font-black text-black leading-tight mt-0.5">Walk-in Customer</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold text-black leading-tight">Payment</p>
                  <p className="text-[11.5px] font-black text-black leading-tight mt-0.5">Cash</p>
                </div>
              </div>

              <table className="w-full text-[11px] mt-1">
                <thead>
                  <tr className="border-b-[1.5px] border-black text-black">
                    <th className="py-1.5 text-center font-extrabold w-[9%]">#</th>
                    <th className="py-1.5 pl-3 text-left font-extrabold w-[57%]">Item</th>
                    <th className="py-1.5 text-center font-extrabold w-[12%]">Qty</th>
                    <th className="py-1.5 text-right font-extrabold w-[22%]">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="py-2 align-middle text-center text-[10.5px] font-bold text-black">1</td>
                    <td className="py-2 pl-3 pr-1 align-middle">
                      <div className="font-black text-black">Mushroom Wings (4pcs)</div>
                      <div className="text-[10px] font-bold text-black">Normal · 99.00 each</div>
                    </td>
                    <td className="py-2 align-middle text-center font-extrabold text-black">1</td>
                    <td className="py-2 align-middle text-right tabular-nums font-black text-black">99.00</td>
                  </tr>
                  <tr>
                    <td className="py-2 align-middle text-center text-[10.5px] font-bold text-black">2</td>
                    <td className="py-2 pl-3 pr-1 align-middle">
                      <div className="font-black text-black">French Fries (Large)</div>
                      <div className="text-[10px] font-bold text-black">Tandoori · 149.00 each</div>
                    </td>
                    <td className="py-2 align-middle text-center font-extrabold text-black">1</td>
                    <td className="py-2 align-middle text-right tabular-nums font-black text-black">149.00</td>
                  </tr>
                </tbody>
              </table>

              <div className="border-t border-dashed border-black pt-2 mt-1 flex justify-between text-[11px]">
                <span className="text-black font-bold">2 items · 2 qty</span>
                <span className="font-extrabold text-black tabular-nums">Subtotal {form.currencySymbol}248.00</span>
              </div>
              <div className="flex justify-between items-baseline text-sm font-black text-black mt-2 py-1.5 border-t-[1.5px] border-b-[1.5px] border-black">
                <span>Total</span>
                <span className="tabular-nums">{form.currencySymbol}248.00</span>
              </div>

              <p className="text-center text-[10px] font-black uppercase tracking-wider text-black mt-2.5">
                Terms &amp; Conditions
              </p>
              <p className="text-center text-[10.5px] font-bold text-black mt-0.5 leading-relaxed">
                {form.footerNote || 'Thank you for doing business with us.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

