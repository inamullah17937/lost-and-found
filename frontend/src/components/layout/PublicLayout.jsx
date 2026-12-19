import React from 'react';
import { Header } from './Header';
import { Footer } from './Footer';

export function PublicLayout({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-neutral-50">
      <Header />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <Footer />
    </div>
  );
}
