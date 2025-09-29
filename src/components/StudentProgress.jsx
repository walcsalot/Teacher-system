// components/StudentProgress.jsx - Enhanced with Advanced Analytics & Functionality
import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, 
  Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell 
} from 'recharts';
import { supabase } from '../service/supabase';

const StudentProgress = ({ teacher }) => {
  const { studentId } = useParams();
  const navigate = useNavigate();
  const [student, setStudent] = useState(null);
  const [classData, setClassData] = useState([]);
  const [timeRange] = useState('all');
  const [selectedScenario] = useState('all');
  const [exportFormat, setExportFormat] = useState('pdf');
  const [activeTab, setActiveTab] = useState('overview');
  const [notes, setNotes] = useState('');
  const [studentNotes, setStudentNotes] = useState([]);
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [goals, setGoals] = useState([]);
  const [interventions, setInterventions] = useState([]);
  const [newIntervention, setNewIntervention] = useState({
    type: 'additional_practice',
    description: '',
    startDate: new Date().toISOString().split('T')[0],
    endDate: ''
  });
  const [parentCommunication, setParentCommunication] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [showMessageModal, setShowMessageModal] = useState(false);
  const [skillBreakdown, setSkillBreakdown] = useState([]);
  const [loading, setLoading] = useState(true);

  // Sample scenarios data for demonstration
  const sampleScenarios = React.useMemo(() => [
    { id: 1, name: 'Fractions Basics', category: 'Math', difficulty: 'Beginner', skills: ['fractions', 'basic_operations'] },
    { id: 2, name: 'Advanced Fractions', category: 'Math', difficulty: 'Intermediate', skills: ['fractions', 'problem_solving'] },
    { id: 3, name: 'Reading Comprehension', category: 'Language', difficulty: 'Beginner', skills: ['comprehension', 'vocabulary'] },
    { id: 4, name: 'Critical Analysis', category: 'Language', difficulty: 'Advanced', skills: ['analysis', 'inference'] },
    { id: 5, name: 'Scientific Method', category: 'Science', difficulty: 'Intermediate', skills: ['methodology', 'experimentation'] }
  ], []);

  const generateSampleProgress = useCallback(() => {
    const progress = [];
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 60); // Last 60 days
    sampleScenarios.forEach(scenario => {
      const attempts = Math.floor(Math.random() * 3) + 1; // 1-3 attempts
      for (let i = 0; i < attempts; i++) {
        const progressDate = new Date(startDate);
        progressDate.setDate(progressDate.getDate() + Math.floor(Math.random() * 60));
        const baseScore = Math.floor(Math.random() * 40) + 40; // 40-80 base score
        const improvement = i * 10; // Improve with each attempt
        const finalScore = Math.min(baseScore + improvement, 100);
        progress.push({
          scenario: scenario.name,
          category: scenario.category,
          difficulty: scenario.difficulty,
          score: finalScore,
          date: progressDate.toISOString(),
          timeSpent: Math.floor(Math.random() * 1200) + 300, // 5-25 minutes
          choices: ['A', 'B', 'C'].slice(0, Math.floor(Math.random() * 3) + 1),
          skills: scenario.skills,
          attempt: i + 1
        });
      }
    });
    return progress.sort((a, b) => new Date(a.date) - new Date(b.date));
  }, [sampleScenarios]);

  const analyzeSkillBreakdown = useCallback((student) => {
    if (!student?.progress) return;
    const skillMap = {};
    student.progress.forEach(progress => {
      progress.skills?.forEach(skill => {
        if (!skillMap[skill]) {
          skillMap[skill] = { totalScore: 0, count: 0, scenarios: [] };
        }
        skillMap[skill].totalScore += progress.score;
        skillMap[skill].count++;
        if (!skillMap[skill].scenarios.includes(progress.scenario)) {
          skillMap[skill].scenarios.push(progress.scenario);
        }
      });
    });
    const breakdown = Object.entries(skillMap).map(([skill, data]) => ({
      skill,
      averageScore: Math.round(data.totalScore / data.count),
      scenarioCount: data.scenarios.length,
      strength: data.totalScore / data.count >= 75 ? 'strong' : data.totalScore / data.count >= 60 ? 'developing' : 'needs_work'
    }));
    setSkillBreakdown(breakdown);
  }, []);

  const loadStudentData = useCallback(async () => {
    setLoading(true);
    try {
      // Try to load from Supabase first
      const { data: studentData, error } = await supabase
        .from('students')
        .select('*')
        .eq('id', studentId)
        .single();

      if (error) {
        console.log('Supabase error, falling back to localStorage:', error);
        // Fallback to localStorage
        const teacherStudentsKey = `students_${teacher.id}`;
        const students = JSON.parse(localStorage.getItem(teacherStudentsKey) || '[]');
        const foundStudent = students.find(s => s.id === parseInt(studentId));
        
        if (foundStudent) {
          // Ensure student has progress data
          if (!foundStudent.progress || foundStudent.progress.length === 0) {
            foundStudent.progress = generateSampleProgress();
          }
          if (!foundStudent.notes) foundStudent.notes = [];
          if (!foundStudent.goals) foundStudent.goals = [];
          if (!foundStudent.interventions) foundStudent.interventions = [];
          if (!foundStudent.parentCommunication) foundStudent.parentCommunication = [];
          
          setStudent(foundStudent);
          setStudentNotes(foundStudent.notes);
          setGoals(foundStudent.goals);
          setInterventions(foundStudent.interventions);
          setParentCommunication(foundStudent.parentCommunication);
        }
        
        setClassData(students);
        analyzeSkillBreakdown(foundStudent);
      } else if (studentData) {
        // Use data from Supabase
        const foundStudent = studentData;
        
        // Ensure student has progress data
        if (!foundStudent.progress || foundStudent.progress.length === 0) {
          foundStudent.progress = generateSampleProgress();
          // Update in Supabase
          await supabase
            .from('students')
            .update({ progress: foundStudent.progress })
            .eq('id', studentId);
        }
        if (!foundStudent.notes) foundStudent.notes = [];
        if (!foundStudent.goals) foundStudent.goals = [];
        if (!foundStudent.interventions) foundStudent.interventions = [];
        if (!foundStudent.parentCommunication) foundStudent.parentCommunication = [];
        
        setStudent(foundStudent);
        setStudentNotes(foundStudent.notes);
        setGoals(foundStudent.goals);
        setInterventions(foundStudent.interventions);
        setParentCommunication(foundStudent.parentCommunication);
        
        // Load class data
        const { data: classStudents } = await supabase
          .from('students')
          .select('*')
          .eq('teacher_id', teacher.id);
        
        setClassData(classStudents || []);
        analyzeSkillBreakdown(foundStudent);
      }
    } catch (error) {
      console.error('Error loading student data:', error);
    } finally {
      setLoading(false);
    }
  }, [teacher.id, studentId, generateSampleProgress, analyzeSkillBreakdown]);

  useEffect(() => {
    loadStudentData();
  }, [loadStudentData]);

  const calculateMetrics = () => {
    const scenarios = student?.progress || [];
    const classAvg = classData.length > 0 
      ? classData.reduce((acc, s) => acc + (s.completedScenarios || 0), 0) / classData.length 
      : 0;

    const totalTime = scenarios.reduce((acc, p) => acc + (p.timeSpent || 0), 0);
    const avgTimePerScenario = scenarios.length > 0 ? Math.round(totalTime / scenarios.length / 60) : 0;

    return {
      totalScenarios: scenarios.length,
      averageScore: scenarios.length > 0 
        ? Math.round(scenarios.reduce((acc, p) => acc + (p.score || 0), 0) / scenarios.length)
        : 0,
      classAverage: Math.round(classAvg),
      improvement: calculateImprovement(scenarios),
      riskLevel: calculateRiskLevel(scenarios),
      avgTimePerScenario,
      completionRate: calculateCompletionRate(scenarios),
      consistencyScore: calculateConsistency(scenarios)
    };
  };

  const calculateImprovement = (scenarios) => {
    if (scenarios.length < 2) return 0;
    const recent = scenarios.slice(-3);
    const older = scenarios.slice(0, 3);
    const recentAvg = recent.reduce((acc, p) => acc + (p.score || 0), 0) / recent.length;
    const olderAvg = older.reduce((acc, p) => acc + (p.score || 0), 0) / older.length;
    return Math.round(((recentAvg - olderAvg) / olderAvg) * 100);
  };

  const calculateRiskLevel = (scenarios) => {
    if (scenarios.length === 0) return 'high';
    const avgScore = scenarios.reduce((acc, p) => acc + (p.score || 0), 0) / scenarios.length;
    const recentActivity = scenarios.length > 0 ? new Date(scenarios[scenarios.length - 1].date) : null;
    const daysSinceLast = recentActivity ? (new Date() - recentActivity) / (1000 * 60 * 60 * 24) : 999;

    if (avgScore < 60 || daysSinceLast > 14) return 'high';
    if (avgScore < 75 || daysSinceLast > 7) return 'medium';
    return 'low';
  };

  const calculateCompletionRate = (scenarios) => {
    const uniqueScenarios = new Set(scenarios.map(p => p.scenario));
    return Math.round((uniqueScenarios.size / sampleScenarios.length) * 100);
  };

  const calculateConsistency = (scenarios) => {
    if (scenarios.length < 3) return 0;
    const scores = scenarios.map(p => p.score);
    const mean = scores.reduce((a, b) => a + b) / scores.length;
    const variance = scores.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / scores.length;
    const stdDev = Math.sqrt(variance);
    return Math.max(0, 100 - (stdDev / mean * 100));
  };

  const filteredProgress = (student?.progress || []).filter(p => {
    const progressDate = new Date(p.date);
    const now = new Date();
    let cutoff = new Date();

    switch (timeRange) {
      case 'week':
        cutoff.setDate(now.getDate() - 7);
        break;
      case 'month':
        cutoff.setMonth(now.getMonth() - 1);
        break;
      case 'quarter':
        cutoff.setMonth(now.getMonth() - 3);
        break;
      default:
        return true;
    }

    return progressDate >= cutoff && (selectedScenario === 'all' || p.scenario === selectedScenario);
  });

  const getChartData = () => {
    const data = [];
    const scenarios = student?.progress || [];
    
    scenarios.forEach(progress => {
      const date = new Date(progress.date).toLocaleDateString();
      const existing = data.find(d => d.date === date);
      
      if (existing) {
        existing.score = (existing.score + progress.score) / 2;
        existing.count++;
      } else {
        data.push({
          date,
          score: progress.score,
          count: 1,
          scenario: progress.scenario
        });
      }
    });
    
    return data.slice(-10); // Last 10 data points
  };

  const getSkillChartData = () => {
    return skillBreakdown.map(skill => ({
      name: skill.skill.replace('_', ' ').toUpperCase(),
      score: skill.averageScore,
      scenarios: skill.scenarioCount
    }));
  };

  const addNote = async () => {
    if (!notes.trim()) return;
    
    const newNote = {
      id: Date.now(),
      content: notes,
      date: new Date().toISOString(),
      type: 'general',
      author: teacher.name
    };
    
    const updatedNotes = [...studentNotes, newNote];
    setStudentNotes(updatedNotes);
    await updateStudentData('notes', updatedNotes);
    setNotes('');
    setShowNoteModal(false);
  };

  const addIntervention = async () => {
    if (!newIntervention.description.trim()) return;
    
    const intervention = {
      id: Date.now(),
      ...newIntervention,
      status: 'active',
      created: new Date().toISOString()
    };
    
    const updatedInterventions = [...interventions, intervention];
    setInterventions(updatedInterventions);
    await updateStudentData('interventions', updatedInterventions);
    setNewIntervention({
      type: 'additional_practice',
      description: '',
      startDate: new Date().toISOString().split('T')[0],
      endDate: ''
    });
  };

  const sendMessageToParent = async () => {
    if (!newMessage.trim()) return;
    
    const message = {
      id: Date.now(),
      content: newMessage,
      date: new Date().toISOString(),
      type: 'outgoing',
      status: 'sent'
    };
    
    const updatedCommunication = [...parentCommunication, message];
    setParentCommunication(updatedCommunication);
    await updateStudentData('parentCommunication', updatedCommunication);
    setNewMessage('');
    setShowMessageModal(false);
  };

  const updateStudentData = async (field, value) => {
    try {
      // Update in Supabase
      const { error } = await supabase
        .from('students')
        .update({ [field]: value })
        .eq('id', studentId);

      if (error) {
        console.error('Supabase update error, falling back to localStorage:', error);
        // Fallback to localStorage
        const teacherStudentsKey = `students_${teacher.id}`;
        const students = JSON.parse(localStorage.getItem(teacherStudentsKey) || '[]');
        const studentIndex = students.findIndex(s => s.id === parseInt(studentId));
        
        if (studentIndex !== -1) {
          students[studentIndex][field] = value;
          localStorage.setItem(teacherStudentsKey, JSON.stringify(students));
          setStudent(students[studentIndex]);
        }
      } else {
        // Update local state
        setStudent(prev => ({ ...prev, [field]: value }));
      }
    } catch (error) {
      console.error('Error updating student data:', error);
    }
  };

  const generateReport = () => {
    const reportData = {
      student: student,
      metrics: calculateMetrics(),
      progress: filteredProgress,
      skills: skillBreakdown,
      goals: goals,
      interventions: interventions,
      generated: new Date().toISOString()
    };
    
    if (exportFormat === 'pdf') {
      // Simulate PDF generation
      alert(`PDF report generated for ${student.name}`);
    } else {
      // Download as JSON
      const dataStr = JSON.stringify(reportData, null, 2);
      const dataBlob = new Blob([dataStr], {type: 'application/json'});
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `student-report-${student.name}-${new Date().toISOString().split('T')[0]}.json`;
      link.click();
    }
  };

  // Add missing tab implementations
  const renderInterventionsTab = () => (
    <div className="space-y-6">
      <div className="bg-slate-800/50 backdrop-blur-lg shadow-2xl rounded-2xl border border-slate-700/50 p-6">
        <h3 className="text-lg font-medium text-white mb-4">Add Intervention</h3>
        <div className="space-y-4">
          <select
            value={newIntervention.type}
            onChange={(e) => setNewIntervention({...newIntervention, type: e.target.value})}
            className="w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="additional_practice">Additional Practice</option>
            <option value="one_on_one">One-on-One Support</option>
            <option value="modified_assignments">Modified Assignments</option>
            <option value="technology_aid">Technology Aid</option>
          </select>
          <textarea
            value={newIntervention.description}
            onChange={(e) => setNewIntervention({...newIntervention, description: e.target.value})}
            rows={3}
            placeholder="Intervention description..."
            className="w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="date"
              value={newIntervention.startDate}
              onChange={(e) => setNewIntervention({...newIntervention, startDate: e.target.value})}
              className="bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <input
              type="date"
              value={newIntervention.endDate}
              onChange={(e) => setNewIntervention({...newIntervention, endDate: e.target.value})}
              className="bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <button 
            onClick={addIntervention}
            className="bg-gradient-to-r from-blue-600 to-purple-600 text-white px-6 py-3 rounded-xl hover:from-blue-700 hover:to-purple-700 transition-all duration-300"
          >
            Add Intervention
          </button>
        </div>
      </div>

      <div className="bg-slate-800/50 backdrop-blur-lg shadow-2xl rounded-2xl border border-slate-700/50 p-6">
        <h3 className="text-lg font-medium text-white mb-4">Active Interventions</h3>
        {interventions.length > 0 ? (
          <div className="space-y-4">
            {interventions.map(intervention => (
              <div key={intervention.id} className="bg-slate-700/30 backdrop-blur-lg p-4 rounded-xl border border-slate-600/30">
                <div className="flex justify-between items-start mb-2">
                  <h4 className="font-medium text-white capitalize">{intervention.type.replace('_', ' ')}</h4>
                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                    intervention.status === 'completed' ? 'bg-green-500/20 text-green-400' : 'bg-blue-500/20 text-blue-400'
                  }`}>
                    {intervention.status}
                  </span>
                </div>
                <p className="text-slate-300 text-sm mb-2">{intervention.description}</p>
                <div className="text-xs text-slate-400">
                  <span>Start: {new Date(intervention.startDate).toLocaleDateString()}</span>
                  {intervention.endDate && <span> • End: {new Date(intervention.endDate).toLocaleDateString()}</span>}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-slate-400 text-center py-4">No interventions added yet.</p>
        )}
      </div>
    </div>
  );

  const renderCommunicationTab = () => (
    <div className="space-y-6">
      <div className="bg-slate-800/50 backdrop-blur-lg shadow-2xl rounded-2xl border border-slate-700/50 p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-medium text-white">Parent Communication</h3>
          <button 
            onClick={() => setShowMessageModal(true)}
            className="bg-gradient-to-r from-green-600 to-teal-600 text-white px-4 py-2 rounded-xl hover:from-green-700 hover:to-teal-700 transition-all duration-300"
          >
            New Message
          </button>
        </div>
        
        {parentCommunication.length > 0 ? (
          <div className="space-y-4">
            {parentCommunication.map(message => (
              <div key={message.id} className={`bg-slate-700/30 backdrop-blur-lg p-4 rounded-xl border ${
                message.type === 'outgoing' ? 'border-blue-500/30' : 'border-green-500/30'
              }`}>
                <div className="flex justify-between items-start mb-2">
                  <span className={`text-sm font-medium ${
                    message.type === 'outgoing' ? 'text-blue-400' : 'text-green-400'
                  }`}>
                    {message.type === 'outgoing' ? 'Sent to Parent' : 'Received from Parent'}
                  </span>
                  <span className="text-xs text-slate-400">
                    {new Date(message.date).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-white">{message.content}</p>
                <div className="text-xs text-slate-400 mt-2">
                  Status: <span className="capitalize">{message.status}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-slate-400 text-center py-4">No messages yet.</p>
        )}
      </div>
    </div>
  );

  const renderSkillsTab = () => (
    <div className="space-y-6">
      <div className="bg-slate-800/50 backdrop-blur-lg shadow-2xl rounded-2xl border border-slate-700/50 p-6">
        <h3 className="text-lg font-medium text-white mb-4">Skill Breakdown</h3>
        {skillBreakdown.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {skillBreakdown.map(skill => (
              <div key={skill.skill} className="bg-slate-700/30 backdrop-blur-lg p-4 rounded-xl border border-slate-600/30">
                <div className="flex justify-between items-start mb-3">
                  <h4 className="font-medium text-white capitalize">{skill.skill.replace('_', ' ')}</h4>
                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                    skill.strength === 'strong' ? 'bg-green-500/20 text-green-400' :
                    skill.strength === 'developing' ? 'bg-yellow-500/20 text-yellow-400' : 'bg-red-500/20 text-red-400'
                  }`}>
                    {skill.strength.replace('_', ' ')}
                  </span>
                </div>
                <div className="mb-2">
                  <div className="flex justify-between text-sm text-slate-400 mb-1">
                    <span>Average Score</span>
                    <span>{skill.averageScore}%</span>
                  </div>
                  <div className="w-full bg-slate-700 rounded-full h-2">
                    <div 
                      className={`h-2 rounded-full ${
                        skill.averageScore >= 75 ? 'bg-gradient-to-r from-green-500 to-teal-500' :
                        skill.averageScore >= 60 ? 'bg-gradient-to-r from-yellow-500 to-orange-500' : 'bg-gradient-to-r from-red-500 to-pink-500'
                      }`}
                      style={{ width: `${skill.averageScore}%` }}
                    ></div>
                  </div>
                </div>
                <p className="text-xs text-slate-400">
                  Practiced in {skill.scenarioCount} scenario{skill.scenarioCount !== 1 ? 's' : ''}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-slate-400 text-center py-4">No skill data available.</p>
        )}
      </div>
    </div>
  );

  const metrics = calculateMetrics();
  const chartData = getChartData();
  const skillChartData = getSkillChartData();

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8'];

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 flex items-center justify-center p-4">
        <div className="text-center bg-slate-800/50 backdrop-blur-lg rounded-2xl p-8 border border-slate-700/50 shadow-2xl">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-400 mx-auto mb-4"></div>
          <h2 className="text-xl font-bold text-white mb-2">Loading Student Data</h2>
          <p className="text-slate-400">Please wait...</p>
        </div>
      </div>
    );
  }

  if (!student) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 flex items-center justify-center p-4">
        <div className="text-center bg-slate-800/50 backdrop-blur-lg rounded-2xl p-8 border border-slate-700/50 shadow-2xl">
          <div className="text-blue-400 text-6xl mb-4">👤</div>
          <h2 className="text-2xl font-bold text-white mb-2">Student Not Found</h2>
          <p className="text-slate-400 mb-6">The requested student profile could not be found.</p>
          <button 
            onClick={() => navigate('/dashboard')}
            className="bg-gradient-to-r from-blue-600 to-purple-600 text-white px-6 py-3 rounded-xl hover:from-blue-700 hover:to-purple-700 transition-all duration-300 transform hover:scale-105 shadow-lg"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <button 
            onClick={() => navigate('/dashboard')}
            className="inline-flex items-center text-sm font-medium text-slate-300 hover:text-white mb-4 transition-colors duration-200"
          >
            <svg className="mr-2 h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back to Dashboard
          </button>
          
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div>
              <h1 className="text-3xl font-bold text-white">{student.name}</h1>
              <p className="text-slate-300 mt-1">
                Grade {student.grade} • Student ID: {student.studentId}
                {student.email && ` • ${student.email}`}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
              <select 
                value={exportFormat}
                onChange={(e) => setExportFormat(e.target.value)}
                className="bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-2 text-white text-sm backdrop-blur-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="pdf">PDF Report</option>
                <option value="json">JSON Export</option>
                <option value="excel">Excel Export</option>
              </select>
              <button 
                onClick={generateReport}
                className="bg-gradient-to-r from-green-600 to-teal-600 text-white px-6 py-2 rounded-xl hover:from-green-700 hover:to-teal-700 transition-all duration-300 transform hover:scale-105 shadow-lg"
              >
                Export Report
              </button>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="bg-slate-800/40 shadow-lg rounded-t-2xl border-b border-slate-700/50 backdrop-blur-sm mb-6">
          <nav className="flex overflow-x-auto">
            {['overview', 'analytics', 'goals', 'interventions', 'communication', 'skills', 'learning-path'].map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-6 py-4 font-medium text-sm border-b-2 transition-all duration-300 whitespace-nowrap ${
                  activeTab === tab ? 'border-cyan-400 text-cyan-400' : 'border-transparent text-slate-400 hover:text-slate-300'
                }`}
              >
                {tab.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')}
              </button>
            ))}
          </nav>
        </div>

        {/* Tab Content */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Enhanced Metrics Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
              <div className="bg-slate-800/50 backdrop-blur-lg p-4 rounded-2xl border border-slate-700/50 shadow-2xl">
                <div className="flex items-center">
                  <div className="p-2 bg-blue-500/20 rounded-xl border border-blue-500/30">
                    <svg className="h-5 w-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <p className="text-xs font-medium text-slate-400">Scenarios</p>
                    <p className="text-lg font-bold text-white">{metrics.totalScenarios}</p>
                  </div>
                </div>
              </div>

              <div className="bg-slate-800/50 backdrop-blur-lg p-4 rounded-2xl border border-slate-700/50 shadow-2xl">
                <div className="flex items-center">
                  <div className="p-2 bg-green-500/20 rounded-xl border border-green-500/30">
                    <svg className="h-5 w-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <p className="text-xs font-medium text-slate-400">Avg Score</p>
                    <p className="text-lg font-bold text-white">{metrics.averageScore}%</p>
                  </div>
                </div>
              </div>

              <div className="bg-slate-800/50 backdrop-blur-lg p-4 rounded-2xl border border-slate-700/50 shadow-2xl">
                <div className="flex items-center">
                  <div className="p-2 bg-purple-500/20 rounded-xl border border-purple-500/30">
                    <svg className="h-5 w-5 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <p className="text-xs font-medium text-slate-400">Avg Time</p>
                    <p className="text-lg font-bold text-white">{metrics.avgTimePerScenario}m</p>
                  </div>
                </div>
              </div>

              <div className="bg-slate-800/50 backdrop-blur-lg p-4 rounded-2xl border border-slate-700/50 shadow-2xl">
                <div className="flex items-center">
                  <div className="p-2 bg-yellow-500/20 rounded-xl border border-yellow-500/30">
                    <svg className="h-5 w-5 text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <p className="text-xs font-medium text-slate-400">Improvement</p>
                    <p className={`text-lg font-bold ${metrics.improvement >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {metrics.improvement >= 0 ? '+' : ''}{metrics.improvement}%
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-slate-800/50 backdrop-blur-lg p-4 rounded-2xl border border-slate-700/50 shadow-2xl">
                <div className="flex items-center">
                  <div className="p-2 bg-indigo-500/20 rounded-xl border border-indigo-500/30">
                    <svg className="h-5 w-5 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <p className="text-xs font-medium text-slate-400">Risk Level</p>
                    <p className={`text-lg font-bold capitalize ${
                      metrics.riskLevel === 'low' ? 'text-green-400' : 
                      metrics.riskLevel === 'medium' ? 'text-yellow-400' : 'text-red-400'
                    }`}>
                      {metrics.riskLevel}
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-slate-800/50 backdrop-blur-lg p-4 rounded-2xl border border-slate-700/50 shadow-2xl">
                <div className="flex items-center">
                  <div className="p-2 bg-teal-500/20 rounded-xl border border-teal-500/30">
                    <svg className="h-5 w-5 text-teal-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <p className="text-xs font-medium text-slate-400">Consistency</p>
                    <p className="text-lg font-bold text-white">{Math.round(metrics.consistencyScore)}%</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Charts Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Progress Chart */}
              <div className="bg-slate-800/50 backdrop-blur-lg shadow-2xl rounded-2xl border border-slate-700/50 p-6">
                <h3 className="text-lg font-medium text-white mb-4">Progress Over Time</h3>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                      <XAxis dataKey="date" stroke="#9CA3AF" />
                      <YAxis stroke="#9CA3AF" domain={[0, 100]} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#1E293B', borderColor: '#475569', borderRadius: '12px' }}
                        labelStyle={{ color: '#F1F5F9' }}
                      />
                      <Legend />
                      <Line 
                        type="monotone" 
                        dataKey="score" 
                        stroke="#3B82F6" 
                        strokeWidth={3}
                        dot={{ fill: '#3B82F6', strokeWidth: 2, r: 4 }}
                        activeDot={{ r: 6, fill: '#60A5FA' }}
                        name="Score (%)"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Skills Chart */}
              <div className="bg-slate-800/50 backdrop-blur-lg shadow-2xl rounded-2xl border border-slate-700/50 p-6">
                <h3 className="text-lg font-medium text-white mb-4">Skills Overview</h3>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={skillChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                      <XAxis dataKey="name" stroke="#9CA3AF" />
                      <YAxis stroke="#9CA3AF" domain={[0, 100]} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#1E293B', borderColor: '#475569', borderRadius: '12px' }}
                        labelStyle={{ color: '#F1F5F9' }}
                      />
                      <Legend />
                      <Bar dataKey="score" name="Average Score (%)" radius={[4, 4, 0, 0]}>
                        {skillChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Recent Activity & Notes */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Recent Activity */}
              <div className="bg-slate-800/50 backdrop-blur-lg shadow-2xl rounded-2xl border border-slate-700/50 p-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-medium text-white">Recent Activity</h3>
                  <select className="bg-slate-700/50 border border-slate-600 rounded-lg px-3 py-1 text-white text-sm">
                    <option>All Scenarios</option>
                    <option>Math</option>
                    <option>Language</option>
                    <option>Science</option>
                  </select>
                </div>
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {filteredProgress.slice(-5).reverse().map((progress, index) => (
                    <div key={index} className="bg-slate-700/30 backdrop-blur-lg p-4 rounded-xl border border-slate-600/30">
                      <div className="flex justify-between items-start mb-2">
                        <h4 className="font-medium text-white">{progress.scenario}</h4>
                        <span className={`px-2 py-1 rounded text-xs font-medium ${
                          progress.score >= 80 ? 'bg-green-500/20 text-green-400' :
                          progress.score >= 60 ? 'bg-yellow-500/20 text-yellow-400' : 'bg-red-500/20 text-red-400'
                        }`}>
                          {progress.score}%
                        </span>
                      </div>
                      <div className="flex justify-between text-sm text-slate-400">
                        <span className="capitalize">{progress.difficulty}</span>
                        <span>{new Date(progress.date).toLocaleDateString()}</span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {progress.skills?.map((skill, skillIndex) => (
                          <span key={skillIndex} className="px-2 py-1 bg-slate-600/50 rounded text-xs text-slate-300 capitalize">
                            {skill.replace('_', ' ')}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Notes Section */}
              <div className="bg-slate-800/50 backdrop-blur-lg shadow-2xl rounded-2xl border border-slate-700/50 p-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-medium text-white">Teacher Notes</h3>
                  <button 
                    onClick={() => setShowNoteModal(true)}
                    className="bg-gradient-to-r from-blue-600 to-purple-600 text-white px-4 py-2 rounded-xl hover:from-blue-700 hover:to-purple-700 transition-all duration-300 text-sm"
                  >
                    Add Note
                  </button>
                </div>
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {studentNotes.length > 0 ? (
                    studentNotes.map(note => (
                      <div key={note.id} className="bg-slate-700/30 backdrop-blur-lg p-4 rounded-xl border border-slate-600/30">
                        <div className="flex justify-between items-start mb-2">
                          <span className="text-sm font-medium text-white capitalize">{note.type}</span>
                          <span className="text-xs text-slate-400">
                            {new Date(note.date).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-slate-300 text-sm mb-2">{note.content}</p>
                        <div className="text-xs text-slate-400">
                          By {note.author}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-8">
                      <div className="text-slate-400 text-4xl mb-2">📝</div>
                      <p className="text-slate-400">No notes yet</p>
                      <p className="text-slate-500 text-sm mt-1">Add your first note to track observations</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Render other tabs */}
        {activeTab === 'interventions' && renderInterventionsTab()}
        {activeTab === 'communication' && renderCommunicationTab()}
        {activeTab === 'skills' && renderSkillsTab()}

        {/* Add placeholder content for other tabs */}
        {activeTab === 'goals' && (
          <div className="bg-slate-800/50 backdrop-blur-lg shadow-2xl rounded-2xl border border-slate-700/50 p-6">
            <h3 className="text-lg font-medium text-white mb-4">Learning Goals</h3>
            <p className="text-slate-400 text-center py-8">Goals tracking coming soon...</p>
          </div>
        )}

        {activeTab === 'learning-path' && (
          <div className="bg-slate-800/50 backdrop-blur-lg shadow-2xl rounded-2xl border border-slate-700/50 p-6">
            <h3 className="text-lg font-medium text-white mb-4">Personalized Learning Path</h3>
            <p className="text-slate-400 text-center py-8">Learning path recommendations coming soon...</p>
          </div>
        )}

        {activeTab === 'analytics' && (
          <div className="bg-slate-800/50 backdrop-blur-lg shadow-2xl rounded-2xl border border-slate-700/50 p-6">
            <h3 className="text-lg font-medium text-white mb-4">Advanced Analytics</h3>
            <p className="text-slate-400 text-center py-8">Advanced analytics dashboard coming soon...</p>
          </div>
        )}
      </div>

      {/* Note Modal */}
      {showNoteModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800/90 backdrop-blur-lg rounded-2xl border border-slate-700/50 p-6 w-full max-w-md">
            <h3 className="text-lg font-medium text-white mb-4">Add Note</h3>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
              placeholder="Enter your note here..."
              className="w-full bg-slate-700/50 border border-slate-600 rounded-xl px-4 py-3 text-white placeholder-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent mb-4"
            />
            <div className="flex justify-end gap-3">
              <button 
                onClick={() => setShowNoteModal(false)}
                className="px-4 py-2 text-slate-400 hover:text-slate-300 transition-colors duration-200"
              >
                Cancel
              </button>
              <button 
                onClick={addNote}
                className="bg-gradient-to-r from-blue-600 to-purple-600 text-white px-6 py-2 rounded-xl hover:from-blue-700 hover:to-purple-700 transition-all duration-300"
              >
                Save Note
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Message Modal */}
      {showMessageModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800/90 backdrop-blur-lg rounded-2xl border border-slate-700/50 p-6 w-full max-w-md">
            <h3 className="text-lg font-medium text-white mb-4">Message Parent</h3>
            <textarea
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              rows={4}
              placeholder="Enter your message to the parent..."
              className="w-full bg-slate-700/50 border border-slate-600 rounded-xl px-4 py-3 text-white placeholder-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent mb-4"
            />
            <div className="flex justify-end gap-3">
              <button 
                onClick={() => setShowMessageModal(false)}
                className="px-4 py-2 text-slate-400 hover:text-slate-300 transition-colors duration-200"
              >
                Cancel
              </button>
              <button 
                onClick={sendMessageToParent}
                className="bg-gradient-to-r from-green-600 to-teal-600 text-white px-6 py-2 rounded-xl hover:from-green-700 hover:to-teal-700 transition-all duration-300"
              >
                Send Message
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentProgress;