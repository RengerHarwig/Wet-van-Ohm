import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

interface ShareModalProps {
  open: boolean;
  onClose: () => void;
}

const QUESTIONS = [
  '1. Zet R op 6,0 Ω en verhoog U van 6,0 V naar 12,0 V. Wat gebeurt er met de stroomsterkte I?',
  '2. Houd U op 12,0 V en verdubbel R naar 12,0 Ω. Hoe verandert de stroomsterkte?',
  '3. Vergelijk de stroomkring met de waterleiding: waar staat de vernauwing in de buis voor?',
  '4. Schakel over naar Parallel (U = 12,0 V, R₁ = 6,0 Ω, R₂ = 6,0 Ω). Bereken I₁, I₂, I_tot en de vervangingsweerstand Rᵥ. Waarom is Rᵥ kleiner dan 6,0 Ω?',
  '5. Zet schakelaar S₂ in tak 2 uit. Verandert de stroomsterkte I₁ in tak 1? Leg uit waarom dit handig is in huis.',
];

const TASK_TEXT = `Onderzoeksopdracht — De Wet van Ohm & Parallelschakeling\n\n${QUESTIONS.join('\n')}`;

export function ShareModal({ open, onClose }: ShareModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(TASK_TEXT);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = TASK_TEXT;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shareModalTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-3"
    >
      <div className="bg-slate-900 rounded-2xl border border-slate-700 shadow-xl w-full max-w-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3">
          <div>
            <span className="text-xs font-semibold text-blue-400">
              Voor leerlingen &amp; docenten
            </span>
            <h3 id="shareModalTitle" className="text-base font-extrabold text-white">
              Onderzoeksopdracht Wet van Ohm
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Sluit venster"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-2.5 text-xs text-slate-200 leading-relaxed max-h-[65vh] overflow-y-auto">
          {QUESTIONS.map((q) => (
            <p key={q} className="p-2.5 bg-slate-950 rounded-lg border border-slate-800">
              {q}
            </p>
          ))}
        </div>

        <div className="px-5 py-3 bg-slate-950 border-t border-slate-800 flex justify-end gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white transition cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400"
          >
            {copied ? 'Gekopieerd!' : 'Kopieer opdracht'}
          </button>
        </div>
      </div>
    </div>
  );
}
