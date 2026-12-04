/**
 * Login form component - uses relative and alias imports
 */
import { UIButton } from '../ui/Button';
import { useAuth } from '@/hooks/useAuth';
import * as utils from '@/utils/validation';

export const LoginForm = () => {
  const { login } = useAuth();
  
  const handleSubmit = (email: string, password: string) => {
    if (utils.validateEmail(email)) {
      login(email, password);
    }
  };
  
  return (
    <form>
      <input type="email" />
      <input type="password" />
      <UIButton />
    </form>
  );
};
