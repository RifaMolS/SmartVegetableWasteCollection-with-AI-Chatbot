import AuthScreen from '../layouts/AuthScreen';

export default function Register({ onSession }) {
  return <AuthScreen mode="register" onSession={onSession} />;
}
