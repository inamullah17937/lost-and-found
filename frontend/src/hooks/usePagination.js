import { useSearchParams } from 'react-router-dom';

export function usePagination(defaultLimit = 12) {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
  const limit = Math.max(6, Math.min(48, parseInt(searchParams.get('limit') || String(defaultLimit), 10) || defaultLimit));

  const setPage = (nextPage) => {
    const next = new URLSearchParams(searchParams);
    next.set('page', String(Math.max(1, nextPage)));
    setSearchParams(next);
  };

  return { page, limit, setPage };
}
