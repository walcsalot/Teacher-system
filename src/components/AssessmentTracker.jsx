// components/AssessmentTracker.jsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../service/supabase';

const AssessmentTracker = ({ teacher }) => {
  const [assessments, setAssessments] = useState([]);
  const [students, setStudents] = useState([]);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [selectedAssessment, setSelectedAssessment] = useState(null);
  const [studentScores, setStudentScores] = useState({});
  const [loading, setLoading] = useState(true);
  const [activeView, setActiveView] = useState('list'); // 'list', 'grades', 'analytics'

  // Form state
  const [formData, setFormData] = useState({
    title: '',
    subject: '',
    gradeLevel: '',
    type: 'quiz',
    maxScore: 100,
    weight: 10,
    date: new Date().toISOString().split('T')[0],
    description: '',
    standards: ''
  });

  const navigate = useNavigate();

  useEffect(() => {
    loadData();
  }, [teacher.id]);

  const loadData = async () => {
    try {
      setLoading(true);
      
      // Load students
      const { data: studentData, error: studentError } = await supabase
        .from('students')
        .select('*')
        .eq('teacher_id', teacher.id);

      if (studentError) throw studentError;
      setStudents(studentData || []);

      // Load assessments
      const { data: assessmentData, error: assessmentError } = await supabase
        .from('assessments')
        .select('*')
        .eq('teacher_id', teacher.id)
        .order('date', { ascending: false });

      if (assessmentError) throw assessmentError;
      setAssessments(assessmentData || []);

      // Load scores
      const { data: scoreData, error: scoreError } = await supabase
        .from('assessment_scores')
        .select('*')
        .in('assessment_id', assessmentData?.map(a => a.id) || []);

      if (scoreError) throw scoreError;

      // Organize scores by assessment and student
      const scoresMap = {};
      scoreData?.forEach(score => {
        if (!scoresMap[score.assessment_id]) {
          scoresMap[score.assessment_id] = {};
        }
        scoresMap[score.assessment_id][score.student_id] = score;
      });
      setStudentScores(scoresMap);

    } catch (error) {
      console.error('Error loading data:', error);
      // Fallback to localStorage
      const savedAssessments = localStorage.getItem(`assessments_${teacher.id}`);
      const savedStudents = localStorage.getItem(`students_${teacher.id}`);
      const savedScores = localStorage.getItem(`scores_${teacher.id}`);
      
      if (savedAssessments) setAssessments(JSON.parse(savedAssessments));
      if (savedStudents) setStudents(JSON.parse(savedStudents));
      if (savedScores) setStudentScores(JSON.parse(savedScores));
    } finally {
      setLoading(false);
    }
  };

  const handleCreateAssessment = async (e) => {
    e.preventDefault();
    try {
      const assessmentData = {
        ...formData,
        teacher_id: teacher.id,
        teacher_name: teacher.name,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      const { data, error } = await supabase
        .from('assessments')
        .insert([assessmentData])
        .select();

      if (error) throw error;

      setAssessments(prev => [data[0], ...prev]);
      setShowCreateForm(false);
      resetForm();

      // Save to localStorage
      const savedAssessments = localStorage.getItem(`assessments_${teacher.id}`);
      const assessmentsArray = savedAssessments ? JSON.parse(savedAssessments) : [];
      assessmentsArray.unshift(data[0]);
      localStorage.setItem(`assessments_${teacher.id}`, JSON.stringify(assessmentsArray));

    } catch (error) {
      console.error('Error creating assessment:', error);
      alert('Error creating assessment. Please try again.');
    }
  };

  const handleScoreUpdate = async (assessmentId, studentId, scoreValue) => {
    try {
      const scoreData = {
        assessment_id: assessmentId,
        student_id: studentId,
        score: parseFloat(scoreValue) || 0,
        teacher_id: teacher.id,
        updated_at: new Date().toISOString()
      };

      const { error } = await supabase
        .from('assessment_scores')
        .upsert([scoreData], { onConflict: 'assessment_id,student_id' });

      if (error) throw error;

      // Update local state
      setStudentScores(prev => ({
        ...prev,
        [assessmentId]: {
          ...prev[assessmentId],
          [studentId]: scoreData
        }
      }));

      // Update localStorage
      const savedScores = localStorage.getItem(`scores_${teacher.id}`);
      const scoresMap = savedScores ? JSON.parse(savedScores) : {};
      if (!scoresMap[assessmentId]) scoresMap[assessmentId] = {};
      scoresMap[assessmentId][studentId] = scoreData;
      localStorage.setItem(`scores_${teacher.id}`, JSON.stringify(scoresMap));

    } catch (error) {
      console.error('Error updating score:', error);
      alert('Error updating score. Please try again.');
    }
  };

  const deleteAssessment = async (assessmentId) => {
    if (!window.confirm('Are you sure you want to delete this assessment?')) return;
    
    try {
      // Delete scores first
      const { error: scoreError } = await supabase
        .from('assessment_scores')
        .delete()
        .eq('assessment_id', assessmentId);

      if (scoreError) throw scoreError;

      // Delete assessment
      const { error } = await supabase
        .from('assessments')
        .delete()
        .eq('id', assessmentId);

      if (error) throw error;

      setAssessments(prev => prev.filter(assessment => assessment.id !== assessmentId));

      // Update localStorage
      const savedAssessments = localStorage.getItem(`assessments_${teacher.id}`);
      if (savedAssessments) {
        const assessmentsArray = JSON.parse(savedAssessments).filter(a => a.id !== assessmentId);
        localStorage.setItem(`assessments_${teacher.id}`, JSON.stringify(assessmentsArray));
      }

    } catch (error) {
      console.error('Error deleting assessment:', error);
      alert('Error deleting assessment. Please try again.');
    }
  };

  const resetForm = () => {
    setFormData({
      title: '',
      subject: '',
      gradeLevel: '',
      type: 'quiz',
      maxScore: 100,
      weight: 10,
      date: new Date().toISOString().split('T')[0],
      description: '',
      standards: ''
    });
  };

  const getGradeColor = (score, maxScore) => {
    const percentage = (score / maxScore) * 100;
    if (percentage >= 90) return 'text-green-400';
    if (percentage >= 80) return 'text-blue-400';
    if (percentage >= 70) return 'text-yellow-400';
    if (percentage >= 60) return 'text-orange-400';
    return 'text-red-400';
  };

  const getTypeColor = (type) => {
    switch (type) {
      case 'quiz': return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
      case 'test': return 'bg-purple-500/20 text-purple-400 border-purple-500/30';
      case 'exam': return 'bg-red-500/20 text-red-400 border-red-500/30';
      case 'project': return 'bg-green-500/20 text-green-400 border-green-500/30';
      case 'homework': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
      default: return 'bg-slate-500/20 text-slate-400 border-slate-500/30';
    }
  };

  const calculateClassAverage = (assessmentId) => {
    const scores = studentScores[assessmentId];
    if (!scores) return null;
    
    const validScores = Object.values(scores).filter(s => s.score != null);
    if (validScores.length === 0) return null;
    
    const total = validScores.reduce((sum, score) => sum + score.score, 0);
    return (total / validScores.length).toFixed(1);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-emerald-900 to-green-900 flex items-center justify-center">
        <div className="text-center bg-slate-800/50 backdrop-blur-lg rounded-2xl p-8 border border-slate-700/50 shadow-2xl">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-400 mx-auto mb-4"></div>
          <h2 className="text-xl font-bold text-white mb-2">Loading Assessments</h2>
          <p className="text-slate-400">Preparing assessment data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-emerald-900 to-green-900">
      {/* Header */}
      <header className="backdrop-blur-xl bg-slate-800/40 border-b border-slate-700/50 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-4">
              <button 
                onClick={() => navigate('/dashboard')}
                className="p-2 text-slate-400 hover:text-white transition-colors rounded-lg hover:bg-slate-700/50"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
              </button>
              <div className="w-12 h-12 bg-gradient-to-br from-emerald-500 to-green-600 rounded-2xl flex items-center justify-center shadow-lg">
                <span className="text-white font-bold text-lg">📊</span>
              </div>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-to-r from-white to-emerald-200 bg-clip-text text-transparent">
                  Assessment Tracker
                </h1>
                <p className="text-slate-300">Track and analyze student performance • {teacher.name}</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              <div className="flex space-x-2">
                <button
                  onClick={() => setActiveView('list')}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-300 ${
                    activeView === 'list' 
                      ? 'bg-emerald-600 text-white' 
                      : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
                  }`}
                >
                  Assessments
                </button>
                <button
                  onClick={() => setActiveView('grades')}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-300 ${
                    activeView === 'grades' 
                      ? 'bg-emerald-600 text-white' 
                      : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
                  }`}
                >
                  Gradebook
                </button>
                <button
                  onClick={() => setActiveView('analytics')}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-300 ${
                    activeView === 'analytics' 
                      ? 'bg-emerald-600 text-white' 
                      : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
                  }`}
                >
                  Analytics
                </button>
              </div>
              <button 
                onClick={() => setShowCreateForm(true)}
                className="flex items-center px-6 py-3 bg-gradient-to-r from-emerald-600 to-green-600 text-white rounded-xl hover:from-emerald-500 hover:to-green-500 transition-all duration-300 shadow-lg font-semibold"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                New Assessment
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Create Assessment Modal */}
        {showCreateForm && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-slate-800/90 backdrop-blur-lg rounded-2xl border border-slate-700/50 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b border-slate-700/50">
                <div className="flex justify-between items-center">
                  <h2 className="text-xl font-bold text-white">Create New Assessment</h2>
                  <button 
                    onClick={() => setShowCreateForm(false)}
                    className="p-2 text-slate-400 hover:text-white transition-colors"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>
              
              <form onSubmit={handleCreateAssessment} className="p-6 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">Assessment Title</label>
                    <input
                      type="text"
                      required
                      value={formData.title}
                      onChange={(e) => setFormData({...formData, title: e.target.value})}
                      className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-xl text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all duration-200"
                      placeholder="Enter assessment title"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">Subject</label>
                    <select
                      required
                      value={formData.subject}
                      onChange={(e) => setFormData({...formData, subject: e.target.value})}
                      className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all duration-200"
                    >
                      <option value="">Select Subject</option>
                      <option value="math">Mathematics</option>
                      <option value="science">Science</option>
                      <option value="english">English</option>
                      <option value="history">History</option>
                      <option value="art">Art</option>
                      <option value="music">Music</option>
                      <option value="pe">Physical Education</option>
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">Assessment Type</label>
                    <select
                      required
                      value={formData.type}
                      onChange={(e) => setFormData({...formData, type: e.target.value})}
                      className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all duration-200"
                    >
                      <option value="quiz">Quiz</option>
                      <option value="test">Test</option>
                      <option value="exam">Exam</option>
                      <option value="project">Project</option>
                      <option value="homework">Homework</option>
                      <option value="participation">Participation</option>
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">Grade Level</label>
                    <input
                      type="text"
                      required
                      value={formData.gradeLevel}
                      onChange={(e) => setFormData({...formData, gradeLevel: e.target.value})}
                      className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-xl text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all duration-200"
                      placeholder="e.g., Grade 5"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">Max Score</label>
                    <input
                      type="number"
                      required
                      value={formData.maxScore}
                      onChange={(e) => setFormData({...formData, maxScore: parseInt(e.target.value)})}
                      className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all duration-200"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">Weight (%)</label>
                    <input
                      type="number"
                      required
                      min="0"
                      max="100"
                      value={formData.weight}
                      onChange={(e) => setFormData({...formData, weight: parseInt(e.target.value)})}
                      className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all duration-200"
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">Date</label>
                  <input
                    type="date"
                    required
                    value={formData.date}
                    onChange={(e) => setFormData({...formData, date: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all duration-200"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">Description</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({...formData, description: e.target.value})}
                    rows="3"
                    className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-xl text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all duration-200"
                    placeholder="Assessment description and instructions"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">Standards</label>
                  <textarea
                    value={formData.standards}
                    onChange={(e) => setFormData({...formData, standards: e.target.value})}
                    rows="2"
                    className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-xl text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all duration-200"
                    placeholder="Relevant educational standards"
                  />
                </div>
                
                <div className="flex justify-end space-x-4 pt-6 border-t border-slate-700/50">
                  <button
                    type="button"
                    onClick={() => setShowCreateForm(false)}
                    className="px-6 py-3 text-slate-300 hover:text-white transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-3 bg-gradient-to-r from-emerald-600 to-green-600 text-white rounded-xl hover:from-emerald-500 hover:to-green-500 transition-all duration-300 font-semibold"
                  >
                    Create Assessment
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Assessments List View */}
        {activeView === 'list' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
            {assessments.map((assessment) => (
              <div key={assessment.id} className="bg-slate-800/40 backdrop-blur-sm rounded-2xl border border-slate-700/50 p-6 hover:border-slate-600/50 transition-all duration-300 group">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-white group-hover:text-emerald-300 transition-colors">
                      {assessment.title}
                    </h3>
                    <div className="flex items-center space-x-2 mt-1">
                      <span className="text-sm text-slate-400">{assessment.subject}</span>
                      <span className="text-slate-600">•</span>
                      <span className="text-sm text-slate-400">{assessment.gradeLevel}</span>
                    </div>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getTypeColor(assessment.type)}`}>
                    {assessment.type}
                  </span>
                </div>
                
                <div className="space-y-3 mb-4">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-400">Date:</span>
                    <span className="text-slate-300">{new Date(assessment.date).toLocaleDateString()}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-400">Max Score:</span>
                    <span className="text-slate-300">{assessment.maxScore}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-400">Weight:</span>
                    <span className="text-slate-300">{assessment.weight}%</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-400">Class Average:</span>
                    <span className="text-emerald-400 font-medium">
                      {calculateClassAverage(assessment.id) || 'No scores'}
                    </span>
                  </div>
                </div>
                
                <div className="flex justify-between items-center">
                  <span className="text-xs text-slate-500">
                    {students.length} students
                  </span>
                  <div className="flex space-x-2">
                    <button
                      onClick={() => setSelectedAssessment(selectedAssessment?.id === assessment.id ? null : assessment)}
                      className="px-3 py-1 bg-slate-700/50 hover:bg-slate-600/50 text-slate-300 rounded-lg text-xs transition-colors"
                    >
                      {selectedAssessment?.id === assessment.id ? 'Hide' : 'Enter Scores'}
                    </button>
                    <button
                      onClick={() => deleteAssessment(assessment.id)}
                      className="p-1 text-slate-400 hover:text-red-400 transition-colors"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>

                {/* Score Entry */}
                {selectedAssessment?.id === assessment.id && (
                  <div className="mt-4 pt-4 border-t border-slate-700/50">
                    <h4 className="text-sm font-medium text-slate-300 mb-3">Enter Scores:</h4>
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {students.map(student => (
                        <div key={student.id} className="flex items-center justify-between">
                          <span className="text-sm text-slate-300 flex-1">{student.name}</span>
                          <input
                            type="number"
                            min="0"
                            max={assessment.maxScore}
                            value={studentScores[assessment.id]?.[student.id]?.score || ''}
                            onChange={(e) => handleScoreUpdate(assessment.id, student.id, e.target.value)}
                            className="w-20 px-2 py-1 bg-slate-700/50 border border-slate-600 rounded text-white text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500"
                            placeholder="Score"
                          />
                          {studentScores[assessment.id]?.[student.id]?.score && (
                            <span className={`text-xs ml-2 w-12 ${getGradeColor(studentScores[assessment.id][student.id].score, assessment.maxScore)}`}>
                              {((studentScores[assessment.id][student.id].score / assessment.maxScore) * 100).toFixed(1)}%
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Gradebook View */}
        {activeView === 'grades' && (
          <div className="bg-slate-800/40 backdrop-blur-sm rounded-2xl border border-slate-700/50 overflow-hidden">
            <div className="p-6 border-b border-slate-700/50">
              <h2 className="text-xl font-semibold text-white">Gradebook</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-700/50">
                    <th className="text-left p-4 text-slate-300 font-medium">Student</th>
                    {assessments.map(assessment => (
                      <th key={assessment.id} className="text-center p-4 text-slate-300 font-medium">
                        <div className="min-w-24">
                          <div className="text-sm">{assessment.title}</div>
                          <div className="text-xs text-slate-400">{assessment.weight}%</div>
                        </div>
                      </th>
                    ))}
                    <th className="text-center p-4 text-slate-300 font-medium">Overall</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map(student => {
                    const studentScoresData = assessments.map(assessment => 
                      studentScores[assessment.id]?.[student.id]
                    );
                    
                    const overallGrade = studentScoresData.reduce((acc, score, index) => {
                      if (score && assessments[index]) {
                        const percentage = (score.score / assessments[index].maxScore) * 100;
                        const weighted = (percentage * assessments[index].weight) / 100;
                        return acc + weighted;
                      }
                      return acc;
                    }, 0);

                    return (
                      <tr key={student.id} className="border-b border-slate-700/30 hover:bg-slate-700/20 transition-colors">
                        <td className="p-4 text-slate-300 font-medium">{student.name}</td>
                        {assessments.map((assessment, index) => {
                          const score = studentScoresData[index];
                          return (
                            <td key={assessment.id} className="text-center p-4">
                              {score ? (
                                <div>
                                  <span className={`font-medium ${getGradeColor(score.score, assessment.maxScore)}`}>
                                    {score.score}
                                  </span>
                                  <div className="text-xs text-slate-400">
                                    {((score.score / assessment.maxScore) * 100).toFixed(1)}%
                                  </div>
                                </div>
                              ) : (
                                <span className="text-slate-500 text-sm">-</span>
                              )}
                            </td>
                          );
                        })}
                        <td className="text-center p-4">
                          <span className={`font-semibold ${getGradeColor(overallGrade, 100)}`}>
                            {overallGrade.toFixed(1)}%
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Analytics View */}
        {activeView === 'analytics' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Performance Summary */}
            <div className="bg-slate-800/40 backdrop-blur-sm rounded-2xl border border-slate-700/50 p-6">
              <h3 className="text-lg font-semibold text-white mb-4">Performance Summary</h3>
              <div className="space-y-4">
                {assessments.map(assessment => {
                  const average = calculateClassAverage(assessment.id);
                  return (
                    <div key={assessment.id} className="flex justify-between items-center p-3 bg-slate-700/30 rounded-xl">
                      <div>
                        <p className="text-sm font-medium text-white">{assessment.title}</p>
                        <p className="text-xs text-slate-400">{assessment.type}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-slate-300">
                          Average: <span className="font-semibold text-emerald-400">{average || 'N/A'}</span>
                        </p>
                        <p className="text-xs text-slate-400">out of {assessment.maxScore}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Grade Distribution */}
            <div className="bg-slate-800/40 backdrop-blur-sm rounded-2xl border border-slate-700/50 p-6">
              <h3 className="text-lg font-semibold text-white mb-4">Grade Distribution</h3>
              <div className="space-y-3">
                {['A (90-100%)', 'B (80-89%)', 'C (70-79%)', 'D (60-69%)', 'F (0-59%)'].map((grade) => (
                  <div key={grade} className="flex items-center justify-between">
                    <span className="text-sm text-slate-300">{grade}</span>
                    <div className="w-32 bg-slate-700 rounded-full h-2">
                      <div 
                        className="bg-gradient-to-r from-emerald-500 to-green-500 h-2 rounded-full transition-all duration-500"
                        style={{ width: `${Math.random() * 100}%` }}
                      ></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {assessments.length === 0 && (
          <div className="text-center py-16">
            <div className="text-slate-400 text-6xl mb-4">📊</div>
            <h3 className="text-xl font-semibold text-slate-300 mb-2">No Assessments Yet</h3>
            <p className="text-slate-400 mb-6">Create your first assessment to start tracking student progress</p>
            <button 
              onClick={() => setShowCreateForm(true)}
              className="px-8 py-3 bg-gradient-to-r from-emerald-600 to-green-600 text-white rounded-xl hover:from-emerald-500 hover:to-green-500 transition-all duration-300 font-semibold shadow-lg"
            >
              Create Your First Assessment
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default AssessmentTracker;