import React, { useState } from 'react';
import api from './api';

export default function Auth({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);

  const submit = async () => {
    setError(null);
    try {
      if (mode === 'signup') {
        await api.post('/api/auth/signup', { username, password });
      }
      const login = await api.post('/api/auth/login', { username, password });
      localStorage.setItem('token', login.data.token);
      localStorage.setItem('user', JSON.stringify(login.data.user));
      onLogin(login.data.user, login.data.token);
    } catch (e) {
      setError(e.response ? e.response.data.error : e.message);
    }
  };

  return (
    <div className="page auth-page card">
      <h2>{mode === 'login' ? 'Login' : 'Sign up'}</h2>
      <div className="form">
        <input placeholder="Username" value={username} onChange={e=>setUsername(e.target.value)} />
        <input type="password" placeholder="Password" value={password} onChange={e=>setPassword(e.target.value)} />
        <button className="btn f1" onClick={submit}>{mode === 'login' ? 'Login' : 'Create account'}</button>
        <p><button className="link" onClick={()=>setMode(mode==='login'?'signup':'login')}>{mode==='login'?'Create account':'Have an account? Login'}</button></p>
        {error && <div className="error">{error}</div>}
      </div>
    </div>
  );
}