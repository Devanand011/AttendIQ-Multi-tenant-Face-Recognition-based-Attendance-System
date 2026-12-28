import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import API from '../api/axios';

function Kiosk() {
  const { slug } = useParams();

  const [gpsState, setGpsState] = useState('loading'); // loading | ready | denied | unavailable
  const [accuracy, setAccuracy] = useState(null);
  const [geo, setGeo] = useState(null); // { insideGeofence, distance, radius, orgName }
  const [cameraError, setCameraError] = useState('');
  const [phase, setPhase] = useState('scanning'); // scanning | detected | marking | success | already_marked | failed
  const [detected, setDetected] = useState(null); // { name, confidence }
  const [message, setMessage] = useState('');

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const gpsRef = useRef(null);
  const phaseRef = useRef('scanning');
  const busyRef = useRef(false);
  const missesRef = useRef(0);
  const markRef = useRef(null);

  const updatePhase = (p) => {
    phaseRef.current = p;
    setPhase(p);
  };

  useEffect(() => {
    let watchId = null;
    let scanTimer = null;
    let geoTimer = null;

    // Asks the backend: is the current GPS position inside the office radius?
    const checkGeofence = async () => {
      if (!gpsRef.current) return;
      try {
        const res = await API.get('/api/attendance/geofence-status', {
          params: {
            org_slug: slug,
            gps_lat: gpsRef.current.coords.latitude,
            gps_lng: gpsRef.current.coords.longitude
          }
        });
        setGeo({
          insideGeofence: res.data.inside_geofence,
          distance: res.data.distance,
          radius: res.data.radius,
          orgName: res.data.org_name
        });
      } catch (err) {
        console.log('Geofence check failed:', err.message);
      }
    };

    // Real GPS only. No fallback coordinates.
    const startGPS = () => {
      if (!navigator.geolocation) {
        setGpsState('unavailable');
        return;
      }
      let firstFix = true;
      watchId = navigator.geolocation.watchPosition(
        (position) => {
          gpsRef.current = position;
          setAccuracy(Math.round(position.coords.accuracy));
          setGpsState('ready');
          if (firstFix) {
            firstFix = false;
            checkGeofence();
          }
        },
        (err) => {
          if (gpsRef.current) return; // keep using the last real fix
          setGpsState(err.code === 1 ? 'denied' : 'unavailable');
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      );
      geoTimer = setInterval(checkGeofence, 5000);
    };

    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        streamRef.current = stream;
        videoRef.current.srcObject = stream;
        scanTimer = setInterval(scanFrame, 2000);
      } catch (err) {
        setCameraError('Could not access the camera. Allow camera permission and reload.');
      }
    };

    // Grabs the current video frame as a JPEG
    const captureBlob = async () => {
      const video = videoRef.current;
      if (!video || video.videoWidth === 0) return null;
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 480;
      canvas.getContext('2d').drawImage(video, 0, 0, 640, 480);
      return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg'));
    };

    // Runs every 2 seconds: sends a frame, shows the recognized name
    const scanFrame = async () => {
      if (busyRef.current || !gpsRef.current) return;
      const p = phaseRef.current;
      if (p === 'marking' || p === 'success' || p === 'already_marked' || p === 'failed') return;

      busyRef.current = true;
      try {
        const blob = await captureBlob();
        if (!blob) return;

        const formData = new FormData();
        formData.append('org_slug', slug);
        formData.append('gps_lat', gpsRef.current.coords.latitude);
        formData.append('gps_lng', gpsRef.current.coords.longitude);
        formData.append('frame', blob, 'frame.jpg');

        const res = await API.post('/api/attendance/preview', formData);
        missesRef.current = 0;
        setDetected({ name: res.data.name, confidence: res.data.confidence });
        updatePhase('detected');
      } catch (err) {
        missesRef.current += 1;
        if (missesRef.current >= 2 && phaseRef.current === 'detected') {
          setDetected(null);
          updatePhase('scanning');
        }
      } finally {
        busyRef.current = false;
      }
    };

    // Called when the user presses "Mark attendance"
    markRef.current = async () => {
      if (!gpsRef.current) return;
      busyRef.current = true;
      updatePhase('marking');
      try {
        const blob = await captureBlob();
        const formData = new FormData();
        formData.append('org_slug', slug);
        formData.append('gps_lat', gpsRef.current.coords.latitude);
        formData.append('gps_lng', gpsRef.current.coords.longitude);
        formData.append('frame', blob, 'frame.jpg');

        const res = await API.post('/api/attendance/public/mark', formData);
        setMessage(res.data.message);
        updatePhase('success');
      } catch (err) {
        const status = err.response?.status;
        setMessage(err.response?.data?.detail || 'Something went wrong. Try again.');
        updatePhase(status === 409 ? 'already_marked' : 'failed');
      } finally {
        busyRef.current = false;
        setTimeout(() => {
          setMessage('');
          setDetected(null);
          missesRef.current = 0;
          updatePhase('scanning');
        }, 5000);
      }
    };

    startGPS();
    startCamera();

    return () => {
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
      clearInterval(scanTimer);
      clearInterval(geoTimer);
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line
  }, [slug]);

  const orgTitle = geo?.orgName || slug.replace(/-/g, ' ');

  const renderLocationBanner = () => {
    const base = {
      borderRadius: '12px',
      padding: '14px 18px',
      fontSize: '14px',
      textAlign: 'left',
      marginBottom: '20px'
    };

    if (gpsState === 'loading') {
      return (
        <div style={{ ...base, background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.3)', color: 'var(--primary)' }}>
          📡 Getting your location…
        </div>
      );
    }
    if (gpsState === 'denied') {
      return (
        <div style={{ ...base, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: 'var(--error)' }}>
          🚫 Location access is blocked. Allow location in your browser settings and reload. Attendance cannot be marked without it.
        </div>
      );
    }
    if (gpsState === 'unavailable') {
      return (
        <div style={{ ...base, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: 'var(--error)' }}>
          ⚠️ Could not read your location. Turn on GPS / location services and reload. (Mobile browsers also require HTTPS for location.)
        </div>
      );
    }
    if (!geo) {
      return (
        <div style={{ ...base, background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.3)', color: 'var(--primary)' }}>
          📍 Location found. Checking against office radius…
        </div>
      );
    }

    const inside = geo.insideGeofence;
    return (
      <div style={{
        ...base,
        background: inside ? 'rgba(16,185,129,0.1)' : 'rgba(245,158,11,0.1)',
        border: `1px solid ${inside ? 'rgba(16,185,129,0.3)' : 'rgba(245,158,11,0.3)'}`,
        color: inside ? 'var(--success)' : 'var(--warning)'
      }}>
        <div style={{ fontWeight: 600, fontSize: '15px' }}>
          {inside ? '✅ Within office radius' : '⚠️ Outside office radius'}
        </div>
        <div style={{ fontSize: '13px', marginTop: '4px', opacity: 0.9, fontFamily: 'JetBrains Mono, monospace' }}>
          {geo.distance} m from office · limit {Math.round(geo.radius)} m
          {accuracy !== null && ` · GPS accuracy ±${accuracy} m`}
        </div>
      </div>
    );
  };

  const canMark = geo?.insideGeofence === true;

  return (
    <>
      <div className="mesh-bg" />

      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '32px 20px' }}>
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <div style={{
            width: '44px', height: '44px', background: 'var(--gradient)', borderRadius: '12px',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '22px', margin: '0 auto 12px'
          }}>⚡</div>
          <h1 style={{ fontSize: '24px', fontWeight: 700, textTransform: 'capitalize' }}>{orgTitle}</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>Look at the camera to mark your attendance</p>
        </div>

        <div style={{ width: '100%', maxWidth: '520px' }}>
          {renderLocationBanner()}

          {cameraError ? (
            <div className="glass-card" style={{ padding: '24px', color: 'var(--error)' }}>❌ {cameraError}</div>
          ) : (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{
                width: '100%',
                borderRadius: '16px',
                border: '2px solid var(--primary)',
                display: 'block',
                marginBottom: '20px'
              }}
            />
          )}

          <div className="glass-card" style={{ padding: '24px', textAlign: 'center', minHeight: '150px' }}>
            {phase === 'scanning' && (
              <p style={{ color: 'var(--text-secondary)', fontSize: '16px' }}>🔍 Scanning for your face…</p>
            )}

            {phase === 'detected' && detected && (
              <>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '4px' }}>Recognized as</p>
                <h2 style={{ fontSize: '30px', fontWeight: 700, color: 'var(--success)', marginBottom: '4px' }}>
                  {detected.name}
                </h2>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', fontFamily: 'JetBrains Mono, monospace', marginBottom: '16px' }}>
                  Confidence {detected.confidence}%
                </p>
                {canMark ? (
                  <button className="btn-primary" onClick={() => markRef.current()} style={{ padding: '14px 36px', fontSize: '16px' }}>
                    Mark attendance
                  </button>
                ) : (
                  <p style={{ color: 'var(--warning)', fontSize: '14px' }}>
                    You must be inside the office radius to mark attendance.
                  </p>
                )}
              </>
            )}

            {phase === 'marking' && <p style={{ color: 'var(--text-secondary)' }}>Marking attendance…</p>}

            {phase === 'success' && (
              <h2 style={{ color: 'var(--success)', fontSize: '28px' }}>✅ {message}</h2>
            )}

            {phase === 'already_marked' && (
              <h2 style={{ color: 'var(--warning)', fontSize: '20px' }}>⚠️ {message}</h2>
            )}

            {phase === 'failed' && (
              <h2 style={{ color: 'var(--error)', fontSize: '18px' }}>❌ {message}</h2>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

export default Kiosk;