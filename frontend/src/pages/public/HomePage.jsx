import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ChevronDown, FileText, Handshake, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { listingsApi } from '../../api/listings';
import { utilityApi } from '../../api/utility';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { COPY } from '../../content/copy';
import { extractApiError } from '../../utils/formatters';
import { Button, Card, CardGridSkeleton, EmptyState, ErrorState } from '../../components/ui';
import { ListingCard } from '../../components/listings/ListingCard';

export default function HomePage() {
  useDocumentTitle('Home', COPY.brand.tagline);
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [searchType, setSearchType] = useState('lost');
  const [categories, setCategories] = useState([]);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [cats, items] = await Promise.all([utilityApi.getCategories(), listingsApi.getRecent()]);
      setCategories(cats || []);
      setRecent(items || []);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleQuickSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    navigate(`/${searchType}?${params.toString()}`);
  };

  const steps = [
    {
      icon: FileText,
      title: '1. Report',
      desc: 'Publish a lost or found listing in under 3 minutes. Private clues stay hidden from the public.',
    },
    {
      icon: Sparkles,
      title: '2. Search & Match',
      desc: 'Browse privacy-safe listings or review unconfirmed rule-based possible matches.',
    },
    {
      icon: CheckCircle2,
      title: '3. Claim Privately',
      desc: 'Owners verify ownership privately by describing non-public marks, contents, or details.',
    },
    {
      icon: Handshake,
      title: '4. Return Safely',
      desc: 'Coordinate a public handover in private in-app chat and both confirm when complete.',
    },
  ];

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary-800 via-primary-700 to-secondary-700 text-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Privacy-first lost & found recovery
            </span>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
              {COPY.brand.tagline}
            </h1>
            <p className="mt-4 text-base text-primary-100 sm:text-lg">
              Report lost belongings, publish found items with hidden verification clues, and reconnect
              safely without ever publishing your phone number or email.
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link to="/report/lost">
                <Button variant="lost" size="lg">
                  I Lost Something
                </Button>
              </Link>
              <Link to="/report/found">
                <Button variant="found" size="lg">
                  I Found Something
                </Button>
              </Link>
            </div>

            {/* Quick Search */}
            <form
              onSubmit={handleQuickSearch}
              className="mx-auto mt-8 flex max-w-2xl flex-col gap-2 rounded-2xl bg-white p-2 shadow-elevated sm:flex-row"
            >
              <label htmlFor="home-search-type" className="sr-only">
                Listing type
              </label>
              <div className="relative shrink-0">
                <select
                  id="home-search-type"
                  value={searchType}
                  onChange={(e) => setSearchType(e.target.value)}
                  style={{ WebkitAppearance: 'none', MozAppearance: 'none', appearance: 'none', backgroundImage: 'none' }}
                  className="w-full appearance-none rounded-xl border border-neutral-200 bg-neutral-50 py-2.5 pl-3 pr-8 text-sm font-semibold text-neutral-800 focus:border-primary-500 focus:outline-none"
                >
                  <option value="lost">Lost items</option>
                  <option value="found">Found items</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500"
                  aria-hidden="true"
                />
              </div>
              <label htmlFor="home-search-input" className="sr-only">
                Search keywords
              </label>
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
                  aria-hidden="true"
                />
                <input
                  id="home-search-input"
                  type="search"
                  maxLength={100}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by item, brand, or description..."
                  className="w-full rounded-xl py-2.5 pl-9 pr-3 text-sm text-neutral-900 placeholder-neutral-400 focus:outline-none"
                />
              </div>
              <Button type="submit" className="rounded-xl px-5">
                Search
              </Button>
            </form>
          </div>
        </div>
      </section>

      {/* Category Chips */}
      {categories.length > 0 && (
        <section className="border-b border-neutral-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <span className="shrink-0 text-xs font-semibold uppercase tracking-wider text-neutral-400">
                Categories:
              </span>
              {categories.slice(0, 11).map((cat) => (
                <Link
                  key={cat.id || cat._id}
                  to={`/found?category=${encodeURIComponent(cat.slug)}`}
                  className="shrink-0 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-medium text-neutral-700 transition hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700"
                >
                  {cat.name}
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* How It Works 4-step strip */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-neutral-900">How Lost & Found works</h2>
            <p className="mt-1 text-sm text-neutral-600">
              Built around privacy, ownership verification, and safe public handovers.
            </p>
          </div>
          <Link to="/how-it-works" className="inline-flex items-center gap-1 text-sm font-semibold text-primary-700 hover:underline">
            Learn more <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s) => (
            <Card key={s.title} className="p-5">
              <div className="mb-3 inline-flex rounded-xl bg-primary-50 p-2.5 text-primary-700">
                <s.icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-neutral-900">{s.title}</h3>
              <p className="mt-1.5 text-sm text-neutral-600 leading-relaxed">{s.desc}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* 6 Most Recent Public Listings */}
      <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-neutral-900">Recent Lost & Found Reports</h2>
            <p className="mt-1 text-sm text-neutral-600">Latest privacy-safe listings from the community.</p>
          </div>
          <div className="flex gap-3 text-sm font-semibold">
            <Link to="/lost" className="text-lost-700 hover:underline">
              Browse Lost
            </Link>
            <Link to="/found" className="text-found-700 hover:underline">
              Browse Found
            </Link>
          </div>
        </div>

        {loading ? (
          <CardGridSkeleton count={6} />
        ) : error ? (
          <ErrorState message={error} onRetry={loadData} />
        ) : recent.length === 0 ? (
          <EmptyState
            title={COPY.empty.noListings}
            description="Be the first to report a lost or found item in your area."
            action={
              <Link to="/report/lost">
                <Button>Report an item</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {recent.map((item) => (
              <ListingCard key={item.id} listing={item} />
            ))}
          </div>
        )}
      </section>

      {/* Safety Highlights */}
      <section className="border-t border-neutral-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-secondary-200 bg-secondary-50 p-6 sm:p-8 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <h2 className="text-xl font-bold text-neutral-900">Safety & Privacy First</h2>
              <ul className="mt-3 space-y-2 text-sm text-neutral-700">
                {COPY.rules.slice(0, 3).map((r, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-secondary-600 mt-0.5" aria-hidden="true" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
            <Link to="/safety" className="shrink-0">
              <Button variant="secondary">Read Full Safety Guide</Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
