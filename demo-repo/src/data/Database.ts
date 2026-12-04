export interface QueryResult {
  rows: unknown[];
  rowsAffected: number;
}

export class Database {
  private connectionString: string;
  private poolSize: number;

  constructor(connectionString: string = process.env.DATABASE_URL || 'sqlite:///app.db', poolSize: number = 5) {
    this.connectionString = connectionString;
    this.poolSize = poolSize;
  }

  async query(sql: string, params: unknown[] = []): Promise<unknown[]> {
    // Parameterized query — no string interpolation
    return Promise.resolve([]);
  }

  async transaction<T>(fn: (db: Database) => Promise<T>): Promise<T> {
    return fn(this);
  }
}
