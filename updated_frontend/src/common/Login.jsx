import AuthScreen from '../layouts/AuthScreen';

export default function Login({ onSession }) {
  return <AuthScreen mode="login" onSession={onSession} />;
}
