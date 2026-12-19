import React from 'react';
import { Button, Input, Select } from '../ui';
import { CONTROLLED_COLORS } from '../../utils/constants';

export function ListingFilters({
  filters,
  categories = [],
  onChange,
  onClear,
}) {
  return (
    <div className="space-y-4">
      <Input
        label="Keyword"
        placeholder="e.g. wallet, MacBook, keys"
        maxLength={100}
        value={filters.q || ''}
        onChange={(e) => onChange('q', e.target.value)}
      />

      <Select
        label="Category"
        value={filters.category || ''}
        onChange={(e) => onChange('category', e.target.value)}
      >
        <option value="">All categories</option>
        {categories.map((c) => (
          <option key={c.id || c._id} value={c.slug || c.id || c._id}>
            {c.name}
          </option>
        ))}
      </Select>

      <Input
        label="City"
        placeholder="e.g. Hyderabad, Karachi"
        value={filters.city || ''}
        onChange={(e) => onChange('city', e.target.value)}
      />

      <Input
        label="Area / Neighbourhood"
        placeholder="e.g. Latifabad, Clifton"
        value={filters.area || ''}
        onChange={(e) => onChange('area', e.target.value)}
      />

      <Select
        label="Status"
        value={filters.status || ''}
        onChange={(e) => onChange('status', e.target.value)}
      >
        <option value="">Active & Claim pending (default)</option>
        <option value="active">Active only</option>
        <option value="claim_pending">Claim pending</option>
        <option value="resolved">Recently resolved</option>
        <option value="expired">Expired</option>
      </Select>

      <Select
        label="Colour"
        value={filters.color || ''}
        onChange={(e) => onChange('color', e.target.value)}
      >
        <option value="">Any colour</option>
        {CONTROLLED_COLORS.map((c) => (
          <option key={c} value={c}>
            {c.charAt(0).toUpperCase() + c.slice(1)}
          </option>
        ))}
      </Select>

      <div className="grid grid-cols-2 gap-2">
        <Input
          label="From date"
          type="date"
          value={filters.dateFrom || ''}
          onChange={(e) => onChange('dateFrom', e.target.value)}
        />
        <Input
          label="To date"
          type="date"
          value={filters.dateTo || ''}
          onChange={(e) => onChange('dateTo', e.target.value)}
        />
      </div>

      <Button variant="secondary" className="w-full" onClick={onClear}>
        Clear filters
      </Button>
    </div>
  );
}
