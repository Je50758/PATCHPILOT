import { Database } from '../data/Database';

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  role: string;
  lastLogin: number | null;
  createdAt: number;
}

export class UserRepository {
  private db: Database;

  constructor() {
    this.db = new Database();
  }

  async findById(id: string): Promise<UserRecord> {
    const rows = await this.db.query('SELECT * FROM users WHERE id = ?', [id]);
    if (!rows.length) throw new Error(`User not found: ${id}`);
    return rows[0] as UserRecord;
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    const rows = await this.db.query('SELECT * FROM users WHERE email = ?', [email]);
    return rows.length ? (rows[0] as UserRecord) : null;
  }

  async updateLastLogin(id: string): Promise<void> {
    await this.db.query('UPDATE users SET lastLogin = ? WHERE id = ?', [Date.now(), id]);
  }

  async updateRole(id: string, role: string): Promise<UserRecord> {
    await this.db.query('UPDATE users SET role = ? WHERE id = ?', [role, id]);
    return this.findById(id);
  }

  async create(user: Omit<UserRecord, 'createdAt'>): Promise<UserRecord> {
    const created = { ...user, createdAt: Date.now() };
    await this.db.query(
      'INSERT INTO users (id, email, name, role, lastLogin, createdAt) VALUES (?, ?, ?, ?, ?, ?)',
      [created.id, created.email, created.name, created.role, created.lastLogin, created.createdAt]
    );
    return created;
  }
}
