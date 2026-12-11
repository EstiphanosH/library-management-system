import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { ReadingListProvider } from './context/ReadingListContext.jsx';
import Navbar from './components/Navbar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import HomePage from './pages/HomePage.jsx';
import BookDetail from './pages/BookDetail.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ReadingListPage from './pages/ReadingListPage.jsx';
import BorrowRequestPage from './pages/BorrowRequestPage.jsx';
import SpaceBookingPage from './pages/SpaceBookingPage.jsx';
import AdminPage from './pages/AdminPage.jsx';
function NotFound() { return <main className="page-container state-panel"><h1>Page not found</h1><a className="button" href="/">Back home</a></main>; }
export default function App() {
  return <ReadingListProvider><Navbar/><Routes>
    <Route path="/" element={<HomePage/>}/>
    <Route path="/books/:id" element={<BookDetail/>}/>
    <Route path="/login" element={<LoginPage/>}/>
    <Route path="/register" element={<RegisterPage/>}/>
    <Route path="/reading-list" element={<ReadingListPage/>}/>
    <Route path="/borrow" element={<ProtectedRoute><BorrowRequestPage/></ProtectedRoute>}/>
    <Route path="/spaces/book" element={<ProtectedRoute><SpaceBookingPage/></ProtectedRoute>}/>
    <Route path="/admin" element={<ProtectedRoute librarianOnly><AdminPage/></ProtectedRoute>}/>
    <Route path="*" element={<NotFound/>}/>
  </Routes><footer className="site-footer"><div className="page-container"><span>EthNas Library</span><span>Make time for a good story.</span></div></footer></ReadingListProvider>;
}
