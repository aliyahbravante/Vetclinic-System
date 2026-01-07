import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './adminlogin.css';
import { FaEye, FaEyeSlash } from 'react-icons/fa';
import animalandiaLogo from '/src/assets/animalandialogo.png';

function AdminLogin() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = (e) => {
    e.preventDefault();
    if (username === 'admin' && password === 'admin') {
      console.log('Login successful');
      navigate('/dashboard');
    } else {
      setShowModal(true);
    }
  };

  const closeModal = () => {
    setShowModal(false);
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-header">
          <h2 className="login-title">LOGIN</h2>
        </div>
        <div className="login-body">
          <div className="logo-container">
            <img src={animalandiaLogo} alt="Animalandia Logo" className="logo" />
            <div className="logo-text">
              <h1 className="logo-title-login">Animalandia</h1>
              <p className="logo-subtitle-login">VETERINARY CLINIC AND GROOMING CENTER</p>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="login-form-group">
              <input
                type="text"
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
              <label htmlFor="username">Username</label>
            </div>

            <div className="login-form-group password-group">
              <input
                type={showPassword ? 'text' : 'password'}
                id="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <label htmlFor="password">Password</label>
              <span
                className="password-toggle-icon"
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? <FaEyeSlash /> : <FaEye />}
              </span>
            </div>

            <button type="submit" className="login-button">LOGIN</button>
          </form>
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h2 className="modal-title">Login Failed</h2>
            <p className="modal-message">Invalid username or password</p>
            <button className="modal-button" onClick={closeModal}>OK</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminLogin;