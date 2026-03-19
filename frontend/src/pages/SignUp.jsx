import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';

function SignUp() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSignUp = async (e) => {
    e.preventDefault();
    try {
      // Backend-ல் நாம் ஏற்கனவே வைத்திருக்கும் /users/ API-க்கு அனுப்புகிறோம்
      await axios.post('http://127.0.0.1:8000/users/', {
        username: username,
        password: password
      });
      
      alert("கணக்கு உருவாக்கப்பட்டது! இப்போது லாக்-இன் செய்யவும்.");
      navigate('/'); // லாகின் பக்கத்திற்குத் தள்ளுகிறது
    } catch (err) {
      setError("இந்த யூசர் பெயர் ஏற்கனவே இருக்கலாம் அல்லது சர்வர் பிழை.");
      console.error(err);
    }
  };

  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', backgroundColor: '#f0f2f5' }}>
      <div style={{ backgroundColor: 'white', padding: '40px', borderRadius: '10px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', width: '350px' }}>
        <h2 style={{ textAlign: 'center', color: '#333' }}>Sign Up</h2>
        {error && <p style={{ color: 'red', fontSize: '14px', textAlign: 'center' }}>{error}</p>}
        
        <form onSubmit={handleSignUp} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
          <input 
            type="text" 
            placeholder="Username" 
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required 
            style={{ padding: '12px', borderRadius: '5px', border: '1px solid #ddd' }}
          />
          <input 
            type="password" 
            placeholder="Password" 
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required 
            style={{ padding: '12px', borderRadius: '5px', border: '1px solid #ddd' }}
          />
          <button type="submit" style={{ padding: '12px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold' }}>
            Register 🚀
          </button>
        </form>
        
        <p style={{ textAlign: 'center', marginTop: '20px', fontSize: '14px' }}>
          ஏற்கனவே கணக்கு உள்ளதா? <Link to="/" style={{ color: '#007bff', textDecoration: 'none' }}>Login இங்கே</Link>
        </p>
      </div>
    </div>
  );
}

export default SignUp;