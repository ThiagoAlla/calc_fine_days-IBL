import initSqlJs, { Database, SqlJsStatic } from 'sql.js';
import sqlWasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url';
import { HistoryRecordType, NegotiationItem, NegotiationStatus, SqliteMeta } from '../types';

const IDB_NAME = 'ibl_calc_sqlite_v1';
const IDB_STORE = 'databases';
const IDB_KEY = 'history.sqlite';
const LEGACY_STORAGE_KEY = 'ibl_negotiations_history';

export const INITIAL_SAMPLE_DATA: NegotiationItem[] = [
  {
    id: 'ibl-sample-1',
    clientName: 'Gislane dos Reis Leal',
    contractNumber: 'CTR-9201042',
    type: 'negotiation',
    date: '2026-10-08',
    details: {
      monthlyFee: 99.90,
      daysCount: 33,
      fineAmount: 2.00,
      interestAmount: 1.09,
      proportionalAmount: 123.21,
      totalAmount: 174.52,
      summaryText: 'Plano Essencial 600M (R$ 99,90): 15d bloqueio + 22d próx. ciclo (33d atraso)',
    },
    status: 'aprovado',
    notes: 'Acordo fechado via WhatsApp com envio de chave PIX',
    createdAt: '2026-10-08T14:20:00.000Z',
  },
  {
    id: 'ibl-sample-2',
    clientName: 'Marcos Vinicius da Silva',
    contractNumber: 'CTR-881203',
    type: 'fidelity',
    date: '2026-10-12',
    details: {
      monthlyFee: 199.90,
      fineAmount: 246.58,
      daysCount: 180,
      totalAmount: 246.58,
      summaryText: 'Fidelidade 365d: faltam 180 dias. Multa proporcional calculada (180d × R$ 1,3699)',
    },
    status: 'em_negociacao',
    notes: 'Cliente solicitou simulação de cancelamento por mudança de cidade',
    createdAt: '2026-10-12T10:05:00.000Z',
  },
];

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS negotiations (
  id TEXT PRIMARY KEY,
  client_name TEXT NOT NULL DEFAULT '',
  contract_number TEXT,
  type TEXT NOT NULL CHECK (type IN ('fidelity', 'negotiation')),
  calc_date TEXT NOT NULL,
  monthly_fee REAL,
  days_count INTEGER,
  fine_amount REAL,
  interest_amount REAL,
  proportional_amount REAL,
  total_amount REAL NOT NULL,
  summary_text TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'em_negociacao',
  notes TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_negotiations_created_at ON negotiations(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_negotiations_type ON negotiations(type);
CREATE INDEX IF NOT EXISTS idx_negotiations_status ON negotiations(status);
`;

let sqlStaticPromise: Promise<SqlJsStatic> | null = null;
let dbInstance: Database | null = null;
let initPromise: Promise<Database> | null = null;
let indexedDBAvailable = true;

function openIndexedDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      indexedDBAvailable = false;
      reject(new Error('IndexedDB unavailable'));
      return;
    }

    const request = indexedDB.open(IDB_NAME, 1);

    request.onupgradeneeded = () => {
      const idb = request.result;
      if (!idb.objectStoreNames.contains(IDB_STORE)) {
        idb.createObjectStore(IDB_STORE);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      indexedDBAvailable = false;
      reject(request.error || new Error('Failed to open IndexedDB'));
    };
  });
}

async function readBytesFromIDB(): Promise<Uint8Array | null> {
  try {
    const idb = await openIndexedDB();
    return await new Promise<Uint8Array | null>((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_KEY);

      req.onsuccess = () => {
        const result = req.result;
        if (result instanceof Uint8Array) {
          resolve(result);
        } else if (result instanceof ArrayBuffer) {
          resolve(new Uint8Array(result));
        } else {
          resolve(null);
        }
      };
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => idb.close();
    });
  } catch {
    indexedDBAvailable = false;
    return null;
  }
}

async function writeBytesToIDB(bytes: Uint8Array): Promise<boolean> {
  try {
    const idb = await openIndexedDB();
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(bytes, IDB_KEY);

      tx.oncomplete = () => {
        idb.close();
        resolve();
      };
      tx.onerror = () => {
        idb.close();
        reject(tx.error);
      };
    });
    indexedDBAvailable = true;
    return true;
  } catch {
    indexedDBAvailable = false;
    return false;
  }
}

async function getSqlStatic(): Promise<SqlJsStatic> {
  if (!sqlStaticPromise) {
    sqlStaticPromise = initSqlJs({
      locateFile: () => sqlWasmUrl,
    });
  }
  return sqlStaticPromise;
}

function insertRowSync(db: Database, item: NegotiationItem): void {
  const createdAt = item.createdAt || new Date().toISOString();
  db.run(
    `INSERT OR REPLACE INTO negotiations (
      id, client_name, contract_number, type, calc_date,
      monthly_fee, days_count, fine_amount, interest_amount,
      proportional_amount, total_amount, summary_text, status, notes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      item.id,
      item.clientName ?? '',
      item.contractNumber ?? null,
      item.type,
      item.date,
      item.details.monthlyFee ?? null,
      item.details.daysCount ?? null,
      item.details.fineAmount ?? null,
      item.details.interestAmount ?? null,
      item.details.proportionalAmount ?? null,
      item.details.totalAmount,
      item.details.summaryText,
      item.status,
      item.notes ?? null,
      createdAt,
    ]
  );
}

function normalizeStatus(status: unknown): NegotiationStatus {
  const valid: NegotiationStatus[] = ['pendente', 'em_negociacao', 'aprovado', 'concluido', 'recusado'];
  return valid.includes(status as NegotiationStatus) ? (status as NegotiationStatus) : 'em_negociacao';
}

function normalizeType(type: unknown): HistoryRecordType | null {
  if (type === 'fidelity' || type === 'negotiation') return type;
  return null;
}

function migrateLegacyLocalStorage(db: Database): boolean {
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return false;

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return false;

    let migratedCount = 0;
    for (const entry of parsed) {
      const type = normalizeType(entry?.type);
      if (!type || !entry?.id || !entry?.details) continue;

      const item: NegotiationItem = {
        id: String(entry.id),
        clientName: typeof entry.clientName === 'string' ? entry.clientName : '',
        contractNumber: typeof entry.contractNumber === 'string' ? entry.contractNumber : undefined,
        type,
        date: typeof entry.date === 'string' ? entry.date : new Date().toISOString().slice(0, 10),
        details: {
          monthlyFee: typeof entry.details.monthlyFee === 'number' ? entry.details.monthlyFee : undefined,
          daysCount: typeof entry.details.daysCount === 'number' ? entry.details.daysCount : undefined,
          fineAmount: typeof entry.details.fineAmount === 'number' ? entry.details.fineAmount : undefined,
          interestAmount: typeof entry.details.interestAmount === 'number' ? entry.details.interestAmount : undefined,
          proportionalAmount:
            typeof entry.details.proportionalAmount === 'number' ? entry.details.proportionalAmount : undefined,
          totalAmount: Number(entry.details.totalAmount) || 0,
          summaryText: String(entry.details.summaryText || ''),
        },
        status: normalizeStatus(entry.status),
        notes: typeof entry.notes === 'string' ? entry.notes : undefined,
        createdAt: typeof entry.createdAt === 'string' ? entry.createdAt : new Date().toISOString(),
      };
      insertRowSync(db, item);
      migratedCount++;
    }

    return migratedCount > 0;
  } catch {
    return false;
  }
}

async function persistDatabase(db: Database): Promise<void> {
  const bytes = db.export();
  await writeBytesToIDB(bytes);
}

async function getDatabase(): Promise<Database> {
  if (dbInstance) return dbInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const SQL = await getSqlStatic();
    const persistedBytes = await readBytesFromIDB();

    let db: Database;
    let needsPersist = false;

    if (persistedBytes && persistedBytes.byteLength > 0) {
      try {
        db = new SQL.Database(persistedBytes);
        db.run(SCHEMA_SQL);
      } catch {
        db = new SQL.Database();
        db.run(SCHEMA_SQL);
        needsPersist = true;
      }
    } else {
      db = new SQL.Database();
      db.run(SCHEMA_SQL);
      const migrated = migrateLegacyLocalStorage(db);
      if (!migrated) {
        for (const sample of INITIAL_SAMPLE_DATA) {
          insertRowSync(db, sample);
        }
      }
      needsPersist = true;
    }

    if (needsPersist) {
      await persistDatabase(db);
    }

    dbInstance = db;
    return db;
  })();

  return initPromise;
}

function queryAllSync(db: Database): NegotiationItem[] {
  const stmt = db.prepare(`
    SELECT
      id, client_name, contract_number, type, calc_date,
      monthly_fee, days_count, fine_amount, interest_amount,
      proportional_amount, total_amount, summary_text, status, notes, created_at
    FROM negotiations
    WHERE type IN ('fidelity', 'negotiation')
    ORDER BY created_at DESC, rowid DESC
  `);

  const items: NegotiationItem[] = [];
  try {
    while (stmt.step()) {
      const row = stmt.getAsObject();
      const type = normalizeType(row.type);
      if (!type) continue;

      items.push({
        id: String(row.id),
        clientName: row.client_name ? String(row.client_name) : undefined,
        contractNumber: row.contract_number ? String(row.contract_number) : undefined,
        type,
        date: String(row.calc_date),
        details: {
          monthlyFee: row.monthly_fee !== null && row.monthly_fee !== undefined ? Number(row.monthly_fee) : undefined,
          daysCount: row.days_count !== null && row.days_count !== undefined ? Number(row.days_count) : undefined,
          fineAmount: row.fine_amount !== null && row.fine_amount !== undefined ? Number(row.fine_amount) : undefined,
          interestAmount:
            row.interest_amount !== null && row.interest_amount !== undefined
              ? Number(row.interest_amount)
              : undefined,
          proportionalAmount:
            row.proportional_amount !== null && row.proportional_amount !== undefined
              ? Number(row.proportional_amount)
              : undefined,
          totalAmount: Number(row.total_amount) || 0,
          summaryText: String(row.summary_text || ''),
        },
        status: normalizeStatus(row.status),
        notes: row.notes ? String(row.notes) : undefined,
        createdAt: row.created_at ? String(row.created_at) : undefined,
      });
    }
  } finally {
    stmt.free();
  }

  return items;
}

export async function getAllNegotiations(): Promise<NegotiationItem[]> {
  const db = await getDatabase();
  return queryAllSync(db);
}

export async function insertNegotiation(
  itemData: Omit<NegotiationItem, 'id' | 'createdAt'>
): Promise<NegotiationItem> {
  const db = await getDatabase();
  const newItem: NegotiationItem = {
    ...itemData,
    id: `neg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  };
  insertRowSync(db, newItem);
  await persistDatabase(db);
  return newItem;
}

export async function updateNegotiationStatus(
  id: string,
  status: NegotiationStatus
): Promise<void> {
  const db = await getDatabase();
  db.run('UPDATE negotiations SET status = ? WHERE id = ?', [status, id]);
  await persistDatabase(db);
}

export async function deleteNegotiation(id: string): Promise<void> {
  const db = await getDatabase();
  db.run('DELETE FROM negotiations WHERE id = ?', [id]);
  await persistDatabase(db);
}

export async function clearAllNegotiations(): Promise<void> {
  const db = await getDatabase();
  db.run('DELETE FROM negotiations');
  await persistDatabase(db);
}

export async function seedSampleNegotiations(): Promise<NegotiationItem[]> {
  const db = await getDatabase();
  for (const sample of INITIAL_SAMPLE_DATA) {
    insertRowSync(db, sample);
  }
  await persistDatabase(db);
  return queryAllSync(db);
}

export async function exportSqliteDatabaseFile(): Promise<Uint8Array> {
  const db = await getDatabase();
  return db.export();
}

export async function importSqliteDatabaseFile(bytes: Uint8Array): Promise<NegotiationItem[]> {
  const SQL = await getSqlStatic();
  const candidate = new SQL.Database(bytes);

  try {
    // Verify it contains a valid negotiations table
    const tableCheck = candidate.exec(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='negotiations'"
    );
    if (!tableCheck.length || !tableCheck[0].values.length) {
      throw new Error('O arquivo selecionado não contém a tabela "negotiations".');
    }

    // Read valid rows and recreate clean schema
    const importedRows = queryAllSync(candidate);

    const db = await getDatabase();
    db.run('DELETE FROM negotiations');
    for (const row of importedRows) {
      insertRowSync(db, row);
    }
    await persistDatabase(db);
    return queryAllSync(db);
  } finally {
    candidate.close();
  }
}

export async function getDatabaseMeta(): Promise<SqliteMeta> {
  const db = await getDatabase();
  const versionRes = db.exec('SELECT sqlite_version()');
  const countRes = db.exec("SELECT COUNT(*) FROM negotiations WHERE type IN ('fidelity', 'negotiation')");
  const bytes = db.export();

  const sqliteVersion = versionRes[0]?.values[0]?.[0]
    ? String(versionRes[0].values[0][0])
    : '3.x';
  const rowCount = countRes[0]?.values[0]?.[0]
    ? Number(countRes[0].values[0][0])
    : 0;

  return {
    sqliteVersion,
    sizeBytes: bytes.byteLength,
    rowCount,
    persistedInIndexedDB: indexedDBAvailable,
  };
}
