import type { ChangeEvent } from 'react';
import { FIELD } from './styles.ts';

export function TextArea({ label, value, onChange, required, rows = 2 }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  rows?: number;
}) {
  return (
    <label className="block text-sm">
      {label}
      <textarea
        className={FIELD}
        rows={rows}
        required={required}
        value={value}
        onChange={(e: ChangeEvent<HTMLTextAreaElement>) => onChange(e.target.value)}
      />
    </label>
  );
}
