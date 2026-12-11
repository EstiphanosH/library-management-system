import { Navigate, useLocation } from 'react-router-dom';
export default function ProtectedRoute({ children, librarianOnly = false }) {
  const location = useLocation(); const token = localStorage.getItem('accessToken');
  let user = null; try { user = JSON.parse(localStorage.getItem('currentUser') || 'null'); } catch { /* invalid cached user */ }
  if (!token) return <Navigate to="/login" replace state={{ from: location }} />;
  if (librarianOnly && user?.role !== 'LIBRARIAN') return <Navigate to="/" replace />;
  return children;
}
