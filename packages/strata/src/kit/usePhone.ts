/**
 * Below 640 px the rail is a drawer and a flyout is a sheet.
 *
 * Its own module so the shell can ask the question without pulling the
 * `Flyout` itself into the first paint (the overlays are lazy chunks).
 */
import { useEffect, useState } from 'react';

export function usePhone(): boolean {
  const query = '(max-width: 640px)';
  const [phone, setPhone] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia(query);
    const on = () => setPhone(mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  return phone;
}
