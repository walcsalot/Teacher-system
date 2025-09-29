// components/CommunicationCenter.jsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../service/supabase';

const CommunicationCenter = ({ teacher }) => {
  const [messages, setMessages] = useState([]);
  const [students, setStudents] = useState([]);
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [newMessage, setNewMessage] = useState({
    subject: '',
    content: '',
    type: 'announcement'
  });
  const [activeTab, setActiveTab] = useState('compose');
  const [loading, setLoading] = useState(true);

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

      // Load messages
      const { data: messageData, error: messageError } = await supabase
        .from('messages')
        .select('*')
        .eq('teacher_id', teacher.id)
        .order('created_at', { ascending: false });

      if (messageError) throw messageError;
      setMessages(messageData || []);

    } catch (error) {
      console.error('Error loading data:', error);
      // Fallback to localStorage
      const savedStudents = localStorage.getItem(`students_${teacher.id}`);
      const savedMessages = localStorage.getItem(`messages_${teacher.id}`);
      
      if (savedStudents) setStudents(JSON.parse(savedStudents));
      if (savedMessages) setMessages(JSON.parse(savedMessages));
    } finally {
      setLoading(false);
    }
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    if (selectedStudents.length === 0 && newMessage.type !== 'announcement') {
      alert('Please select at least one student');
      return;
    }

    try {
      const messageData = {
        ...newMessage,
        teacher_id: teacher.id,
        teacher_name: teacher.name,
        recipients: newMessage.type === 'announcement' ? 'all' : selectedStudents,
        created_at: new Date().toISOString(),
        status: 'sent'
      };

      const { data, error } = await supabase
        .from('messages')
        .insert([messageData])
        .select();

      if (error) throw error;

      setMessages(prev => [data[0], ...prev]);
      setNewMessage({ subject: '', content: '', type: 'announcement' });
      setSelectedStudents([]);

      // Save to localStorage
      const savedMessages = localStorage.getItem(`messages_${teacher.id}`);
      const messagesArray = savedMessages ? JSON.parse(savedMessages) : [];
      messagesArray.unshift(data[0]);
      localStorage.setItem(`messages_${teacher.id}`, JSON.stringify(messagesArray));

      alert('Message sent successfully!');

    } catch (error) {
      console.error('Error sending message:', error);
      alert('Error sending message. Please try again.');
    }
  };

  const deleteMessage = async (messageId) => {
    try {
      const { error } = await supabase
        .from('messages')
        .delete()
        .eq('id', messageId);

      if (error) throw error;

      setMessages(prev => prev.filter(msg => msg.id !== messageId));

      // Update localStorage
      const savedMessages = localStorage.getItem(`messages_${teacher.id}`);
      if (savedMessages) {
        const messagesArray = JSON.parse(savedMessages).filter(msg => msg.id !== messageId);
        localStorage.setItem(`messages_${teacher.id}`, JSON.stringify(messagesArray));
      }
    } catch (error) {
      console.error('Error deleting message:', error);
    }
  };

  const toggleStudentSelection = (studentId) => {
    setSelectedStudents(prev => 
      prev.includes(studentId) 
        ? prev.filter(id => id !== studentId)
        : [...prev, studentId]
    );
  };

  const selectAllStudents = () => {
    if (selectedStudents.length === students.length) {
      setSelectedStudents([]);
    } else {
      setSelectedStudents(students.map(s => s.id));
    }
  };

  const getRecipientCount = (message) => {
    if (message.recipients === 'all') return 'All Students';
    if (Array.isArray(message.recipients)) return `${message.recipients.length} students`;
    return 'Specific students';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-cyan-900 flex items-center justify-center">
        <div className="text-center bg-slate-800/50 backdrop-blur-lg rounded-2xl p-8 border border-slate-700/50 shadow-2xl">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyan-400 mx-auto mb-4"></div>
          <h2 className="text-xl font-bold text-white mb-2">Loading Messages</h2>
          <p className="text-slate-400">Setting up communication center...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-cyan-900">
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
              <div className="w-12 h-12 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-2xl flex items-center justify-center shadow-lg">
                <span className="text-white font-bold text-lg">💬</span>
              </div>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-to-r from-white to-cyan-200 bg-clip-text text-transparent">
                  Communication Center
                </h1>
                <p className="text-slate-300">Connect with students and parents • {teacher.name}</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              <span className="text-slate-400">
                {messages.length} messages sent
              </span>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Sidebar - Compose & Students */}
          <div className="lg:col-span-1 space-y-6">
            {/* Tab Navigation */}
            <div className="bg-slate-800/40 backdrop-blur-sm rounded-2xl border border-slate-700/50">
              <div className="flex border-b border-slate-700/50">
                <button
                  onClick={() => setActiveTab('compose')}
                  className={`flex-1 py-4 text-sm font-medium transition-all duration-300 ${
                    activeTab === 'compose' 
                      ? 'text-cyan-400 border-b-2 border-cyan-400' 
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Compose
                </button>
                <button
                  onClick={() => setActiveTab('students')}
                  className={`flex-1 py-4 text-sm font-medium transition-all duration-300 ${
                    activeTab === 'students' 
                      ? 'text-cyan-400 border-b-2 border-cyan-400' 
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Students ({students.length})
                </button>
              </div>

              {/* Compose Tab */}
              {activeTab === 'compose' && (
                <div className="p-6">
                  <form onSubmit={sendMessage} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-2">Message Type</label>
                      <select
                        value={newMessage.type}
                        onChange={(e) => setNewMessage({...newMessage, type: e.target.value})}
                        className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500 transition-all duration-200"
                      >
                        <option value="announcement">Class Announcement</option>
                        <option value="individual">Individual Message</option>
                        <option value="reminder">Reminder</option>
                        <option value="progress">Progress Update</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-2">Subject</label>
                      <input
                        type="text"
                        required
                        value={newMessage.subject}
                        onChange={(e) => setNewMessage({...newMessage, subject: e.target.value})}
                        className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-xl text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500 transition-all duration-200"
                        placeholder="Enter message subject"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-2">Message</label>
                      <textarea
                        required
                        value={newMessage.content}
                        onChange={(e) => setNewMessage({...newMessage, content: e.target.value})}
                        rows="6"
                        className="w-full px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-xl text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500 transition-all duration-200"
                        placeholder="Type your message here..."
                      />
                    </div>

                    {newMessage.type !== 'announcement' && (
                      <div>
                        <div className="flex justify-between items-center mb-2">
                          <label className="block text-sm font-medium text-slate-300">Select Students</label>
                          <button
                            type="button"
                            onClick={selectAllStudents}
                            className="text-xs text-cyan-400 hover:text-cyan-300"
                          >
                            {selectedStudents.length === students.length ? 'Deselect All' : 'Select All'}
                          </button>
                        </div>
                        <div className="max-h-48 overflow-y-auto space-y-2">
                          {students.map(student => (
                            <label key={student.id} className="flex items-center space-x-3 p-2 hover:bg-slate-700/30 rounded-lg cursor-pointer">
                              <input
                                type="checkbox"
                                checked={selectedStudents.includes(student.id)}
                                onChange={() => toggleStudentSelection(student.id)}
                                className="rounded border-slate-600 bg-slate-700 text-cyan-500 focus:ring-cyan-500"
                              />
                              <span className="text-sm text-slate-300">{student.name}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}

                    <button
                      type="submit"
                      className="w-full py-3 bg-gradient-to-r from-cyan-600 to-blue-600 text-white rounded-xl hover:from-cyan-500 hover:to-blue-500 transition-all duration-300 font-semibold shadow-lg"
                    >
                      Send Message
                    </button>
                  </form>
                </div>
              )}

              {/* Students Tab */}
              {activeTab === 'students' && (
                <div className="p-4">
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {students.map(student => (
                      <div key={student.id} className="flex items-center justify-between p-3 bg-slate-700/30 rounded-xl border border-slate-600/50">
                        <div className="flex items-center space-x-3">
                          <div className="w-8 h-8 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-full flex items-center justify-center text-white text-sm font-semibold">
                            {student.name.charAt(0)}
                          </div>
                          <div>
                            <p className="text-sm font-medium text-white">{student.name}</p>
                            <p className="text-xs text-slate-400">Grade {student.grade}</p>
                          </div>
                        </div>
                        <span className={`text-xs px-2 py-1 rounded-full ${
                          student.lastActive && new Date(student.lastActive) > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
                            ? 'bg-green-500/20 text-green-400'
                            : 'bg-slate-500/20 text-slate-400'
                        }`}>
                          {student.lastActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Quick Stats */}
            <div className="bg-slate-800/40 backdrop-blur-sm rounded-2xl border border-slate-700/50 p-6">
              <h3 className="text-lg font-medium text-white mb-4">Communication Stats</h3>
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Total Messages</span>
                  <span className="text-white font-semibold">{messages.length}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Announcements</span>
                  <span className="text-cyan-400 font-semibold">
                    {messages.filter(m => m.type === 'announcement').length}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Individual Messages</span>
                  <span className="text-blue-400 font-semibold">
                    {messages.filter(m => m.type === 'individual').length}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Side - Message History */}
          <div className="lg:col-span-2">
            <div className="bg-slate-800/40 backdrop-blur-sm rounded-2xl border border-slate-700/50">
              <div className="p-6 border-b border-slate-700/50">
                <h2 className="text-xl font-semibold text-white">Message History</h2>
              </div>
              
              <div className="max-h-[600px] overflow-y-auto">
                {messages.length === 0 ? (
                  <div className="text-center py-12">
                    <div className="text-slate-400 text-6xl mb-4">💬</div>
                    <h3 className="text-lg font-semibold text-slate-300 mb-2">No Messages Yet</h3>
                    <p className="text-slate-400">Send your first message to get started</p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-700/50">
                    {messages.map(message => (
                      <div key={message.id} className="p-6 hover:bg-slate-700/20 transition-colors">
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <h3 className="text-lg font-medium text-white mb-1">{message.subject}</h3>
                            <div className="flex items-center space-x-3 text-sm">
                              <span className={`px-2 py-1 rounded-full ${
                                message.type === 'announcement' ? 'bg-purple-500/20 text-purple-400' :
                                message.type === 'reminder' ? 'bg-yellow-500/20 text-yellow-400' :
                                message.type === 'progress' ? 'bg-green-500/20 text-green-400' :
                                'bg-blue-500/20 text-blue-400'
                              }`}>
                                {message.type}
                              </span>
                              <span className="text-slate-400">to {getRecipientCount(message)}</span>
                              <span className="text-slate-500">
                                {new Date(message.created_at).toLocaleString()}
                              </span>
                            </div>
                          </div>
                          <button
                            onClick={() => deleteMessage(message.id)}
                            className="p-1 text-slate-400 hover:text-red-400 transition-colors"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                        <p className="text-slate-300 leading-relaxed">{message.content}</p>
                      </div>
                    ))}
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

export default CommunicationCenter;