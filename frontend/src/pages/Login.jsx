import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom'; // Link இங்கே சேர்க்கப்பட்டுள்ளது
import axios from 'axios';

function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState(''); 
  const [error, setError] = useState(''); 
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');

    const formData = new URLSearchParams();
    formData.append('username', username);
    formData.append('password', password);

    try {
      const response = await axios.post('http://127.0.0.1:8000/token', formData, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      });

      const token = response.data.access_token;
      localStorage.setItem('token', token);
      localStorage.setItem('username', username);

      navigate('/dashboard');
    } catch (err) {
      console.error("Login failed:", err);
      setError("Username அல்லது Password தவறானது!");
    }
  };

  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', backgroundColor: '#f4f7f6' }}>
      <div style={{ padding: '40px', backgroundColor: 'white', borderRadius: '10px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', textAlign: 'center', width: '350px' }}>
        <h2 style={{ marginBottom: '10px', color: '#333' }}>Project Manager</h2>
        <p style={{ color: '#666', marginBottom: '20px' }}>Please login to continue</p>
        
        {error && <p style={{ color: 'red', fontSize: '14px', marginBottom: '10px' }}>{error}</p>}

        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
          <input 
            type="text" 
            placeholder="Username" 
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            style={{ padding: '12px', fontSize: '16px', borderRadius: '5px', border: '1px solid #ccc', outline: 'none' }}
          />
          <input 
            type="password" 
            placeholder="Password" 
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            style={{ padding: '12px', fontSize: '16px', borderRadius: '5px', border: '1px solid #ccc', outline: 'none' }}
          />
          <button type="submit" style={{ padding: '12px', fontSize: '16px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold' }}>
            Login
          </button>
        </form>

        {/* Sign Up பக்கத்திற்கான லிங்க் இங்கே சேர்க்கப்பட்டுள்ளது */}
        <div style={{ marginTop: '20px', fontSize: '14px', color: '#666' }}>
          Don't have an account? 
          <Link to="/signup" style={{ color: '#007bff', textDecoration: 'none', marginLeft: '5px', fontWeight: 'bold' }}>
            Register here
          </Link>
        </div>
      </div>
    </div>
  );
}

export default Login;