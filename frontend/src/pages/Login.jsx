import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@maintainiq.com');
  const [password, setPassword] = useState('Admin@123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-scanlines" />
      <div className="auth-card">
        <div className="card" style={{ padding: 28 }}>
          <div className="eyebrow">Asset Management Console</div>
          <h1 style={{ marginTop: 6, marginBottom: 4 }}>MaintainIQ</h1>
          <p style={{ marginBottom: 22 }}>Sign in to manage assets, issues and maintenance.</p>

          {error && <div className="error-banner">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="field">
              <label>Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="field">
              <label>Password</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            <button className="btn btn-primary btn-block" disabled={loading}>
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <p style={{ marginTop: 16, fontSize: 13 }}>
            No account? <Link to="/register" style={{ color: 'var(--accent)' }}>Register a technician</Link>
          </p>

          <div className="demo-creds">
            admin@maintainiq.com / Admin@123<br />
            tech@maintainiq.com / Tech@123
          </div>
        </div>
      </div>
    </div>
  );
}
