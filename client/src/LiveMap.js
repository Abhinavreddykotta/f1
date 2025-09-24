import React, { useEffect, useRef, useState } from 'react';
import api from './api';

export default function LiveMap() {
  const canvasRef = useRef();
  const [error, setError] = useState(null);

  useEffect(()=> {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    let raf;
    const drivers = {}; // driver_number -> {x,y,color,name}

    function draw() {
      ctx.clearRect(0,0,canvas.width,canvas.height);
      // track (basic oval)
      ctx.beginPath();
      ctx.ellipse(320,200,260,120,0,0,Math.PI*2);
      ctx.strokeStyle = '#e10600';
      ctx.lineWidth = 3;
      ctx.stroke();

      // draw drivers
      Object.values(drivers).forEach(d => {
        const x = 320 + (d.x/10); // scale/offset demo
        const y = 200 + (d.y/10);
        ctx.beginPath();
        ctx.fillStyle = '#'+(d.team_colour||'999999');
        ctx.arc(x, y, 8, 0, Math.PI*2);
        ctx.fill();
        ctx.fillStyle = '#111';
        ctx.font = '12px Arial';
        ctx.fillText(d.name || ('#'+d.driver_number), x+10, y+3);
      });
      raf = requestAnimationFrame(draw);
    }
    draw();

    // Pull telemetry from server (which polls OpenF1)
    const tick = async()=> {
      try{
        const res = await api.get('/api/openf1/position'); // we also have sockets emitting, but polling works universally
        const positions = res.data;
        // also load driver meta
        const dres = await api.get('/api/openf1/drivers');
        const meta = dres.data.reduce((acc, d) => { acc[d.driver_number] = d; return acc; }, {});
        positions.forEach(p => {
          drivers[p.driver_number] = {
            driver_number: p.driver_number,
            x: p.x || p.x_pos || 0,
            y: p.y || p.y_pos || 0,
            name: meta[p.driver_number]?.broadcast_name || meta[p.driver_number]?.full_name,
            team_colour: meta[p.driver_number]?.team_colour
          };
        });
      }catch(e){
        setError('OpenF1 data unavailable (live sessions may require auth). Showing empty map.');
      }finally{
        setTimeout(tick, 3000);
      }
    };
    tick();

    return ()=> cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="page">
      <h2>Driver Tracker (OpenF1)</h2>
      {error && <div className="error">{error}</div>}
      <canvas ref={canvasRef} width={640} height={400} style={{border:'2px solid #e10600', borderRadius: '8px'}}/>
      <div className="note">Tip: During an active session, set an <code>OPENF1_TOKEN</code> on the server for real-time access.</div>
    </div>
  );
}
