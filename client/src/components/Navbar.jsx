import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useReadingList } from '../context/ReadingListContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
export default function Navbar() {
  const { count } = useReadingList(); const { user, logout } = useAuth(); const navigate = useNavigate();
  function signOut() { logout(); navigate('/'); }
  return <header className="site-header"><div className="nav-inner"><Link className="brand" to="/"><span className="brand-mark">H</span><span>EthNas<span className="brand-light"> Library</span></span></Link><nav><NavLink to="/">Discover</NavLink><NavLink to="/reading-list">Reading list <span className="count-pill">{count}</span></NavLink>{user && <NavLink to="/borrow">Borrow</NavLink>}{user && <NavLink to="/spaces/book">Spaces</NavLink>}{user?.role === 'LIBRARIAN' && <NavLink to="/admin">Admin</NavLink>}</nav><div className="nav-account">{user ? <><span className="welcome">Hi, {user.firstName}</span><button className="text-button" onClick={signOut}>Sign out</button></> : <><Link to="/login" className="text-button">Log in</Link><Link to="/register" className="button button-small">Join the library</Link></>}</div></div></header>;
}
