import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

function Dashboard() {
  const navigate = useNavigate();
  
  const [projects, setProjects] = useState([]); 
  const [showModal, setShowModal] = useState(false); 
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectDesc, setNewProjectDesc] = useState('');

  const [memberInput, setMemberInput] = useState('');
  const [tempMembers, setTempMembers] = useState([]);

  const currentUsername = localStorage.getItem('username') || 'User';
  const token = localStorage.getItem('token');

  // லாக் அவுட் பங்க்ஷன்
  const handleLogout = useCallback(() => {
    localStorage.removeItem('token'); 
    localStorage.removeItem('username');
    navigate('/'); 
  }, [navigate]);

  // 1. Data Fetching & WebSockets (ESLint Error வராமல்)
  useEffect(() => {
    if (!token) {
      navigate('/');
      return;
    }

    const fetchProjects = async () => {
      try {
        const response = await axios.get('http://127.0.0.1:8000/projects/', {
          headers: { Authorization: `Bearer ${token}` }
        });
        setProjects(response.data);
      } catch (error) {
        if (error.response && error.response.status === 401) {
          handleLogout();
        }
      }
    };

    // முதல் முறை டேட்டாவை எடுக்க
    fetchProjects();

    // --- Dashboard WebSocket Connection ---
    const ws = new WebSocket('ws://127.0.0.1:8000/ws/updates');
    
    ws.onopen = () => {
      console.log("✅ Dashboard WebSocket Connected!");
    };

    ws.onmessage = (event) => {
      console.log("🔔 Dashboard Update Received:", event.data);
      // புதிய ப்ராஜெக்ட் உருவாக்கப்பட்டால், உடனே லிஸ்ட்டை ரீலோட் செய்
      fetchProjects(); 
    };

    ws.onerror = (error) => {
      console.error("❌ Dashboard WebSocket Error:", error);
    };

    ws.onclose = () => {
      console.log("⚠️ Dashboard WebSocket Disconnected!");
    };

    // Cleanup Function
    return () => {
      if (ws.readyState === 1) {
        ws.close();
      }
    };
  }, [token, navigate, handleLogout]); 

  // தற்காலிக லிஸ்டில் மெம்பரை சேர்க்க
  const addMemberToList = () => {
    if (memberInput.trim() === '') return;
    if (tempMembers.includes(memberInput)) {
      alert("இந்த மெம்பர் ஏற்கனவே பட்டியலில் உள்ளார்!");
      return;
    }
    setTempMembers([...tempMembers, memberInput]);
    setMemberInput('');
  };

  // லிஸ்டில் இருந்து மெம்பரை நீக்க
  const removeMemberFromList = (nameToRemove) => {
    setTempMembers(tempMembers.filter(name => name !== nameToRemove));
  };

  const handleAddProjectSubmit = async (e) => {
    e.preventDefault();
    try {
      // 1. Project-ஐ உருவாக்குகிறோம்
      const projectResponse = await axios.post('http://127.0.0.1:8000/projects/', {
        name: newProjectName, 
        description: newProjectDesc,
        org_id: null 
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      const projectId = projectResponse.data.id;

      // 2. சேர்த்த மெம்பர் பெயர்களை Backend-க்கு அனுப்ப
      if (tempMembers.length > 0) {
        for (const member of tempMembers) {
          await axios.post(`http://127.0.0.1:8000/projects/${projectId}/add_member_text/`, 
            { member_name: member },
            { headers: { Authorization: `Bearer ${token}` } }
          );
        }
      }

      // 3. Modal-ஐ மூடிவிட்டு டேட்டாவை ரீசெட் செய்தல்
      setShowModal(false);
      setNewProjectName('');
      setNewProjectDesc('');
      setTempMembers([]); 
      // fetchProjects() இங்கே தேவையில்லை, WebSocket தானாகவே பார்த்துக்கொள்ளும்!
      
    } catch (error) {
      console.error(error);
      alert("Failed to add project or members.");
    }
  };

  const goToProject = (id) => {
    navigate(`/project/${id}`);
  };

  return (
    <div style={{ padding: '40px', fontFamily: 'Arial, sans-serif', backgroundColor: '#f4f7f6', minHeight: '100vh' }}>
      
      {/* Header Section */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px', backgroundColor: 'white', padding: '20px', borderRadius: '10px', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
        <div>
          <h1 style={{ color: '#333', margin: 0 }}>My Projects</h1>
          <p style={{ color: '#666', margin: '5px 0 0 0' }}>Welcome back, <strong>{currentUsername}</strong>! 👋</p>
        </div>
        
        <div style={{ display: 'flex', gap: '10px' }}>
          <button onClick={() => setShowModal(true)} style={{ padding: '12px 20px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold' }}>
            + Add Project
          </button>
          <button onClick={handleLogout} style={{ padding: '12px 20px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold' }}>
            Logout 🔒
          </button>
        </div>
      </div>

      {/* Projects Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}>
        {projects.length === 0 ? (
          <p style={{ color: '#666', gridColumn: '1 / -1', textAlign: 'center', marginTop: '50px' }}>No projects found. Create one!</p>
        ) : (
          projects.map((project) => (
            <div key={project.id} onClick={() => goToProject(project.id)} style={{ backgroundColor: 'white', padding: '25px', borderRadius: '10px', boxShadow: '0 4px 12px rgba(0,0,0,0.08)', cursor: 'pointer', transition: 'transform 0.2s' }} onMouseEnter={(e) => e.currentTarget.style.transform = 'translateY(-5px)'} onMouseLeave={(e) => e.currentTarget.style.transform = 'translateY(0)'}>
              <h3 style={{ margin: '0 0 10px 0', color: '#007bff' }}>{project.name}</h3>
              <p style={{ color: '#666', fontSize: '14px', marginBottom: 0 }}>{project.description || "No description provided."}</p>
            </div>
          ))
        )}
      </div>

      {/* Modal - Add Project */}
      {showModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div style={{ backgroundColor: 'white', padding: '30px', borderRadius: '12px', width: '450px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)' }}>
            <h2 style={{ marginBottom: '20px', color: '#333' }}>New Project</h2>
            <form onSubmit={handleAddProjectSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <input type="text" placeholder="Project Name" value={newProjectName} onChange={(e) => setNewProjectName(e.target.value)} required style={{ padding: '12px', borderRadius: '6px', border: '1px solid #ddd' }} />
              <textarea placeholder="Project Description" value={newProjectDesc} onChange={(e) => setNewProjectDesc(e.target.value)} rows="3" style={{ padding: '12px', borderRadius: '6px', border: '1px solid #ddd', resize: 'none' }} />

              {/* Member Adding Section */}
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold', fontSize: '14px' }}>Add Members:</label>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <input 
                    type="text" 
                    placeholder="Member Name" 
                    value={memberInput}
                    onChange={(e) => setMemberInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addMemberToList(); } }}
                    style={{ flex: 1, padding: '10px', borderRadius: '6px', border: '1px solid #ddd' }}
                  />
                  <button type="button" onClick={addMemberToList} style={{ padding: '10px 15px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>Add</button>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '12px' }}>
                  {tempMembers.map((name, index) => (
                    <div key={index} style={{ backgroundColor: '#e9ecef', padding: '5px 12px', borderRadius: '20px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      👤 {name}
                      <span onClick={() => removeMemberFromList(name)} style={{ cursor: 'pointer', color: '#dc3545', fontWeight: 'bold', fontSize: '16px' }}>×</span>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '15px' }}>
                <button type="button" onClick={() => setShowModal(false)} style={{ padding: '10px 20px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>Cancel</button>
                <button type="submit" style={{ padding: '10px 20px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}>Save Project</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

export default Dashboard;