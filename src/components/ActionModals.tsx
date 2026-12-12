import React, { useEffect } from 'react';
import { ExternalLink, X, UserPlus, LogIn, RefreshCw } from 'lucide-react';
import { ACCOUNT_URL, BEATZ_PACKS } from '../lib/roastApi';
import { getCategoryTheme } from '../lib/categoryTheme';

interface AccountRequiredModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AccountRequiredModal: React.FC<AccountRequiredModalProps> = ({
  isOpen,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Sign in or sign up to Roasttid"
    >
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-black/[0.08] bg-white shadow-[0_24px_64px_rgba(0,0,0,0.22)]">
        <div className="flex items-start justify-between border-b border-black/[0.07] px-6 py-5">
          <div>
            <p className="text-xs font-semibold text-[#6e6e73]">Roasttid Account</p>
            <h2 className="font-display mt-1 text-2xl font-extrabold tracking-tight text-[#111111]">
              Sign in to drop your roast
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-black/[0.08] bg-[#f4f4f6] text-[#52525b] hover:bg-[#e8e8ec] hover:text-[#111111]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-6 py-6">
          <p className="text-sm leading-relaxed text-[#52525b]">
            Sign in or create an account in a new tab—your selected roast and loaded photos stay
            right here.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <a
              href={ACCOUNT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#111111] px-4 text-sm font-bold text-white transition-colors hover:bg-[#27272a] active:scale-[0.98]"
            >
              <LogIn className="h-4 w-4" />
              Sign In
              <ExternalLink className="h-3.5 w-3.5 opacity-75" />
            </a>

            <a
              href={ACCOUNT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-black/[0.14] bg-[#f4f4f6] px-4 text-sm font-bold text-[#111111] transition-colors hover:bg-[#e8e8ec]"
            >
              <UserPlus className="h-4 w-4" />
              Sign Up
              <ExternalLink className="h-3.5 w-3.5 opacity-75" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ReupModalProps {
  isOpen: boolean;
  requiredBeatz: number;
  featureName: string;
  category?: string;
  onClose: () => void;
  onRetry: () => void;
}

export const ReupModal: React.FC<ReupModalProps> = ({
  isOpen,
  requiredBeatz,
  featureName,
  category,
  onClose,
  onRetry,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const theme = getCategoryTheme(category);

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Buy Beatz packs"
    >
      <div className="w-full max-w-sm overflow-hidden rounded-[26px] border border-black/[0.08] bg-white shadow-[0_24px_64px_rgba(0,0,0,0.22)]">
        <div className="flex items-start justify-between border-b border-black/[0.07] px-5 py-4">
          <div className="min-w-0 pr-3">
            <h2 className="font-display text-xl font-extrabold tracking-tight text-[#111111]">
              Grab More Beatz
            </h2>
            {featureName && (
              <p className="mt-0.5 truncate text-xs text-[#6e6e73]">
                {featureName} ·{' '}
                <span className="font-mono-num font-semibold text-[#111111]">
                  {requiredBeatz} {requiredBeatz === 1 ? 'Beat' : 'Beatz'}
                </span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-black/[0.08] bg-[#f4f4f6] text-[#52525b] hover:bg-[#e8e8ec] hover:text-[#111111]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5">
          <div className="space-y-2.5">
            {BEATZ_PACKS.map((pack) => (
              <div
                key={pack.variantId}
                style={{
                  background: theme.softWash,
                  borderColor: theme.border,
                }}
                className="flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-3"
              >
                <div className="flex items-center gap-3">
                  <span
                    style={{ background: theme.gradient }}
                    className="font-mono-num inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold text-white shadow-sm"
                  >
                    {pack.beatzCount}
                  </span>
                  <p className="font-display text-sm font-bold text-[#111111]">{pack.label}</p>
                </div>

                <a
                  href={pack.checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    background: theme.gradient,
                    boxShadow: theme.shadow,
                  }}
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-extrabold tracking-wide text-white transition-transform hover:brightness-105 active:scale-95"
                >
                  <span>Buy</span>
                  <ExternalLink className="h-3 w-3 opacity-85" />
                </a>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={onRetry}
            className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-full border border-black/[0.1] bg-[#f4f4f6] px-4 text-xs font-semibold text-[#111111] transition-colors hover:bg-[#e8e8ec]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry Roast Now
          </button>
        </div>
      </div>
    </div>
  );
};
