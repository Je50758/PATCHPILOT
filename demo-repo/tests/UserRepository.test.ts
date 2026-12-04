import { UserRepository } from '../src/repositories/UserRepository';

describe('UserRepository', () => {
  let repo: UserRepository;
  beforeEach(() => { repo = new UserRepository(); });

  it('findById throws for non-existent user', async () => {
    await expect(repo.findById('nonexistent-id')).rejects.toThrow();
  });

  it('exposes findByEmail method', () => {
    expect(typeof repo.findByEmail).toBe('function');
  });
});
