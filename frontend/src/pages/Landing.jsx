import React from 'react';
import { useNavigate } from 'react-router-dom';

function Landing() {
  const navigate = useNavigate();

  return (
    <>
      <div className="mesh-bg" />

      <nav style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '20px 60px',
        borderBottom: '1px solid var(--border)',
        position: 'sticky',
        top: 0,
        backgroundColor: 'rgba(10, 10, 15, 0.8)',
        backdropFilter: 'blur(12px)',
        zIndex: 100
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '32px',
            height: '32px',
            background: 'var(--gradient)',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '16px'
          }}>⚡</div>
          <span style={{ fontSize: '20px', fontWeight: '700' }}>AttendIQ</span>
        </div>
        <div style={{ display: 'flex', gap: '12px' }}>
          <button className="btn-secondary" onClick={() => navigate('/login')}>Login</button>
          <button className="btn-primary" onClick={() => navigate('/register')}>Get Started</button>
        </div>
      </nav>

      <main style={{ maxWidth: '1100px', margin: '0 auto', padding: '0 40px' }}>

        <section style={{ textAlign: 'center', padding: '120px 0 80px' }}>
          <div style={{
            display: 'inline-block',
            background: 'rgba(99, 102, 241, 0.1)',
            border: '1px solid rgba(99, 102, 241, 0.3)',
            borderRadius: '100px',
            padding: '6px 16px',
            fontSize: '13px',
            color: 'var(--primary)',
            fontWeight: '500',
            marginBottom: '32px',
            letterSpacing: '0.5px'
          }}>
            AI-Powered Face Recognition
          </div>

          <h1 style={{
            fontSize: '72px',
            fontWeight: '800',
            lineHeight: '1.05',
            letterSpacing: '-2px',
            marginBottom: '24px'
          }}>
            Attendance that<br />
            <span className="gradient-text">knows your face</span>
          </h1>

          <p style={{
            fontSize: '20px',
            color: 'var(--text-secondary)',
            maxWidth: '560px',
            margin: '0 auto 48px',
            lineHeight: '1.6'
          }}>
            Deploy a smart kiosk in seconds. Employees walk up, get recognized, and attendance is logged — no cards, no pins, no friction.
          </p>

          <div style={{ display: 'flex', gap: '16px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button className="btn-primary" onClick={() => navigate('/register')}
              style={{ padding: '16px 32px', fontSize: '16px' }}>
              Start for free →
            </button>
            <button className="btn-secondary" onClick={() => navigate('/login')}
              style={{ padding: '16px 32px', fontSize: '16px' }}>
              Login to dashboard
            </button>
          </div>
        </section>

        <section style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '24px',
          padding: '80px 0'
        }}>
          {[
            {
              icon: '🧠',
              title: 'FaceNet Recognition',
              desc: '512-dimensional face embeddings via FaceNet. Recognizes employees in real time with high accuracy.'
            },
            {
              icon: '📍',
              title: 'GPS Geofencing',
              desc: 'Attendance only marks when inside your registered office radius. No remote check-ins.'
            },
            {
              icon: '🏢',
              title: 'Multi-tenant SaaS',
              desc: 'Every organization gets isolated data, their own kiosk URL, and independent face models.'
            },
            {
              icon: '⚡',
              title: 'Real-time Scanning',
              desc: 'Continuous face scanning every 2 seconds. No button press needed — just look at the camera.'
            },
            {
              icon: '🔒',
              title: 'Privacy-Conscious Design',
              desc: 'Face photos never leave your device. Only numerical embeddings are stored on the server.'
            },
            {
              icon: '📊',
              title: 'Attendance Reports',
              desc: 'View logs, track presence, and export monthly attendance data from your dashboard.'
            }
          ].map((feature, i) => (
            <div key={i} className="glass-card" style={{ padding: '28px' }}>
              <div style={{ fontSize: '32px', marginBottom: '16px' }}>{feature.icon}</div>
              <h3 style={{ fontSize: '17px', fontWeight: '600', marginBottom: '10px' }}>{feature.title}</h3>
              <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: '1.6' }}>{feature.desc}</p>
            </div>
          ))}
        </section>

        <section style={{
          textAlign: 'center',
          padding: '80px 0 120px'
        }}>
          <div className="glass-card" style={{
            padding: '64px',
            background: 'rgba(99, 102, 241, 0.05)',
            border: '1px solid rgba(99, 102, 241, 0.2)'
          }}>
            <h2 style={{ fontSize: '40px', fontWeight: '700', marginBottom: '16px' }}>
              Ready to go paperless?
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '18px', marginBottom: '36px' }}>
              Register your organization in under 2 minutes.
            </p>
            <button className="btn-primary" onClick={() => navigate('/register')}
              style={{ padding: '16px 40px', fontSize: '16px' }}>
              Register your organization →
            </button>
          </div>
        </section>

      </main>

      <footer style={{
        borderTop: '1px solid var(--border)',
        padding: '24px 60px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        color: 'var(--text-secondary)',
        fontSize: '14px'
      }}>
        <span>© 2025 AttendIQ</span>
        <span>Built with FaceNet + FastAPI + React</span>
      </footer>
    </>
  );
}

export default Landing;