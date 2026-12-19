import React from 'react';
import { Link } from 'react-router-dom';
import { Compass, ShieldCheck } from 'lucide-react';
import { COPY } from '../../content/copy';

const CURRENT_YEAR = new Date().getFullYear();

export function Footer() {
  return (
    <footer className="border-t border-neutral-200 bg-white text-neutral-600">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          <div>
            <Link to="/" className="inline-flex items-center gap-2 font-bold text-neutral-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-600 text-white">
                <Compass className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>{COPY.brand.name}</span>
            </Link>
            <p className="mt-2.5 text-sm font-medium text-neutral-700">{COPY.brand.tagline}</p>
            <p className="mt-2 flex items-start gap-1.5 text-xs text-neutral-500">
              <ShieldCheck className="h-4 w-4 shrink-0 text-secondary-600 mt-0.5" aria-hidden="true" />
              <span>{COPY.brand.disclaimer}</span>
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-neutral-900">Browse</p>
              <ul className="space-y-1.5">
                <li><Link to="/lost" className="hover:text-primary-700">Lost Listings</Link></li>
                <li><Link to="/found" className="hover:text-primary-700">Found Listings</Link></li>
                <li><Link to="/how-it-works" className="hover:text-primary-700">How It Works</Link></li>
                <li><Link to="/safety" className="hover:text-primary-700">Safety Rules</Link></li>
              </ul>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-neutral-900">Support & Legal</p>
              <ul className="space-y-1.5">
                <li><Link to="/about" className="hover:text-primary-700">About</Link></li>
                <li><Link to="/help" className="hover:text-primary-700">Help / FAQ</Link></li>
                <li><Link to="/contact" className="hover:text-primary-700">Contact</Link></li>
                <li><Link to="/terms" className="hover:text-primary-700">Terms of Service</Link></li>
                <li><Link to="/privacy" className="hover:text-primary-700">Privacy Policy</Link></li>
              </ul>
            </div>
          </div>

          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-xs text-neutral-600">
            <p className="font-semibold text-neutral-800">Privacy-First Commitment</p>
            <p className="mt-1 leading-relaxed">
              Your email, phone number, exact location notes, and private verification clues are never published on public listings.
            </p>
          </div>
        </div>

        <div className="mt-8 border-t border-neutral-100 pt-6 text-center text-xs text-neutral-500">
          © {CURRENT_YEAR} Lost & Found Platform. Privacy-first recovery platform.
        </div>
      </div>
    </footer>
  );
}
