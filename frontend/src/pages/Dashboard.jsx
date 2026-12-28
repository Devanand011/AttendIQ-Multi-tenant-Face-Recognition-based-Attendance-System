import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../api/axios';

const thStyle = {
  textAlign: 'left',
  padding: '14px 20px',
  fontSize: '12px',
  fontWeight: 600,
  letterSpacing: '0.6px',
  textTransform: 'uppercase',
  color: 'var(--text-secondary)',
  borderBottom: '1px solid var(--border)',
  background: 'rgba(255,255,255,0.02)'
};

const tdStyle = {
  padding: '14px 20px',
  fontSize: '14px',
  borderBottom: '1px solid var(--border)'
};

const monoStyle = { fontFamily: 'JetBrains Mono, monospace', fontSize: '13px' };

function Badge({ children }) {
  return (
    <span style={{
      background: 'rgba(16, 185, 129, 0.1)',
      border: '1px solid rgba(16, 185, 129, 0.3)',
      borderRadius: '100px',
      padding: '3px 12px',
      fontSize: '12px',
      color: 'var(--success)',
      fontWeight: 500,
      textTransform: 'capitalize'
    }}>
      {children}
    </span>
  );
}

function Dashboard() {
  const [employees, setEmployees] = useState([]);
  const [logs, setLogs] = useState([]);
  const [activeTab, setActiveTab] = useState('employees');
  const [showAddEmployee, setShowAddEmployee] = useState(false);
  const [empName, setEmpName] = useState('');
  const [empCode, setEmpCode] = useState('');
  const [capturing, setCapturing] = useState(false);
  const [frameCount, setFrameCount] = useState(0);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('info');
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const navigate = useNavigate();
  const slug = localStorage.getItem('slug');

  useEffect(() => {
    fetchEmployees();
    fetchLogs();
    // eslint-disable-next-line
  }, []);

  const showMessage = (msg, type = 'info') => {
    setMessage(msg);
    setMessageType(type);
  };

  const fetchEmployees = async () => {
    try {
      const response = await API.get('/api/employees/');
      setEmployees(response.data);
    } catch (err) {
      navigate('/login');
    }
  };

  const fetchLogs = async () => {
    try {
      const response = await API.get('/api/attendance/logs');
      setLogs(response.data);
    } catch (err) {
      console.error(err);
    }
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      streamRef.current = stream;
      videoRef.current.srcObject = stream;
    } catch (err) {
      showMessage('Could not access camera', 'error');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
    }
  };

  const handleAddEmployee = async () => {
    if (!empName || !empCode) {
      showMessage('Please fill in all fields', 'error');
      return;
    }
    try {
      const formData = new URLSearchParams();
      formData.append('name', empName);
      formData.append('employee_code', empCode);

      const response = await API.post('/api/employees/', formData, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
      });

      showMessage('Employee created. Starting face capture...', 'info');
      await startCamera();
      setCapturing(true);
      await captureFrames(response.data.id);
    } catch (err) {
      showMessage(err.response?.data?.detail || 'Failed to create employee', 'error');
    }
  };

  const captureFrames = async (employeeId) => {
    const TOTAL_FRAMES = 30;
    let captured = 0;

    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 480;
    const ctx = canvas.getContext('2d');

    return new Promise((resolve) => {
      const captureInterval = setInterval(async () => {
        if (captured >= TOTAL_FRAMES) {
          clearInterval(captureInterval);
          stopCamera();
          setCapturing(false);
          setShowAddEmployee(false);
          setEmpName('');
          setEmpCode('');
          setFrameCount(0);
          showMessage('Employee registered successfully!', 'success');
          fetchEmployees();
          resolve();
          return;
        }

        ctx.drawImage(videoRef.current, 0, 0, 640, 480);
        canvas.toBlob(async (blob) => {
          const formData = new FormData();
          formData.append('employee_id', employeeId);
          formData.append('frame', blob, 'frame.jpg');
          try {
            await API.post('/api/employees/frame', formData);
            captured++;
            setFrameCount(captured);
          } catch (err) {
            console.error('Frame upload failed:', err);
          }
        }, 'image/jpeg');
      }, 500);
    });
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  const formatDate = (timestamp) =>
    new Date(timestamp).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

  const formatTime = (timestamp) =>
    new Date(timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

  const exportCSV = () => {
    if (logs.length === 0) {
      showMessage('No attendance logs to export yet', 'error');
      return;
    }
    const escape = (v) => `"${String(v).replace(/"/g, '""')}"`;
    const header = ['Employee Name', 'Employee Code', 'Date', 'Time', 'Status'];
    const rows = logs.map((l) => [
      l.employee_name,
      l.employee_code,
      formatDate(l.timestamp),
      formatTime(l.timestamp),
      l.status
    ]);
    const csv = [header, ...rows].map((r) => r.map(escape).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const kioskUrl = `${window.location.origin}/kiosk/${slug}`;

  const messageColors = {
    error: ['rgba(239, 68, 68, 0.1)', 'rgba(239, 68, 68, 0.3)', 'var(--error)'],
    success: ['rgba(16, 185, 129, 0.1)', 'rgba(16, 185, 129, 0.3)', 'var(--success)'],
    info: ['rgba(99, 102, 241, 0.1)', 'rgba(99, 102, 241, 0.3)', 'var(--primary)']
  };
  const [msgBg, msgBorder, msgColor] = messageColors[messageType];

  return (
    <>
      <div className="mesh-bg" />

      <nav style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '16px 40px',
        borderBottom: '1px solid var(--border)',
        backgroundColor: 'rgba(10, 10, 15, 0.8)',
        backdropFilter: 'blur(12px)',
        position: 'sticky',
        top: 0,
        zIndex: 100
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '32px', height: '32px', background: 'var(--gradient)', borderRadius: '8px',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px'
          }}>⚡</div>
          <span style={{ fontSize: '18px', fontWeight: 700 }}>AttendIQ</span>
        </div>
        <button className="btn-secondary" onClick={handleLogout} style={{ padding: '8px 16px', fontSize: '14px' }}>
          Sign out
        </button>
      </nav>

      <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '40px' }}>
        <div style={{ marginBottom: '32px' }}>
          <h1 style={{ fontSize: '32px', fontWeight: 700, marginBottom: '8px' }}>Dashboard</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
            Manage your employees and view attendance logs
          </p>
        </div>

        <div className="glass-card" style={{
          padding: '20px 24px',
          marginBottom: '24px',
          background: 'rgba(99, 102, 241, 0.05)',
          border: '1px solid rgba(99, 102, 241, 0.2)'
        }}>
          <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '8px', fontWeight: 600, letterSpacing: '0.6px' }}>
            YOUR KIOSK LINK
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <span style={{ ...monoStyle, fontSize: '14px', color: 'var(--primary)', flex: 1, wordBreak: 'break-all' }}>
              {kioskUrl}
            </span>
            <button
              className="btn-primary"
              onClick={() => {
                navigator.clipboard.writeText(kioskUrl);
                showMessage('Kiosk link copied!', 'success');
              }}
              style={{ padding: '8px 16px', fontSize: '13px', whiteSpace: 'nowrap' }}
            >
              Copy link
            </button>
          </div>
        </div>

        {message && (
          <div style={{
            background: msgBg,
            border: `1px solid ${msgBorder}`,
            borderRadius: '8px',
            padding: '12px 16px',
            marginBottom: '24px',
            fontSize: '14px',
            color: msgColor
          }}>
            {message}
          </div>
        )}

        <div style={{ display: 'flex', gap: '4px', marginBottom: '24px' }}>
          {['employees', 'logs'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                padding: '10px 20px',
                borderRadius: '8px',
                border: 'none',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: 500,
                fontFamily: 'Inter, sans-serif',
                background: activeTab === tab ? 'var(--gradient)' : 'transparent',
                color: activeTab === tab ? 'white' : 'var(--text-secondary)',
                transition: 'all 0.2s'
              }}
            >
              {tab === 'employees' ? `Employees (${employees.length})` : `Attendance Logs (${logs.length})`}
            </button>
          ))}
        </div>

        {activeTab === 'employees' && (
          <div>
            {!showAddEmployee && (
              <button className="btn-primary" onClick={() => setShowAddEmployee(true)} style={{ marginBottom: '24px' }}>
                + Add Employee
              </button>
            )}

            {showAddEmployee && (
              <div className="glass-card" style={{ padding: '32px', marginBottom: '24px' }}>
                <h3 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '24px' }}>Register New Employee</h3>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '24px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '14px', fontWeight: 500, marginBottom: '8px', color: 'var(--text-secondary)' }}>
                      Full name
                    </label>
                    <input className="input-field" placeholder="John Doe" value={empName} onChange={(e) => setEmpName(e.target.value)} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '14px', fontWeight: 500, marginBottom: '8px', color: 'var(--text-secondary)' }}>
                      Employee code
                    </label>
                    <input className="input-field" placeholder="EMP001" value={empCode} onChange={(e) => setEmpCode(e.target.value)} />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '12px', marginBottom: '24px' }}>
                  <button className="btn-primary" onClick={handleAddEmployee} disabled={capturing}>
                    Start Face Capture
                  </button>
                  <button
                    className="btn-secondary"
                    onClick={() => {
                      setShowAddEmployee(false);
                      stopCamera();
                    }}
                  >
                    Cancel
                  </button>
                </div>

                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  style={{
                    width: '100%',
                    maxWidth: '480px',
                    borderRadius: '12px',
                    border: '2px solid var(--primary)',
                    display: capturing ? 'block' : 'none',
                    marginBottom: '16px'
                  }}
                />

                {capturing && (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', marginBottom: '8px' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>
                        Capturing face samples — look at the camera and turn your head slightly
                      </span>
                      <span style={{ ...monoStyle, color: 'var(--primary)', fontWeight: 600 }}>{frameCount}/30</span>
                    </div>
                    <div style={{ width: '100%', height: '6px', background: 'var(--border)', borderRadius: '100px', overflow: 'hidden' }}>
                      <div style={{
                        width: `${(frameCount / 30) * 100}%`,
                        height: '100%',
                        background: 'var(--gradient)',
                        borderRadius: '100px',
                        transition: 'width 0.3s'
                      }} />
                    </div>
                  </div>
                )}
              </div>
            )}

            {employees.length === 0 ? (
              <div className="glass-card" style={{ padding: '60px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                <div style={{ fontSize: '48px', marginBottom: '16px' }}>👤</div>
                <p style={{ fontSize: '16px', marginBottom: '8px' }}>No employees registered yet</p>
                <p style={{ fontSize: '14px' }}>Add your first employee to get started</p>
              </div>
            ) : (
              <div className="glass-card" style={{ overflow: 'hidden' }}>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr>
                        <th style={{ ...thStyle, width: '60px' }}>#</th>
                        <th style={thStyle}>Employee</th>
                        <th style={thStyle}>Code</th>
                        <th style={thStyle}>Face status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {employees.map((emp, i) => (
                        <tr key={emp.id}>
                          <td style={{ ...tdStyle, ...monoStyle, color: 'var(--text-secondary)' }}>{i + 1}</td>
                          <td style={tdStyle}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                              <div style={{
                                width: '34px', height: '34px', background: 'var(--gradient)', borderRadius: '8px',
                                display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: '14px'
                              }}>
                                {emp.name.charAt(0).toUpperCase()}
                              </div>
                              <span style={{ fontWeight: 500 }}>{emp.name}</span>
                            </div>
                          </td>
                          <td style={{ ...tdStyle, ...monoStyle }}>{emp.employee_code}</td>
                          <td style={tdStyle}><Badge>Registered</Badge></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'logs' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '16px' }}>
              <button className="btn-secondary" onClick={exportCSV} style={{ padding: '8px 16px', fontSize: '14px' }}>
                ⬇ Export CSV
              </button>
            </div>

            {logs.length === 0 ? (
              <div className="glass-card" style={{ padding: '60px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                <div style={{ fontSize: '48px', marginBottom: '16px' }}>📋</div>
                <p style={{ fontSize: '16px', marginBottom: '8px' }}>No attendance logs yet</p>
                <p style={{ fontSize: '14px' }}>Logs will appear here once employees mark attendance</p>
              </div>
            ) : (
              <div className="glass-card" style={{ overflow: 'hidden' }}>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr>
                        <th style={{ ...thStyle, width: '60px' }}>#</th>
                        <th style={thStyle}>Employee</th>
                        <th style={thStyle}>Code</th>
                        <th style={thStyle}>Date</th>
                        <th style={thStyle}>Time</th>
                        <th style={thStyle}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {logs.map((log, i) => (
                        <tr key={log.id}>
                          <td style={{ ...tdStyle, ...monoStyle, color: 'var(--text-secondary)' }}>{i + 1}</td>
                          <td style={{ ...tdStyle, fontWeight: 500 }}>{log.employee_name}</td>
                          <td style={{ ...tdStyle, ...monoStyle }}>{log.employee_code}</td>
                          <td style={tdStyle}>{formatDate(log.timestamp)}</td>
                          <td style={{ ...tdStyle, ...monoStyle }}>{formatTime(log.timestamp)}</td>
                          <td style={tdStyle}><Badge>{log.status}</Badge></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}

export default Dashboard;