import { useState, useEffect, useRef } from 'react';
import { useSettings } from '../context/SettingsContext';
import { updateSettings } from '../services/settingsService';
import { useToast } from '../context/ToastContext';
import { useAdminNameDisplay } from '../hooks/useAdminNameDisplay';
import {
  ADMIN_NAME_DISPLAY_OPTIONS,
  DEFAULT_ADMIN_NAME_DISPLAY,
} from '../utils/adminNameDisplay';
import {
  getAllPromoCodes,
  createPromoCode,
  updatePromoCode,
  deletePromoCode
} from '../services/promoService';
import { CURRENCY } from '../config/constants';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { storage } from '../config/firebaseStorage';
import { compressImage } from '../utils/imageCompressor';

function ToggleRow({ label, description, value, onChange, disabled }) {
  return (
    <div className="flex items-start justify-between gap-4 py-4 border-b border-[var(--border-color)] last:border-0">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-[var(--text-primary)]">{label}</p>
        <p className="text-xs text-[var(--text-secondary)] mt-0.5">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={value}
        disabled={disabled}
        onClick={() => onChange(!value)}
        className={`relative shrink-0 w-11 h-6 rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[var(--color-forest)] focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed
          ${value ? 'bg-[var(--color-forest)]' : 'bg-[var(--bg-tertiary)]'}`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200
            ${value ? 'translate-x-5' : 'translate-x-0'}`}
        />
      </button>
    </div>
  );
}

const EMPTY_FORM = {
  code: '',
  type: 'percentage',
  value: '',
  minOrderAmount: '',
  active: true,
  description: ''
};
export default function AdminSettingsPage() {
  const { settings, setSettings } = useSettings();
  const { nameDisplay, setNameDisplay } = useAdminNameDisplay();
  const { success: toastSuccess, error: toastError } = useToast();
  const [saving, setSaving] = useState(false);

  // Promo codes state
  const [promoCodes, setPromoCodes] = useState([]);
  const [promoLoading, setPromoLoading] = useState(true);
  const [showPromoForm, setShowPromoForm] = useState(false);
  const [editingCode, setEditingCode] = useState(null); // null = create, string = editing existing code key
  const [promoForm, setPromoForm] = useState(EMPTY_FORM);
  const [promoSaving, setPromoSaving] = useState(false);
  const [deletingCode, setDeletingCode] = useState(null);

  useEffect(() => {
    loadPromoCodes();
  }, []);

  async function loadPromoCodes() {
    setPromoLoading(true);
    try {
      const codes = await getAllPromoCodes();
      setPromoCodes(codes.sort((a, b) => a.code.localeCompare(b.code)));
    } catch {
      toastError('Failed to load promo codes');
    } finally {
      setPromoLoading(false);
    }
  }

  async function handleToggle(key, value) {
    setSaving(true);
    try {
      const next = { ...settings, [key]: value };
      await updateSettings({ [key]: value });
      setSettings(next);
      toastSuccess('Settings saved');
    } catch {
      toastError('Failed to save settings');
    } finally {
      setSaving(false);
    }
  }

  function openCreate() {
    setEditingCode(null);
    setPromoForm(EMPTY_FORM);
    setShowPromoForm(true);
  }

  function openEdit(promo) {
    setEditingCode(promo.code);
    setPromoForm({
      code: promo.code,
      type: promo.type,
      value: String(promo.value),
      minOrderAmount: String(promo.minOrderAmount || ''),
      active: promo.active,
      description: promo.description || ''
    });
    setShowPromoForm(true);
  }

  async function handlePromoSubmit(e) {
    e.preventDefault();
    if (!promoForm.code.trim()) return toastError('Code is required');
    if (!promoForm.value || isNaN(Number(promoForm.value)) || Number(promoForm.value) <= 0) {
      return toastError('Discount value must be a positive number');
    }
    if (promoForm.type === 'percentage' && Number(promoForm.value) > 100) {
      return toastError('Percentage discount cannot exceed 100%');
    }

    setPromoSaving(true);
    try {
      if (editingCode) {
        await updatePromoCode(editingCode, {
          type: promoForm.type,
          value: Number(promoForm.value),
          minOrderAmount: Number(promoForm.minOrderAmount) || 0,
          active: promoForm.active,
          description: promoForm.description
        });
        toastSuccess('Promo code updated');
      } else {
        const existing = promoCodes.find(p => p.code === promoForm.code.toUpperCase().trim());
        if (existing) return toastError('A promo code with this name already exists');
        await createPromoCode(promoForm);
        toastSuccess('Promo code created');
      }
      setShowPromoForm(false);
      await loadPromoCodes();
    } catch {
      toastError('Failed to save promo code');
    } finally {
      setPromoSaving(false);
    }
  }

  async function handleToggleActive(promo) {
    try {
      await updatePromoCode(promo.code, { active: !promo.active });
      setPromoCodes(prev =>
        prev.map(p => p.code === promo.code ? { ...p, active: !p.active } : p)
      );
    } catch {
      toastError('Failed to update promo code');
    }
  }

  async function handleDelete(code) {
    setDeletingCode(code);
    try {
      await deletePromoCode(code);
      setPromoCodes(prev => prev.filter(p => p.code !== code));
      toastSuccess('Promo code deleted');
    } catch {
      toastError('Failed to delete promo code');
    } finally {
      setDeletingCode(null);
    }
  }

  return (
    <div className="animate-fade-in pb-20 max-w-2xl space-y-8">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-[var(--color-forest)]">Site Settings</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Configure what is shown to customers on the home page.
        </p>
      </div>

      {/* Per-admin Plant Name Display */}
      <div className="card p-5 space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-secondary)] uppercase tracking-wide">
            Plant name display (only for you)
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Choose which plant name is shown to you in admin pages. The internal name is
            admin-only and is never shown to customers, stored on orders/cart, or printed
            on customer invoices. Saved per admin account on this browser only.
          </p>
        </div>
        <div
          className="grid grid-cols-1 sm:grid-cols-3 gap-2"
          role="radiogroup"
          aria-label="Plant name display (only for you)"
        >
          {ADMIN_NAME_DISPLAY_OPTIONS.map((option) => {
            const isSelected = nameDisplay === option.value;
            return (
              <label
                key={option.value}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border text-sm cursor-pointer transition-colors ${
                  isSelected
                    ? 'border-[var(--color-forest)] bg-[var(--color-forest)]/10 text-[var(--color-forest)] font-medium'
                    : 'border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]'
                }`}
              >
                <input
                  type="radio"
                  name="adminNameDisplay"
                  value={option.value}
                  checked={isSelected}
                  onChange={() => setNameDisplay(option.value)}
                  className="accent-[var(--color-forest)]"
                />
                <span>
                  {option.label}
                  {option.value === DEFAULT_ADMIN_NAME_DISPLAY && (
                    <span className="text-xs text-[var(--text-secondary)] font-normal ml-1">
                      (default)
                    </span>
                  )}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Display Settings */}
      <div className="card p-5">
        <h2 className="text-sm font-semibold text-[var(--text-secondary)] uppercase tracking-wide mb-1">
          Home Page
        </h2>
        <ToggleRow
          label="Show plant description"
          description="When off, the 'About this plant' section is hidden in the quick-view modal on the home page. Reduces data sent to customers."
          value={settings.showPlantDescription}
          onChange={(v) => handleToggle('showPlantDescription', v)}
          disabled={saving}
        />
      </div>

      {/* Promo Codes master toggle */}
      <div className="card p-5">
        <h2 className="text-sm font-semibold text-[var(--text-secondary)] uppercase tracking-wide mb-1">
          Promotions
        </h2>
        <ToggleRow
          label="Enable promo codes"
          description="When off, the promo code input is hidden from the cart page and no discounts can be applied by customers. Existing promo codes are preserved."
          value={settings.promoCodesEnabled ?? true}
          onChange={(v) => handleToggle('promoCodesEnabled', v)}
          disabled={saving}
        />
      </div>

      {/* Promo Codes */}
      <div className="card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-secondary)] uppercase tracking-wide">
              Promo Codes
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Create and manage discount codes for customers.
            </p>
          </div>
          <button
            onClick={openCreate}
            className="btn btn-primary text-sm px-3 py-1.5"
          >
            + New Code
          </button>
        </div>

        {/* Create / Edit Form */}
        {showPromoForm && (
          <form
            onSubmit={handlePromoSubmit}
            className="border border-[var(--border-color)] rounded-xl p-4 space-y-3 bg-[var(--bg-tertiary)] animate-fade-in"
          >
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              {editingCode ? `Edit: ${editingCode}` : 'New Promo Code'}
            </h3>

            {/* Code */}
            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)]/70 mb-1">
                Promo Code <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={promoForm.code}
                onChange={(e) => setPromoForm(p => ({ ...p, code: e.target.value.toUpperCase() }))}
                className="input text-sm uppercase"
                placeholder="e.g. SAVE20"
                disabled={!!editingCode}
                required
              />
              {editingCode && (
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">Code key cannot be changed after creation.</p>
              )}
            </div>

            {/* Description */}
            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)]/70 mb-1">
                Description (internal label)
              </label>
              <input
                type="text"
                value={promoForm.description}
                onChange={(e) => setPromoForm(p => ({ ...p, description: e.target.value }))}
                className="input text-sm"
                placeholder="e.g. Summer sale 20%"
              />
            </div>

            {/* Type + Value */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--text-primary)]/70 mb-1">
                  Discount Type <span className="text-red-500">*</span>
                </label>
                <select
                  value={promoForm.type}
                  onChange={(e) => setPromoForm(p => ({ ...p, type: e.target.value }))}
                  className="input text-sm"
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="amount">Fixed Amount ({CURRENCY})</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-primary)]/70 mb-1">
                  {promoForm.type === 'percentage' ? 'Discount %' : `Discount ${CURRENCY}`}
                  <span className="text-red-500"> *</span>
                </label>
                <input
                  type="number"
                  min="1"
                  max={promoForm.type === 'percentage' ? '100' : undefined}
                  step="1"
                  value={promoForm.value}
                  onChange={(e) => setPromoForm(p => ({ ...p, value: e.target.value }))}
                  className="input text-sm"
                  placeholder={promoForm.type === 'percentage' ? 'e.g. 10' : 'e.g. 50'}
                  required
                />
              </div>
            </div>

            {/* Minimum Order Amount */}
            <div>
              <label className="block text-xs font-medium text-[var(--text-primary)]/70 mb-1">
                Minimum Order Amount ({CURRENCY})
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={promoForm.minOrderAmount}
                onChange={(e) => setPromoForm(p => ({ ...p, minOrderAmount: e.target.value }))}
                className="input text-sm"
                placeholder="e.g. 500 (leave 0 for no minimum)"
              />
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Customer's cart must be at least this amount to use the code.
              </p>
            </div>

            {/* Active toggle */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                role="switch"
                aria-checked={promoForm.active}
                onClick={() => setPromoForm(p => ({ ...p, active: !p.active }))}
                className={`relative shrink-0 w-10 h-5 rounded-full transition-colors duration-200
                  ${promoForm.active ? 'bg-[var(--color-forest)]' : 'bg-[var(--bg-secondary)] border border-[var(--border-color)]'}`}
              >
                <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform duration-200
                  ${promoForm.active ? 'translate-x-5' : 'translate-x-0'}`} />
              </button>
              <span className="text-sm text-[var(--text-primary)]">
                {promoForm.active ? 'Active (customers can use this code)' : 'Inactive (code is disabled)'}
              </span>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowPromoForm(false)}
                className="btn btn-secondary flex-1 text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={promoSaving}
                className="btn btn-primary flex-1 text-sm flex items-center justify-center gap-2"
              >
                {promoSaving ? (
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : editingCode ? 'Save Changes' : 'Create Code'}
              </button>
            </div>
          </form>
        )}

        {/* Promo Codes List */}
        {promoLoading ? (
          <div className="flex justify-center py-6">
            <span className="w-6 h-6 border-2 border-[var(--color-forest)]/30 border-t-[var(--color-forest)] rounded-full animate-spin" />
          </div>
        ) : promoCodes.length === 0 ? (
          <p className="text-center text-sm text-[var(--text-secondary)] py-6">
            No promo codes yet. Create one above.
          </p>
        ) : (
          <div className="space-y-2">
            {promoCodes.map((promo) => (
              <div
                key={promo.code}
                className="flex items-center gap-3 p-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)]"
              >
                {/* Active dot */}
                <span className={`w-2 h-2 rounded-full shrink-0 ${promo.active ? 'bg-green-500' : 'bg-[var(--text-secondary)]/30'}`} />

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-mono font-semibold text-[var(--text-primary)]">{promo.code}</span>
                    <span className={`text-xs px-1.5 py-0.5 rounded font-medium
                      ${promo.type === 'percentage'
                        ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
                        : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'}`}>
                      {promo.type === 'percentage' ? `${promo.value}% off` : `${CURRENCY}${promo.value} off`}
                    </span>
                    {promo.minOrderAmount > 0 && (
                      <span className="text-xs text-[var(--text-secondary)]">
                        min {CURRENCY}{promo.minOrderAmount?.toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>
                  {promo.description && (
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5 truncate">{promo.description}</p>
                  )}
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    Used {promo.usageCount || 0} time{promo.usageCount !== 1 ? 's' : ''}
                  </p>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 shrink-0">
                  {/* Toggle active */}
                  <button
                    onClick={() => handleToggleActive(promo)}
                    className={`text-xs px-2 py-1 rounded-md font-medium transition-colors
                      ${promo.active
                        ? 'text-green-700 bg-green-100 hover:bg-green-200 dark:text-green-300 dark:bg-green-900/30 dark:hover:bg-green-900/50'
                        : 'text-[var(--text-secondary)] bg-[var(--bg-tertiary)] hover:bg-[var(--border-color)]'}`}
                    title={promo.active ? 'Deactivate' : 'Activate'}
                  >
                    {promo.active ? 'Active' : 'Off'}
                  </button>

                  {/* Edit */}
                  <button
                    onClick={() => openEdit(promo)}
                    className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors px-1"
                    title="Edit"
                  >
                    ✏️
                  </button>

                  {/* Delete */}
                  <button
                    onClick={() => handleDelete(promo.code)}
                    disabled={deletingCode === promo.code}
                    className="text-xs text-red-500 hover:text-red-700 transition-colors px-1 disabled:opacity-50"
                    title="Delete"
                  >
                    {deletingCode === promo.code ? (
                      <span className="w-3 h-3 border border-red-500 border-t-transparent rounded-full animate-spin inline-block" />
                    ) : '🗑️'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
