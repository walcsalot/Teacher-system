// components/AddStudent.jsx - Enhanced with Supabase Integration
import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../service/supabase';
import { useNavigate } from 'react-router-dom';

const AddStudent = ({ teacher }) => {
  const [step, setStep] = useState(1);
  const [studentData, setStudentData] = useState({
    name: '',
    grade: '',
    studentId: '',
    email: '',
    parentContact: '',
    parentEmail: '',
    learningLevel: 'average',
    specialNeeds: '',
    medicalInfo: '',
    preferredName: '',
    birthDate: '',
    gender: '',
    address: '',
    emergencyContact: '',
    notes: ''
  });
  const [searchCriteria, setSearchCriteria] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [ExistingStudents, setExistingStudents] = useState([]);
  const [bulkImportData, setBulkImportData] = useState('');
  const [importResults, setImportResults] = useState(null);
  const [quickAddMode, setQuickAddMode] = useState(false);
  const [templateType, setTemplateType] = useState('basic');
  const [importProgress, setImportProgress] = useState(0);
  const [classGroups, setClassGroups] = useState([]);
  const [selectedGroups, setSelectedGroups] = useState([]);
  const [newGroupName, setNewGroupName] = useState('');
  const [showGroupManager, setShowGroupManager] = useState(false);
  const fileInputRef = useRef();
  const navigate = useNavigate();

  // Load existing data from Supabase
  const loadExistingData = React.useCallback(async () => {
    try {
      // Load students from Supabase
      const { data: students, error: studentsError } = await supabase
        .from('students')
        .select('*')
        .eq('teacher_id', teacher.id);

      if (studentsError) {
        console.error('Error loading students:', studentsError);
        setError('Failed to load existing students');
      } else {
        setExistingStudents(students || []);
      }

      // Load class groups from Supabase
      const { data: groups, error: groupsError } = await supabase
        .from('class_groups')
        .select('*')
        .eq('teacher_id', teacher.id);

      if (groupsError) {
        console.error('Error loading groups:', groupsError);
      } else {
        setClassGroups(groups || []);
      }
    } catch (err) {
      console.error('Error loading data:', err);
      setError('Failed to load data');
    }
  }, [teacher.id]);

  useEffect(() => {
    loadExistingData();
  }, [loadExistingData]);

  const validateData = () => {
    if (!studentData.name.trim() || !studentData.grade || !studentData.studentId) {
      setError('Name, grade, and student ID are required fields');
      return false;
    }
    if (studentData.studentId.length < 3) {
      setError('Student ID must be at least 3 characters');
      return false;
    }
    if (studentData.email && !/\S+@\S+\.\S+/.test(studentData.email)) {
      setError('Please enter a valid email address');
      return false;
    }
    if (studentData.parentEmail && !/\S+@\S+\.\S+/.test(studentData.parentEmail)) {
      setError('Please enter a valid parent email address');
      return false;
    }
    return true;
  };

  const handleInputStudentDetails = (e) => {
    e.preventDefault();
    if (validateData()) {
      setStep(2);
      setError('');
    }
  };

  const handleSearch = async () => {
    if (!searchCriteria.trim()) {
      setError('Please enter search criteria');
      return;
    }

    try {
      const { data, error: searchError } = await supabase
        .from('students')
        .select('*')
        .or(`name.ilike.%${searchCriteria}%,studentId.ilike.%${searchCriteria}%,email.ilike.%${searchCriteria}%,preferredName.ilike.%${searchCriteria}%`);

      if (searchError) {
        setError('Search failed: ' + searchError.message);
        return;
      }

      setSearchResults(data || []);
      setStep(3);
      setError('');
    } catch (err) {
      setError('Search failed: ' + err.message);
    }
  };

  const handleSelectStudent = async (student) => {
    try {
      // Check if student already exists for this teacher
      const { data: existing, error: checkError } = await supabase
        .from('students')
        .select('id')
        .eq('studentId', student.studentId)
        .eq('teacher_id', teacher.id);

      if (checkError) {
        setError('Error checking for duplicates: ' + checkError.message);
        return;
      }

      if (existing && existing.length > 0) {
        setError('This student is already in your class');
        return;
      }

      // Add student to teacher's class
      const newStudent = {
        ...student,
        teacher_id: teacher.id,
        groups: selectedGroups,
        enrollment_date: new Date().toISOString(),
        status: 'active',
        created_at: new Date().toISOString()
      };

      const { error: insertError } = await supabase
        .from('students')
        .insert([newStudent]);

      if (insertError) {
        setError('Failed to add student: ' + insertError.message);
        return;
      }

      // Update group memberships
      await updateGroupMemberships(newStudent);

      setSuccess(`${student.name} has been added to your class!`);
      setStep(4);
    } catch (err) {
      setError('Failed to add student: ' + err.message);
    }
  };

  const handleAddNewStudent = async () => {
    try {
      // Check for duplicates in Supabase
      const { data: existing, error: fetchError } = await supabase
        .from('students')
        .select('studentId')
        .eq('studentId', studentData.studentId)
        .eq('teacher_id', teacher.id);

      if (fetchError) {
        setError('Error checking for duplicates: ' + fetchError.message);
        return;
      }
      if (existing && existing.length > 0) {
        setError('A student with this ID already exists in your class');
        return;
      }

      // Insert into Supabase
      const newStudent = {
        ...studentData,
        teacher_id: teacher.id,
        groups: selectedGroups,
        enrollment_date: new Date().toISOString(),
        status: 'active',
        created_at: new Date().toISOString()
      };

      const { error } = await supabase
        .from('students')
        .insert([newStudent]);

      if (error) {
        setError('Failed to add student: ' + error.message);
      } else {
        // Update group memberships
        await updateGroupMemberships(newStudent);
        
        setSuccess(`${newStudent.name} has been added successfully!`);
        setStep(4);
        loadExistingData(); // Refresh the data
      }
    } catch (err) {
      setError('Failed to add student: ' + err.message);
    }
  };

  const handleBulkImport = async () => {
    if (!bulkImportData.trim()) {
      setError('Please paste CSV data or upload a file');
      return;
    }

    try {
      const lines = bulkImportData.split('\n').filter(line => line.trim());
      const results = {
        successful: [],
        failed: [],
        duplicates: [],
        updated: []
      };

      setImportProgress(0);

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const fields = line.split(',').map(field => field.trim());
        
        // Dynamic field mapping based on template type
        const fieldMap = {
          basic: ['name', 'grade', 'studentId', 'email', 'parentContact'],
          advanced: ['name', 'grade', 'studentId', 'email', 'parentContact', 'parentEmail', 'learningLevel'],
          full: ['name', 'grade', 'studentId', 'email', 'parentContact', 'parentEmail', 'learningLevel', 'specialNeeds', 'medicalInfo', 'preferredName', 'birthDate', 'gender', 'address', 'emergencyContact', 'notes']
        };

        const currentFields = fieldMap[templateType];
        const studentData = {};
        
        currentFields.forEach((field, index) => {
          if (fields[index]) {
            studentData[field] = fields[index];
          }
        });

        if (!studentData.name || !studentData.grade || !studentData.studentId) {
          results.failed.push({ line: i + 1, data: line, error: 'Missing required fields' });
          continue;
        }

        const newStudent = {
          ...studentData,
          teacher_id: teacher.id,
          groups: selectedGroups,
          enrollment_date: new Date().toISOString(),
          status: 'active',
          created_at: new Date().toISOString()
        };

        // Check for existing student
        const { data: existingStudent } = await supabase
          .from('students')
          .select('id')
          .eq('studentId', newStudent.studentId)
          .eq('teacher_id', teacher.id)
          .single();

        if (existingStudent) {
          // Update existing student
          const { error: updateError } = await supabase
            .from('students')
            .update(newStudent)
            .eq('id', existingStudent.id);

          if (updateError) {
            results.failed.push({ line: i + 1, data: line, error: updateError.message });
          } else {
            results.updated.push(newStudent);
            await updateGroupMemberships(newStudent);
          }
        } else {
          // Insert new student
          const { error: insertError } = await supabase
            .from('students')
            .insert([newStudent]);

          if (insertError) {
            results.failed.push({ line: i + 1, data: line, error: insertError.message });
          } else {
            results.successful.push(newStudent);
            await updateGroupMemberships(newStudent);
          }
        }
        
        setImportProgress(Math.round(((i + 1) / lines.length) * 100));
        await new Promise(resolve => setTimeout(resolve, 50)); // Simulate processing
      }

      setImportResults(results);
      setStep(5);
      setError('');
      loadExistingData(); // Refresh the data
    } catch (err) {
      setError('Error processing CSV data: ' + err.message);
    }
  };

  const updateGroupMemberships = async (student) => {
    try {
      for (const groupName of selectedGroups) {
        const group = classGroups.find(g => g.name === groupName);
        if (group) {
          if (!group.members.includes(student.studentId)) {
            const updatedMembers = [...group.members, student.studentId];
            
            const { error: updateError } = await supabase
              .from('class_groups')
              .update({ members: updatedMembers })
              .eq('id', group.id);

            if (updateError) {
              console.error('Error updating group:', updateError);
            }
          }
        }
      }
    } catch (err) {
      console.error('Error updating group memberships:', err);
    }
  };

  const handleFileUpload = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      setBulkImportData(e.target.result);
    };
    reader.readAsText(file);
  };

  const createNewGroup = async () => {
    if (newGroupName.trim() && !classGroups.find(g => g.name === newGroupName.trim())) {
      try {
        const newGroup = {
          name: newGroupName.trim(),
          color: `#${Math.floor(Math.random()*16777215).toString(16)}`,
          members: [],
          teacher_id: teacher.id,
          created_at: new Date().toISOString()
        };

        const { data, error } = await supabase
          .from('class_groups')
          .insert([newGroup])
          .select();

        if (error) {
          setError('Failed to create group: ' + error.message);
          return;
        }

        if (data) {
          const updatedGroups = [...classGroups, data[0]];
          setClassGroups(updatedGroups);
          setNewGroupName('');
        }
      } catch (err) {
        setError('Failed to create group: ' + err.message);
      }
    }
  };

  const toggleGroupSelection = (groupName) => {
    setSelectedGroups(prev => 
      prev.includes(groupName) 
        ? prev.filter(g => g !== groupName)
        : [...prev, groupName]
    );
  };

  const deleteGroup = async (groupId) => {
    try {
      const { error } = await supabase
        .from('class_groups')
        .delete()
        .eq('id', groupId);

      if (error) {
        setError('Failed to delete group: ' + error.message);
        return;
      }

      const updatedGroups = classGroups.filter(g => g.id !== groupId);
      setClassGroups(updatedGroups);
    } catch (err) {
      setError('Failed to delete group: ' + err.message);
    }
  };

  const generateStudentReport = async () => {
    try {
      const { data: students, error } = await supabase
        .from('students')
        .select('*')
        .eq('teacher_id', teacher.id);

      if (error) {
        setError('Failed to generate report: ' + error.message);
        return;
      }

      const report = {
        generated: new Date().toISOString(),
        teacher: teacher.name,
        totalStudents: students.length,
        byGrade: students.reduce((acc, student) => {
          acc[student.grade] = (acc[student.grade] || 0) + 1;
          return acc;
        }, {}),
        byLearningLevel: students.reduce((acc, student) => {
          acc[student.learningLevel] = (acc[student.learningLevel] || 0) + 1;
          return acc;
        }, {}),
        students: students.map(s => ({
          name: s.name,
          studentId: s.studentId,
          grade: s.grade,
          learningLevel: s.learningLevel,
          enrollmentDate: s.enrollment_date,
          status: s.status
        }))
      };

      // Download as JSON
      const dataStr = JSON.stringify(report, null, 2);
      const dataBlob = new Blob([dataStr], {type: 'application/json'});
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `student-report-${new Date().toISOString().split('T')[0]}.json`;
      link.click();
    } catch (err) {
      setError('Failed to generate report: ' + err.message);
    }
  };

  const resetForm = () => {
    setStudentData({
      name: '', grade: '', studentId: '', email: '', parentContact: '',
      parentEmail: '', learningLevel: 'average', specialNeeds: '', medicalInfo: '',
      preferredName: '', birthDate: '', gender: '', address: '', emergencyContact: '', notes: ''
    });
    setSearchCriteria('');
    setSearchResults([]);
    setBulkImportData('');
    setImportResults(null);
    setSelectedGroups([]);
    setError('');
    setSuccess('');
    setStep(1);
  };

  const renderField = (field, label, type = 'text', required = false, options = []) => {
    if (type === 'select') {
      return (
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-2">
            {label} {required && <span className="text-cyan-400">*</span>}
          </label>
          <select
            value={studentData[field]}
            onChange={(e) => setStudentData({...studentData, [field]: e.target.value})}
            className="w-full px-3 py-3 bg-slate-800/50 border border-slate-700 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent text-white transition-all duration-300 backdrop-blur-sm"
            required={required}
          >
            <option value="" className="bg-slate-800">Select {label}</option>
            {options.map(option => (
              <option key={option.value} value={option.value} className="bg-slate-800">
                {option.label}
              </option>
            ))}
          </select>
        </div>
      );
    }

    if (type === 'textarea') {
      return (
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-2">
            {label} {required && <span className="text-cyan-400">*</span>}
          </label>
          <textarea
            value={studentData[field]}
            onChange={(e) => setStudentData({...studentData, [field]: e.target.value})}
            rows={3}
            className="w-full px-3 py-3 bg-slate-800/50 border border-slate-700 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent text-white transition-all duration-300 backdrop-blur-sm"
            required={required}
          />
        </div>
      );
    }

    return (
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-2">
          {label} {required && <span className="text-cyan-400">*</span>}
        </label>
        <input
          type={type}
          value={studentData[field]}
          onChange={(e) => setStudentData({...studentData, [field]: e.target.value})}
          className="w-full px-3 py-3 bg-slate-800/50 border border-slate-700 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent text-white transition-all duration-300 backdrop-blur-sm"
          required={required}
        />
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <header className="mb-8">
          <div className="flex justify-between items-center">
            <div>
              <button 
                onClick={() => navigate('/dashboard')} 
                className="inline-flex items-center text-sm font-medium text-slate-300 hover:text-white mb-4 transition-all duration-300 hover:translate-x-1"
              >
                <svg className="mr-2 h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                Back to Dashboard
              </button>
              <h2 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
                Advanced Student Management
              </h2>
              <p className="text-slate-400 mt-2 font-light">
                {step === 1 && 'Step 1: Input Student Details'}
                {step === 2 && 'Step 2: Search Existing Students'}
                {step === 3 && 'Step 3: Select Student'}
                {step === 4 && 'Completion'}
                {step === 5 && 'Bulk Import Results'}
              </p>
            </div>
            <div className="flex space-x-3">
              <button
                onClick={() => setShowGroupManager(true)}
                className="px-4 py-2 bg-purple-600/20 border border-purple-500/30 rounded-xl text-purple-300 hover:bg-purple-600/30 transition-all duration-300"
              >
                Manage Groups
              </button>
              <button
                onClick={generateStudentReport}
                className="px-4 py-2 bg-green-600/20 border border-green-500/30 rounded-xl text-green-300 hover:bg-green-600/30 transition-all duration-300"
              >
                Export Report
              </button>
            </div>
          </div>
        </header>

        {/* Group Manager Modal */}
        {showGroupManager && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
            <div className="bg-slate-800/90 border border-slate-700 rounded-2xl p-6 max-w-md w-full mx-4">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-semibold text-white">Manage Class Groups</h3>
                <button onClick={() => setShowGroupManager(false)} className="text-slate-400 hover:text-white">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              
              <div className="space-y-4">
                <div className="flex space-x-2">
                  <input
                    type="text"
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    placeholder="New group name"
                    className="flex-1 px-3 py-2 bg-slate-700/50 border border-slate-600 rounded-xl text-white"
                  />
                  <button onClick={createNewGroup} className="px-4 py-2 bg-cyan-600 text-white rounded-xl hover:bg-cyan-700">
                    Add
                  </button>
                </div>
                
                <div className="max-h-60 overflow-y-auto">
                  {classGroups.map(group => (
                    <div key={group.id} className="flex justify-between items-center p-3 bg-slate-700/30 rounded-xl mb-2">
                      <div className="flex items-center">
                        <div 
                          className="w-3 h-3 rounded-full mr-3" 
                          style={{backgroundColor: group.color}}
                        ></div>
                        <span className="text-white">{group.name}</span>
                        <span className="text-slate-400 text-sm ml-2">({group.members.length})</span>
                      </div>
                      <button 
                        onClick={() => deleteGroup(group.id)}
                        className="text-red-400 hover:text-red-300"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="bg-slate-800/40 shadow-lg rounded-t-2xl border-b border-slate-700/50 backdrop-blur-sm">
          <nav className="flex">
            <button
              onClick={() => setStep(1)}
              className={`px-6 py-4 font-medium text-sm border-b-2 transition-all duration-300 ${
                step <= 3 ? 'border-cyan-400 text-cyan-400' : 'border-transparent text-slate-400 hover:text-slate-300'
              }`}
            >
              Single Student
            </button>
            <button
              onClick={() => setStep(4)}
              className={`px-6 py-4 font-medium text-sm border-b-2 transition-all duration-300 ${
                step >= 4 ? 'border-cyan-400 text-cyan-400' : 'border-transparent text-slate-400 hover:text-slate-300'
              }`}
            >
              Bulk Import
            </button>
            <button
              onClick={() => setQuickAddMode(!quickAddMode)}
              className={`px-6 py-4 font-medium text-sm border-b-2 transition-all duration-300 ${
                quickAddMode ? 'border-green-400 text-green-400' : 'border-transparent text-slate-400 hover:text-slate-300'
              }`}
            >
              Quick Add {quickAddMode ? '✓' : ''}
            </button>
          </nav>
        </div>

        <div className="bg-slate-800/40 shadow-2xl rounded-b-2xl border border-slate-700/50 overflow-hidden backdrop-blur-sm">
          <div className="px-6 py-8">
            {/* Group Selection */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-slate-300 mb-3">Assign to Groups:</label>
              <div className="flex flex-wrap gap-2">
                {classGroups.map(group => (
                  <button
                    key={group.id}
                    onClick={() => toggleGroupSelection(group.name)}
                    className={`px-3 py-2 rounded-lg text-sm font-medium transition-all duration-300 ${
                      selectedGroups.includes(group.name)
                        ? 'bg-cyan-600 text-white shadow-lg'
                        : 'bg-slate-700/50 text-slate-300 hover:bg-slate-600/50'
                    }`}
                    style={selectedGroups.includes(group.name) ? {borderLeft: `4px solid ${group.color}`} : {}}
                  >
                    {group.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Single Student Flow */}
            {step <= 3 && (
              <>
                {step === 1 && (
                  <div>
                    <div className="flex justify-between items-center mb-6">
                      <h3 className="text-xl font-semibold text-white">
                        {quickAddMode ? 'Quick Add Student' : 'Add New Student'}
                      </h3>
                      <div className="flex items-center space-x-4">
                        <span className="text-sm text-slate-400">Data Level:</span>
                        <select
                          value={templateType}
                          onChange={(e) => setTemplateType(e.target.value)}
                          className="px-3 py-2 bg-slate-700/50 border border-slate-600 rounded-xl text-white text-sm"
                        >
                          <option value="basic">Basic</option>
                          <option value="advanced">Advanced</option>
                          <option value="full">Full Profile</option>
                        </select>
                      </div>
                    </div>
                    
                    <form onSubmit={handleInputStudentDetails} className="space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {templateType === 'basic' && (
                          <>
                            {renderField('name', 'Full Name', 'text', true)}
                            {renderField('grade', 'Grade', 'select', true, [
                              {value: 'K', label: 'Kindergarten'},
                              {value: '1', label: 'Grade 1'},
                              {value: '2', label: 'Grade 2'},
                              {value: '3', label: 'Grade 3'},
                              {value: '4', label: 'Grade 4'},
                              {value: '5', label: 'Grade 5'},
                              {value: '6', label: 'Grade 6'},
                              {value: '7', label: 'Grade 7'},
                              {value: '8', label: 'Grade 8'}
                            ])}
                            {renderField('studentId', 'Student ID', 'text', true)}
                            {renderField('email', 'Student Email', 'email')}
                            {renderField('parentContact', 'Parent Contact', 'text')}
                          </>
                        )}

                        {templateType === 'advanced' && (
                          <>
                            {renderField('name', 'Full Name', 'text', true)}
                            {renderField('preferredName', 'Preferred Name')}
                            {renderField('grade', 'Grade', 'select', true, [
                              {value: 'K', label: 'Kindergarten'},
                              {value: '1', label: 'Grade 1'},
                              {value: '2', label: 'Grade 2'},
                              {value: '3', label: 'Grade 3'},
                              {value: '4', label: 'Grade 4'},
                              {value: '5', label: 'Grade 5'},
                              {value: '6', label: 'Grade 6'},
                              {value: '7', label: 'Grade 7'},
                              {value: '8', label: 'Grade 8'}
                            ])}
                            {renderField('studentId', 'Student ID', 'text', true)}
                            {renderField('email', 'Student Email', 'email')}
                            {renderField('parentContact', 'Parent Contact', 'text')}
                            {renderField('parentEmail', 'Parent Email', 'email')}
                            {renderField('learningLevel', 'Learning Level', 'select', false, [
                              {value: 'advanced', label: 'Advanced'},
                              {value: 'average', label: 'Average'},
                              {value: 'needs_support', label: 'Needs Support'},
                              {value: 'iep', label: 'IEP'}
                            ])}
                            {renderField('birthDate', 'Birth Date', 'date')}
                            {renderField('gender', 'Gender', 'select', false, [
                              {value: 'male', label: 'Male'},
                              {value: 'female', label: 'Female'},
                              {value: 'other', label: 'Other'},
                              {value: 'prefer_not_to_say', label: 'Prefer not to say'}
                            ])}
                          </>
                        )}

                        {templateType === 'full' && (
                          <>
                            {renderField('name', 'Full Name', 'text', true)}
                            {renderField('preferredName', 'Preferred Name')}
                            {renderField('grade', 'Grade', 'select', true, [
                              {value: 'K', label: 'Kindergarten'},
                              {value: '1', label: 'Grade 1'},
                              {value: '2', label: 'Grade 2'},
                              {value: '3', label: 'Grade 3'},
                              {value: '4', label: 'Grade 4'},
                              {value: '5', label: 'Grade 5'},
                              {value: '6', label: 'Grade 6'},
                              {value: '7', label: 'Grade 7'},
                              {value: '8', label: 'Grade 8'}
                            ])}
                            {renderField('studentId', 'Student ID', 'text', true)}
                            {renderField('email', 'Student Email', 'email')}
                            {renderField('parentContact', 'Parent Contact', 'text')}
                            {renderField('parentEmail', 'Parent Email', 'email')}
                            {renderField('learningLevel', 'Learning Level', 'select', false, [
                              {value: 'advanced', label: 'Advanced'},
                              {value: 'average', label: 'Average'},
                              {value: 'needs_support', label: 'Needs Support'},
                              {value: 'iep', label: 'IEP'}
                            ])}
                            {renderField('specialNeeds', 'Special Needs', 'textarea')}
                            {renderField('medicalInfo', 'Medical Information', 'textarea')}
                            {renderField('birthDate', 'Birth Date', 'date')}
                            {renderField('gender', 'Gender', 'select', false, [
                              {value: 'male', label: 'Male'},
                              {value: 'female', label: 'Female'},
                              {value: 'other', label: 'Other'},
                              {value: 'prefer_not_to_say', label: 'Prefer not to say'}
                            ])}
                            {renderField('address', 'Address', 'text')}
                            {renderField('emergencyContact', 'Emergency Contact', 'text')}
                            {renderField('notes', 'Additional Notes', 'textarea')}
                          </>
                        )}
                      </div>
                      
                      {error && (
                        <div className="rounded-xl bg-red-500/20 border border-red-500/30 p-4 backdrop-blur-sm">
                          <div className="text-sm text-red-300">{error}</div>
                        </div>
                      )}
                      
                      <div className="flex justify-between">
                        <button 
                          type="button"
                          onClick={() => navigate('/dashboard')}
                          className="px-6 py-3 border border-slate-700 rounded-xl text-slate-300 hover:bg-slate-700/50 transition-all duration-300 hover:border-slate-600"
                        >
                          Cancel
                        </button>
                        <button 
                          type="submit" 
                          className="px-6 py-3 bg-gradient-to-r from-cyan-600 to-blue-600 text-white rounded-xl hover:from-cyan-700 hover:to-blue-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-all duration-300 shadow-lg hover:shadow-cyan-500/25"
                        >
                          Next: Search Existing Students
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                {/* Steps 2 and 3 remain similar but enhanced */}
                {step === 2 && (
                  <div>
                    <h3 className="text-xl font-semibold text-white mb-6">Check for Existing Students</h3>
                    <p className="text-slate-400 mb-6">Search our database to avoid duplicate entries</p>
                    
                    <div className="bg-cyan-500/20 border border-cyan-500/30 rounded-xl p-4 mb-6 backdrop-blur-sm">
                      <div className="flex">
                        <svg className="h-5 w-5 text-cyan-400 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <p className="text-sm text-cyan-300">
                          We'll search by name, student ID, preferred name, or email to find existing student records.
                        </p>
                      </div>
                    </div>

                    <div className="flex space-x-4 mb-6">
                      <input
                        type="text"
                        placeholder="Search by name, student ID, preferred name, or email..."
                        value={searchCriteria}
                        onChange={(e) => setSearchCriteria(e.target.value)}
                        className="flex-1 px-3 py-3 bg-slate-800/50 border border-slate-700 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent text-white transition-all duration-300 backdrop-blur-sm"
                      />
                      <button 
                        onClick={handleSearch} 
                        className="bg-gradient-to-r from-cyan-600 to-blue-600 text-white px-6 py-3 rounded-xl hover:from-cyan-700 hover:to-blue-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-all duration-300 shadow-lg hover:shadow-cyan-500/25"
                      >
                        Search
                      </button>
                    </div>
                    
                    <div className="flex space-x-4">
                      <button 
                        onClick={() => setStep(1)} 
                        className="bg-slate-700/50 text-slate-300 px-4 py-3 rounded-xl hover:bg-slate-600/50 focus:outline-none focus:ring-2 focus:ring-slate-500 transition-all duration-300"
                      >
                        Back
                      </button>
                      <button 
                        onClick={handleAddNewStudent} 
                        className="bg-gradient-to-r from-green-600 to-emerald-600 text-white px-4 py-3 rounded-xl hover:from-green-700 hover:to-emerald-700 focus:outline-none focus:ring-2 focus:ring-green-500 transition-all duration-300 shadow-lg hover:shadow-green-500/25"
                      >
                        Skip Search & Add New
                      </button>
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <div>
                    <h3 className="text-xl font-semibold text-white mb-6">Select Student</h3>
                    
                    {searchResults.length > 0 ? (
                      <div className="mb-6">
                        <h4 className="font-medium text-slate-300 mb-4">We found {searchResults.length} matching student(s):</h4>
                        <div className="space-y-3">
                          {searchResults.map(student => (
                            <div key={student.id} className="flex justify-between items-center p-4 bg-slate-700/30 rounded-xl border border-slate-600 hover:border-cyan-500 transition-all duration-300 backdrop-blur-sm">
                              <div>
                                <span className="font-medium text-white">{student.name}</span> 
                                {student.preferredName && (
                                  <span className="text-cyan-400 ml-2">({student.preferredName})</span>
                                )}
                                <span className="text-slate-400 ml-2">
                                  (Grade {student.grade}) - ID: {student.studentId}
                                  {student.email && ` - ${student.email}`}
                                  {student.learningLevel && ` - ${student.learningLevel}`}
                                </span>
                              </div>
                              <button 
                                onClick={() => handleSelectStudent(student)}
                                className="bg-gradient-to-r from-green-600 to-emerald-600 text-white px-3 py-2 rounded text-sm hover:from-green-700 hover:to-emerald-700 transition-all duration-300 shadow-lg hover:shadow-green-500/25"
                              >
                                Select
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="bg-yellow-500/20 border border-yellow-500/30 rounded-xl p-4 mb-6 backdrop-blur-sm">
                        <p className="text-yellow-300">No existing students found. You can add this as a new student.</p>
                      </div>
                    )}
                    
                    <div className="flex space-x-4">
                      <button 
                        onClick={handleAddNewStudent} 
                        className="bg-gradient-to-r from-cyan-600 to-blue-600 text-white px-4 py-3 rounded-xl hover:from-cyan-700 hover:to-blue-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-all duration-300 shadow-lg hover:shadow-cyan-500/25"
                      >
                        Add as New Student
                      </button>
                      <button 
                        onClick={() => setStep(2)} 
                        className="bg-slate-700/50 text-slate-300 px-4 py-3 rounded-xl hover:bg-slate-600/50 focus:outline-none focus:ring-2 focus:ring-slate-500 transition-all duration-300"
                      >
                        Back to Search
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Bulk Import Flow */}
            {step === 4 && (
              <div>
                <h3 className="text-xl font-semibold text-white mb-6">Advanced Bulk Import</h3>
                
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  <div>
                    <div className="mb-6">
                      <label className="block text-sm font-medium text-slate-300 mb-2">Import Template</label>
                      <select
                        value={templateType}
                        onChange={(e) => setTemplateType(e.target.value)}
                        className="w-full px-3 py-3 bg-slate-800/50 border border-slate-700 rounded-xl text-white"
                      >
                        <option value="basic">Basic Template (Name, Grade, ID, Email, Parent Contact)</option>
                        <option value="advanced">Advanced Template (+ Parent Email, Learning Level, Birth Date, Gender)</option>
                        <option value="full">Full Profile Template (+ Special Needs, Medical Info, Address, Notes)</option>
                      </select>
                    </div>

                    <div className="bg-cyan-500/20 border border-cyan-500/30 rounded-xl p-4 mb-6 backdrop-blur-sm">
                      <h4 className="font-medium text-cyan-300 mb-2">CSV Format Required:</h4>
                      <pre className="text-sm text-cyan-200 bg-slate-900/50 p-3 rounded border border-slate-700 overflow-x-auto">
                        {templateType === 'basic' && `name,grade,studentId,email,parentContact\nJohn Doe,5,JD001,john@school.com,555-0123`}
                        {templateType === 'advanced' && `name,grade,studentId,email,parentContact,parentEmail,learningLevel,birthDate,gender\nJohn Doe,5,JD001,john@school.com,555-0123,parent@email.com,average,2012-05-15,male`}
                        {templateType === 'full' && `name,grade,studentId,email,parentContact,parentEmail,learningLevel,specialNeeds,medicalInfo,preferredName,birthDate,gender,address,emergencyContact,notes\nJohn Doe,5,JD001,john@school.com,555-0123,parent@email.com,average,None,None,Johnny,2012-05-15,male,123 Main St,555-0123,Excellent student`}
                      </pre>
                    </div>

                    <div className="mb-6">
                      <label className="block text-sm font-medium text-slate-300 mb-2">Upload CSV File</label>
                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileUpload}
                        accept=".csv"
                        className="hidden"
                      />
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full px-4 py-6 border-2 border-dashed border-slate-700 rounded-xl text-slate-400 hover:border-cyan-500 hover:text-cyan-400 transition-all duration-300 bg-slate-800/50 backdrop-blur-sm"
                      >
                        <svg className="mx-auto h-10 w-10 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
                        </svg>
                        Click to upload CSV file
                        <p className="text-xs mt-2">Supports .csv files with {templateType} template</p>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">Or paste CSV data:</label>
                    <textarea
                      value={bulkImportData}
                      onChange={(e) => setBulkImportData(e.target.value)}
                      rows={12}
                      className="w-full px-3 py-3 bg-slate-800/50 border border-slate-700 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent text-white font-mono text-sm transition-all duration-300 backdrop-blur-sm"
                      placeholder={`Paste CSV data here using the ${templateType} template format...`}
                    />
                    
                    {importProgress > 0 && (
                      <div className="mt-4">
                        <div className="flex justify-between text-sm text-slate-400 mb-2">
                          <span>Processing...</span>
                          <span>{importProgress}%</span>
                        </div>
                        <div className="w-full bg-slate-700 rounded-full h-2">
                          <div 
                            className="bg-gradient-to-r from-cyan-500 to-blue-500 h-2 rounded-full transition-all duration-300"
                            style={{width: `${importProgress}%`}}
                          ></div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {error && (
                  <div className="rounded-xl bg-red-500/20 border border-red-500/30 p-4 mb-6 backdrop-blur-sm">
                    <div className="text-sm text-red-300">{error}</div>
                  </div>
                )}

                <div className="flex space-x-4">
                  <button 
                    onClick={() => setStep(1)} 
                    className="bg-slate-700/50 text-slate-300 px-4 py-3 rounded-xl hover:bg-slate-600/50 focus:outline-none focus:ring-2 focus:ring-slate-500 transition-all duration-300"
                  >
                    Back to Single Student
                  </button>
                  <button 
                    onClick={handleBulkImport} 
                    className="bg-gradient-to-r from-green-600 to-emerald-600 text-white px-4 py-3 rounded-xl hover:from-green-700 hover:to-emerald-700 focus:outline-none focus:ring-2 focus:ring-green-500 transition-all duration-300 shadow-lg hover:shadow-green-500/25"
                  >
                    Process Import
                  </button>
                </div>
              </div>
            )}

            {/* Results Steps */}
            {step === 5 && importResults && (
              <div>
                <h3 className="text-xl font-semibold text-white mb-6">Import Results</h3>
                
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
                  <div className="bg-green-500/20 border border-green-500/30 rounded-xl p-4 backdrop-blur-sm">
                    <div className="text-2xl font-bold text-green-400">{importResults.successful.length}</div>
                    <div className="text-green-300">Successfully Added</div>
                  </div>
                  <div className="bg-blue-500/20 border border-blue-500/30 rounded-xl p-4 backdrop-blur-sm">
                    <div className="text-2xl font-bold text-blue-400">{importResults.updated.length}</div>
                    <div className="text-blue-300">Updated</div>
                  </div>
                  <div className="bg-yellow-500/20 border border-yellow-500/30 rounded-xl p-4 backdrop-blur-sm">
                    <div className="text-2xl font-bold text-yellow-400">{importResults.duplicates.length}</div>
                    <div className="text-yellow-300">Duplicate Entries</div>
                  </div>
                  <div className="bg-red-500/20 border border-red-500/30 rounded-xl p-4 backdrop-blur-sm">
                    <div className="text-2xl font-bold text-red-400">{importResults.failed.length}</div>
                    <div className="text-red-300">Failed Entries</div>
                  </div>
                </div>

                {importResults.failed.length > 0 && (
                  <div className="mb-6">
                    <h4 className="font-medium text-slate-300 mb-3">Failed Entries:</h4>
                    <div className="bg-red-500/20 border border-red-500/30 rounded-xl p-4 backdrop-blur-sm">
                      {importResults.failed.map((failed, index) => (
                        <div key={index} className="text-sm text-red-300 mb-2">
                          Line {failed.line}: {failed.data} - {failed.error}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex space-x-4">
                  <button 
                    onClick={resetForm} 
                    className="bg-gradient-to-r from-cyan-600 to-blue-600 text-white px-4 py-3 rounded-xl hover:from-cyan-700 hover:to-blue-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-all duration-300 shadow-lg hover:shadow-cyan-500/25"
                  >
                    Add More Students
                  </button>
                  <button 
                    onClick={() => navigate('/dashboard')} 
                    className="bg-slate-700/50 text-slate-300 px-4 py-3 rounded-xl hover:bg-slate-600/50 focus:outline-none focus:ring-2 focus:ring-slate-500 transition-all duration-300"
                  >
                    Back to Dashboard
                  </button>
                </div>
              </div>
            )}

            {success && (
              <div className="rounded-xl bg-green-500/20 border border-green-500/30 p-4 mt-6 backdrop-blur-sm">
                <div className="text-sm text-green-300">{success}</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AddStudent;