import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { NewPasswordForm } from '../components/NewPasswordForm';

export default function ResetPasswordPage() {
  const { finishRecovery } = useAuth();

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f5f0eb] px-6">
      <div className="w-full max-w-sm">
        <h1 className="text-3xl font-bold text-center mb-2 tracking-tight">Polka</h1>
        <p className="text-center text-sm text-gray-500 mb-8">Придумай новый пароль</p>

        <NewPasswordForm
          submitLabel="Сохранить пароль"
          onDone={() => {
            toast.success('Пароль изменён');
            finishRecovery();
          }}
        />
      </div>
    </div>
  );
}
