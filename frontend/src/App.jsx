import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';

// Pages
import Login from './pages/Login';
import SignUp from './pages/SignUp';
import Dashboard from './pages/Dashboard';
import ProjectDetail from './pages/ProjectDetail';

// Protected Route Component
const ProtectedRoute = ({ children }) => {
  const token = localStorage.getItem('token');
  
  // டோக்கன் இல்லாவிட்டாலோ அல்லது தவறாக இருந்தாலோ லாகின் பக்கத்திற்கு தள்ளிவிடும்
  if (!token || token === "null" || token === "undefined") {
    return <Navigate to="/" replace />;
  }
  
  return children;
};

function App() {
  return (
    <Router>
      <Routes>
        {/* Public Routes (அனைவருக்கும் திறந்திருக்கும்) */}
        <Route path="/" element={<Login />} />
        <Route path="/signup" element={<SignUp />} />
        
        {/* Protected Routes (லாகின் செய்தவர்கள் மட்டும்) */}
        <Route 
          path="/dashboard" 
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          } 
        />
        
        <Route 
          path="/project/:id" 
          element={
            <ProtectedRoute>
              <ProjectDetail />
            </ProtectedRoute>
          } 
        />

        {/* தவறான URL அடித்தால் லாகின் பக்கத்திற்கு அனுப்ப */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

export default App;