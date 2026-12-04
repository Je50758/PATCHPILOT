import { AuthService } from '../services/AuthService';
import { UserRepository } from '../repositories/UserRepository';
import { validateRole } from '../utils/Validation';

interface Request {
  headers: Record<string, string>;
  params: Record<string, string>;
  body: Record<string, unknown>;
}
interface Response {
  json: (data: unknown) => void;
  status: (code: number) => Response;
}

const authService = new AuthService();
const userRepository = new UserRepository();

export class UserController {
  async getProfileHandler(req: Request, res: Response): Promise<void> {
    const token = req.headers['authorization']?.replace('Bearer ', '') || '';
    const isValid = await authService.verifySessionToken(token);
    if (!isValid) { res.status(401).json({ error: 'Unauthorized' }); return; }
    const user = await userRepository.findById(req.params.userId);
    res.json({ user });
  }

  async updateRoleHandler(req: Request, res: Response): Promise<void> {
    const token = req.headers['authorization']?.replace('Bearer ', '') || '';
    const isValid = await authService.verifySessionToken(token);
    if (!isValid) { res.status(401).json({ error: 'Unauthorized' }); return; }
    const { role } = req.body as { role: string };
    if (!validateRole(role)) { res.status(400).json({ error: 'Invalid role' }); return; }
    const updated = await userRepository.updateRole(req.params.userId, role);
    res.json({ user: updated });
  }
}
