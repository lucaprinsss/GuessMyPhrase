import { useState, useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import NavHeader from './components/NavHeader.jsx';
import Home from './components/Home.jsx';
import Game from './components/Game.jsx';
import Login from './components/Login.jsx';
import { UserProvider } from './contexts/UserContext.jsx';

function App() {
  return (
    <UserProvider>
      <NavHeader />
      <div className="container mt-4">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/game/new" element={<Game />} />
          <Route path="/login" element={<Login />} />
        </Routes>
      </div>
    </UserProvider>
  )
}

export default App;