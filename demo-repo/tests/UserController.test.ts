import { UserController } from '../src/controllers/UserController';

describe('UserController', () => {
  let controller: UserController;
  beforeEach(() => { controller = new UserController(); });

  it('getProfileHandler is a function', () => {
    expect(typeof controller.getProfileHandler).toBe('function');
  });
  it('updateRoleHandler is a function', () => {
    expect(typeof controller.updateRoleHandler).toBe('function');
  });
});
