import React, { useEffect, useState } from 'react';
import io from 'socket.io-client';
import api from './api';
import Home from './Home';
import Auth from './Auth';
import Pools from './Pools';
import Stats from './Stats';
import LiveMap from './LiveMap';

export default function App(){
  const [route, setRoute] = useState('home');
  const [user, setUser] = useState(() => {
    const t = localStorage.getItem('user');
    return t ? JSON.parse(t) : null;
  });
  const [socket, setSocket] = useState(null);

  useEffect(()=> {
    const token = localStorage.getItem('token');
    const s = io('http://localhost:4000', { auth: { token } });
    setSocket(s);
    return ()=> s.disconnect();
  }, [user]);

  const logout = ()=> {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    window.location.reload();
  };

  return (
    <div className="site">
      <nav className="nav f1">
        <div className="brand">F1 Live</div>
        <div className="links">
          <button className={route==='home'?'active':''} onClick={()=>setRoute('home')}>Home</button>
          <button className={route==='pools'?'active':''} onClick={()=>setRoute('pools')}>Live Polls</button>
          <button className={route==='stats'?'active':''} onClick={()=>setRoute('stats')}>Stats</button>
          <button className={route==='map'?'active':''} onClick={()=>setRoute('map')}>Driver Tracker</button>
        </div>
        <div className="auth">
          {user ? <><span className="user">Hi, {user.username}</span> <button onClick={logout}>Logout</button></> : <button onClick={()=>setRoute('auth')}>Login / Signup</button>}
        </div>
      </nav>
      <div className="container">
        {route==='home' && <Home />}
        {route==='auth' && <Auth onLogin={(u, t)=>{ localStorage.setItem('token', t); localStorage.setItem('user', JSON.stringify(u)); setUser(u); setRoute('pools'); }} />}
        {route==='pools' && <Pools />}
        {route==='stats' && <Stats />}
        {route==='map' && <LiveMap />}
      </div>
      <footer className="footer f1">Communite HYD — F1 Live Demo</footer>
    </div>
  );
}