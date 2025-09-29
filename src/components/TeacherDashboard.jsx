// components/TeacherDashboard.jsx - Enhanced with Advanced Teacher Features
import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../service/supabase';

const TeacherDashboard = ({ teacher, onLogout }) => {
  const [students, setStudents] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [pendingTasks, setPendingTasks] = useState(0);
  const [classAverage, setClassAverage] = useState(0);
  const [activeFilter, setActiveFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroups, setSelectedGroups] = useState([]);
  const [classGroups, setClassGroups] = useState([]);
  const [performanceMetrics, setPerformanceMetrics] = useState({});
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [insights, setInsights] = useState([]);
  const [viewMode, setViewMode] = useState('grid'); // grid, list, or analytics
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [loading, setLoading] = useState(true);

  const navigate = useNavigate();

  useEffect(() => {
    loadDashboardData();
  }, [teacher.id]);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      // Try to load from Supabase first
      const { data: studentData, error } = await supabase
        .from('students')
        .select('*')
        .eq('teacher_id', teacher.id);

      if (error) {
        console.log('Supabase error, falling back to localStorage:', error);
        // Fallback to localStorage
        loadFromLocalStorage();
      } else if (studentData) {
        // Use data from Supabase
        setStudents(studentData);
        calculateDashboardMetrics(studentData);
        
        // Load class groups from Supabase
        const { data: groupsData } = await supabase
          .from('class_groups')
          .select('*')
          .eq('teacher_id', teacher.id);
        
        setClassGroups(groupsData || []);
        
        // Load upcoming events
        loadUpcomingEvents();
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error);
      loadFromLocalStorage();
    } finally {
      setLoading(false);
    }
  };

  const loadFromLocalStorage = () => {
    const savedStudents = localStorage.getItem(`students_${teacher.id}`);
    if (savedStudents) {
      const studentData = JSON.parse(savedStudents);
      setStudents(studentData);
      calculateDashboardMetrics(studentData);
      
      // Load class groups from localStorage
      const groups = JSON.parse(localStorage.getItem(`groups_${teacher.id}`) || '[]');
      setClassGroups(groups);
      
      // Load upcoming events
      loadUpcomingEvents();
    }
  };

  const calculateDashboardMetrics = (studentData) => {
    // Calculate advanced metrics
    const avg = studentData.length > 0 
      ? Math.round(studentData.reduce((acc, s) => acc + (s.completedScenarios || 0), 0) / studentData.length)
      : 0;
    setClassAverage(avg);
    
    // Enhanced activity tracking
    const activity = studentData
      .filter(s => s.lastActive)
      .sort((a, b) => new Date(b.lastActive) - new Date(a.lastActive))
      .slice(0, 8)
      .map(student => ({
        type: 'activity',
        studentName: student.name,
        action: student.completedScenarios > 0 ? 'completed scenario' : 'started learning',
        time: student.lastActive,
        avatar: student.avatar || '👤',
        progress: student.completedScenarios || 0
      }));
    setRecentActivity(activity);
    
    // Calculate pending interventions
    const pending = studentData.filter(s => (s.completedScenarios || 0) < 2).length;
    setPendingTasks(pending);

    // Calculate performance metrics
    calculatePerformanceMetrics(studentData);
    
    // Generate AI insights
    generateInsights(studentData);
  };

  const calculatePerformanceMetrics = (studentData) => {
    const metrics = {
      totalStudents: studentData.length,
      activeStudents: studentData.filter(s => s.lastActive).length,
      averageProgress: classAverage,
      highPerformers: studentData.filter(s => (s.completedScenarios || 0) >= 8).length,
      needsSupport: studentData.filter(s => (s.completedScenarios || 0) < 2).length,
      completionRate: studentData.length > 0 ? 
        Math.round((studentData.filter(s => s.completedScenarios > 0).length / studentData.length) * 100) : 0,
      averageEngagement: calculateAverageEngagement(studentData),
      learningDistribution: calculateLearningDistribution(studentData)
    };
    setPerformanceMetrics(metrics);
  };

  const calculateAverageEngagement = (students) => {
    const activeStudents = students.filter(s => s.lastActive);
    if (activeStudents.length === 0) return 0;
    
    const now = new Date();
    const totalDays = activeStudents.reduce((acc, student) => {
      const lastActive = new Date(student.lastActive);
      const daysSinceActive = Math.floor((now - lastActive) / (1000 * 60 * 60 * 24));
      return acc + Math.max(0, 7 - daysSinceActive); // Engagement score based on recent activity
    }, 0);
    
    return Math.round((totalDays / activeStudents.length) * 10);
  };

  const calculateLearningDistribution = (students) => {
    return {
      beginner: students.filter(s => (s.completedScenarios || 0) < 3).length,
      intermediate: students.filter(s => (s.completedScenarios || 0) >= 3 && (s.completedScenarios || 0) < 7).length,
      advanced: students.filter(s => (s.completedScenarios || 0) >= 7).length
    };
  };

  const generateInsights = (students) => {
    const newInsights = [];
    
    // Performance insights
    const lowPerformers = students.filter(s => (s.completedScenarios || 0) < 2);
    if (lowPerformers.length > students.length * 0.3) {
      newInsights.push({
        type: 'warning',
        title: 'Group Intervention Needed',
        message: `${lowPerformers.length} students need additional support`,
        action: 'Review intervention strategies',
        icon: '⚠️'
      });
    }

    // Progress insights
    const highProgress = students.filter(s => (s.completedScenarios || 0) >= 8);
    if (highProgress.length > 0) {
      newInsights.push({
        type: 'success',
        title: 'High Achievers',
        message: `${highProgress.length} students are excelling`,
        action: 'Assign advanced challenges',
        icon: '⭐'
      });
    }

    // Engagement insights
    const inactiveStudents = students.filter(s => !s.lastActive || new Date(s.lastActive) < new Date(Date.now() - 7 * 24 * 60 * 60 * 1000));
    if (inactiveStudents.length > 0) {
      newInsights.push({
        type: 'info',
        title: 'Inactive Students',
        message: `${inactiveStudents.length} students haven't been active recently`,
        action: 'Send reminders',
        icon: '💤'
      });
    }

    setInsights(newInsights);
  };

  const loadUpcomingEvents = async () => {
    try {
      // Try to load events from Supabase
      const { data: eventsData, error } = await supabase
        .from('events')
        .select('*')
        .eq('teacher_id', teacher.id)
        .gte('date', new Date().toISOString())
        .order('date', { ascending: true })
        .limit(4);

      if (error || !eventsData || eventsData.length === 0) {
        // Fallback to sample events
        const sampleEvents = [
          { id: 1, title: 'Parent-Teacher Conferences', date: '2024-03-15', type: 'meeting' },
          { id: 2, title: 'Science Fair Judging', date: '2024-03-20', type: 'event' },
          { id: 3, title: 'Progress Reports Due', date: '2024-03-25', type: 'deadline' },
          { id: 4, title: 'STEM Workshop', date: '2024-03-28', type: 'workshop' }
        ];
        setUpcomingEvents(sampleEvents);
      } else {
        setUpcomingEvents(eventsData);
      }
    } catch (error) {
      console.error('Error loading events:', error);
      // Fallback to sample events
      const sampleEvents = [
        { id: 1, title: 'Parent-Teacher Conferences', date: '2024-03-15', type: 'meeting' },
        { id: 2, title: 'Science Fair Judging', date: '2024-03-20', type: 'event' },
        { id: 3, title: 'Progress Reports Due', date: '2024-03-25', type: 'deadline' },
        { id: 4, title: 'STEM Workshop', date: '2024-03-28', type: 'workshop' }
      ];
      setUpcomingEvents(sampleEvents);
    }
  };

  const handleLogout = () => {
    if (onLogout) {
      onLogout();
    } else {
      navigate('/login');
    }
  };

  const filteredStudents = students.filter(student => {
    const matchesFilter = activeFilter === 'all' ? true : 
      activeFilter === 'active' ? student.lastActive :
      activeFilter === 'needsAttention' ? (student.completedScenarios || 0) < 2 :
      selectedGroups.length === 0 ? true : 
        student.groups && student.groups.some(group => selectedGroups.includes(group));
    
    const matchesSearch = student.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         student.studentId?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         student.email?.toLowerCase().includes(searchQuery.toLowerCase());
    
    return matchesFilter && matchesSearch;
  });

  const handleQuickAction = async (action) => {
    switch (action) {
      case 'addStudent':
        navigate('/add-student');
        break;
      case 'generateReports':
        await generateComprehensiveReport();
        break;
      case 'bulkImport':
        navigate('/add-student');
        break;
      case 'lessonPlanning':
        navigate('/lesson-planner');
        break;
      case 'communication':
        navigate('/communication-center');
        break;
      case 'assessment':
        navigate('/assessment-tracker');
        break;
      default:
        break;
    }
  };

  const generateComprehensiveReport = async () => {
    try {
      // Try to save report to Supabase
      const reportData = {
        generated: new Date().toISOString(),
        teacher_id: teacher.id,
        teacher: teacher.name,
        class: teacher.class,
        metrics: performanceMetrics,
        students: students.map(s => ({
          name: s.name,
          studentId: s.studentId,
          grade: s.grade,
          completedScenarios: s.completedScenarios || 0,
          lastActive: s.lastActive,
          learningLevel: s.learningLevel,
          status: (s.completedScenarios || 0) >= 5 ? 'Advanced' : 
                  (s.completedScenarios || 0) >= 2 ? 'Progressing' : 'Needs Support'
        })),
        insights: insights
      };

      // Save to Supabase
      const { error } = await supabase
        .from('reports')
        .insert([reportData]);

      if (error) {
        console.log('Failed to save report to Supabase:', error);
      }

      // Download as JSON
      const dataStr = JSON.stringify(reportData, null, 2);
      const dataBlob = new Blob([dataStr], {type: 'application/json'});
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `class-report-${teacher.class}-${new Date().toISOString().split('T')[0]}.json`;
      link.click();

    } catch (error) {
      console.error('Error generating report:', error);
      alert('Error generating report. Please try again.');
    }
  };

  const handleBulkAction = async (action) => {
    if (selectedStudents.length === 0) {
      alert('Please select students first');
      return;
    }

    switch (action) {
      case 'message':
        // Navigate to communication center with selected students
        navigate('/communication-center', { 
          state: { selectedStudents: selectedStudents.map(id => students.find(s => s.id === id)) }
        });
        break;
      case 'assignGroup':
        // Implement group assignment
        console.log('Assign to group:', selectedStudents);
        break;
      case 'exportData':
        await exportSelectedStudents();
        break;
      default:
        break;
    }
  };

  const exportSelectedStudents = async () => {
    try {
      const selectedData = students.filter(s => selectedStudents.includes(s.id));
      const csv = convertToCSV(selectedData);
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `students-export-${new Date().toISOString().split('T')[0]}.csv`;
      link.click();

      // Log export activity to Supabase
      const { error } = await supabase
        .from('activities')
        .insert([{
          teacher_id: teacher.id,
          action: 'export_students',
          details: { count: selectedData.length },
          timestamp: new Date().toISOString()
        }]);

      if (error) {
        console.log('Failed to log activity:', error);
      }
    } catch (error) {
      console.error('Error exporting students:', error);
      alert('Error exporting student data. Please try again.');
    }
  };

  const convertToCSV = (data) => {
    const headers = ['Name', 'Student ID', 'Grade', 'Email', 'Completed Scenarios', 'Last Active', 'Learning Level'];
    const rows = data.map(student => [
      student.name,
      student.studentId,
      student.grade,
      student.email || '',
      student.completedScenarios || 0,
      student.lastActive || '',
      student.learningLevel || ''
    ]);
    
    return [headers, ...rows].map(row => row.join(',')).join('\n');
  };

  const toggleStudentSelection = (studentId) => {
    setSelectedStudents(prev => 
      prev.includes(studentId) 
        ? prev.filter(id => id !== studentId)
        : [...prev, studentId]
    );
  };

  const selectAllStudents = () => {
    if (selectedStudents.length === filteredStudents.length) {
      setSelectedStudents([]);
    } else {
      setSelectedStudents(filteredStudents.map(s => s.id));
    }
  };

  const stats = [
    {
      title: 'Total Learners',
      value: students.length,
      change: `+${students.filter(s => new Date(s.enrollmentDate) > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)).length} this month`,
      trend: 'up',
      icon: '👥',
      color: 'blue',
      description: 'Active enrolled students'
    },
    {
      title: 'Class Engagement',
      value: `${performanceMetrics.completionRate || 0}%`,
      change: `${performanceMetrics.averageEngagement || 0}/100 score`,
      trend: 'stable',
      icon: '📊',
      color: 'green',
      description: 'Average participation rate'
    },
    {
      title: 'Mastery Level',
      value: `${classAverage}%`,
      change: `${performanceMetrics.highPerformers || 0} excelling`,
      trend: 'up',
      icon: '⭐',
      color: 'purple',
      description: 'Average scenario completion'
    },
    {
      title: 'Support Needed',
      value: pendingTasks,
      change: `${Math.round((pendingTasks / students.length) * 100) || 0}% of class`,
      trend: 'down',
      icon: '⚡',
      color: 'orange',
      description: 'Students requiring intervention'
    }
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 flex items-center justify-center">
        <div className="text-center bg-slate-800/50 backdrop-blur-lg rounded-2xl p-8 border border-slate-700/50 shadow-2xl">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-400 mx-auto mb-4"></div>
          <h2 className="text-xl font-bold text-white mb-2">Loading Dashboard</h2>
          <p className="text-slate-400">Please wait while we load your data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900">
      {/* Enhanced Header */}
      <header className="backdrop-blur-xl bg-slate-800/40 border-b border-slate-700/50 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-lg">
                <span className="text-white font-bold text-lg">EP</span>
              </div>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-to-r from-white to-blue-200 bg-clip-text text-transparent">
                  EduAnalytics Pro
                </h1>
                <p className="text-slate-300">Welcome back, {teacher.name}! • {teacher.class}</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              {/* Notification Bell */}
              <button className="relative p-2 text-slate-400 hover:text-white transition-colors">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-5 5v-5zM10.24 8.56a5.97 5.97 0 01-4.66-7.5 1 1 0 00-1.2-1.2 7.97 7.97 0 006.16 10.62 5.97 5.97 0 014.66 7.5 1 1 0 001.2 1.2 7.97 7.97 0 00-6.16-10.62z" />
                </svg>
                <span className="absolute top-0 right-0 w-2 h-2 bg-red-500 rounded-full"></span>
              </button>

              {/* Enhanced Search */}
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search learners, IDs, or emails..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-80 pl-10 pr-4 py-2 bg-slate-800/50 border border-slate-700 rounded-xl text-slate-300 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all duration-200 backdrop-blur-sm"
                />
                <svg className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              
              <button 
                onClick={handleLogout}
                className="flex items-center px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl hover:from-blue-700 hover:to-purple-700 transition-all duration-300 shadow-lg"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* AI Insights Banner */}
        {insights.length > 0 && (
          <div className="mb-6 space-y-3">
            {insights.map((insight, index) => (
              <div key={index} className={`p-4 rounded-2xl border backdrop-blur-sm ${
                insight.type === 'warning' ? 'bg-yellow-500/20 border-yellow-500/30' :
                insight.type === 'success' ? 'bg-green-500/20 border-green-500/30' :
                'bg-blue-500/20 border-blue-500/30'
              }`}>
                <div className="flex items-center space-x-3">
                  <span className="text-xl">{insight.icon}</span>
                  <div className="flex-1">
                    <h4 className="font-semibold text-white">{insight.title}</h4>
                    <p className="text-sm text-slate-300">{insight.message}</p>
                  </div>
                  <button className="text-sm font-medium text-blue-400 hover:text-blue-300">
                    {insight.action}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Enhanced Quick Actions */}
        <div className="bg-slate-800/40 backdrop-blur-sm rounded-2xl border border-slate-700/50 p-6 mb-8">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-white">Quick Actions</h3>
            <div className="flex space-x-2">
              <button 
                onClick={() => setViewMode('grid')}
                className={`p-2 rounded-lg ${viewMode === 'grid' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                </svg>
              </button>
              <button 
                onClick={() => setViewMode('analytics')}
                className={`p-2 rounded-lg ${viewMode === 'analytics' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <button 
              onClick={() => handleQuickAction('addStudent')}
              className="group p-4 bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl text-white text-left hover:from-blue-500 hover:to-purple-500 transition-all duration-300 transform hover:scale-[1.02]"
            >
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </div>
                <div>
                  <div className="font-semibold text-sm">Enroll Learner</div>
                </div>
              </div>
            </button>
            
            <button 
              onClick={() => handleQuickAction('bulkImport')}
              className="group p-4 bg-gradient-to-r from-cyan-600 to-blue-600 rounded-xl text-white text-left hover:from-cyan-500 hover:to-blue-500 transition-all duration-300 transform hover:scale-[1.02]"
            >
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
                  </svg>
                </div>
                <div>
                  <div className="font-semibold text-sm">Bulk Import</div>
                </div>
              </div>
            </button>
            
            <button 
              onClick={() => handleQuickAction('generateReports')}
              className="group p-4 bg-gradient-to-r from-green-600 to-emerald-600 rounded-xl text-white text-left hover:from-green-500 hover:to-emerald-500 transition-all duration-300 transform hover:scale-[1.02]"
            >
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <div>
                  <div className="font-semibold text-sm">Analytics</div>
                </div>
              </div>
            </button>

            <button 
              onClick={() => handleQuickAction('lessonPlanning')}
              className="group p-4 bg-gradient-to-r from-purple-600 to-pink-600 rounded-xl text-white text-left hover:from-purple-500 hover:to-pink-500 transition-all duration-300 transform hover:scale-[1.02]"
            >
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                </div>
                <div>
                  <div className="font-semibold text-sm">Lesson Plans</div>
                </div>
              </div>
            </button>

            <button 
              onClick={() => handleQuickAction('communication')}
              className="group p-4 bg-gradient-to-r from-cyan-600 to-blue-600 rounded-xl text-white text-left hover:from-cyan-500 hover:to-blue-500 transition-all duration-300 transform hover:scale-[1.02]"
            >
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                  </svg>
                </div>
                <div>
                  <div className="font-semibold text-sm">Messages</div>
                </div>
              </div>
            </button>

            <button 
              onClick={() => handleQuickAction('assessment')}
              className="group p-4 bg-gradient-to-r from-emerald-600 to-green-600 rounded-xl text-white text-left hover:from-emerald-500 hover:to-green-500 transition-all duration-300 transform hover:scale-[1.02]"
            >
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div>
                  <div className="font-semibold text-sm">Assessments</div>
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Enhanced Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {stats.map((stat, index) => (
            <div key={index} className="bg-slate-800/40 backdrop-blur-sm rounded-2xl p-6 border border-slate-700/50 hover:border-slate-600/50 transition-all duration-300 group">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <p className="text-sm font-medium text-slate-400">{stat.title}</p>
                  <p className="text-2xl font-bold text-white mt-1">{stat.value}</p>
                  <div className={`flex items-center mt-2 text-sm ${
                    stat.trend === 'up' ? 'text-green-400' : 
                    stat.trend === 'down' ? 'text-red-400' : 'text-yellow-400'
                  }`}>
                    <span>{stat.change}</span>
                    <svg className={`w-4 h-4 ml-1 ${stat.trend === 'up' ? 'rotate-0' : 'rotate-180'}`} fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M5.293 9.707a1 1 0 010-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 01-1.414 1.414L11 7.414V15a1 1 0 11-2 0V7.414L6.707 9.707a1 1 0 01-1.414 0z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <p className="text-xs text-slate-500 mt-2">{stat.description}</p>
                </div>
                <div className="text-3xl opacity-80 group-hover:scale-110 transition-transform duration-300">
                  {stat.icon}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Enhanced Sidebar */}
          <div className="lg:col-span-1 space-y-6">
            {/* Recent Activity */}
            <div className="bg-slate-800/40 backdrop-blur-sm rounded-2xl border border-slate-700/50">
              <div className="p-6 border-b border-slate-700/50">
                <h3 className="text-lg font-medium text-white">Recent Activity</h3>
              </div>
              <div className="p-4">
                <div className="space-y-4">
                  {recentActivity.map((activity, index) => (
                    <div key={index} className="flex items-center space-x-3 p-3 bg-slate-700/30 rounded-xl border border-slate-600/50 hover:border-slate-500/50 transition-all duration-300">
                      <div className="text-2xl">{activity.avatar}</div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-white truncate">
                          {activity.studentName}
                        </p>
                        <p className="text-sm text-slate-400">
                          {activity.action}
                        </p>
                        <div className="flex items-center space-x-2 mt-1">
                          <div className="w-full bg-slate-600 rounded-full h-1">
                            <div 
                              className="bg-green-500 h-1 rounded-full"
                              style={{ width: `${(activity.progress / 10) * 100}%` }}
                            ></div>
                          </div>
                          <span className="text-xs text-slate-500">{activity.progress}/10</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Upcoming Events */}
            <div className="bg-slate-800/40 backdrop-blur-sm rounded-2xl border border-slate-700/50">
              <div className="p-6 border-b border-slate-700/50">
                <h3 className="text-lg font-medium text-white">Upcoming Events</h3>
              </div>
              <div className="p-4">
                <div className="space-y-3">
                  {upcomingEvents.map(event => (
                    <div key={event.id} className="flex items-center justify-between p-3 bg-slate-700/30 rounded-xl border border-slate-600/50">
                      <div>
                        <span className="text-sm font-medium text-white">{event.title}</span>
                        <p className="text-xs text-slate-400">{new Date(event.date).toLocaleDateString()}</p>
                      </div>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        event.type === 'meeting' ? 'bg-blue-500/20 text-blue-400' :
                        event.type === 'deadline' ? 'bg-red-500/20 text-red-400' :
                        'bg-green-500/20 text-green-400'
                      }`}>
                        {event.type}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Learning Distribution */}
            <div className="bg-slate-800/40 backdrop-blur-sm rounded-2xl border border-slate-700/50">
              <div className="p-6 border-b border-slate-700/50">
                <h3 className="text-lg font-medium text-white">Learning Levels</h3>
              </div>
              <div className="p-4">
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-slate-300">Beginner</span>
                    <span className="text-sm font-medium text-yellow-400">
                      {performanceMetrics.learningDistribution?.beginner || 0}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-slate-300">Intermediate</span>
                    <span className="text-sm font-medium text-blue-400">
                      {performanceMetrics.learningDistribution?.intermediate || 0}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-slate-300">Advanced</span>
                    <span className="text-sm font-medium text-green-400">
                      {performanceMetrics.learningDistribution?.advanced || 0}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Main Content Area */}
          <div className="lg:col-span-2">
            <div className="bg-slate-800/40 backdrop-blur-sm rounded-2xl border border-slate-700/50">
              <div className="p-6 border-b border-slate-700/50 flex justify-between items-center">
                <div>
                  <h3 className="text-lg font-medium text-white">Learning Cohort</h3>
                  <p className="text-slate-400 text-sm">Manage and monitor your students</p>
                </div>
                <div className="flex space-x-2">
                  {/* Bulk Actions */}
                  {selectedStudents.length > 0 && (
                    <select
                      defaultValue=""
                      onChange={(e) => handleBulkAction(e.target.value)}
                      className="bg-slate-800/50 border border-slate-700 rounded-xl px-3 py-2 text-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all duration-200"
                    >
                      <option value="">Bulk Actions ({selectedStudents.length})</option>
                      <option value="message">Send Message</option>
                      <option value="assignGroup">Assign to Group</option>
                      <option value="exportData">Export Data</option>
                    </select>
                  )}
                  
                  {/* Group Filter */}
                  <select 
                    value={selectedGroups[0] || ''}
                    onChange={(e) => setSelectedGroups(e.target.value ? [e.target.value] : [])}
                    className="bg-slate-800/50 border border-slate-700 rounded-xl px-3 py-2 text-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all duration-200"
                  >
                    <option value="">All Groups</option>
                    {classGroups.map(group => (
                      <option key={group.id} value={group.name}>{group.name}</option>
                    ))}
                  </select>

                  <select 
                    value={activeFilter}
                    onChange={(e) => setActiveFilter(e.target.value)}
                    className="bg-slate-800/50 border border-slate-700 rounded-xl px-3 py-2 text-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all duration-200"
                  >
                    <option value="all">All Learners</option>
                    <option value="active">Recently Active</option>
                    <option value="needsAttention">Needs Support</option>
                  </select>
                </div>
              </div>
              
              <div className="p-6">
                {/* Student List Header */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center space-x-4">
                    <button 
                      onClick={selectAllStudents}
                      className="text-sm text-slate-400 hover:text-white transition-colors"
                    >
                      {selectedStudents.length === filteredStudents.length ? 'Deselect All' : 'Select All'}
                    </button>
                    <span className="text-sm text-slate-400">
                      {filteredStudents.length} students
                      {selectedStudents.length > 0 && ` • ${selectedStudents.length} selected`}
                    </span>
                  </div>
                </div>

                {filteredStudents.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {filteredStudents.map(student => (
                      <div key={student.id} className={`border rounded-xl p-4 backdrop-blur-sm hover:border-slate-600/50 transition-all duration-300 ${
                        selectedStudents.includes(student.id) 
                          ? 'border-blue-500 bg-blue-500/10' 
                          : 'border-slate-700/50 bg-slate-700/30'
                      }`}>
                        <div className="flex justify-between items-start mb-3">
                          <div className="flex items-center space-x-3">
                            <input
                              type="checkbox"
                              checked={selectedStudents.includes(student.id)}
                              onChange={() => toggleStudentSelection(student.id)}
                              className="rounded border-slate-600 bg-slate-700 text-blue-500 focus:ring-blue-500"
                            />
                            <div>
                              <h4 className="font-semibold text-white">{student.name}</h4>
                              <p className="text-sm text-slate-400">
                                Grade {student.grade} • ID: {student.studentId}
                                {student.learningLevel && ` • ${student.learningLevel}`}
                              </p>
                            </div>
                          </div>
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                            (student.completedScenarios || 0) >= 8 ? 'bg-green-500/20 text-green-400 border border-green-500/30' :
                            (student.completedScenarios || 0) >= 3 ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30' : 
                            'bg-red-500/20 text-red-400 border border-red-500/30'
                          }`}>
                            {student.completedScenarios || 0} completed
                          </span>
                        </div>
                        
                        {/* Progress Bar */}
                        <div className="mb-3">
                          <div className="flex justify-between text-xs text-slate-400 mb-1">
                            <span>Learning Progress</span>
                            <span>{Math.round(((student.completedScenarios || 0) / 10) * 100)}%</span>
                          </div>
                          <div className="w-full bg-slate-700 rounded-full h-2">
                            <div 
                              className={`h-2 rounded-full ${
                                (student.completedScenarios || 0) >= 8 ? 'bg-green-500' :
                                (student.completedScenarios || 0) >= 3 ? 'bg-yellow-500' : 'bg-red-500'
                              }`}
                              style={{ width: `${((student.completedScenarios || 0) / 10) * 100}%` }}
                            ></div>
                          </div>
                        </div>

                        <div className="flex justify-between items-center">
                          <Link 
                            to={`/progress-report/${student.id}`}
                            className="inline-flex items-center text-sm font-medium text-blue-400 hover:text-blue-300 transition-colors"
                          >
                            View Analytics
                            <svg className="ml-1 h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                            </svg>
                          </Link>
                          {student.lastActive && (
                            <span className="text-xs text-slate-500">
                              Active: {new Date(student.lastActive).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <div className="text-slate-400 text-6xl mb-4">👥</div>
                    <p className="text-slate-400">No students match your current criteria.</p>
                    <button 
                      onClick={() => navigate('/add-student')}
                      className="mt-4 px-6 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl hover:from-blue-700 hover:to-purple-700 transition-all duration-300"
                    >
                      Add Your First Student
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TeacherDashboard;