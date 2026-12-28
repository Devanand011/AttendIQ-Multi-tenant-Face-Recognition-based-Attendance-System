import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import API from '../api/axios';

function LocationPicker({ onLocationSelect }) {
  useMapEvents({
    click(e) {
      onLocationSelect(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function Register() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [geoLat, setGeoLat] = useState(null);
  const [geoLng, setGeoLng] = useState(null);
  const [radius, setRadius] = useState(100);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleMapClick = (lat, lng) => {
    setGeoLat(lat);
    setGeoLng(lng);
  };

  const handleCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation not supported by your browser');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGeoLat(position.coords.latitude);
        setGeoLng(position.coords.longitude);
      },
      () => {
        setError('Could not get your location. Click on the map instead.');
      }
    );
  };

  const handleRegister = async () => {
    if (!name || !email || !password) {
      setError('Please fill in all fields');
      return;
    }
    if (!geoLat || !geoLng) {
      setError('Please select your office location on the map');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await API.post('/api/auth/register', {
        name,
        email,
        password,
        geo_lat: geoLat,
        geo_lng: geoLng,
        geo_radius_meters: radius,
      });
      navigate('/login');
    } catch (err) {
      setError(err.response?.data?.detail || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="mesh-bg" />

      <div style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '40px 20px'
      }}>

        <div style={{ marginBottom: '32px', textAlign: 'center' }}>
          <div style={{
            width: '48px',
            height: '48px',
            background: 'var(--gradient)',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '24px',
            margin: '0 auto 16px'
          }}>⚡</div>
          <h1 style={{ fontSize: '28px', fontWeight: '700', marginBottom: '8px' }}>Register your organization</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
            Set up AttendIQ for your team in minutes
          </p>
        </div>

        <div className="glass-card" style={{
          width: '100%',
          maxWidth: '560px',
          padding: '40px'
        }}>
          {error && (
            <div style={{
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              borderRadius: '8px',
              padding: '12px 16px',
              marginBottom: '24px',
              fontSize: '14px',
              color: '#EF4444'
            }}>
              {error}
            </div>
          )}

          <div style={{ display: 'grid', gap: '20px', marginBottom: '28px' }}>
            <div>
              <label style={{
                display: 'block',
                fontSize: '14px',
                fontWeight: '500',
                marginBottom: '8px',
                color: 'var(--text-secondary)'
              }}>Organization name</label>
              <input
                className="input-field"
                placeholder="Acme Corp"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div>
              <label style={{
                display: 'block',
                fontSize: '14px',
                fontWeight: '500',
                marginBottom: '8px',
                color: 'var(--text-secondary)'
              }}>Email address</label>
              <input
                className="input-field"
                type="email"
                placeholder="admin@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <label style={{
                display: 'block',
                fontSize: '14px',
                fontWeight: '500',
                marginBottom: '8px',
                color: 'var(--text-secondary)'
              }}>Password</label>
              <input
                className="input-field"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          <div style={{ marginBottom: '28px' }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '12px'
            }}>
              <label style={{
                fontSize: '14px',
                fontWeight: '500',
                color: 'var(--text-secondary)'
              }}>Office location</label>
              <button
                onClick={handleCurrentLocation}
                style={{
                  background: 'rgba(99, 102, 241, 0.1)',
                  border: '1px solid rgba(99, 102, 241, 0.3)',
                  borderRadius: '6px',
                  padding: '6px 12px',
                  fontSize: '13px',
                  color: 'var(--primary)',
                  cursor: 'pointer',
                  fontWeight: '500'
                }}
              >
                📍 Use current location
              </button>
            </div>

            <div style={{ borderRadius: '12px', overflow: 'hidden', border: '1px solid var(--border)' }}>
              <MapContainer
                center={[20.5937, 78.9629]}
                zoom={5}
                style={{ height: '280px', width: '100%' }}
              >
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                <LocationPicker onLocationSelect={handleMapClick} />
                {geoLat && <Marker position={[geoLat, geoLng]} />}
              </MapContainer>
            </div>

            {geoLat && (
              <p style={{
                marginTop: '8px',
                fontSize: '13px',
                color: 'var(--text-secondary)',
                fontFamily: 'JetBrains Mono, monospace'
              }}>
                📍 {geoLat.toFixed(6)}, {geoLng.toFixed(6)}
              </p>
            )}
          </div>

          <div style={{ marginBottom: '32px' }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginBottom: '10px'
            }}>
              <label style={{
                fontSize: '14px',
                fontWeight: '500',
                color: 'var(--text-secondary)'
              }}>Geofence radius</label>
              <span style={{
                fontSize: '14px',
                fontWeight: '600',
                color: 'var(--primary)',
                fontFamily: 'JetBrains Mono, monospace'
              }}>{radius}m</span>
            </div>
            <input
              type="range"
              min="50"
              max="500"
              value={radius}
              onChange={(e) => setRadius(Number(e.target.value))}
              style={{ width: '100%', accentColor: 'var(--primary)' }}
            />
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '12px',
              color: 'var(--text-secondary)',
              marginTop: '4px'
            }}>
              <span>50m</span>
              <span>500m</span>
            </div>
          </div>

          <button
            className="btn-primary"
            onClick={handleRegister}
            disabled={loading}
            style={{ width: '100%', padding: '14px', fontSize: '15px', opacity: loading ? 0.7 : 1 }}
          >
            {loading ? 'Registering...' : 'Register organization →'}
          </button>

          <p style={{
            textAlign: 'center',
            marginTop: '24px',
            fontSize: '14px',
            color: 'var(--text-secondary)'
          }}>
            Already registered?{' '}
            <span
              onClick={() => navigate('/login')}
              style={{ color: 'var(--primary)', cursor: 'pointer', fontWeight: '500' }}
            >
              Sign in
            </span>
          </p>
        </div>
      </div>
    </>
  );
}

export default Register;