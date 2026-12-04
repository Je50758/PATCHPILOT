/**
 * Main App component
 */
import { LoginForm } from '@components/LoginForm';
import { Button } from './components/Button';

export default function App() {
  return (
    <div>
      <h1>App</h1>
      <LoginForm />
      <Button />
    </div>
  );
}
