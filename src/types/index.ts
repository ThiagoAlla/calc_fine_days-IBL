export type AppTab = 'fidelity' | 'negotiation' | 'days' | 'history';

export interface FidelityCalculation {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  calcDate: string; // YYYY-MM-DD
  fidelityMonths: number;
  totalDays: number;
  completedDays: number;
  remainingDays: number;
  baseFine: number; // default R$ 500
  dailyFine: number;
  totalFine: number;
  percentageCompleted: number;
  isFidelityActive: boolean;
}

export type HistoryRecordType = 'fidelity' | 'negotiation';

export type NegotiationStatus =
  | 'pendente'
  | 'em_negociacao'
  | 'aprovado'
  | 'concluido'
  | 'recusado';

export interface NegotiationItem {
  id: string;
  clientName?: string;
  contractNumber?: string;
  type: HistoryRecordType;
  date: string;
  details: {
    monthlyFee?: number;
    daysCount?: number;
    fineAmount?: number;
    interestAmount?: number;
    proportionalAmount?: number;
    totalAmount: number;
    summaryText: string;
  };
  status: NegotiationStatus;
  notes?: string;
  createdAt?: string;
}

export interface NegotiationFormState {
  dueDate: string; // Data Vencimento
  blockDate: string; // Data Bloqueio
  negotiationDate: string; // Data Negociação
  monthlyFee: number; // Mensalidade (ex: 99.90)
  nextDueDate: string; // Próximo Vencimento
}

export interface SqliteMeta {
  sqliteVersion: string;
  sizeBytes: number;
  rowCount: number;
  persistedInIndexedDB: boolean;
}
