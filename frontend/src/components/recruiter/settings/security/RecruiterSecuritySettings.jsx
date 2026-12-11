import RecruiterPasswordForm from './RecruiterPasswordForm';
import RecruiterTwoFactorSettings from './RecruiterTwoFactorSettings';

export default function RecruiterSecuritySettings({ onUpdatePassword }) {
  return (
    <div className="space-y-6 flex-1">
      <RecruiterPasswordForm onUpdatePassword={onUpdatePassword} />
      <RecruiterTwoFactorSettings />
    </div>
  );
}
