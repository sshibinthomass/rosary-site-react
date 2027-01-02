import { DELIVERY_RANGE_LABEL } from '../config/constants';
import { SITE_POLICY } from '../utils/sitePolicy';
import Icon from './Icon';

const TRUST_ROWS = [
  {
    key: 'bare-root',
    icon: 'sprout',
    tone: 'text-[var(--color-sage-700)] dark:text-[var(--color-sage-300)]',
    content: (
      <>
        <span className="font-semibold text-[var(--text-primary)]">Bare-root plant, no pot</span>
        {' '}(unless listing says so)
      </>
    ),
  },
  {
    key: 'delivery',
    icon: 'truck',
    tone: 'text-[var(--color-accent-700)] dark:text-[var(--color-accent-300)]',
    content: (
      <>
        <span className="font-semibold text-[var(--text-primary)]">Delivery {DELIVERY_RANGE_LABEL}</span>,
        {' '}confirmed on WhatsApp <span className="font-semibold text-[var(--text-primary)]">before you pay</span>
      </>
    ),
  },
  {
    key: 'payment',
    icon: 'check',
    tone: 'text-[var(--color-sage-700)] dark:text-[var(--color-sage-300)]',
    content: (
      <>
        <span className="font-semibold text-[var(--text-primary)]">No COD</span>
        {' '}— pay by UPI/netbanking after we confirm on WhatsApp
      </>
    ),
  },
  {
    key: 'damage',
    icon: 'heart',
    tone: 'text-[var(--color-sage-700)] dark:text-[var(--color-sage-300)]',
    content: (
      <>
        {SITE_POLICY.damageSupport.replacement} {SITE_POLICY.damageSupport.refund}
      </>
    ),
  },
];

export default function ProductTrustRows({ className = '' }) {
  return (
    <div
      className={`rounded-[24px] border border-[var(--border-color)] bg-[var(--bg-secondary)] px-4 py-1 ${className}`}
      aria-label="Order and delivery details"
    >
      <ul className="divide-y divide-[var(--border-color)]">
        {TRUST_ROWS.map((row) => (
          <li key={row.key} className="flex items-start gap-3 py-3 text-[13px] leading-snug text-[var(--text-secondary)]">
            <Icon name={row.icon} className={`mt-0.5 h-[17px] w-[17px] shrink-0 ${row.tone}`} />
            <span className="min-w-0 flex-1">{row.content}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
