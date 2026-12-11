import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import BookCard from './BookCard.jsx';
export default function BookGrid({ genreId, search, sort }) {
  const [books, setBooks] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  useEffect(() => { const controller = new AbortController(); async function load() { setLoading(true); setError(''); try { const params = new URLSearchParams(); if (genreId) params.set('genreId', genreId); if (search) params.set('search', search); if (sort) params.set('sort', sort); const data = await api(`/books?${params}`, { signal: controller.signal }); setBooks(data); } catch (err) { if (err.name !== 'AbortError') setError(err.message); } finally { if (!controller.signal.aborted) setLoading(false); } } load(); return () => controller.abort(); }, [genreId, search, sort]);
  if (loading) return <div className="book-grid">{Array.from({ length: 8 }, (_, i) => <div className="skeleton-card" key={i}><div className="skeleton-cover"/><div className="skeleton-line"/><div className="skeleton-line short"/></div>)}</div>;
  if (error) return <div className="state-panel"><span className="state-icon">!</span><h3>We couldn't load the catalog</h3><p>{error}</p><button className="button" onClick={() => window.location.reload()}>Try again</button></div>;
  if (!books.length) return <div className="state-panel"><span className="state-icon">⌕</span><h3>No books found</h3><p>Try another search term or clear the selected genre.</p></div>;
  return <div className="book-grid">{books.map((book) => <BookCard key={book.id} book={book}/>)}</div>;
}
