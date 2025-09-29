// components/LessonPlanner.jsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../service/supabase';

const LessonPlanner = ({ teacher }) => {
  const [lessons, setLessons] = useState([]);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [loading, setLoading] = useState(true);
 
  
  // Form state
  const [formData, setFormData] = useState({
    title: '',
    subject: '',
    gradeLevel: '',
    duration: 60,
    objectives: '',
    materials: '',
    activities: '',
    assessment: '',
    standards: '',
    status: 'draft'
  });

  const navigate = useNavigate();

  useEffect(() => {
    loadLessons();
  }, [teacher.id]);

  const loadLessons = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('lessons')
        .select('*')
        .eq('teacher_id', teacher.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setLessons(data || []);
    } catch (error) {
      console.error('Error loading lessons:', error);
      // Fallback to localStorage
      const savedLessons = localStorage.getItem(`lessons_${teacher.id}`);
      if (savedLessons) {
        setLessons(JSON.parse(savedLessons));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const lessonData = {
        ...formData,
        teacher_id: teacher.id,
        teacher_name: teacher.name,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      const { data, error } = await supabase
        .from('lessons')
        .insert([lessonData])
        .select();

      if (error) throw error;

      setLessons(prev => [data[0], ...prev]);
      setShowCreateForm(false);
      resetForm();
      
      // Also save to localStorage as backup
      const savedLessons = localStorage.getItem(`lessons_${teacher.id}`);
      const lessonsArray = savedLessons ? JSON.parse(savedLessons) : [];
      lessonsArray.unshift(data[0]);
      localStorage.setItem(`lessons_${teacher.id}`, JSON.stringify(lessonsArray));
      
    } catch (error) {
      console.error('Error creating lesson:', error);
      alert('Error creating lesson plan. Please try again.');
    }
  };

  const resetForm = () => {
    setFormData({
      title: '',
      subject: '',
      gradeLevel: '',
      duration: 60,
      objectives: '',
      materials: '',
      activities: '',
      assessment: '',
      standards: '',
      status: 'draft'
    });
  };

  const deleteLesson = async (lessonId) => {
    if (!window.confirm('Are you sure you want to delete this lesson plan?')) return;
    
    try {
      const { error } = await supabase
        .from('lessons')
        .delete()
        .eq('id', lessonId);

      if (error) throw error;

      setLessons(prev => prev.filter(lesson => lesson.id !== lessonId));
      
      // Update localStorage
      const savedLessons = localStorage.getItem(`lessons_${teacher.id}`);
      if (savedLessons) {
        const lessonsArray = JSON.parse(savedLessons).filter(lesson => lesson.id !== lessonId);
        localStorage.setItem(`lessons_${teacher.id}`, JSON.stringify(lessonsArray));
      }
    } catch (error) {
      console.error('Error deleting lesson:', error);
      alert('Error deleting lesson plan. Please try again.');
    }
  };

  const updateLessonStatus = async (lessonId, newStatus) => {
    try {
      const { error } = await supabase
        .from('lessons')
        .update({ 
          status: newStatus,
          updated_at: new Date().toISOString()
        })
        .eq('id', lessonId);

      if (error) throw error;

      setLessons(prev => prev.map(lesson => 
        lesson.id === lessonId ? { ...lesson, status: newStatus } : lesson
      ));

      // Update localStorage
      const savedLessons = localStorage.getItem(`lessons_${teacher.id}`);
      if (savedLessons) {
        const lessonsArray = JSON.parse(savedLessons).map(lesson => 
          lesson.id === lessonId ? { ...lesson, status: newStatus } : lesson
        );
        localStorage.setItem(`lessons_${teacher.id}`, JSON.stringify(lessonsArray));
      }
    } catch (error) {
      console.error('Error updating lesson status:', error);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'published': return 'bg-green-500/20 text-green-400 border-green-500/30';
      case 'draft': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
      case 'archived': return 'bg-slate-500/20 text-slate-400 border-slate-500/30';
      default: return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-indigo-900 flex items-center justify-center">
        <div className="text-center bg-slate-800/50 backdrop-blur-lg rounded-2xl p-8 border border-slate-700/50 shadow-2xl">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-400 mx-auto mb-4"></div>
          <h2 className="text-xl font-bold text-white mb-2">Loading Lesson Plans</h2>
          <p className="text-slate-400">Preparing your teaching resources...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-indigo-900">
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
              <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-pink-600 rounded-2xl flex items-center justify-center shadow-lg">
                <span className="text-white font-bold text-lg">📚</span>
              </div>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-to-r from-white to-purple-200 bg-clip-text text-transparent">
                  Lesson Planner
                </h1>
                <p className="text-slate-300">Create and manage your lesson plans • {teacher.name}</p>
              </div>
            </div>
            
            <button 
              onClick={() => setShowCreateForm(true)}
              className="flex items-center px-6 py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-xl hover:from-purple-500 hover:to-pink-500 transition-all duration-300 shadow-lg font-semibold"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              New Lesson
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Create Lesson Modal */}
        {showCreateForm && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-slate-800/90 backdrop-blur-lg rounded-2xl border border-slate-700/50 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b border-slate-700/50">
                <div className="flex justify-between items-center">
                  <h2 className="text-xl font-bold text-white">Create New Lesson Plan</h2>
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
              
              <form onSubmit={handleSubmit} className="p-6 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">Lesson Title</label>
                    <input
                      type="text"
                      required
                      value={formData.title}
                      onChange={(e) => setFormData({...formData, title: e.target.value})}
                      className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-xl text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-all duration-200"
                      placeholder="Enter lesson title"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">Subject</label>
                    <select
                      required
                      value={formData.subject}
                      onChange={(e) => setFormData({...formData, subject: e.target.value})}
                      className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-all duration-200"
                    >
                      <option value="">Select Subject</option>
                      <option value="math">Mathematics</option>
                      <option value="science">Science</option>
                      <option value="english">English</option>
                      <option value="history">History</option>
                      <option value="art">Art</option>
                      <option value="music">Music</option>
                      <option value="pe">Physical Education</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">Grade Level</label>
                    <input
                      type="text"
                      required
                      value={formData.gradeLevel}
                      onChange={(e) => setFormData({...formData, gradeLevel: e.target.value})}
                      className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-xl text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-all duration-200"
                      placeholder="e.g., Grade 5"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">Duration (minutes)</label>
                    <input
                      type="number"
                      required
                      value={formData.duration}
                      onChange={(e) => setFormData({...formData, duration: parseInt(e.target.value)})}
                      className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-all duration-200"
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">Learning Objectives</label>
                  <textarea
                    required
                    value={formData.objectives}
                    onChange={(e) => setFormData({...formData, objectives: e.target.value})}
                    rows="3"
                    className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-xl text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-all duration-200"
                    placeholder="What will students learn and be able to do?"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">Materials Needed</label>
                  <textarea
                    value={formData.materials}
                    onChange={(e) => setFormData({...formData, materials: e.target.value})}
                    rows="2"
                    className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-xl text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-all duration-200"
                    placeholder="List all required materials and resources"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">Activities & Procedure</label>
                  <textarea
                    required
                    value={formData.activities}
                    onChange={(e) => setFormData({...formData, activities: e.target.value})}
                    rows="4"
                    className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-xl text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-all duration-200"
                    placeholder="Step-by-step teaching procedure and student activities"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">Assessment</label>
                  <textarea
                    value={formData.assessment}
                    onChange={(e) => setFormData({...formData, assessment: e.target.value})}
                    rows="2"
                    className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-xl text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-all duration-200"
                    placeholder="How will you assess student learning?"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">Standards Alignment</label>
                  <textarea
                    value={formData.standards}
                    onChange={(e) => setFormData({...formData, standards: e.target.value})}
                    rows="2"
                    className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-xl text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-all duration-200"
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
                    className="px-6 py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-xl hover:from-purple-500 hover:to-pink-500 transition-all duration-300 font-semibold"
                  >
                    Create Lesson Plan
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Lessons Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {lessons.map((lesson) => (
            <div key={lesson.id} className="bg-slate-800/40 backdrop-blur-sm rounded-2xl border border-slate-700/50 p-6 hover:border-slate-600/50 transition-all duration-300 group">
              <div className="flex justify-between items-start mb-4">
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-white group-hover:text-purple-300 transition-colors">
                    {lesson.title}
                  </h3>
                  <div className="flex items-center space-x-2 mt-1">
                    <span className="text-sm text-slate-400">{lesson.subject}</span>
                    <span className="text-slate-600">•</span>
                    <span className="text-sm text-slate-400">{lesson.gradeLevel}</span>
                    <span className="text-slate-600">•</span>
                    <span className="text-sm text-slate-400">{lesson.duration}min</span>
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(lesson.status)}`}>
                  {lesson.status}
                </span>
              </div>
              
              <p className="text-slate-300 text-sm mb-4 line-clamp-2">
                {lesson.objectives}
              </p>
              
              <div className="flex justify-between items-center">
                <span className="text-xs text-slate-500">
                  {new Date(lesson.created_at).toLocaleDateString()}
                </span>
                <div className="flex space-x-2">
                  <select
                    value={lesson.status}
                    onChange={(e) => updateLessonStatus(lesson.id, e.target.value)}
                    className="text-xs bg-slate-700/50 border border-slate-600 rounded-lg px-2 py-1 text-slate-300 focus:outline-none focus:ring-1 focus:ring-purple-500"
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                    <option value="archived">Archived</option>
                  </select>
                  
                  <button
                    onClick={() => deleteLesson(lesson.id)}
                    className="p-1 text-slate-400 hover:text-red-400 transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {lessons.length === 0 && (
          <div className="text-center py-16">
            <div className="text-slate-400 text-6xl mb-4">📚</div>
            <h3 className="text-xl font-semibold text-slate-300 mb-2">No Lesson Plans Yet</h3>
            <p className="text-slate-400 mb-6">Create your first lesson plan to get started</p>
            <button 
              onClick={() => setShowCreateForm(true)}
              className="px-8 py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-xl hover:from-purple-500 hover:to-pink-500 transition-all duration-300 font-semibold shadow-lg"
            >
              Create Your First Lesson
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default LessonPlanner;