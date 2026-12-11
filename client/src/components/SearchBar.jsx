import { useEffect, useState } from 'react';
export default function SearchBar({ onSearch }) {
  const [value, setValue] = useState('');
  useEffect(() => { const timeout = setTimeout(() => onSearch(value.trim()), 350); return () => clearTimeout(timeout); }, [value, onSearch]);
  return <label className="search-box"><span aria-hidden="true">⌕</span><input aria-label="Search books by title or author" value={value} onChange={(event) => setValue(event.target.value)} placeholder="Search by title or author..."/><kbd>LIVE</kbd></label>;
}
