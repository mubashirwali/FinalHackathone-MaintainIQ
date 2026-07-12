import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="auth-wrap">
      <div style={{ textAlign: 'center' }}>
        <h1 style={{ marginBottom: 10 }}>404</h1>
        <p style={{ marginBottom: 16 }}>Page not found.</p>
        <Link to="/dashboard" className="btn btn-primary">Back to Dashboard</Link>
      </div>
    </div>
  );
}
