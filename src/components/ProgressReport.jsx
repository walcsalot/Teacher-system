// components/ProgressReport.jsx - Enhanced with Supabase Integration
import React, { useState, useRef, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../service/supabase';
import { 
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, 
  Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell,
  AreaChart, Area, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ScatterChart, Scatter, ComposedChart, ReferenceLine
} from 'recharts';

const ProgressReport = ({ teacher }) => {
  const { studentId } = useParams();
  const navigate = useNavigate();
  const reportRef = useRef();
  const [exportFormat, setExportFormat] = useState('pdf');
  const [includeCharts, setIncludeCharts] = useState(true);
  const [includeRawData] = useState(false);
  const [customNotes, setCustomNotes] = useState('');
  const [reportData, setReportData] = useState(null);
  const [timeRange, setTimeRange] = useState('all');
  const [showPredictiveInsights, setShowPredictiveInsights] = useState(true);
  const [reportHistory, setReportHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  // Helper functions defined first to avoid initialization issues
  const calculateOverallScore = (progress) => {
    return progress.length ? Math.round(progress.reduce((a, b) => a + b.score, 0) / progress.length) : 0;
  };

  const calculatePercentile = (student, allStudents) => {
    const studentAvg = calculateOverallScore(student.progress || []);
    const allAverages = allStudents.map(s => calculateOverallScore(s.progress || [])).filter(avg => avg > 0);
    const betterStudents = allAverages.filter(avg => avg < studentAvg).length;
    return Math.round((betterStudents / Math.max(allAverages.length, 1)) * 100) || 50;
  };

  const calculateRiskLevel = (progress, trends) => {
    if (progress.length === 0) return 'high';
    const avgScore = calculateOverallScore(progress);
    if (avgScore < 60 || trends.overallTrend === 'declining') return 'high';
    if (avgScore < 75 || trends.weeklyTrend < 0) return 'medium';
    return 'low';
  };

  const getScenarioDetails = (progress) => {
    if (progress.score >= 90) return 'Outstanding performance with excellent decision-making';
    if (progress.score >= 80) return 'Strong performance with good ethical choices';
    if (progress.score >= 70) return 'Satisfactory performance with room for improvement';
    if (progress.score >= 60) return 'Developing skills, needs more practice';
    return 'Needs significant improvement in decision-making';
  };

  const generateLongitudinalData = (progress) => {
    if (progress.length < 4) {
      return [
        { period: 'Week 1', score: 70 },
        { period: 'Week 2', score: 75 },
        { period: 'Week 3', score: 78 },
        { period: 'Week 4', score: 82 }
      ];
    }
    
    // Use actual progress data grouped by weeks
    const weeklyData = [];
    const sortedProgress = [...progress].sort((a, b) => new Date(a.date) - new Date(b.date));
    
    for (let i = 0; i < Math.min(4, sortedProgress.length); i++) {
      weeklyData.push({
        period: `Week ${i + 1}`,
        score: sortedProgress[i].score
      });
    }
    
    return weeklyData;
  };

  const generateRecommendations = (skillBreakdown, trends, predictions) => {
    const recommendations = [];
    
    if (trends.overallTrend === 'declining') {
      recommendations.push('Immediate intervention needed to address declining performance trend');
    }
    
    const weakSkills = skillBreakdown.filter(s => s.strength === 'needs_work');
    if (weakSkills.length > 0) {
      recommendations.push(`Focus on improving ${weakSkills.map(s => s.skill.replace('_', ' ')).join(', ')}`);
    }
    
    if (predictions.nextMonthPrediction < 70) {
      recommendations.push('Consider additional support and personalized learning plan');
    }
    
    if (trends.consistency < 70) {
      recommendations.push('Work on maintaining consistent performance across different scenarios');
    }
    
    return recommendations.length > 0 ? recommendations : [
      'Continue current learning path - student is making excellent progress',
      'Consider advanced challenges to further develop skills',
      'Peer mentoring opportunities could enhance learning experience'
    ];
  };

  const getTimeRangeLabel = (range) => {
    switch (range) {
      case 'week': return 'Last 7 Days';
      case 'month': return 'Last 30 Days';
      case 'quarter': return 'Last 90 Days';
      default: return 'All Time';
    }
  };

  const calculateClassAverage = (students) => {
    const allScores = students.flatMap(s => 
      (s.progress || []).map(p => p.score)
    );
    return allScores.length ? 
      Math.round(allScores.reduce((a, b) => a + b) / allScores.length) : 75;
  };

  const analyzeSkills = (progress) => {
    const skills = {};
    progress.forEach(p => {
      p.skills?.forEach(skill => {
        if (!skills[skill]) {
          skills[skill] = { total: 0, count: 0, scenarios: [] };
        }
        skills[skill].total += p.score;
        skills[skill].count++;
        skills[skill].scenarios.push(p.scenario);
      });
    });

    return Object.entries(skills).map(([skill, data]) => ({
      skill,
      averageScore: Math.round(data.total / data.count),
      scenarioCount: data.scenarios.length,
      strength: data.total / data.count >= 75 ? 'strong' : 
                data.total / data.count >= 60 ? 'developing' : 'needs_work'
    }));
  };

  const calculateTrends = (progress) => {
    if (progress.length < 4) return { overallTrend: 'stable', weeklyTrend: 0, consistency: 70 };
    
    const recent = progress.slice(-4);
    const older = progress.slice(0, 4);
    const recentAvg = recent.reduce((a, b) => a + b.score, 0) / recent.length;
    const olderAvg = older.reduce((a, b) => a + b.score, 0) / older.length;
    const trend = recentAvg - olderAvg;
    
    return {
      overallTrend: trend > 5 ? 'improving' : trend < -5 ? 'declining' : 'stable',
      weeklyTrend: Math.round(trend),
      consistency: calculateConsistency(progress)
    };
  };

  const calculateConsistency = (progress) => {
    if (progress.length < 2) return 70;
    const scores = progress.map(p => p.score);
    const mean = scores.reduce((a, b) => a + b) / scores.length;
    const variance = scores.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / scores.length;
    return Math.max(0, 100 - (Math.sqrt(variance) / mean * 100));
  };

  const generatePredictions = (progress, skillBreakdown) => {
    const recentPerformance = progress.length > 0 ? 
      progress.slice(-3).reduce((a, b) => a + b.score, 0) / Math.min(3, progress.length) : 70;
    const weakSkills = skillBreakdown.filter(s => s.strength === 'needs_work').length;
    
    let prediction = recentPerformance;
    if (weakSkills > 2) prediction -= 5;
    if (progress.length > 8) prediction += 3;

    return {
      nextMonthPrediction: Math.min(100, Math.max(0, Math.round(prediction))),
      riskFactors: skillBreakdown
        .filter(s => s.strength === 'needs_work')
        .map(s => s.skill.replace('_', ' ')),
      recommendations: [
        'Focus on foundational concepts',
        'Increase practice frequency',
        'Peer collaboration opportunities'
      ],
      confidence: 85 - (weakSkills * 5)
    };
  };

  const generateInterventionSuggestions = (skillBreakdown) => {
    const weakAreas = skillBreakdown.filter(s => s.strength === 'needs_work');
    if (weakAreas.length === 0) {
      return [{
        skill: 'general',
        suggestion: 'Continue current learning path with advanced challenges',
        priority: 'low',
        resources: ['Advanced scenarios', 'Peer leadership opportunities']
      }];
    }
    
    return weakAreas.map(skill => ({
      skill: skill.skill,
      suggestion: `Provide additional practice scenarios for ${skill.skill.replace('_', ' ')}`,
      priority: skill.averageScore < 50 ? 'high' : 'medium',
      resources: ['Practice worksheets', 'Interactive scenarios', 'Peer mentoring']
    }));
  };

  // New chart data generation functions
  const generatePerformanceDistributionData = (progress) => {
    const distribution = {
      '90-100': 0,
      '80-89': 0,
      '70-79': 0,
      '60-69': 0,
      '0-59': 0
    };

    progress.forEach(p => {
      if (p.score >= 90) distribution['90-100']++;
      else if (p.score >= 80) distribution['80-89']++;
      else if (p.score >= 70) distribution['70-79']++;
      else if (p.score >= 60) distribution['60-69']++;
      else distribution['0-59']++;
    });

    return Object.entries(distribution).map(([range, count]) => ({
      range,
      count,
      percentage: Math.round((count / progress.length) * 100) || 0
    }));
  };

  const generateCategoryPerformanceData = (progress) => {
    const categories = {};
    
    progress.forEach(p => {
      const category = p.category || 'General';
      if (!categories[category]) {
        categories[category] = { scores: [], count: 0 };
      }
      categories[category].scores.push(p.score);
      categories[category].count++;
    });

    return Object.entries(categories).map(([category, data]) => ({
      category,
      averageScore: Math.round(data.scores.reduce((a, b) => a + b, 0) / data.scores.length),
      scenarioCount: data.count,
      bestScore: Math.max(...data.scores),
      worstScore: Math.min(...data.scores)
    }));
  };

  const generateTimeVsScoreData = (progress) => {
    return progress.map(p => ({
      score: p.score,
      timeSpent: p.timeSpent / 60, // Convert to minutes
      scenario: p.scenario,
      attempts: p.attempt || 1,
      efficiency: Math.round(p.score / (p.timeSpent / 60)) // Score per minute
    }));
  };

  const generateSkillComparisonData = (skillBreakdown) => {
    return skillBreakdown.map(skill => ({
      skill: skill.skill.replace('_', ' '),
      score: skill.averageScore,
      scenarioCount: skill.scenarioCount,
      strength: skill.strength
    }));
  };

  // Data loading functions with Supabase
  const loadStudentData = React.useCallback(async () => {
    setLoading(true);
    try {
      // Load student data from Supabase
      const { data: student, error: studentError } = await supabase
        .from('students')
        .select('*')
        .eq('id', studentId)
        .eq('teacher_id', teacher.id)
        .single();

      if (studentError) {
        console.error('Error loading student:', studentError);
        // Fallback to sample data
        const sampleReport = generateSampleReportData();
        setReportData(sampleReport);
        setLoading(false);
        return;
      }

      // Load student progress from Supabase
      const { data: progress, error: progressError } = await supabase
        .from('student_progress')
        .select('*')
        .eq('student_id', studentId)
        .order('date', { ascending: true });

      if (progressError) {
        console.error('Error loading progress:', progressError);
      }

      // Load all students for comparison
      const { data: allStudents, error: allStudentsError } = await supabase
        .from('students')
        .select('*')
        .eq('teacher_id', teacher.id);

      if (allStudentsError) {
        console.error('Error loading all students:', allStudentsError);
      }

      const studentWithProgress = {
        ...student,
        progress: progress || []
      };

      const generatedReport = generateReportData(studentWithProgress, allStudents || []);
      setReportData(generatedReport);
    } catch (err) {
      console.error('Error loading data:', err);
      // Fallback to sample data
      const sampleReport = generateSampleReportData();
      setReportData(sampleReport);
    } finally {
      setLoading(false);
    }
  }, [teacher.id, studentId]);

  const loadReportHistory = React.useCallback(async () => {
    try {
      const { data: history, error } = await supabase
        .from('report_history')
        .select('*')
        .eq('student_id', studentId)
        .eq('teacher_id', teacher.id)
        .order('saved_date', { ascending: false })
        .limit(10);

      if (error) {
        console.error('Error loading report history:', error);
        return;
      }

      setReportHistory(history || []);
    } catch (err) {
      console.error('Error loading report history:', err);
    }
  }, [teacher.id, studentId]);

  const generateReportData = React.useCallback((student, allStudents) => {
    const progress = student.progress || [];
    const classAvg = calculateClassAverage(allStudents);
    const skillBreakdown = analyzeSkills(progress);
    const trends = calculateTrends(progress);
    const predictions = generatePredictions(progress, skillBreakdown);

    return {
      student: { 
        ...student,
        class: student.class || "5A",
        enrollmentDate: student.enrollment_date || "2023-09-01",
        teacher: teacher.name
      },
      generatedDate: new Date().toLocaleDateString(),
      generatedTime: new Date().toLocaleTimeString(),
      timeRange: getTimeRangeLabel(timeRange),
      scenariosCompleted: progress.length,
      totalScenarios: 15, // Total available scenarios
      overallScore: calculateOverallScore(progress),
      trend: trends.overallTrend,
      riskLevel: calculateRiskLevel(progress, trends),
      peerComparison: {
        classAverage: classAvg,
        schoolAverage: 75,
        percentile: calculatePercentile(student, allStudents)
      },
      predictiveAnalytics: predictions,
      skillBreakdown,
      trends,
      detailedBreakdown: progress.map(p => ({
        scenario: p.scenario,
        score: p.score,
        ethicalDecisions: Math.floor(p.score / 20),
        poorDecisions: Math.floor((100 - p.score) / 20),
        timeSpent: `${Math.round(p.time_spent / 60)}min`,
        attempts: p.attempts || 1,
        category: p.category || 'General',
        trend: p.score >= 80 ? 'improving' : p.score >= 60 ? 'stable' : 'declining',
        details: getScenarioDetails(p),
        date: new Date(p.date).toLocaleDateString(),
        skills: p.skills || []
      })),
      longitudinalData: generateLongitudinalData(progress),
      recommendations: generateRecommendations(skillBreakdown, trends, predictions),
      interventionSuggestions: generateInterventionSuggestions(skillBreakdown),
      customNotes: customNotes,
      // New chart data
      performanceDistribution: generatePerformanceDistributionData(progress),
      categoryPerformance: generateCategoryPerformanceData(progress),
      timeVsScoreData: generateTimeVsScoreData(progress),
      skillComparisonData: generateSkillComparisonData(skillBreakdown)
    };
  }, [teacher.name, timeRange, customNotes]);

  const generateSampleReportData = React.useCallback(() => {
    return {
      student: { 
        id: studentId,
        name: "Sample Student",
        grade: "5",
        class: "5A",
        enrollment_date: "2023-09-01",
        teacher: teacher.name
      },
      generatedDate: new Date().toLocaleDateString(),
      generatedTime: new Date().toLocaleTimeString(),
      timeRange: getTimeRangeLabel(timeRange),
      scenariosCompleted: 8,
      totalScenarios: 15,
      overallScore: 82,
      trend: 'improving',
      riskLevel: 'low',
      peerComparison: {
        classAverage: 78,
        schoolAverage: 75,
        percentile: 85
      },
      predictiveAnalytics: {
        nextMonthPrediction: 85,
        riskFactors: ["Group collaboration", "Time management"],
        recommendations: ["Peer mentoring", "Additional practice scenarios"],
        confidence: 85
      },
      skillBreakdown: [
        { skill: 'fractions', averageScore: 85, scenarioCount: 3, strength: 'strong' },
        { skill: 'comprehension', averageScore: 78, scenarioCount: 2, strength: 'developing' },
        { skill: 'analysis', averageScore: 65, scenarioCount: 1, strength: 'needs_work' }
      ],
      trends: {
        overallTrend: 'improving',
        weeklyTrend: 3,
        consistency: 82
      },
      detailedBreakdown: [
        { 
          scenario: "The Lost Wallet", 
          score: 85, 
          ethicalDecisions: 4, 
          poorDecisions: 1,
          timeSpent: "15min",
          attempts: 2,
          category: "Honesty",
          trend: "improving",
          details: "Showed improvement in second attempt",
          date: new Date().toLocaleDateString(),
          skills: ['honesty', 'integrity']
        },
        { 
          scenario: "Group Project", 
          score: 78, 
          ethicalDecisions: 3, 
          poorDecisions: 2,
          timeSpent: "25min",
          attempts: 1,
          category: "Collaboration",
          trend: "stable",
          details: "Needs work on conflict resolution",
          date: new Date().toLocaleDateString(),
          skills: ['collaboration', 'communication']
        }
      ],
      longitudinalData: [
        { period: "Week 1", score: 70 },
        { period: "Week 2", score: 75 },
        { period: "Week 3", score: 78 },
        { period: "Week 4", score: 82 }
      ],
      recommendations: [
        "Strengths in honesty and responsibility scenarios",
        "Needs improvement in group collaboration ethics",
        "Consider peer mentoring for empathy development"
      ],
      interventionSuggestions: [
        {
          skill: 'analysis',
          suggestion: 'Provide additional practice scenarios for critical analysis',
          priority: 'medium',
          resources: ['Practice worksheets', 'Interactive scenarios', 'Peer mentoring']
        }
      ],
      customNotes: customNotes,
      // New sample chart data
      performanceDistribution: [
        { range: '90-100', count: 2, percentage: 25 },
        { range: '80-89', count: 3, percentage: 38 },
        { range: '70-79', count: 2, percentage: 25 },
        { range: '60-69', count: 1, percentage: 12 },
        { range: '0-59', count: 0, percentage: 0 }
      ],
      categoryPerformance: [
        { category: 'Honesty', averageScore: 85, scenarioCount: 3, bestScore: 92, worstScore: 78 },
        { category: 'Collaboration', averageScore: 72, scenarioCount: 3, bestScore: 85, worstScore: 65 },
        { category: 'Academic', averageScore: 88, scenarioCount: 2, bestScore: 92, worstScore: 84 }
      ],
      timeVsScoreData: [
        { score: 85, timeSpent: 15, scenario: 'The Lost Wallet', attempts: 2, efficiency: 5.7 },
        { score: 78, timeSpent: 25, scenario: 'Group Project', attempts: 1, efficiency: 3.1 },
        { score: 92, timeSpent: 20, scenario: 'Test Challenge', attempts: 1, efficiency: 4.6 },
        { score: 65, timeSpent: 30, scenario: 'Team Decision', attempts: 3, efficiency: 2.2 }
      ],
      skillComparisonData: [
        { skill: 'fractions', score: 85, scenarioCount: 3, strength: 'strong' },
        { skill: 'comprehension', score: 78, scenarioCount: 2, strength: 'developing' },
        { skill: 'analysis', score: 65, scenarioCount: 1, strength: 'needs_work' }
      ]
    };
  }, [studentId, teacher.name, timeRange, customNotes]);

  // Load student data and generate report
  useEffect(() => {
    loadStudentData();
    loadReportHistory();
  }, [studentId, teacher.id, timeRange, loadStudentData, loadReportHistory]);

  // Enhanced export functionality
  const handleExport = () => {
    if (!reportData) return;

    const exportData = {
      ...reportData,
      exportDate: new Date().toISOString(),
      exportedBy: teacher.name,
      settings: {
        includeCharts,
        includeRawData,
        timeRange
      }
    };

    if (exportFormat === 'json') {
      const dataStr = JSON.stringify(exportData, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      downloadBlob(dataBlob, `progress-report-${reportData.student.name}.json`);
    } else if (exportFormat === 'pdf') {
      generatePDF();
    } else if (exportFormat === 'csv') {
      generateCSV(exportData);
    }
  };

  const generatePDF = () => {
    const printContent = reportRef.current.innerHTML;
    const originalContent = document.body.innerHTML;
    
    document.body.innerHTML = `
      <div class="p-8 bg-white">
        <div class="text-center mb-6 border-b pb-4">
          <h1 class="text-2xl font-bold text-gray-800">Student Progress Report</h1>
          <p class="text-gray-600">Generated on ${reportData.generatedDate} by ${teacher.name}</p>
          <p class="text-gray-600">Student: ${reportData.student.name} - Grade ${reportData.student.grade}</p>
        </div>
        ${printContent}
      </div>
    `;
    
    window.print();
    document.body.innerHTML = originalContent;
    window.location.reload();
  };

  const generateCSV = (data) => {
    let csvContent = "Student Progress Report\n\n";
    csvContent += `Student,${data.student.name}\n`;
    csvContent += `Grade,${data.student.grade}\n`;
    csvContent += `Overall Score,${data.overallScore}%\n`;
    csvContent += `Scenarios Completed,${data.scenariosCompleted}\n`;
    csvContent += `Trend,${data.trend}\n\n`;
    
    csvContent += "Scenario Performance\n";
    csvContent += "Scenario,Score,Category,Time Spent,Attempts,Date\n";
    data.detailedBreakdown.forEach(item => {
      csvContent += `"${item.scenario}",${item.score}%,${item.category},${item.timeSpent},${item.attempts},${item.date}\n`;
    });
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    downloadBlob(blob, `progress-report-${data.student.name}.csv`);
  };

  const downloadBlob = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const saveReportToHistory = async () => {
    if (!reportData) return;
    
    try {
      const reportSnapshot = {
        student_id: studentId,
        teacher_id: teacher.id,
        report_data: reportData,
        saved_date: new Date().toISOString(),
        custom_notes: customNotes
      };

      const { error } = await supabase
        .from('report_history')
        .insert([reportSnapshot]);

      if (error) {
        console.error('Error saving report:', error);
        alert('Error saving report to history');
        return;
      }

      // Reload history
      await loadReportHistory();
      alert('Report saved to history!');
    } catch (err) {
      console.error('Error saving report:', err);
      alert('Error saving report to history');
    }
  };

  const loadReportFromHistory = (reportId) => {
    const report = reportHistory.find(r => r.id === reportId);
    if (report) {
      setReportData(report.report_data);
      setCustomNotes(report.custom_notes || '');
    }
  };

  const shareReport = () => {
    if (!reportData) return;
    
    const shareData = {
      title: `Progress Report - ${reportData.student.name}`,
      text: `Progress report for ${reportData.student.name}. Overall score: ${reportData.overallScore}%`,
      url: window.location.href
    };
    
    if (navigator.share) {
      navigator.share(shareData).catch(console.error);
    } else {
      navigator.clipboard.writeText(window.location.href);
      alert('Report link copied to clipboard!');
    }
  };

  const addCustomNote = () => {
    const note = prompt('Add a custom note to this report:');
    if (note) {
      setCustomNotes(note);
    }
  };

  const getTrendIcon = (trend) => {
    switch (trend) {
      case 'improving': return '📈';
      case 'declining': return '📉';
      default: return '➡️';
    }
  };

  // Chart color constants
  const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];
  const PERFORMANCE_COLORS = {
    '90-100': '#10B981',
    '80-89': '#3B82F6', 
    '70-79': '#F59E0B',
    '60-69': '#F97316',
    '0-59': '#EF4444'
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 flex items-center justify-center">
        <div className="text-white text-xl">Loading report...</div>
      </div>
    );
  }

  if (!reportData) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 flex items-center justify-center">
        <div className="text-white text-xl">Error loading report data</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto" ref={reportRef}>
        {/* Enhanced Header Actions */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-8 gap-4">
          <div className="flex flex-wrap gap-2">
            <button 
              onClick={() => navigate(-1)}
              className="flex items-center px-4 py-3 bg-slate-800/50 border border-slate-700 rounded-xl shadow-sm text-sm font-medium text-slate-300 hover:bg-slate-700/50 transition-all duration-300 hover:border-slate-600 backdrop-blur-sm"
            >
              ← Back
            </button>
            <button 
              onClick={() => navigate('/dashboard')}
              className="flex items-center px-4 py-3 bg-slate-800/50 border border-slate-700 rounded-xl shadow-sm text-sm font-medium text-slate-300 hover:bg-slate-700/50 transition-all duration-300 hover:border-slate-600 backdrop-blur-sm"
            >
              📊 Dashboard
            </button>
          </div>
          
          <div className="flex flex-wrap gap-2">
            <select 
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value)}
              className="px-3 py-2 bg-slate-800/50 border border-slate-700 rounded-xl text-sm text-slate-300 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-all duration-300 backdrop-blur-sm"
            >
              <option value="all">All Time</option>
              <option value="week">Last Week</option>
              <option value="month">Last Month</option>
              <option value="quarter">Last Quarter</option>
            </select>
            
            <select 
              value={exportFormat}
              onChange={(e) => setExportFormat(e.target.value)}
              className="px-3 py-2 bg-slate-800/50 border border-slate-700 rounded-xl text-sm text-slate-300 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-all duration-300 backdrop-blur-sm"
            >
              <option value="pdf">PDF</option>
              <option value="json">JSON</option>
              <option value="csv">CSV</option>
            </select>
            
            <label className="flex items-center px-3 py-2 bg-slate-800/50 border border-slate-700 rounded-xl text-sm text-slate-300 backdrop-blur-sm">
              <input
                type="checkbox"
                checked={includeCharts}
                onChange={(e) => setIncludeCharts(e.target.checked)}
                className="mr-2 accent-cyan-500"
              />
              Charts
            </label>
            
            <button 
              onClick={addCustomNote}
              className="flex items-center px-4 py-2 bg-gradient-to-r from-green-600 to-emerald-600 border border-transparent rounded-xl shadow-sm text-sm font-medium text-white hover:from-green-700 hover:to-emerald-700 transition-all duration-300 backdrop-blur-sm"
            >
              📝 Add Note
            </button>
            
            <button 
              onClick={saveReportToHistory}
              className="flex items-center px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 border border-transparent rounded-xl shadow-sm text-sm font-medium text-white hover:from-purple-700 hover:to-indigo-700 transition-all duration-300 backdrop-blur-sm"
            >
              💾 Save
            </button>
            
            <button 
              onClick={shareReport}
              className="flex items-center px-4 py-2 bg-gradient-to-r from-blue-600 to-cyan-600 border border-transparent rounded-xl shadow-sm text-sm font-medium text-white hover:from-blue-700 hover:to-cyan-700 transition-all duration-300 backdrop-blur-sm"
            >
              🔗 Share
            </button>
            
            <button 
              onClick={handleExport}
              className="flex items-center px-4 py-2 bg-gradient-to-r from-cyan-600 to-blue-600 border border-transparent rounded-xl shadow-sm text-sm font-medium text-white hover:from-cyan-700 hover:to-blue-700 transition-all duration-300 backdrop-blur-sm"
            >
              📤 Export
            </button>
          </div>
        </div>

        {/* Report History Quick Access */}
        {reportHistory.length > 0 && (
          <div className="mb-6 bg-slate-800/40 rounded-xl p-4 border border-slate-700/50 backdrop-blur-sm">
            <h3 className="text-sm font-medium text-slate-300 mb-2">Recent Reports</h3>
            <div className="flex flex-wrap gap-2">
              {reportHistory.slice(0, 3).map(report => (
                <button
                  key={report.id}
                  onClick={() => loadReportFromHistory(report.id)}
                  className="px-3 py-1 bg-slate-700/50 border border-slate-600 rounded-lg text-xs text-slate-300 hover:bg-slate-600/50 transition-colors"
                >
                  {new Date(report.saved_date).toLocaleDateString()} - {report.report_data.overallScore}%
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Report Container */}
        <div className="bg-slate-800/40 shadow-2xl rounded-2xl border border-slate-700/50 overflow-hidden backdrop-blur-sm">
          {/* Report Header */}
          <div className="bg-gradient-to-r from-slate-900/80 to-slate-800/80 border-b border-slate-700/50 p-8">
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center">
              <div>
                <h1 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
                  Advanced Progress Report
                </h1>
                <p className="text-slate-400 mt-2">
                  Comprehensive analysis with predictive insights and intervention planning
                </p>
              </div>
              <div className="mt-4 lg:mt-0 text-right">
                <div className="text-sm text-slate-400">Generated on</div>
                <div className="text-lg font-semibold text-white">{reportData.generatedDate}</div>
                <div className="text-sm text-slate-400">by {teacher.name}</div>
              </div>
            </div>
          </div>

          {/* Student Information */}
          <div className="p-8 border-b border-slate-700/50">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="bg-slate-700/30 rounded-xl p-4 border border-slate-600 backdrop-blur-sm">
                <div className="text-sm text-slate-400">Student</div>
                <div className="text-lg font-semibold text-white">{reportData.student.name}</div>
                <div className="text-sm text-slate-400">ID: {reportData.student.id}</div>
              </div>
              <div className="bg-slate-700/30 rounded-xl p-4 border border-slate-600 backdrop-blur-sm">
                <div className="text-sm text-slate-400">Grade & Class</div>
                <div className="text-lg font-semibold text-white">Grade {reportData.student.grade} - {reportData.student.class}</div>
              </div>
              <div className="bg-slate-700/30 rounded-xl p-4 border border-slate-600 backdrop-blur-sm">
                <div className="text-sm text-slate-400">Teacher</div>
                <div className="text-lg font-semibold text-white">{reportData.student.teacher}</div>
              </div>
              <div className="bg-slate-700/30 rounded-xl p-4 border border-slate-600 backdrop-blur-sm">
                <div className="text-sm text-slate-400">Time Range</div>
                <div className="text-lg font-semibold text-white">{reportData.timeRange}</div>
              </div>
            </div>
          </div>

          {/* Enhanced Charts Section */}
          {includeCharts && (
            <div className="p-8 border-b border-slate-700/50">
              <h2 className="text-xl font-semibold text-white mb-6">Detailed Analytics</h2>
              
              {/* First Row of Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
                {/* Progress Trend Chart */}
                <div className="bg-slate-700/30 rounded-xl p-6 border border-slate-600 backdrop-blur-sm">
                  <h3 className="text-lg font-semibold text-white mb-4">Progress Trend</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={reportData.longitudinalData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                        <XAxis dataKey="period" stroke="#9CA3AF" />
                        <YAxis stroke="#9CA3AF" />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#1F2937', borderColor: '#374151', color: 'white' }}
                        />
                        <Area 
                          type="monotone" 
                          dataKey="score" 
                          stroke="#3B82F6" 
                          fill="url(#colorScore)" 
                          fillOpacity={0.3}
                          strokeWidth={2}
                        />
                        <defs>
                          <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.8}/>
                            <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.1}/>
                          </linearGradient>
                        </defs>
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Performance Distribution Chart */}
                <div className="bg-slate-700/30 rounded-xl p-6 border border-slate-600 backdrop-blur-sm">
                  <h3 className="text-lg font-semibold text-white mb-4">Score Distribution</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={reportData.performanceDistribution}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                        <XAxis dataKey="range" stroke="#9CA3AF" />
                        <YAxis stroke="#9CA3AF" />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#1F2937', borderColor: '#374151', color: 'white' }}
                        />
                        <Bar 
                          dataKey="count" 
                          fill="#8B5CF6"
                          radius={[4, 4, 0, 0]}
                        >
                          {reportData.performanceDistribution.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={PERFORMANCE_COLORS[entry.range]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Second Row of Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
                {/* Category Performance Chart */}
                <div className="bg-slate-700/30 rounded-xl p-6 border border-slate-600 backdrop-blur-sm">
                  <h3 className="text-lg font-semibold text-white mb-4">Category Performance</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={reportData.categoryPerformance}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                        <XAxis dataKey="category" stroke="#9CA3AF" />
                        <YAxis stroke="#9CA3AF" />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#1F2937', borderColor: '#374151', color: 'white' }}
                        />
                        <Bar 
                          dataKey="averageScore" 
                          fill="#10B981"
                          radius={[4, 4, 0, 0]}
                        />
                        <Line 
                          type="monotone" 
                          dataKey="bestScore" 
                          stroke="#F59E0B" 
                          strokeWidth={2}
                          dot={{ fill: '#F59E0B' }}
                        />
                        <ReferenceLine y={75} stroke="#EF4444" strokeDasharray="3 3" />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Skill Radar Chart */}
                <div className="bg-slate-700/30 rounded-xl p-6 border border-slate-600 backdrop-blur-sm">
                  <h3 className="text-lg font-semibold text-white mb-4">Skill Comparison</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart data={reportData.skillComparisonData}>
                        <PolarGrid stroke="#374151" />
                        <PolarAngleAxis dataKey="skill" stroke="#9CA3AF" />
                        <PolarRadiusAxis stroke="#9CA3AF" />
                        <Radar 
                          name="Score" 
                          dataKey="score" 
                          stroke="#3B82F6" 
                          fill="#3B82F6" 
                          fillOpacity={0.3}
                        />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#1F2937', borderColor: '#374151', color: 'white' }}
                        />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Third Row of Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Time vs Score Scatter Chart */}
                <div className="bg-slate-700/30 rounded-xl p-6 border border-slate-600 backdrop-blur-sm">
                  <h3 className="text-lg font-semibold text-white mb-4">Time vs Score Analysis</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <ScatterChart data={reportData.timeVsScoreData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                        <XAxis 
                          dataKey="timeSpent" 
                          name="Time (min)" 
                          stroke="#9CA3AF"
                          label={{ value: 'Time Spent (minutes)', position: 'insideBottom', offset: -5, fill: '#9CA3AF' }}
                        />
                        <YAxis 
                          dataKey="score" 
                          name="Score" 
                          stroke="#9CA3AF"
                          label={{ value: 'Score (%)', angle: -90, position: 'insideLeft', fill: '#9CA3AF' }}
                        />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#1F2937', borderColor: '#374151', color: 'white' }}
                          formatter={(value, name) => [value, name === 'score' ? 'Score' : 'Time Spent']}
                        />
                        <Scatter 
                          name="Scenarios" 
                          dataKey="score" 
                          fill="#F59E0B"
                        />
                      </ScatterChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Skill Strength Pie Chart */}
                <div className="bg-slate-700/30 rounded-xl p-6 border border-slate-600 backdrop-blur-sm">
                  <h3 className="text-lg font-semibold text-white mb-4">Skill Strength Distribution</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={reportData.skillComparisonData}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          label={({ skill, score }) => `${skill}: ${score}%`}
                          outerRadius={80}
                          fill="#8884d8"
                          dataKey="score"
                        >
                          {reportData.skillComparisonData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#1F2937', borderColor: '#374151', color: 'white' }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Key Metrics */}
          <div className="p-8 border-b border-slate-700/50">
            <h2 className="text-xl font-semibold text-white mb-6">Key Performance Metrics</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="bg-gradient-to-br from-cyan-600 to-blue-600 rounded-xl p-6 text-white shadow-lg">
                <div className="text-sm opacity-90">Overall Score</div>
                <div className="text-3xl font-bold mt-2">{reportData.overallScore}%</div>
                <div className="text-sm mt-2 flex items-center">
                  <span className="mr-2">{getTrendIcon(reportData.trend)}</span>
                  {reportData.trend} trend
                </div>
              </div>
              
              <div className="bg-gradient-to-br from-green-600 to-emerald-600 rounded-xl p-6 text-white shadow-lg">
                <div className="text-sm opacity-90">Scenarios Completed</div>
                <div className="text-3xl font-bold mt-2">{reportData.scenariosCompleted}</div>
                <div className="text-sm mt-2">of {reportData.totalScenarios} total</div>
              </div>
              
              <div className="bg-gradient-to-br from-purple-600 to-indigo-600 rounded-xl p-6 text-white shadow-lg">
                <div className="text-sm opacity-90">Peer Percentile</div>
                <div className="text-3xl font-bold mt-2">{reportData.peerComparison.percentile}%</div>
                <div className="text-sm mt-2">Class avg: {reportData.peerComparison.classAverage}%</div>
              </div>
              
              <div className={`rounded-xl p-6 text-white shadow-lg ${
                reportData.riskLevel === 'low' ? 'bg-gradient-to-br from-green-600 to-emerald-600' :
                reportData.riskLevel === 'medium' ? 'bg-gradient-to-br from-yellow-600 to-amber-600' :
                'bg-gradient-to-br from-red-600 to-rose-600'
              }`}>
                <div className="text-sm opacity-90">Risk Level</div>
                <div className="text-3xl font-bold mt-2 capitalize">{reportData.riskLevel}</div>
                <div className="text-sm mt-2">
                  {reportData.riskLevel === 'low' ? 'On track' : 
                   reportData.riskLevel === 'medium' ? 'Monitor closely' : 'Needs intervention'}
                </div>
              </div>
            </div>
          </div>

          {/* Predictive Analytics */}
          {showPredictiveInsights && (
            <div className="p-8 border-b border-slate-700/50">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-semibold text-white">Predictive Analytics</h2>
                <button 
                  onClick={() => setShowPredictiveInsights(!showPredictiveInsights)}
                  className="text-sm text-slate-400 hover:text-white transition-colors"
                >
                  {showPredictiveInsights ? 'Hide' : 'Show'}
                </button>
              </div>
              
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-slate-700/30 rounded-xl p-6 border border-slate-600 backdrop-blur-sm">
                  <h3 className="text-lg font-semibold text-white mb-4">Next Month Prediction</h3>
                  <div className="flex items-end gap-4">
                    <div className="text-4xl font-bold text-cyan-400">
                      {reportData.predictiveAnalytics.nextMonthPrediction}%
                    </div>
                    <div className="text-sm text-slate-400 mb-2">
                      Confidence: {reportData.predictiveAnalytics.confidence}%
                    </div>
                  </div>
                  <div className="mt-4">
                    <div className="text-sm text-slate-400 mb-2">Key Risk Factors:</div>
                    <div className="flex flex-wrap gap-2">
                      {reportData.predictiveAnalytics.riskFactors.map((factor, index) => (
                        <span key={index} className="px-3 py-1 bg-red-500/20 text-red-300 rounded-full text-sm">
                          {factor}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
                
                <div className="bg-slate-700/30 rounded-xl p-6 border border-slate-600 backdrop-blur-sm">
                  <h3 className="text-lg font-semibold text-white mb-4">Recommended Actions</h3>
                  <ul className="space-y-3">
                    {reportData.predictiveAnalytics.recommendations.map((rec, index) => (
                      <li key={index} className="flex items-start">
                        <span className="text-green-400 mr-2">✓</span>
                        <span className="text-slate-300">{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Custom Notes */}
          {customNotes && (
            <div className="p-8 border-b border-slate-700/50">
              <h2 className="text-xl font-semibold text-white mb-4">Teacher Notes</h2>
              <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-xl p-4">
                <p className="text-yellow-200">{customNotes}</p>
              </div>
            </div>
          )}

          {/* Recommendations */}
          <div className="p-8">
            <h2 className="text-xl font-semibold text-white mb-6">Recommendations & Next Steps</h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-slate-700/30 rounded-xl p-6 border border-slate-600 backdrop-blur-sm">
                <h3 className="text-lg font-semibold text-white mb-4">Learning Recommendations</h3>
                <ul className="space-y-3">
                  {reportData.recommendations.map((rec, index) => (
                    <li key={index} className="flex items-start">
                      <span className="text-blue-400 mr-2">•</span>
                      <span className="text-slate-300">{rec}</span>
                    </li>
                  ))}
                </ul>
              </div>
              
              <div className="bg-slate-700/30 rounded-xl p-6 border border-slate-600 backdrop-blur-sm">
                <h3 className="text-lg font-semibold text-white mb-4">Intervention Suggestions</h3>
                <ul className="space-y-4">
                  {reportData.interventionSuggestions.map((suggestion, index) => (
                    <li key={index} className="border-l-4 border-cyan-500 pl-4">
                      <div className="flex justify-between items-start mb-1">
                        <span className="font-medium text-white">{suggestion.skill}</span>
                        <span className={`text-xs px-2 py-1 rounded-full ${
                          suggestion.priority === 'high' ? 'bg-red-500/20 text-red-300' :
                          suggestion.priority === 'medium' ? 'bg-yellow-500/20 text-yellow-300' :
                          'bg-green-500/20 text-green-300'
                        }`}>
                          {suggestion.priority} priority
                        </span>
                      </div>
                      <p className="text-sm text-slate-300 mb-2">{suggestion.suggestion}</p>
                      <div className="flex flex-wrap gap-1">
                        {suggestion.resources.map((resource, resIndex) => (
                          <span key={resIndex} className="text-xs px-2 py-1 bg-slate-600/50 rounded text-slate-300">
                            {resource}
                          </span>
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProgressReport;