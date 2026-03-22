import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';

function Dashboard() {
  const [projects, setProjects] = useState([]);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectDesc, setNewProjectDesc] = useState('');
  
  const navigate = useNavigate();
  const token = localStorage.getItem('token');
  const username = localStorage.getItem('username') || 'User';

  // --- AI Chatbot States ---
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState([
    { sender: 'ai', text: `வணக்கம் ${username}! நான் உங்கள் AI Project Manager 🤖. எந்த ப்ராஜெக்ட் பற்றித் தெரிந்துகொள்ள வேண்டும்? (உதாரணம்: "E-Commerce ஸ்டேட்டஸ் என்ன?")` }
  ]);
  const [isTyping, setIsTyping] = useState(false);
  const chatEndRef = useRef(null);

  // 1. ஃபங்ஷனை useCallback மூலம் பாதுகாப்பாக உருவாக்குதல்
  const fetchProjects = useCallback(async () => {
    try {
      const res = await axios.get('http://127.0.0.1:8000/projects/', { headers: { Authorization: `Bearer ${token}` } });
      setProjects(res.data);
    } catch (error) {
      console.error(error); // Error unused வார்னிங்கைத் தடுக்க
      if (error.response?.status === 401) navigate('/');
    }
  }, [token, navigate]);

  // 2. useEffect-ல் பயன்படுத்துதல்
  useEffect(() => {
    if (!token) return navigate('/');
    
    // eslint-disable-next-line
    fetchProjects();
    
  }, [token, navigate, fetchProjects]);

  // மெசேஜ் வந்ததும் தானாகவே கீழே ஸ்க்ரோல் செய்ய
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // 3. Project உருவாக்கும் ஃபங்ஷன் (Error variable பயன்படுத்தப்பட்டுள்ளது)
  const handleCreateProject = async (e) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;
    try {
      await axios.post('http://127.0.0.1:8000/projects/', { name: newProjectName, description: newProjectDesc }, { headers: { Authorization: `Bearer ${token}` } });
      setNewProjectName(''); setNewProjectDesc('');
      fetchProjects();
    } catch (error) { 
      console.error(error); // Error Variable பயன்படுத்தப்பட்டுவிட்டது
      alert("Error creating project"); 
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    navigate('/');
  };

  // --- AI Chatbot Send Message Logic ---
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    const userText = chatInput;
    setMessages(prev => [...prev, { sender: 'user', text: userText }]);
    setChatInput('');
    setIsTyping(true);

    try {
      const res = await axios.post('http://127.0.0.1:8000/chat/', 
        { message: userText }, 
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setMessages(prev => [...prev, { sender: 'ai', text: res.data.reply }]);
    } catch (error) {
      console.error(error); // இங்கும் error variable பயன்படுத்தப்பட்டுள்ளது
      setMessages(prev => [...prev, { sender: 'ai', text: "❌ எரர்: AI-ஐ தொடர்புகொள்ள முடியவில்லை." }]);
    }
    setIsTyping(false);
  };

  return (
    <div style={{ padding: '30px', fontFamily: 'Arial, sans-serif', backgroundColor: '#f4f7f6', minHeight: '100vh', position: 'relative' }}>
      
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'white', padding: '20px', borderRadius: '10px', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', marginBottom: '30px' }}>
        <h1 style={{ margin: 0, color: '#333' }}>Hi, {username} 👋</h1>
        <button onClick={handleLogout} style={{ padding: '10px 15px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold' }}>Logout</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '30px' }}>
        
        {/* Create Project Form */}
        <div style={{ backgroundColor: 'white', padding: '25px', borderRadius: '10px', boxShadow: '0 4px 12px rgba(0,0,0,0.08)', height: 'fit-content' }}>
          <h3 style={{ margin: '0 0 20px 0', color: '#333' }}>✨ Create New Project</h3>
          <form onSubmit={handleCreateProject} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            <input type="text" placeholder="Project Name" value={newProjectName} onChange={(e) => setNewProjectName(e.target.value)} required style={inputStyle} />
            <textarea placeholder="Description" value={newProjectDesc} onChange={(e) => setNewProjectDesc(e.target.value)} rows="3" style={inputStyle} />
            <button type="submit" style={saveBtn}>Create Project</button>
          </form>
        </div>

        {/* Project List */}
        <div>
          <h2 style={{ color: '#333', marginTop: 0 }}>Your Projects</h2>
          {projects.length === 0 ? <p style={{ color: '#888' }}>No projects found. Create one to get started!</p> : null}
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '20px' }}>
            {projects.map(p => (
              <Link to={`/project/${p.id}`} key={p.id} style={{ textDecoration: 'none', color: 'inherit' }}>
                <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '10px', boxShadow: '0 4px 12px rgba(0,0,0,0.08)', cursor: 'pointer', transition: 'transform 0.2s' }} 
                     onMouseOver={e => e.currentTarget.style.transform = 'translateY(-5px)'} 
                     onMouseOut={e => e.currentTarget.style.transform = 'translateY(0)'}>
                  <h3 style={{ margin: '0 0 10px 0', color: '#007bff' }}>📁 {p.name}</h3>
                  <p style={{ color: '#666', fontSize: '14px', margin: 0 }}>{p.description || "No description provided."}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* --- AI Chatbot Floating Widget --- */}
      <div style={{ position: 'fixed', bottom: '30px', right: '30px', zIndex: 1000 }}>
        
        {/* Chatbot Window */}
        {isChatOpen && (
          <div style={{ width: '350px', height: '450px', backgroundColor: 'white', borderRadius: '15px', boxShadow: '0 10px 30px rgba(0,0,0,0.2)', display: 'flex', flexDirection: 'column', marginBottom: '15px', overflow: 'hidden' }}>
            
            {/* Chat Header */}
            <div style={{ backgroundColor: '#6200ea', color: 'white', padding: '15px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: '16px' }}>🤖 AI Project Manager</strong>
              <button onClick={() => setIsChatOpen(false)} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer', fontSize: '18px', fontWeight: 'bold' }}>✖</button>
            </div>

            {/* Chat Messages */}
            <div style={{ flex: 1, padding: '15px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px', backgroundColor: '#f9f9f9' }}>
              {messages.map((msg, idx) => (
                <div key={idx} style={{ alignSelf: msg.sender === 'user' ? 'flex-end' : 'flex-start', backgroundColor: msg.sender === 'user' ? '#007bff' : '#e0e0e0', color: msg.sender === 'user' ? 'white' : '#333', padding: '10px 14px', borderRadius: '15px', borderBottomRightRadius: msg.sender === 'user' ? '2px' : '15px', borderBottomLeftRadius: msg.sender === 'ai' ? '2px' : '15px', maxWidth: '85%', fontSize: '14px', lineHeight: '1.4', whiteSpace: 'pre-wrap' }}>
                  {msg.text}
                </div>
              ))}
              {isTyping && <div style={{ alignSelf: 'flex-start', color: '#888', fontSize: '12px', fontStyle: 'italic' }}>AI is typing...</div>}
              <div ref={chatEndRef} />
            </div>

            {/* Chat Input */}
            <form onSubmit={handleSendMessage} style={{ display: 'flex', padding: '10px', borderTop: '1px solid #ddd', backgroundColor: 'white' }}>
              <input type="text" value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder="Type a project name..." style={{ flex: 1, padding: '10px', border: '1px solid #ccc', borderRadius: '20px', outline: 'none', fontSize: '14px' }} required />
              <button type="submit" style={{ marginLeft: '10px', backgroundColor: '#6200ea', color: 'white', border: 'none', borderRadius: '50%', width: '40px', height: '40px', cursor: 'pointer', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>➤</button>
            </form>
          </div>
        )}

        {/* Floating Toggle Button */}
        {!isChatOpen && (
          <button onClick={() => setIsChatOpen(true)} style={{ width: '60px', height: '60px', borderRadius: '50%', backgroundColor: '#6200ea', color: 'white', border: 'none', boxShadow: '0 5px 15px rgba(98, 0, 234, 0.4)', fontSize: '30px', cursor: 'pointer', display: 'flex', justifyContent: 'center', alignItems: 'center', transition: 'transform 0.3s' }}
                  onMouseOver={e => e.currentTarget.style.transform = 'scale(1.1)'} 
                  onMouseOut={e => e.currentTarget.style.transform = 'scale(1)'}>
            🤖
          </button>
        )}
      </div>

    </div>
  );
}

// Styles
const inputStyle = { padding: '12px', borderRadius: '6px', border: '1px solid #ddd', outline: 'none', fontSize: '14px' };
const saveBtn = { padding: '12px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold', fontSize: '15px' };

export default Dashboard;