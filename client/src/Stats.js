import React, { useEffect, useState } from 'react';
import api from './api';
export default function Stats() {
  const [stats, setStats] = useState(null);
  useEffect(()=> {
    const load = async()=> {
      const r = await api.get('/api/stats');
      setStats(r.data);
    };
    load();
    const id = setInterval(load, 10000); // refresh every 10s
    return ()=> clearInterval(id);
  }, []);
  return (
    <div className="page">
      <h2>Live Stats (OpenF1)</h2>
      {!stats ? <div>Loading...</div> : (
        <div className="card">
          <ul>{stats.drivers.map((d,i)=> (
            <li key={i} className="driver">
              <span className="swatch" style={{background:'#'+(d.team_colour||'999999')}}></span>
              {d.name} — {d.team}
            </li>
          ))}</ul>
          <div className="note">Source: OpenF1 (latest session)</div>
        </div>
      )}
    </div>
  );
}
