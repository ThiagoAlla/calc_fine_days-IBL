import React, { useState, useId } from 'react';
import {
  Check,
  Copy,
  MessageCircle,
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  Phone,
} from 'lucide-react';
import { copyTextToClipboard, buildWhatsAppShareUrl } from '../utils/formatters';

interface WhatsAppActionsProps {
  message: string;
  onSaveToHistory?: () => Promise<void> | void;
  onShowToast: (message: string, type?: 'success' | 'info' | 'warning') => void;
  saveLabel?: string;
}

export const WhatsAppActions: React.FC<WhatsAppActionsProps> = ({
  message,
  onSaveToHistory,
  onShowToast,
  saveLabel = 'Salvar no Histórico',
}) => {
  const phoneId = useId();
  const previewId = useId();
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [whatsappPhone, setWhatsappPhone] = useState('');

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(message);
    if (ok) {
      setCopied(true);
      onShowToast('Mensagem copiada! Pronto para colar no WhatsApp.', 'success');
      setTimeout(() => setCopied(false), 2400);
    } else {
      setShowOptions(true);
      onShowToast('Não foi possível copiar automaticamente. Use a prévia abaixo.', 'warning');
    }
  };

  const handleOpenWhatsApp = () => {
    const url = buildWhatsAppShareUrl(message, whatsappPhone);
    window.open(url, '_blank', 'noopener,noreferrer');
    onShowToast('Abrindo WhatsApp com o demonstrativo preenchido...', 'info');
  };

  const handleSave = async () => {
    if (!onSaveToHistory || saving) return;
    setSaving(true);
    try {
      await onSaveToHistory();
      setSaved(true);
      setTimeout(() => setSaved(false), 2200);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-2.5 pt-1">
      {/* Primary real WhatsApp Copy button */}
      <button
        type="button"
        onClick={handleCopy}
        className={`w-full min-h-[46px] px-4 rounded-2xl text-xs font-semibold text-white flex items-center justify-center gap-2 transition-all duration-200 shadow-glow-whatsapp active:scale-[0.985] ${
          copied
            ? 'bg-emerald-500 ring-2 ring-emerald-300/60'
            : 'bg-gradient-to-b from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500'
        }`}
      >
        {copied ? (
          <>
            <Check className="w-4 h-4 shrink-0" />
            <span>Copiado para WhatsApp!</span>
          </>
        ) : (
          <>
            <Copy className="w-4 h-4 shrink-0" />
            <span>Copiar para WhatsApp</span>
          </>
        )}
      </button>

      {/* Secondary Row: Real Send via WhatsApp + Optional Save to SQLite History */}
      <div className={onSaveToHistory ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-1'}>
        <button
          type="button"
          onClick={handleOpenWhatsApp}
          className="liquid-btn min-h-[44px] px-3 rounded-2xl text-xs font-semibold flex items-center justify-center gap-1.5 text-emerald-700 dark:text-emerald-300"
        >
          <MessageCircle className="w-4 h-4 shrink-0" />
          <span className="truncate">Enviar WhatsApp</span>
        </button>

        {onSaveToHistory && (
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="liquid-btn min-h-[44px] px-3 rounded-2xl text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-60"
          >
            {saved ? (
              <>
                <Check className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>Salvo!</span>
              </>
            ) : (
              <>
                <BookmarkPlus className="w-4 h-4 shrink-0 text-ibl-600 dark:text-ibl-400" />
                <span className="truncate">{saveLabel}</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Expandable Preview & Direct Phone Target */}
      <div className="pt-0.5">
        <button
          type="button"
          onClick={() => setShowOptions((prev) => !prev)}
          aria-expanded={showOptions}
          aria-controls={previewId}
          className="w-full py-1.5 px-2.5 rounded-xl text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white flex items-center justify-between transition-colors"
        >
          <span>Prévia da mensagem e número do cliente</span>
          {showOptions ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>

        {showOptions && (
          <div id={previewId} className="mt-2 space-y-2.5 liquid-well p-3">
            <div>
              <label
                htmlFor={phoneId}
                className="text-[11px] font-medium text-slate-600 dark:text-slate-300 block mb-1"
              >
                WhatsApp do cliente (opcional, com DDD)
              </label>
              <div className="liquid-field flex items-center gap-2 px-3 min-h-[40px]">
                <Phone className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                <input
                  id={phoneId}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={whatsappPhone}
                  onChange={(e) => setWhatsappPhone(e.target.value)}
                  placeholder="Ex: (99) 99123-4567"
                  className="w-full bg-transparent text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                Prévia exata da mensagem
              </div>
              <pre className="text-[11px] leading-relaxed font-sans whitespace-pre-wrap break-words p-2.5 rounded-xl bg-slate-900/5 dark:bg-black/35 border border-slate-900/10 dark:border-white/10 text-slate-700 dark:text-slate-200 max-h-44 overflow-y-auto select-all">
                {message}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
