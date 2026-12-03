import React, { useState, useEffect, useRef } from 'react';
import { Lock, X, ShieldCheck } from 'lucide-react';

interface PinModalProps {
  open: boolean;
  actionLabel: string;
  expectedPin: string;
  onSuccess: () => void;
  onCancel: () => void;
  onErrorSound?: () => void;
}

export const PinModal: React.FC<PinModalProps> = ({
  open,
  actionLabel,
  expectedPin,
  onSuccess,
  onCancel,
  onErrorSound,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setPin('');
      setError('');
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.trim() === expectedPin.trim()) {
      setPin('');
      setError('');
      onSuccess();
    } else {
      setError('PIN tidak sesuai. Silakan coba lagi.');
      onErrorSound?.();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 no-print">
      <div className="w-full max-w-sm rounded-xl border border-[#d6b46c]/30 bg-[#16181d] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#d6b46c]/15 text-[#d6b46c] border border-[#d6b46c]/25">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#f3efe6]">Verifikasi PIN Keamanan</h3>
              <p className="text-xs text-[#9b978c] mt-0.5">{actionLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1.5 text-[#9b978c] hover:text-[#f3efe6] hover:bg-white/5 transition-colors"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#c8c2b4] mb-1.5">
              Masukkan PIN (4–6 digit)
            </label>
            <input
              ref={inputRef}
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={8}
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                if (error) setError('');
              }}
              placeholder="••••"
              className="w-full rounded-lg border border-white/15 bg-[#0e0f12] px-4 py-3 text-center text-xl tracking-[0.45em] text-[#f3efe6] tabular-nums focus:border-[#d6b46c] focus:outline-none"
            />
            {error && <p className="mt-2 text-xs text-rose-400">{error}</p>}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-[#c8c2b4] hover:bg-white/5 transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#d6b46c] px-4 py-2 text-xs font-semibold text-[#111215] hover:bg-[#e4c683] transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
              Konfirmasi
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
