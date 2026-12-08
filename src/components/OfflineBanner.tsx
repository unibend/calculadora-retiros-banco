import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export function OfflineBanner() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="mt-4 rounded-xl px-3.5 py-2.5 surface-subtle flex items-center gap-2.5 text-xs text-[var(--text-secondary)]"
    >
      <WifiOff
        className="w-4 h-4 text-[var(--accent-text)] shrink-0"
        aria-hidden="true"
      />
      <span>Sin conexión · Funcionando en modo offline desde caché local.</span>
    </div>
  );
}
