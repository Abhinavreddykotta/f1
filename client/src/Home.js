import React, { useEffect, useState } from 'react';
import api from './api';
export default function Home(){
  const [race, setRace] = useState(null);
  const [sessions, setSessions] = useState([]);
  useEffect(()=> {
    api.get('/api/race').then(r=> setRace(r.data));
    api.get('/api/openf1/sessions/latest').then(r=> setSessions(r.data));
  },[]);
  return (
    <div className="page">
      <header className="hero f1">
        <div className="title">F1 Live — Communite HYD</div>
        <div className="subtitle">Watch party tools: polls, live tracker, live stats</div>
      </header>
      <section className="cards">
        <div className="card">
          <h3>Upcoming / Latest Sessions</h3>
          {!sessions.length ? <p>Loading...</p> :
            <ul>{sessions.map(s => <li key={s.session_key}><strong>{s.session_name}</strong> — {s.circuit_short_name} ({s.country_code})</li>)}</ul>
          }
        </div>
        <div className="card">
          <h3>Event</h3>
          {!race ? <p>Loading event...</p> : (
            <div>
              <div className="event">{race.name}</div>
              <div className="meta">{race.track}</div>
              <div className="meta">{race.date}</div>
              <div className="car-slide">🏎️💨</div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}