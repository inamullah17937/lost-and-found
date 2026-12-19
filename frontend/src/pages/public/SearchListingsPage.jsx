import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Filter, PlusCircle, X } from 'lucide-react';
import { listingsApi } from '../../api/listings';
import { utilityApi } from '../../api/utility';
import { useDebounce } from '../../hooks/useDebounce';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { COPY } from '../../content/copy';
import { extractApiError } from '../../utils/formatters';
import {
  Button,
  CardGridSkeleton,
  Drawer,
  EmptyState,
  ErrorState,
  Pagination,
  Select,
} from '../../components/ui';
import { ListingCard } from '../../components/listings/ListingCard';
import { ListingFilters } from '../../components/listings/ListingFilters';

export default function SearchListingsPage({ type }) {
  const isLost = type === 'lost';
  useDocumentTitle(
    isLost ? 'Lost Listings' : 'Found Listings',
    `Browse privacy-safe ${type} item reports and search by keyword, category, city, and date.`
  );

  const [searchParams, setSearchParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [keywordInput, setKeywordInput] = useState(searchParams.get('q') || '');
  const debouncedKeyword = useDebounce(keywordInput, 400);
  const abortRef = useRef(null);

  const filters = useMemo(
    () => ({
      q: searchParams.get('q') || '',
      category: searchParams.get('category') || '',
      city: searchParams.get('city') || '',
      area: searchParams.get('area') || '',
      status: searchParams.get('status') || '',
      color: searchParams.get('color') || '',
      dateFrom: searchParams.get('dateFrom') || '',
      dateTo: searchParams.get('dateTo') || '',
      sort: searchParams.get('sort') || 'newest',
      page: Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1),
    }),
    [searchParams]
  );

  useEffect(() => {
    utilityApi.getCategories().then(setCategories).catch(() => {});
  }, []);

  // Sync keywordInput if URL query or listing type changes via navigation
  useEffect(() => {
    setKeywordInput(searchParams.get('q') || '');
  }, [type, searchParams]);

  // Sync URL q when debouncedKeyword changes
  useEffect(() => {
    const currentQ = searchParams.get('q') || '';
    if (debouncedKeyword !== currentQ) {
      const next = new URLSearchParams(searchParams);
      if (debouncedKeyword.trim()) next.set('q', debouncedKeyword.trim());
      else next.delete('q');
      next.set('page', '1');
      setSearchParams(next, { replace: true });
    }
  }, [debouncedKeyword, searchParams, setSearchParams]);

  const updateFilter = useCallback(
    (key, value) => {
      if (key === 'q') {
        setKeywordInput(value);
        return;
      }
      const next = new URLSearchParams(searchParams);
      if (value) next.set(key, value);
      else next.delete(key);
      if (key !== 'page') next.set('page', '1');
      setSearchParams(next);
    },
    [searchParams, setSearchParams]
  );

  const clearFilters = () => {
    setKeywordInput('');
    setSearchParams({});
  };

  const fetchResults = useCallback(async () => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError('');
    try {
      const params = {
        type,
        page: filters.page,
        limit: 12,
        sort: filters.sort,
      };
      if (filters.q) params.q = filters.q;
      if (filters.category) params.category = filters.category;
      if (filters.city) params.city = filters.city;
      if (filters.area) params.area = filters.area;
      if (filters.status) params.status = filters.status;
      if (filters.color) params.color = filters.color;
      if (filters.dateFrom) params.dateFrom = filters.dateFrom;
      if (filters.dateTo) params.dateTo = filters.dateTo;

      const res = await listingsApi.search(params, controller.signal);
      setItems(res.data || []);
      setMeta(res.meta || { page: 1, limit: 12, total: 0, totalPages: 1 });
    } catch (err) {
      if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') return;
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [type, filters]);

  useEffect(() => {
    fetchResults();
    return () => abortRef.current?.abort();
  }, [fetchResults]);

  const activeFilterChips = [
    filters.q && { key: 'q', label: `Keyword: ${filters.q}` },
    filters.category && { key: 'category', label: `Category: ${filters.category}` },
    filters.city && { key: 'city', label: `City: ${filters.city}` },
    filters.area && { key: 'area', label: `Area: ${filters.area}` },
    filters.status && { key: 'status', label: `Status: ${filters.status.replace('_', ' ')}` },
    filters.color && { key: 'color', label: `Colour: ${filters.color}` },
    filters.dateFrom && { key: 'dateFrom', label: `From: ${filters.dateFrom}` },
    filters.dateTo && { key: 'dateTo', label: `To: ${filters.dateTo}` },
  ].filter(Boolean);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900">
            {isLost ? 'Lost Item Reports' : 'Found Item Reports'}
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            {isLost
              ? 'Help owners recover their belongings. Offer a match if you found any of these items.'
              : 'Browse items found by the community. Submit a private claim with verifying details if one belongs to you.'}
          </p>
        </div>

        <Link to={isLost ? '/report/lost' : '/report/found'}>
          <Button variant={isLost ? 'lost' : 'found'}>
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            {isLost ? 'Report Lost Item' : 'Report Found Item'}
          </Button>
        </Link>
      </div>

      <div className="flex flex-col gap-6 lg:flex-row">
        {/* Desktop Sidebar */}
        <aside aria-label="Search filters" className="hidden lg:block w-64 shrink-0">
          <div className="sticky top-20 rounded-2xl border border-neutral-200 bg-white p-5 shadow-card">
            <h2 className="mb-4 text-sm font-bold uppercase tracking-wider text-neutral-800">Filters</h2>
            <ListingFilters
              filters={{ ...filters, q: keywordInput }}
              categories={categories}
              onChange={updateFilter}
              onClear={clearFilters}
            />
          </div>
        </aside>

        {/* Results Column */}
        <div className="min-w-0 flex-1">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-3.5 shadow-card">
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                className="lg:hidden"
                onClick={() => setMobileFiltersOpen(true)}
              >
                <Filter className="h-4 w-4" aria-hidden="true" />
                Filters
              </Button>
              <span className="text-sm font-medium text-neutral-700">
                {loading ? 'Searching...' : `${meta.total || 0} listing(s) found`}
              </span>
            </div>

            <div className="w-44">
              <Select
                aria-label="Sort listings"
                value={filters.sort}
                onChange={(e) => updateFilter('sort', e.target.value)}
              >
                <option value="newest">Newest first</option>
                <option value="eventDate">Event date</option>
                {filters.q && <option value="relevance">Relevance</option>}
              </Select>
            </div>
          </div>

          {activeFilterChips.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {activeFilterChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => updateFilter(chip.key, '')}
                  className="inline-flex items-center gap-1 rounded-full bg-primary-50 px-3 py-1 text-xs font-medium text-primary-800 hover:bg-primary-100 cursor-pointer"
                >
                  <span>{chip.label}</span>
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ))}
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-semibold text-neutral-600 hover:underline cursor-pointer"
              >
                Clear all
              </button>
            </div>
          )}

          {loading ? (
            <CardGridSkeleton count={6} />
          ) : error ? (
            <ErrorState message={error} onRetry={fetchResults} />
          ) : items.length === 0 ? (
            <EmptyState
              title="No matching listings"
              description={COPY.empty.noSearchMatches}
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  {activeFilterChips.length > 0 && (
                    <Button variant="secondary" onClick={clearFilters}>
                      Try removing filters
                    </Button>
                  )}
                  <Link to="/report/lost">
                    <Button>Report your lost item</Button>
                  </Link>
                </div>
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((item) => (
                  <ListingCard key={item.id} listing={item} />
                ))}
              </div>
              <Pagination
                page={meta.page}
                totalPages={meta.totalPages}
                onPageChange={(p) => updateFilter('page', String(p))}
              />
            </>
          )}
        </div>
      </div>

      <Drawer
        open={mobileFiltersOpen}
        onClose={() => setMobileFiltersOpen(false)}
        title="Filter listings"
        side="left"
      >
        <ListingFilters
          filters={{ ...filters, q: keywordInput }}
          categories={categories}
          onChange={updateFilter}
          onClear={() => {
            clearFilters();
            setMobileFiltersOpen(false);
          }}
        />
      </Drawer>
    </div>
  );
}
