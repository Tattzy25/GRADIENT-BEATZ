import React, { useEffect } from 'react';
import { ExternalLink, X, UserPlus, LogIn, Zap, RefreshCw } from 'lucide-react';
import { ACCOUNT_URL, BUY_BEATZ_URL } from '../lib/roastApi';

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
  serverMessage: string;
  requiredBeatz: number;
  featureName: string;
  onClose: () => void;
  onRetry: () => void;
}

export const ReupModal: React.FC<ReupModalProps> = ({
  isOpen,
  serverMessage,
  requiredBeatz,
  featureName,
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Re-up Beatz credits"
    >
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-black/[0.08] bg-white shadow-[0_24px_64px_rgba(0,0,0,0.22)]">
        <div className="flex items-start justify-between border-b border-black/[0.07] px-6 py-5">
          <div>
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#111111]">
              Re-Up Beatz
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
          <div className="rounded-2xl border border-black/[0.08] bg-[#f6f6f7] px-4 py-3">
            <p className="font-mono-num text-xs font-semibold text-[#111111]">{serverMessage}</p>
            <p className="mt-1.5 text-xs text-[#6e6e73]">
              <span className="font-medium text-[#111111]">{featureName}</span> ·{' '}
              <span className="font-mono-num text-[#111111]">
                {requiredBeatz} {requiredBeatz === 1 ? 'Beat' : 'Beatz'}
              </span>
            </p>
          </div>

          <div className="mt-5 flex flex-col gap-2.5">
            <a
              href={BUY_BEATZ_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#111111] px-5 text-sm font-extrabold text-white transition-colors hover:bg-[#27272a] active:scale-[0.98]"
            >
              <Zap className="h-4 w-4 fill-current" />
              Buy Beatz
              <ExternalLink className="h-3.5 w-3.5 opacity-75" />
            </a>

            <button
              type="button"
              onClick={onRetry}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-black/[0.12] bg-[#f4f4f6] px-4 text-xs font-semibold text-[#111111] transition-colors hover:bg-[#e8e8ec]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Roast Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
