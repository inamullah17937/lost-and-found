import { useEffect } from 'react';

export function useDocumentTitle(title, description) {
  useEffect(() => {
    if (title) {
      document.title = `${title} | Lost & Found`;
    }
    if (description) {
      let meta = document.querySelector('meta[name="description"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'description');
        document.head.appendChild(meta);
      }
      meta.setAttribute('content', description);
    }
  }, [title, description]);
}
