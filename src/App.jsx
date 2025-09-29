// App.jsx
import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './components/Login';
import TeacherDashboard from './components/TeacherDashboard';
import AddStudent from './components/AddStudent';
import StudentProgress from './components/StudentProgress';
import ProgressReport from './components/ProgressReport';
import LessonPlanner from './components/LessonPlanner';
import AssessmentTracker from './components/AssessmentTracker';
import CommunicationCenter from './components/CommunicationCenter';
import './App.css';

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentTeacher, setCurrentTeacher] = useState(null);

  useEffect(() => {
    const savedAuth = localStorage.getItem('teacherAuth');
    if (savedAuth) {
      setIsAuthenticated(true);
      setCurrentTeacher(JSON.parse(savedAuth));
    }
  }, []);

  const login = (teacherData) => {
    setIsAuthenticated(true);
    setCurrentTeacher(teacherData);
    localStorage.setItem('teacherAuth', JSON.stringify(teacherData));
  };

  const logout = () => {
    setIsAuthenticated(false);
    setCurrentTeacher(null);
    localStorage.removeItem('teacherAuth');
  };

  return (
    <Router>
      <div className="min-h-screen bg-gray-50">
        <Routes>
          <Route 
            path="/login" 
            element={
              !isAuthenticated ? 
              <Login onLogin={login} /> : 
              <Navigate to="/dashboard" replace />
            } 
          />
          <Route 
            path="/dashboard" 
            element={
              isAuthenticated ? 
              <TeacherDashboard teacher={currentTeacher} onLogout={logout} /> : 
              <Navigate to="/login" replace />
            } 
          />
          <Route 
            path="/add-student" 
            element={
              isAuthenticated ? 
              <AddStudent teacher={currentTeacher} /> : 
              <Navigate to="/login" replace />
            } 
          />
          <Route 
            path="/student-progress" 
            element={
              isAuthenticated ? 
              <StudentProgress teacher={currentTeacher} /> : 
              <Navigate to="/login" replace />
            } 
          />
          <Route 
            path="/progress-report/:studentId" 
            element={
              isAuthenticated ? 
              <ProgressReport teacher={currentTeacher} /> : 
              <Navigate to="/login" replace />
            } 
          />
          <Route 
            path="/lesson-planner" 
            element={
              isAuthenticated ? 
              <LessonPlanner teacher={currentTeacher} /> : 
              <Navigate to="/login" replace />
            } 
          />
          <Route 
            path="/assessment-tracker" 
            element={
              isAuthenticated ? 
              <AssessmentTracker teacher={currentTeacher} /> : 
              <Navigate to="/login" replace />
            } 
          />
          <Route 
            path="/communication-center" 
            element={
              isAuthenticated ? 
              <CommunicationCenter teacher={currentTeacher} /> : 
              <Navigate to="/login" replace />
            } 
          />
          <Route path="/" element={<Navigate to="/login" replace />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;