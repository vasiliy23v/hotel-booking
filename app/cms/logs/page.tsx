import { redirect } from 'next/navigation';

// Логи теперь — вкладка внутри CMS
export default function LogsRedirect() {
  redirect('/cms/dashboard');
}
