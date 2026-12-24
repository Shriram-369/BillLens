import React from 'react';
import { Loader2 } from 'lucide-react';

export default function LoadingSpinner({ message = 'Processing...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <Loader2 className="h-10 w-10 animate-spin text-teal-600" />
      <p className="mt-4 text-sm font-medium text-slate-700">{message}</p>
    </div>
  );
}
