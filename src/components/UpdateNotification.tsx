import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles, Download, RefreshCw, X, CheckCircle2, ArrowRight, ShieldCheck, AlertCircle } from 'lucide-react';
import type { UpdateCheckResult } from '../types/billing';

export default function UpdateNotification() {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [checking, setChecking] = useState(false);

  const [isDownloading, setIsDownloading] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [isReadyToRestart, setIsReadyToRestart] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [popoverPos, setPopoverPos] = useState<{ top: number; right: number }>({ top: 64, right: 16 });
  const [installedVersion, setInstalledVersion] = useState('1.0.14');

  const updatePopoverPosition = useCallback(() => {
    if (!dropdownRef.current) return;
    const rect = dropdownRef.current.getBoundingClientRect();
    setPopoverPos({
      top: rect.bottom + 8,
      right: Math.max(12, window.innerWidth - rect.right),
    });
  }, []);

  useEffect(() => {
    if (window.electronAPI?.getAppVersion) {
      window.electronAPI.getAppVersion().then((ver) => {
        if (ver) setInstalledVersion(ver);
      });
    }
  }, []);

  const checkUpdates = useCallback(async (showNetworkError = false) => {
    setChecking(true);
    setErrorMessage('');
    if (window.electronAPI?.checkForUpdates) {
      try {
        const res = await window.electronAPI.checkForUpdates();
        if (res?.available) {
          setUpdateAvailable(true);
          setUpdateInfo(res);
        } else {
          setUpdateAvailable(false);
          if (showNetworkError && res?.error) {
            setErrorMessage(res.error);
          }
        }
      } catch (err) {
        console.warn('Update check error:', err);
        if (showNetworkError) {
          setErrorMessage(err instanceof Error ? err.message : 'Unable to check for updates.');
        }
      } finally {
        setChecking(false);
      }
    } else {
      setTimeout(() => {
        setChecking(false);
      }, 600);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      checkUpdates(false);
    }, 0);
    return () => clearTimeout(t);
  }, [checkUpdates]);

  useEffect(() => {
    if (!window.electronAPI) return;

    const cleanupProgress = window.electronAPI.onUpdateProgress?.((data) => {
      setIsDownloading(true);
      const p = Math.round(data.percent || 0);
      setDownloadProgress(p);
    });

    const cleanupDownloaded = window.electronAPI.onUpdateDownloaded?.((_info) => {
      setIsDownloading(false);
      setDownloadProgress(100);
      setIsReadyToRestart(true);
    });

    const cleanupError = window.electronAPI.onUpdateError?.((err) => {
      setIsDownloading(false);
      setErrorMessage(typeof err === 'string' ? err : 'Update failed.');
    });

    return () => {
      if (cleanupProgress) cleanupProgress();
      if (cleanupDownloaded) cleanupDownloaded();
      if (cleanupError) cleanupError();
    };
  }, []);

  useEffect(() => {
    if (!isDropdownOpen) return;
    updatePopoverPosition();

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node | null;
      const inTrigger = Boolean(target && dropdownRef.current?.contains(target));
      const inPopover = Boolean(target && popoverRef.current?.contains(target));
      if (!inTrigger && !inPopover) {
        setIsDropdownOpen(false);
      }
    };

    window.addEventListener('resize', updatePopoverPosition);
    window.addEventListener('scroll', updatePopoverPosition, true);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('resize', updatePopoverPosition);
      window.removeEventListener('scroll', updatePopoverPosition, true);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isDropdownOpen, updatePopoverPosition]);

  const handleStartUpdate = () => {
    setIsDownloading(true);
    setDownloadProgress(0);
    setErrorMessage('');

    if (window.electronAPI?.startDownloadUpdate) {
      window.electronAPI.startDownloadUpdate();
    } else {
      let currentP = 0;
      const interval = setInterval(() => {
        currentP += 15;
        if (currentP >= 100) {
          currentP = 100;
          clearInterval(interval);
          setDownloadProgress(100);
          setIsDownloading(false);
          setIsReadyToRestart(true);
        } else {
          setDownloadProgress(currentP);
        }
      }, 400);
    }
  };

  const handleRestart = () => {
    if (isInstalling) return;
    setIsInstalling(true);
    if (window.electronAPI?.restartAndInstall) {
      window.electronAPI.restartAndInstall();
    } else {
      window.location.reload();
    }
  };

  return (
    <div className="relative inline-block" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => {
          updatePopoverPosition();
          setIsDropdownOpen((v) => !v);
        }}
        title="Software Updates & Release Notes"
        className={`flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-extrabold shadow-2xs transition-all duration-300 active:scale-95 border cursor-pointer ${
          isReadyToRestart
            ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-400 animate-bounce'
            : isDownloading
              ? 'bg-amber-500 text-white border-amber-400'
              : updateAvailable
                ? 'bg-rose-50 text-[#DC0914] border-rose-300 hover:bg-[#DC0914] hover:text-white'
                : 'bg-[#FFF9E8] text-[#1B1717] border-amber-300/80 hover:border-amber-400 hover:bg-white'
        }`}
      >
        <div className="relative flex items-center justify-center">
          {isDownloading ? (
            <RefreshCw size={16} className="animate-spin text-white" />
          ) : isReadyToRestart ? (
            <CheckCircle2 size={16} className="text-white" />
          ) : checking ? (
            <RefreshCw size={16} className="animate-spin text-bk-gold-dark" />
          ) : (
            <Sparkles size={16} className={updateAvailable ? 'animate-pulse text-bk-red' : 'text-bk-gold-dark'} />
          )}

          {updateAvailable && !isDownloading && !isReadyToRestart && (
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-bk-red border-2 border-white animate-ping" />
          )}
        </div>

        <span className="hidden sm:inline font-extrabold">
          {isReadyToRestart
            ? 'Restart App'
            : isDownloading
              ? `${downloadProgress}%`
              : updateAvailable
                ? `Update v${updateInfo?.version || '1.2.0'}`
                : `v${installedVersion}`}
        </span>
      </button>

      {isDropdownOpen &&
        createPortal(
          <div
            ref={popoverRef}
            style={{ top: `${popoverPos.top}px`, right: `${popoverPos.right}px` }}
            className="fixed w-80 sm:w-96 bg-white rounded-3xl p-4 shadow-[0_20px_50px_rgba(42,27,27,0.22)] border border-bk-gold/40 z-[9999] animate-fadeSlideUp font-sans text-bk-charcoal"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2">
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-white shadow-sm ${
                    isReadyToRestart ? 'bg-emerald-600' : updateAvailable ? 'bg-bk-red' : 'bg-[#282828]'
                  }`}
                >
                  {isReadyToRestart ? <CheckCircle2 size={18} /> : <Sparkles size={18} />}
                </div>
                <div>
                  <h4 className="text-sm font-extrabold text-bk-charcoal leading-tight">Software Updates</h4>
                  <p className="text-[11px] text-gray-500">
                    Installed: <span className="font-bold text-bk-charcoal">v{installedVersion}</span>
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsDropdownOpen(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-bk-charcoal hover:bg-gray-100 transition"
              >
                <X size={16} />
              </button>
            </div>

            <div className="py-3 space-y-3">
              {isReadyToRestart ? (
                <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200 text-center space-y-2">
                  <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-md">
                    <CheckCircle2 size={24} className="animate-bounce" />
                  </div>
                  <h5 className="font-extrabold text-sm text-emerald-900">
                    Update Downloaded &amp; Ready!
                  </h5>
                  <p className="text-xs text-emerald-700 leading-relaxed">
                    Click Restart &amp; Install to silently apply v{updateInfo?.version || 'latest'} and automatically reopen. Please finish any active bill first.
                  </p>
                </div>
              ) : isDownloading ? (
                <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200 space-y-2">
                  <div className="flex justify-between items-center text-xs font-bold text-amber-900">
                    <span>Downloading GitHub Release...</span>
                    <span className="font-mono text-sm">{downloadProgress}%</span>
                  </div>
                  <div className="w-full h-2.5 bg-amber-200/60 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-500 rounded-full transition-all duration-300"
                      style={{ width: `${downloadProgress}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-amber-700 text-center font-medium">
                    Please wait while downloading update package.
                  </p>
                </div>
              ) : updateAvailable ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-bk-red bg-red-50 px-2 py-0.5 rounded-md border border-red-200">
                      🚀 New Release Available: v{updateInfo?.version || '1.2.0'}
                    </span>
                  </div>
                  {updateInfo?.releaseNotes && (
                    <div className="p-2.5 bg-bk-cream/70 rounded-xl border border-bk-gold/20 text-xs text-bk-charcoal/80 whitespace-pre-line leading-relaxed max-h-28 overflow-y-auto">
                      {updateInfo.releaseNotes}
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-3 bg-gray-50 rounded-2xl border border-gray-200 text-center space-y-1">
                  <ShieldCheck size={24} className="text-emerald-600 mx-auto" />
                  <p className="font-bold text-xs text-bk-charcoal">Software is Up-to-Date</p>
                  <p className="text-[11px] text-gray-400">
                    You are running the latest v{installedVersion} release.
                  </p>
                </div>
              )}

              {errorMessage && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-1.5">
                  <AlertCircle size={14} className="shrink-0" />
                  <span className="truncate">{errorMessage}</span>
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-gray-100 flex items-center justify-between gap-2">
              {isReadyToRestart ? (
                <button
                  onClick={handleRestart}
                  disabled={isInstalling}
                  className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-70 text-white font-extrabold text-xs py-2.5 px-4 rounded-xl shadow-md transition active:scale-95 cursor-pointer"
                >
                  <RefreshCw size={14} className={isInstalling ? 'animate-spin' : ''} />
                  <span>{isInstalling ? 'Installing & Reopening...' : 'Restart & Install Now'}</span>
                </button>
              ) : isDownloading ? (
                <button
                  disabled
                  className="w-full bg-gray-200 text-gray-500 font-bold text-xs py-2.5 px-4 rounded-xl cursor-not-allowed flex items-center justify-center gap-2"
                >
                  <RefreshCw size={14} className="animate-spin" />
                  <span>Downloading ({downloadProgress}%)</span>
                </button>
              ) : updateAvailable ? (
                <button
                  onClick={handleStartUpdate}
                  className="w-full flex items-center justify-center gap-2 bg-bk-red hover:bg-bk-red-dark text-white font-extrabold text-xs py-2.5 px-4 rounded-xl shadow-md transition active:scale-95 group cursor-pointer"
                >
                  <Download size={14} className="group-hover:translate-y-0.5 transition" />
                  <span>Download Update v{updateInfo?.version}</span>
                  <ArrowRight size={14} className="group-hover:translate-x-0.5 transition" />
                </button>
              ) : (
                <button
                  onClick={() => checkUpdates(true)}
                  disabled={checking}
                  className="w-full flex items-center justify-center gap-2 bg-[#282828] hover:bg-black text-white font-extrabold text-xs py-2.5 px-4 rounded-xl transition active:scale-95 cursor-pointer"
                >
                  <RefreshCw size={14} className={checking ? 'animate-spin' : ''} />
                  <span>{checking ? 'Checking GitHub...' : 'Check GitHub Updates'}</span>
                </button>
              )}
            </div>

            <div className="pt-2 border-t border-gray-100 text-center text-[10px] font-bold text-gray-400">
              &copy; {new Date().getFullYear()} Lucidargo · Developed by{' '}
              <span className="text-bk-red">Lucidargo</span>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

