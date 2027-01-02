import { useState } from 'react';
import { checkIndianPincode } from '../utils/pincodeCheck';
import Icon from './Icon';

export default function PincodeCheckBox({ className = '', id = 'pincode-check-input' }) {
  const [value, setValue] = useState('');
  const [result, setResult] = useState(null);

  const handleSubmit = (event) => {
    event.preventDefault();
    setResult(checkIndianPincode(value));
  };

  return (
    <div className={`rounded-[20px] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-3.5 ${className}`}>
      <form onSubmit={handleSubmit} className="flex items-center gap-2" noValidate>
        <label htmlFor={id} className="sr-only">
          Check delivery for your 6-digit Indian pincode
        </label>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={6}
          value={value}
          onChange={(event) => {
            const digitsOnly = event.target.value.replace(/\D/g, '').slice(0, 6);
            setValue(digitsOnly);
            if (result) setResult(null);
          }}
          placeholder="Enter 6-digit pincode"
          className="min-h-[44px] min-w-0 flex-1 rounded-full border border-[var(--border-color)] bg-[var(--bg-tertiary)] px-4 text-base text-[var(--text-primary)] outline-none transition-colors placeholder:text-[var(--text-secondary)] focus:border-[var(--color-terracotta)] md:text-sm"
        />
        <button
          type="submit"
          className="btn btn-secondary min-h-[44px] shrink-0 px-4 text-sm font-semibold"
        >
          Check
        </button>
      </form>
      {result && (
        <p
          role="status"
          className={`mt-2 flex items-start gap-1.5 text-xs leading-snug ${
            result.valid
              ? 'text-[var(--color-sage-800)] dark:text-[var(--color-sage-200)]'
              : 'text-[var(--color-accent-700)] dark:text-[var(--color-accent-300)]'
          }`}
        >
          <Icon name={result.valid ? 'check' : 'alert'} className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{result.message}</span>
        </p>
      )}
    </div>
  );
}
