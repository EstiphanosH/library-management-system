import React from 'react';
import { createContext, useContext, useMemo, useState } from 'react';
const AuthContext = createContext(null);
function getUser() { try { return JSON.parse(localStorage.getItem('currentUser') || 'null'); } catch { return null; } }
export function AuthProvider({ children }) {
  const [user, setUser] = useState(getUser);
  const login = (result) => { localStorage.setItem('accessToken', result.accessToken); localStorage.setItem('currentUser', JSON.stringify(result.user)); setUser(result.user); };
  const logout = () => { localStorage.removeItem('accessToken'); localStorage.removeItem('currentUser'); setUser(null); };
  const value = useMemo(() => ({ user, login, logout, isAuthenticated: Boolean(localStorage.getItem('accessToken')) }), [user]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export function useAuth() { const value = useContext(AuthContext); if (!value) throw new Error('useAuth must be used within AuthProvider'); return value; }
