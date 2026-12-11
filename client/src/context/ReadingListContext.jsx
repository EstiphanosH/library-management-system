import React from 'react';
import { createContext, useContext, useEffect, useReducer } from 'react';
import { useAuth } from './AuthContext.jsx';
const ReadingListContext = createContext(null);
const STORAGE_KEY = 'library-reading-list';
const accountStorageKey = (userId) => `${STORAGE_KEY}:${userId}`;
function readList(key) {
  try { const value = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(value) ? value : []; }
  catch { return []; }
}
export function readingListReducer(state, action) {
  switch (action.type) {
    case 'ADD_BOOK': return state.some((book) => book.id === action.payload.id) ? state : [...state, action.payload];
    case 'REMOVE_BOOK': return state.filter((book) => book.id !== action.payload);
    case 'CLEAR_LIST': return [];
    case 'SET_LIST': return action.payload;
    default: return state;
  }
}
export function ReadingListProvider({ children }) {
  const { user } = useAuth();
  const [books, dispatch] = useReducer(readingListReducer, undefined, () => readList(STORAGE_KEY));

  // On login, merge the guest list into the account-specific browser list without duplicates.
  useEffect(() => {
    const key = user ? accountStorageKey(user.id) : STORAGE_KEY;
    const accountBooks = readList(key);
    const guestBooks = user ? readList(STORAGE_KEY) : [];
    const merged = [...accountBooks];
    for (const book of guestBooks) if (!merged.some((item) => item.id === book.id)) merged.push(book);
    if (user && guestBooks.length) localStorage.removeItem(STORAGE_KEY);
    localStorage.setItem(key, JSON.stringify(merged));
    dispatch({ type: 'SET_LIST', payload: merged });
  }, [user?.id]);

  useEffect(() => {
    localStorage.setItem(user ? accountStorageKey(user.id) : STORAGE_KEY, JSON.stringify(books));
  }, [books, user?.id]);

  const addBook = (book) => dispatch({ type: 'ADD_BOOK', payload: book });
  const removeBook = (id) => dispatch({ type: 'REMOVE_BOOK', payload: id });
  const clearList = () => dispatch({ type: 'CLEAR_LIST' });
  return <ReadingListContext.Provider value={{ books, count: books.length, addBook, removeBook, clearList }}>{children}</ReadingListContext.Provider>;
}
export function useReadingList() { const value = useContext(ReadingListContext); if (!value) throw new Error('useReadingList must be used within ReadingListProvider'); return value; }
