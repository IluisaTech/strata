import { useState } from 'react';
import { Button, ToastList, type ToastData } from '@iluisa/strata/kit';

const STACK: ToastData[] = [
  { id: 3, kind: 'success', message: 'Saved', detail: 'payments · 3 replicas' },
  { id: 2, kind: 'info', message: 'Queued behind 2 runs' },
  { id: 1, kind: 'failure', message: 'The deploy could not start.' },
];

export default function TheStack() {
  const [toasts, setToasts] = useState(STACK);
  if (toasts.length === 0) return <Button onClick={() => setToasts(STACK)}>Show the stack again</Button>;
  return (
    <ToastList
      className="w-80"
      live={false}
      toasts={toasts}
      onDismiss={(id) => setToasts((list) => list.filter((t) => t.id !== id))}
    />
  );
}
