import React, { useEffect, useState } from 'react';
import api from './api';

export default function Pools() {
  const [polls, setPolls] = useState([]);
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');

  useEffect(()=> {
    fetchPolls();
    const s = window.__socket__;
    return ()=>{
      if (s){
        s.off('newPoll'); s.off('pollUpdated'); s.off('messages'); s.off('newMessage'); s.off('system');
      }
    };
  },[]);

  useEffect(()=> {
    const token = localStorage.getItem('token');
    const s = window.__socket__ = require('socket.io-client')('http://localhost:4000', { auth: { token } });
    s.on('newPoll', p => setPolls(prev => [p, ...prev]));
    s.on('pollUpdated', p => setPolls(prev => prev.map(x => x._id === p._id ? p : x)));
    s.on('messages', ms => setMessages(ms));
    s.on('newMessage', m => setMessages(prev => [...prev, m]));
    s.on('system', sMsg => setMessages(prev => [...prev, { system:true, text: sMsg.text }]));
    return ()=> s.disconnect();
  }, []);

  const fetchPolls = async ()=> {
    const res = await api.get('/api/polls');
    setPolls(res.data);
  };

  const joinPoll = (p) => {
    setSelected(p);
    setMessages([]);
    window.__socket__ && window.__socket__.emit('joinPoll', { pollId: p._id });
  };

  const sendMessage = ()=> {
    if (!selected) return alert('Join a poll first');
    window.__socket__ && window.__socket__.emit('sendMessage', { pollId: selected._id, text });
    setText('');
  };

  const vote = async (pollId, optionId) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return alert('Login to vote');
      await api.post(`/api/polls/${pollId}/vote`, { optionId }, { headers: { Authorization: 'Bearer ' + token } });
    } catch (e) {
      alert(e.response ? e.response.data.error : e.message);
    }
  };

  return (
    <div className="page">
      <h2>Live Polls</h2>
      <div className="pools-wrap">
        <div className="left card">
          <div className="poll-list">
            {polls.map(p=> (
              <div key={p._id} className={"poll-item"} onClick={()=>joinPoll(p)}>
                <strong>{p.title}</strong> <em>({p.type})</em>
                <div className="opts">
                  {p.options.map(o=> <span key={o.id} className="opt">{o.label} — {o.votes||0}</span>)}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="right card">
          <h3>Poll Chat {selected ? `— ${selected.title}` : ''}</h3>
          <div className="messages">
            {messages.map((m,i)=> <div key={i} className={m.system ? 'msg system': 'msg'}>{m.system ? <em>{m.text}</em> : <><strong>{m.user}:</strong> {m.text}</>}</div>)}
          </div>
          <div className="send">
            <input value={text} onChange={e=>setText(e.target.value)} placeholder="Say something" />
            <button className="btn f1" onClick={sendMessage}>Send</button>
          </div>
          <div className="hint">Join a poll from the left to vote.</div>
        </div>
      </div>
    </div>
  );
}