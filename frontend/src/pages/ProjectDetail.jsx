import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';

function ProjectDetail() {
  const { id } = useParams(); 
  const navigate = useNavigate();

  const [tasks, setTasks] = useState([]);
  const [projectMembers, setProjectMembers] = useState([]); 
  const [activityLogs, setActivityLogs] = useState([]); 
  
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showMemberModal, setShowMemberModal] = useState(false);

  // எந்த டாஸ்க் கீழே கமெண்ட்ஸ் ஓபன் ஆகியுள்ளது என்பதைச் சேமிக்க
  const [expandedTaskId, setExpandedTaskId] = useState(null); 
  const expandedTaskIdRef = useRef(expandedTaskId);

  // Form States
  const [memberInputName, setMemberInputName] = useState(''); 
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [taskAssignee, setTaskAssignee] = useState(''); 

  const [projectName, setProjectName] = useState('');
  const [isEditingName, setIsEditingName] = useState(false);
  const [editedName, setEditedName] = useState('');

  // Comment & File states
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);

  const token = localStorage.getItem('token');
  const currentUsername = localStorage.getItem('username') || 'User';

  // State-ஐ Ref-ல் அப்டேட் செய்ய (WebSocket-க்காக)
  useEffect(() => {
    expandedTaskIdRef.current = expandedTaskId;
  }, [expandedTaskId]);

  const loadAllData = async () => {
    try {
      const config = { headers: { Authorization: `Bearer ${token}` } };
      
      const [taskRes, membersRes, projectRes, logRes] = await Promise.all([
        axios.get('http://127.0.0.1:8000/tasks/', config),
        axios.get(`http://127.0.0.1:8000/projects/${id}/members/`, config),
        axios.get(`http://127.0.0.1:8000/projects/`, config),
        axios.get(`http://127.0.0.1:8000/projects/${id}/logs/`, config)
      ]);

      setTasks(taskRes.data.filter(task => task.project_id === parseInt(id)));
      setProjectMembers(membersRes.data);
      setActivityLogs(logRes.data);
      
      const currentProj = projectRes.data.find(p => p.id === parseInt(id));
      if (currentProj) {
        setProjectName(currentProj.name);
        setEditedName(currentProj.name);
      }

    } catch (err) {
      if (err.response && err.response.status === 401) {
        navigate('/');
      }
    }
  };

  useEffect(() => {
    if (!token) return navigate('/');
    loadAllData();

    const ws = new WebSocket('ws://127.0.0.1:8000/ws/updates');
    ws.onmessage = () => {
      loadAllData(); 
      // விரித்து வைக்கப்பட்டிருக்கும் டாஸ்க்கிற்கு கமெண்ட் வந்தால் உடனே அப்டேட் செய்ய
      if (expandedTaskIdRef.current) {
        fetchComments(expandedTaskIdRef.current);
      }
    };
    return () => ws.close();
    // eslint-disable-next-line
  }, [id, token, navigate]);

  const handleAddMemberSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`http://127.0.0.1:8000/projects/${id}/add_member_text/`, { member_name: memberInputName }, { headers: { Authorization: `Bearer ${token}` } });
      setMemberInputName('');
      setShowMemberModal(false);
    } catch (err) { alert("Error adding member."); }
  };

  const handleAddTaskSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post('http://127.0.0.1:8000/tasks/', {
        title: newTaskTitle,        
        description: newTaskDesc,
        project_id: parseInt(id),
        assignee_name: taskAssignee || null 
      }, { headers: { Authorization: `Bearer ${token}` } });
      setShowTaskModal(false);
      setNewTaskTitle(''); setNewTaskDesc(''); setTaskAssignee('');
    } catch (err) { alert("Error adding task."); }
  };

  const handleStatusChange = async (taskId, newStatus) => {
    await axios.put(`http://127.0.0.1:8000/tasks/${taskId}`, { status: newStatus }, { headers: { Authorization: `Bearer ${token}` } });
  };

  const handleUpdateName = async () => {
    await axios.put(`http://127.0.0.1:8000/projects/${id}`, { name: editedName }, { headers: { Authorization: `Bearer ${token}` } });
    setIsEditingName(false);
  };

  // --- Inline கமெண்ட் & அட்டாச்மென்ட் லாஜிக் ---
  const fetchComments = async (taskId) => {
    try {
      const res = await axios.get(`http://127.0.0.1:8000/tasks/${taskId}/comments/`, { headers: { Authorization: `Bearer ${token}` } });
      setComments(res.data);
    } catch (error) { console.error("Error fetching comments"); }
  };

  // டாஸ்க்கிற்கு கீழே பாக்ஸை ஓபன் செய்ய / க்ளோஸ் செய்ய
  const toggleTaskDetails = (taskId) => {
    if (expandedTaskId === taskId) {
      setExpandedTaskId(null); // ஏற்கனவே ஓபன் ஆகியிருந்தால் க்ளோஸ் செய்
      setComments([]);
    } else {
      setExpandedTaskId(taskId); // புது டாஸ்க்கை ஓபன் செய்
      fetchComments(taskId);
      setNewComment('');
      setSelectedFile(null);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    try {
      await axios.post('http://127.0.0.1:8000/comments/', {
        text: newComment,
        task_id: expandedTaskId,
        user_name: currentUsername
      }, { headers: { Authorization: `Bearer ${token}` } });
      setNewComment('');
      fetchComments(expandedTaskId);
    } catch (err) { alert("Comment failed"); }
  };

  const handleFileUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) return alert("Please select a file first");

    const formData = new FormData();
    formData.append("file", selectedFile);

    try {
      await axios.post(`http://127.0.0.1:8000/tasks/${expandedTaskId}/upload/`, formData, {
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      });
      alert("✅ File Uploaded Successfully!");
      setSelectedFile(null);
    } catch (err) { alert("File upload failed"); }
  };

  return (
    <div style={{ padding: '30px', fontFamily: 'Arial, sans-serif', backgroundColor: '#f4f7f6', minHeight: '100vh' }}>
      
      <button onClick={() => navigate('/dashboard')} style={{ marginBottom: '20px', padding: '10px 15px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold' }}>
        &larr; Back to Dashboard
      </button>
      
      {/* Project Header */}
      <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '10px', marginBottom: '30px', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        {isEditingName ? (
          <div style={{ display: 'flex', gap: '10px' }}>
            <input value={editedName} onChange={(e) => setEditedName(e.target.value)} style={{ padding: '10px', fontSize: '18px', borderRadius: '5px', border: '1px solid #ccc' }} />
            <button onClick={handleUpdateName} style={saveBtn}>Save</button>
            <button onClick={() => setIsEditingName(false)} style={cancelBtn}>Cancel</button>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
            <h1 style={{ margin: 0, color: '#333' }}>{projectName}</h1>
            <button onClick={() => setIsEditingName(true)} style={{ background: 'none', border: 'none', color: '#007bff', cursor: 'pointer', fontSize: '16px' }}>✏️ Edit</button>
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '30px' }}>
        
        {/* Left Column: Tasks */}
        <div style={{ backgroundColor: 'white', padding: '25px', borderRadius: '10px', boxShadow: '0 4px 12px rgba(0,0,0,0.08)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <h3 style={{ margin: 0, color: '#333' }}>Project Tasks</h3>
            <button onClick={() => setShowTaskModal(true)} style={saveBtn}>+ Add Task</button>
          </div>
          
          {tasks.length === 0 ? <p style={{ color: '#888' }}>No tasks yet.</p> : null}
          
          {tasks.map(task => (
            <div key={task.id} style={{ borderLeft: `4px solid ${task.status === 'Done' ? '#28a745' : '#007bff'}`, padding: '15px', backgroundColor: '#f8f9fa', marginBottom: '15px', borderRadius: '4px' }}>
              
              {/* Task Header & Info */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ flex: 1 }}>
                  <h4 style={{ margin: '0 0 5px 0', textDecoration: task.status === 'Done' ? 'line-through' : 'none', color: '#007bff' }}>
                    {task.title}
                  </h4>
                  <p style={{ color: '#666', margin: '0 0 8px 0', fontSize: '14px' }}>{task.description}</p>
                  {task.assignee_name && <span style={{ backgroundColor: '#e9ecef', padding: '3px 8px', borderRadius: '12px', fontSize: '12px' }}>👤 {task.assignee_name}</span>}
                </div>
                
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                  <select value={task.status} onChange={(e) => handleStatusChange(task.id, e.target.value)} style={{ padding: '5px', borderRadius: '5px', border: '1px solid #ccc', cursor: 'pointer' }}>
                    <option value="To Do">To Do</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Done">Done</option>
                  </select>
                  
                  {/* Expand/Collapse Button */}
                  <button onClick={() => toggleTaskDetails(task.id)} style={{ padding: '6px 12px', backgroundColor: expandedTaskId === task.id ? '#6c757d' : '#17a2b8', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}>
                    {expandedTaskId === task.id ? '🔼 Hide' : '💬 / 📎 Open'}
                  </button>
                </div>
              </div>

              {/* Inline Comments & File Upload Section */}
              {expandedTaskId === task.id && (
                <div style={{ marginTop: '15px', paddingTop: '15px', borderTop: '1px solid #ddd', backgroundColor: '#fff', padding: '15px', borderRadius: '8px' }}>
                  
                  {/* File Upload Section */}
                  <div style={{ marginBottom: '20px' }}>
                    <h5 style={{ margin: '0 0 8px 0', color: '#555' }}>📎 Attach File</h5>
                    <form onSubmit={handleFileUpload} style={{ display: 'flex', gap: '10px' }}>
                      <input type="file" onChange={(e) => setSelectedFile(e.target.files[0])} style={{ flex: 1, fontSize: '12px' }} />
                      <button type="submit" style={{ ...saveBtn, padding: '5px 15px', fontSize: '12px' }}>Upload</button>
                    </form>
                  </div>

                  {/* Comments Section */}
                  <h5 style={{ margin: '0 0 8px 0', color: '#555' }}>💬 Comments</h5>
                  <div style={{ maxHeight: '150px', overflowY: 'auto', marginBottom: '10px', paddingRight: '5px' }}>
                    {comments.length === 0 ? <p style={{ color: '#888', fontSize: '13px', margin: 0 }}>No comments yet.</p> : null}
                    {comments.map((c, i) => (
                      <div key={i} style={{ backgroundColor: '#e9ecef', padding: '8px', borderRadius: '8px', marginBottom: '6px' }}>
                        <strong style={{ fontSize: '12px', color: '#007bff' }}>{c.user_name || 'User'}</strong>
                        <span style={{ fontSize: '10px', color: '#888', marginLeft: '10px' }}>{new Date(c.timestamp).toLocaleTimeString()}</span>
                        <p style={{ margin: '3px 0 0 0', fontSize: '13px' }}>{c.text}</p>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={handleAddComment} style={{ display: 'flex', gap: '10px' }}>
                    <input type="text" placeholder="Type a comment..." value={newComment} onChange={(e) => setNewComment(e.target.value)} required style={{ ...inputStyle, flex: 1, padding: '8px' }} />
                    <button type="submit" style={{ ...saveBtn, padding: '8px 15px', fontSize: '13px' }}>Send</button>
                  </form>
                </div>
              )}

            </div>
          ))}
        </div>

        {/* Right Column: Members & Activity */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
          
          <div style={{ backgroundColor: 'white', padding: '25px', borderRadius: '10px', boxShadow: '0 4px 12px rgba(0,0,0,0.08)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ margin: 0, color: '#333' }}>Team</h3>
              <button onClick={() => setShowMemberModal(true)} style={saveBtn}>+ Add Member</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {projectMembers.map((member, index) => (
                <div key={index} style={{ padding: '10px', backgroundColor: '#f1f3f5', borderRadius: '5px', fontWeight: '500' }}>
                  👤 {member.username || member.member_name}
                </div>
              ))}
            </div>
          </div>

          <div style={{ backgroundColor: 'white', padding: '25px', borderRadius: '10px', boxShadow: '0 4px 12px rgba(0,0,0,0.08)', maxHeight: '300px', overflowY: 'auto' }}>
            <h3 style={{ margin: '0 0 20px 0', color: '#333' }}>Activity Log ⚡</h3>
            <ul style={{ paddingLeft: '20px', margin: 0, color: '#555', fontSize: '14px' }}>
              {activityLogs.map(log => (
                <li key={log.id} style={{ marginBottom: '10px' }}>
                  {log.action} <span style={{ color: '#aaa', fontSize: '12px' }}>- {new Date(log.timestamp).toLocaleTimeString()}</span>
                </li>
              ))}
            </ul>
          </div>

        </div>
      </div>

      {/* Add Member Modal */}
      {showMemberModal && (
        <div style={modalStyle}>
          <div style={modalContent}>
            <h3 style={{marginTop: 0}}>Add Member</h3>
            <form onSubmit={handleAddMemberSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <input type="text" placeholder="Enter Name" value={memberInputName} onChange={(e) => setMemberInputName(e.target.value)} required style={inputStyle} />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button type="button" onClick={() => setShowMemberModal(false)} style={cancelBtn}>Cancel</button>
                <button type="submit" style={saveBtn}>Add</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Task Modal */}
      {showTaskModal && (
        <div style={modalStyle}>
          <div style={modalContent}>
            <h3 style={{marginTop: 0}}>New Task</h3>
            <form onSubmit={handleAddTaskSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <input type="text" placeholder="Task Title" value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} required style={inputStyle} />
              <textarea placeholder="Description" value={newTaskDesc} onChange={(e) => setNewTaskDesc(e.target.value)} rows="3" style={inputStyle} />
              
              <select value={taskAssignee} onChange={(e) => setTaskAssignee(e.target.value)} style={inputStyle}>
                <option value="">-- Assign to -- (Optional)</option>
                {projectMembers.map((member, index) => (
                  <option key={index} value={member.username || member.member_name}>{member.username || member.member_name}</option>
                ))}
              </select>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button type="button" onClick={() => setShowTaskModal(false)} style={cancelBtn}>Cancel</button>
                <button type="submit" style={{ ...saveBtn, backgroundColor: '#007bff' }}>Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// Styles
const modalStyle = { position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 };
const modalContent = { backgroundColor: 'white', padding: '30px', borderRadius: '12px', width: '350px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)' };
const inputStyle = { padding: '12px', borderRadius: '6px', border: '1px solid #ddd', outline: 'none' };
const cancelBtn = { padding: '10px 15px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold' };
const saveBtn = { padding: '10px 15px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold' };

export default ProjectDetail;