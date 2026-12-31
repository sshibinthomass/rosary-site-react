import React, { useEffect, useMemo, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { getLimitedPlants } from '../services/limitedService';
import { getAllOrders } from '../services/orderService';
import { getAllProducts } from '../services/productService';
import { resolveImageUrl } from '../utils/imageCompressor';
import { useAdminNameDisplay } from '../hooks/useAdminNameDisplay';
import {
  buildPlantStats,
  filterOrdersForPlantAnalysis,
} from '../utils/plantAnalysis';

const STATUS_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
];

const TIMEFRAME_OPTIONS = [
  {
    value: 'overall',
    label: 'Overall',
    summary: 'All matching orders',
    emptyState: 'No plants found for the selected statuses.',
  },
  {
    value: 'monthly',
    label: 'Monthly',
    summary: 'Current month',
    emptyState: 'No plants found for the selected statuses in the current month.',
  },
  {
    value: 'weekly',
    label: 'Weekly',
    summary: 'Current week',
    emptyState: 'No plants found for the selected statuses in the current week.',
  },
  {
    value: 'daily',
    label: 'Daily',
    summary: 'Today',
    emptyState: 'No plants found for the selected statuses today.',
  },
  {
    value: 'custom',
    label: 'Custom range',
    summary: 'Choose a date range',
    emptyState: 'Choose a start date or end date to see plant analysis.',
  },
];

const PURCHASE_FILTER_OPTIONS = [
  {
    value: 'bought',
    label: 'Bought',
    emptyState: 'No bought plants found for the selected filters.',
  },
  {
    value: 'unbought',
    label: 'Unbought',
    emptyState: 'No unbought plants found for the selected filters.',
  },
];

const AVAILABILITY_FILTER_OPTIONS = [
  { value: 'all', label: 'All availability' },
  { value: 'available', label: 'Available' },
  { value: 'unavailable', label: 'Unavailable' },
];

function formatSelectedDate(dateString) {
  if (!dateString) return '';

  const [year, month, day] = dateString.split('-').map(Number);
  const date = new Date(year, month - 1, day);

  return date.toLocaleDateString('en-IN', { dateStyle: 'medium' });
}

function getAvailabilityLabel(plant) {
  if (plant.available === false) return 'Unavailable';
  if (plant.available === true) return 'Available';
  return 'Unknown';
}

function getAvailabilityBadgeClass(plant) {
  if (plant.available === false) {
    return 'bg-red-500/10 text-red-500 border-red-500/20';
  }

  if (plant.available === true) {
    return 'bg-[var(--color-forest)]/10 text-[var(--color-forest)] border-[var(--color-forest)]/20';
  }

  return 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)] border-[var(--border-color)]';
}

export default function AdminPlantAnalysis({ embedded = false }) {
  const { nameDisplay } = useAdminNameDisplay();
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedStatuses, setSelectedStatuses] = useState(['all']);
  const [selectedPurchaseFilter, setSelectedPurchaseFilter] = useState('bought');
  const [selectedAvailabilityFilter, setSelectedAvailabilityFilter] = useState('all');
  const [selectedTimeframe, setSelectedTimeframe] = useState('overall');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [error, setError] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const [orderData, productData, limitedPlantData] = await Promise.all([
          getAllOrders(),
          getAllProducts(),
          getLimitedPlants({ availableOnly: false }),
        ]);

        setOrders(orderData);
        setProducts([...productData, ...limitedPlantData]);
      } catch (err) {
        console.error('Failed to load orders for plant analysis', err);
        setError('Failed to load plant analysis. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  const toggleStatus = (value) => {
    if (value === 'all') {
      setSelectedStatuses(['all']);
      return;
    }

    setSelectedStatuses((prev) => {
      const withoutAll = prev.filter((status) => status !== 'all');
      if (withoutAll.includes(value)) {
        const next = withoutAll.filter((status) => status !== value);
        return next.length === 0 ? ['all'] : next;
      }

      return [...withoutAll, value];
    });
  };

  const activeStatuses = useMemo(() => {
    if (selectedStatuses.includes('all')) {
      return null;
    }

    return selectedStatuses;
  }, [selectedStatuses]);

  const selectedTimeframeOption = useMemo(() => {
    return TIMEFRAME_OPTIONS.find((option) => option.value === selectedTimeframe) || TIMEFRAME_OPTIONS[0];
  }, [selectedTimeframe]);

  const selectedPurchaseFilterOption = useMemo(() => {
    return PURCHASE_FILTER_OPTIONS.find((option) => option.value === selectedPurchaseFilter) || PURCHASE_FILTER_OPTIONS[0];
  }, [selectedPurchaseFilter]);

  const selectedAvailabilityFilterOption = useMemo(() => {
    return AVAILABILITY_FILTER_OPTIONS.find((option) => option.value === selectedAvailabilityFilter) || AVAILABILITY_FILTER_OPTIONS[0];
  }, [selectedAvailabilityFilter]);

  const isInvalidCustomRange = useMemo(() => {
    return (
      selectedTimeframe === 'custom'
      && Boolean(customStartDate)
      && Boolean(customEndDate)
      && customStartDate > customEndDate
    );
  }, [selectedTimeframe, customStartDate, customEndDate]);

  const isMissingCustomRange = selectedTimeframe === 'custom' && !customStartDate && !customEndDate;

  const selectedRangeSummary = useMemo(() => {
    if (selectedTimeframe !== 'custom') {
      return selectedTimeframeOption.summary;
    }

    if (customStartDate && customEndDate) {
      if (customStartDate === customEndDate) {
        return formatSelectedDate(customStartDate);
      }

      return `${formatSelectedDate(customStartDate)} to ${formatSelectedDate(customEndDate)}`;
    }

    if (customStartDate) {
      return `From ${formatSelectedDate(customStartDate)}`;
    }

    if (customEndDate) {
      return `Up to ${formatSelectedDate(customEndDate)}`;
    }

    return selectedTimeframeOption.summary;
  }, [selectedTimeframe, selectedTimeframeOption.summary, customStartDate, customEndDate]);

  const emptyStateMessage = useMemo(() => {
    if (selectedTimeframe !== 'custom') {
      if (selectedAvailabilityFilter !== 'all') {
        return `No ${selectedAvailabilityFilterOption.label.toLowerCase()} ${selectedPurchaseFilterOption.label.toLowerCase()} plants found for the selected filters.`;
      }

      return selectedPurchaseFilterOption.emptyState || selectedTimeframeOption.emptyState;
    }

    if (isInvalidCustomRange) {
      return 'End date should be on or after the start date.';
    }

    if (!customStartDate && !customEndDate) {
      return selectedTimeframeOption.emptyState;
    }

    if (selectedAvailabilityFilter !== 'all') {
      return `No ${selectedAvailabilityFilterOption.label.toLowerCase()} ${selectedPurchaseFilterOption.label.toLowerCase()} plants found for this date range.`;
    }

    return `No ${selectedPurchaseFilterOption.label.toLowerCase()} plants found for this date range.`;
  }, [
    selectedTimeframe,
    selectedTimeframeOption.emptyState,
    selectedPurchaseFilterOption.emptyState,
    selectedPurchaseFilterOption.label,
    selectedAvailabilityFilter,
    selectedAvailabilityFilterOption.label,
    customStartDate,
    customEndDate,
    isInvalidCustomRange,
  ]);

  const filteredOrders = useMemo(() => {
    if (isInvalidCustomRange) {
      return [];
    }

    return filterOrdersForPlantAnalysis(
      orders,
      activeStatuses,
      selectedTimeframe,
      new Date(),
      {
        startDate: customStartDate,
        endDate: customEndDate,
      }
    );
  }, [orders, activeStatuses, selectedTimeframe, customStartDate, customEndDate, isInvalidCustomRange]);

  const plantStats = useMemo(() => {
    if (isMissingCustomRange || isInvalidCustomRange) {
      return [];
    }

    return buildPlantStats(filteredOrders, products, {
      purchaseFilter: selectedPurchaseFilter,
      availabilityFilter: selectedAvailabilityFilter,
      nameDisplay,
    });
  }, [
    filteredOrders,
    products,
    selectedPurchaseFilter,
    selectedAvailabilityFilter,
    nameDisplay,
    isMissingCustomRange,
    isInvalidCustomRange,
  ]);

  const totalQuantityAll = plantStats.reduce((sum, plant) => sum + plant.totalQuantity, 0);

  return (
    <div className={embedded ? '' : 'animate-fade-in pb-20'}>
      {!embedded && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-xl font-semibold text-[var(--color-forest)]">Plant analysis</h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              View how many of each plant has been sold, filtered by order status and timeframe.
            </p>
          </div>
          <NavLink to="/admin" className="btn btn-secondary text-sm">
            &larr; Back
          </NavLink>
        </div>
      )}

      <div className="card p-4 mb-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Order status</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Multi-select to include multiple statuses in the analysis.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {STATUS_OPTIONS.map((status) => {
              const isActive = selectedStatuses.includes(status.value);
              return (
                <button
                  key={status.value}
                  type="button"
                  onClick={() => toggleStatus(status.value)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                    isActive
                      ? 'bg-[var(--color-forest)] text-white border-[var(--color-forest)] shadow-sm'
                      : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-[var(--border-color)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {status.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="card p-4 mb-4">
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Purchase filter</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Switch between bought plants and plants with no matching orders.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {PURCHASE_FILTER_OPTIONS.map((option) => {
                const isActive = selectedPurchaseFilter === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setSelectedPurchaseFilter(option.value)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                      isActive
                        ? 'bg-[var(--color-forest)] text-white border-[var(--color-forest)] shadow-sm'
                        : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-[var(--border-color)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Availability</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Filter the current plant list by available or unavailable catalog status.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {AVAILABILITY_FILTER_OPTIONS.map((option) => {
                const isActive = selectedAvailabilityFilter === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setSelectedAvailabilityFilter(option.value)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                      isActive
                        ? 'bg-[var(--color-forest)] text-white border-[var(--color-forest)] shadow-sm'
                        : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-[var(--border-color)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="card p-4 mb-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Timeframe</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Switch between preset periods or choose a custom date range for any day, week, or month.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {TIMEFRAME_OPTIONS.map((option) => {
              const isActive = selectedTimeframe === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setSelectedTimeframe(option.value)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                    isActive
                      ? 'bg-[var(--color-forest)] text-white border-[var(--color-forest)] shadow-sm'
                      : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-[var(--border-color)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        {selectedTimeframe === 'custom' && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wide text-[var(--text-secondary)] mb-1">
                Start date
              </label>
              <input
                type="date"
                value={customStartDate}
                onChange={(event) => setCustomStartDate(event.target.value)}
                className="input text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium uppercase tracking-wide text-[var(--text-secondary)] mb-1">
                End date
              </label>
              <input
                type="date"
                value={customEndDate}
                onChange={(event) => setCustomEndDate(event.target.value)}
                className="input text-sm"
              />
            </div>
          </div>
        )}
      </div>

      <div className="card p-4 mb-4">
        <div className="mb-3">
          <p className="text-xs text-[var(--text-secondary)] uppercase tracking-wide mb-1">
            Current period
          </p>
          <p className="text-sm font-medium text-[var(--text-primary)]">
            {selectedRangeSummary}
          </p>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            {selectedPurchaseFilterOption.label} plants
            {selectedAvailabilityFilter !== 'all' ? ` / ${selectedAvailabilityFilterOption.label}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap gap-4 text-sm">
          <div>
            <p className="text-xs text-[var(--text-secondary)] uppercase tracking-wide mb-1">
              Plants counted
            </p>
            <p className="text-base font-semibold text-[var(--text-primary)]">
              {plantStats.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--text-secondary)] uppercase tracking-wide mb-1">
              Total quantity
            </p>
            <p className="text-base font-semibold text-[var(--text-primary)]">
              {totalQuantityAll}
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--text-secondary)] uppercase tracking-wide mb-1">
              Orders matched
            </p>
            <p className="text-base font-semibold text-[var(--text-primary)]">
              {filteredOrders.length}
            </p>
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <div className="p-6 text-center text-[var(--text-secondary)] text-sm">
            Loading plant analysis...
          </div>
        ) : error ? (
          <div className="p-6 text-center text-red-500 text-sm">{error}</div>
        ) : plantStats.length === 0 ? (
          <div className="p-6 text-center text-[var(--text-secondary)] text-sm">
            {emptyStateMessage}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[var(--bg-tertiary)] text-[var(--text-secondary)] text-xs uppercase">
                <tr>
                  <th className="px-4 py-2 font-medium">Plant</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                  <th className="px-4 py-2 font-medium text-right">Total Qty</th>
                  <th className="px-4 py-2 font-medium text-right">Orders</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {plantStats.map((plant) => (
                  <tr key={plant.productId || plant.name}>
                    <td className="px-4 py-2">
                      <div className="flex items-center gap-3">
                        <img
                          src={resolveImageUrl(plant.imageUrl) || '/placeholder-plant.jpg'}
                          alt={plant.name}
                          className="w-12 h-12 rounded-lg object-cover bg-[var(--bg-tertiary)] flex-shrink-0"
                        />
                        <div className="flex flex-col min-w-0">
                          <span className="font-medium text-[var(--text-primary)]">
                            {plant.name}
                          </span>
                          {plant.productId && (
                            <span className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wide">
                              ID: {plant.productId}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2">
                      <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${getAvailabilityBadgeClass(plant)}`}>
                        {getAvailabilityLabel(plant)}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-right text-[var(--text-primary)]">
                      {plant.totalQuantity}
                    </td>
                    <td className="px-4 py-2 text-right text-[var(--text-secondary)]">
                      {plant.orderCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
