import { useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import NavHeader from './components/NavHeader.jsx';
import Home from './components/Home.jsx';
import Game from './components/Game.jsx';

function App() {
  return (
    <>
      <NavHeader />
      <div className="container mt-4">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/game/new" element={<Game />} />
        </Routes>
      </div>
    </>
  )
}

export default App;