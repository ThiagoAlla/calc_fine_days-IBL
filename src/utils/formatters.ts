import { formatDateBR } from './dateUtils';
import { FidelityCalculation, NegotiationItem } from '../types';

export function formatBRL(value: number | undefined | null): string {
  if (value === undefined || value === null || isNaN(value)) {
    return 'R$ 0,00';
  }
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatPercent(value: number): string {
  if (isNaN(value)) return '0%';
  return `${value.toFixed(1)}%`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Copies text reliably using Clipboard API with textarea execCommand fallback
 * (works on localhost, HTTPS, and non-HTTPS LAN environments).
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

/**
 * Builds an official WhatsApp deep-link (works on WhatsApp Web and Mobile).
 * If a Brazilian phone number (10-11 digits) is given, prefixes country code 55.
 */
export function buildWhatsAppShareUrl(text: string, rawPhone?: string): string {
  const digits = (rawPhone || '').replace(/\D/g, '');
  let targetPhone = '';
  if (digits.length >= 10) {
    targetPhone = digits.length <= 11 ? `55${digits}` : digits;
  }
  const encodedText = encodeURIComponent(text);
  return targetPhone
    ? `https://wa.me/${targetPhone}?text=${encodedText}`
    : `https://wa.me/?text=${encodedText}`;
}

export function generateFidelityWhatsAppMessage(
  calc: FidelityCalculation,
  clientName?: string,
  contractNumber?: string
): string {
  const saudacao = clientName?.trim() ? `Olá, ${clientName.trim()}!` : 'Olá!';
  const contractLine = contractNumber?.trim() ? `📄 *Contrato:* ${contractNumber.trim()}\n` : '';

  return `*IBL FIBRA — CÁLCULO DE MULTA RESCISÓRIA*

${saudacao} Segue o demonstrativo da multa por quebra de fidelidade contratual:

${contractLine}📅 *Término da Fidelidade:* ${formatDateBR(calc.endDate)}
📅 *Data do Cancelamento:* ${formatDateBR(calc.calcDate)}
⏳ *Dias Restantes:* *${calc.remainingDays} dias* (de ${calc.totalDays} dias)
✅ *Dias Cumpridos:* ${calc.completedDays} dias (${formatPercent(calc.percentageCompleted)})

💰 *MEMÓRIA DO CÁLCULO:*
• Valor Base Integral: ${formatBRL(calc.baseFine)}
• Taxa Diária: R$ ${calc.dailyFine.toFixed(4)}/dia (${calc.baseFine} ÷ ${calc.totalDays})
• Fórmula: ${calc.remainingDays} dias × R$ ${calc.dailyFine.toFixed(4)}

📌 *MULTA DE QUEBRA DE CONTRATO:* *${formatBRL(calc.totalFine)}*

${calc.totalFine > 0 ? '💡 Caso opte por continuar conosco ou renovar o contrato, é possível avaliar isenção da multa rescisória.' : '🎉 Fidelidade contratual concluída — isento de multa rescisória!'}

Atendimento IBL Fibra.`;
}

export function generateNegotiationWhatsAppMessage(item: {
  monthlyFee: number;
  proportionalDays: number;
  proportionalValue: number;
  fineValue: number;
  interestValue: number;
  lateDays: number;
  nextProportionalDays?: number;
  nextPeriodValue?: number;
  total: number;
  clientName?: string;
  contractNumber?: string;
}): string {
  const saudacao = item.clientName?.trim() ? `Olá, ${item.clientName.trim()}!` : 'Olá!';
  const contractLine = item.contractNumber?.trim() ? `📄 *Contrato:* ${item.contractNumber.trim()}\n` : '';

  return `*IBL FIBRA — PROPOSTA DE RENEGOCIAÇÃO*

${saudacao} Segue o demonstrativo dos valores para regularização da sua assinatura IBL:

${contractLine}💵 *Mensalidade Base:* ${formatBRL(item.monthlyFee)}
📆 *Proporcional até Bloqueio:* ${item.proportionalDays} dias (${formatBRL(item.proportionalValue)})
⏳ *Dias em Atraso:* ${item.lateDays} dias
⚠️ *Multa Moratória (2%):* ${formatBRL(item.fineValue)}
📈 *Juros de Mora (0,033%/dia):* ${formatBRL(item.interestValue)}
${item.nextPeriodValue ? `🗓️ *Próximo Ciclo (${item.nextProportionalDays ?? 0}d):* ${formatBRL(item.nextPeriodValue)}\n` : ''}
📌 *VALOR TOTAL PARA PAGAMENTO:* *${formatBRL(item.total)}*

Estamos à disposição para gerar o PIX ou boleto atualizado assim que confirmar.

Equipe de Retenção IBL Fibra.`;
}

export function exportToCSV(items: NegotiationItem[]): void {
  const headers = ['ID', 'Cliente', 'Contrato', 'Tipo', 'Data', 'Total (R$)', 'Status', 'Resumo'];
  const rows = items.map((item) => [
    `"${item.id}"`,
    `"${(item.clientName || 'Cliente').replace(/"/g, '""')}"`,
    `"${(item.contractNumber || '-').replace(/"/g, '""')}"`,
    `"${item.type === 'fidelity' ? 'Multa Fidelidade' : 'Renegociação'}"`,
    `"${formatDateBR(item.date)}"`,
    `"${item.details.totalAmount.toFixed(2)}"`,
    `"${item.status}"`,
    `"${(item.details.summaryText || '').replace(/"/g, '""')}"`,
  ]);

  const csvContent = '\uFEFF' + [headers.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `ibl_historico_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadSqliteFile(bytes: Uint8Array): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: 'application/x-sqlite3' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `ibl_historico_${new Date().toISOString().slice(0, 10)}.sqlite`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
