import React, { useState } from "react";
import "./Sidebar.css";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  FaPaw, FaThList, FaCalendarAlt, FaCreditCard,
  FaHistory, FaEnvelope, FaBars, FaUsers 
} from "react-icons/fa";
import { MdLogout } from "react-icons/md";
import { RiDashboardFill } from "react-icons/ri";
import logoImage from "../assets/animalandialogo.png";

function Sidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(true);

  // Function to handle link clicks - closes sidebar on mobile
  const handleLinkClick = () => {
    // Check if we're on mobile/tablet (screen width <= 768px)
    if (window.innerWidth <= 768) {
      setIsOpen(false);
    }
  };

  // Function to handle logout - closes sidebar on mobile
  const handleLogout = () => {
    if (window.innerWidth <= 768) {
      setIsOpen(false);
    }
    navigate('/');
  };

  return (
    <>
    {/* Mobile / tablet header with hamburger + logo + titles */}
    <div className="anml-mobile-header">
      <button
        className="anml-mobile-toggle"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Toggle navigation menu"
      >
        <FaBars />
      </button>

      <div className="anml-mobile-brand">
        <img src={logoImage} alt="Animalandia logo" className="anml-mobile-logo" />
        <div className="anml-mobile-text">
          <span className="anml-mobile-title">Animalandia</span>
          <span className="anml-mobile-subtitle">
            VETERINARY CLINIC AND GROOMING CENTER
          </span>
        </div>
      </div>
    </div>

    <div className={`anml-sidebar ${isOpen ? 'anml-sidebar-open' : 'anml-sidebar-closed'}`}>
      <div className="anml-sidebar-header">
        {isOpen ? (
          <>
            <div className="header-logo-container">
              <button className="anml-toggle-btn" onClick={() => setIsOpen(false)}>
                <img src={logoImage} alt="Logo" className="header-logo" />
              </button>
              <div className="logo-text-app">
                <h1 className="logo-title-app">Animalandia</h1>
                <p className="logo-subtitle-app">VETERINARY CLINIC AND GROOMING CENTER</p>
              </div>
            </div>
          </>
        ) : (
          <button className="anml-toggle-btn" onClick={() => setIsOpen(true)}>
            <FaBars />
          </button>
        )}
      </div>

      <div className="anml-menu">
        {isOpen && <p className="anml-menu-title">Menu</p>}
        <ul className="anml-menu-list">
          <li className={`anml-menu-item ${location.pathname === "/dashboard" ? "anml-active" : ""}`}>
            <Link to="/dashboard" className="anml-menu-link" onClick={handleLinkClick}>
              <RiDashboardFill className="anml-menu-icon" />
              {isOpen && <span>Dashboard</span>}
            </Link>
          </li>
          
          <li className={`anml-menu-item ${location.pathname === "/messages" ? "anml-active" : ""}`}>
            <Link to="/messages" className="anml-menu-link" onClick={handleLinkClick}>
              <FaEnvelope className="anml-menu-icon" />
              {isOpen && <span>Messages</span>}
            </Link>
          </li>
        </ul>
        
        {isOpen && <p className="anml-menu-title">Clinic Management</p>}
        <ul className="anml-menu-list">
          <li className={`anml-menu-item ${location.pathname === "/pets" ? "anml-active" : ""}`}>
            <Link to="/pets" className="anml-menu-link" onClick={handleLinkClick}>
              <FaPaw className="anml-menu-icon" />
              {isOpen && <span>Pets</span>}
            </Link>
          </li>
          
          <li className={`anml-menu-item ${location.pathname === "/clinic-staff" ? "anml-active" : ""}`}>
            <Link to="/clinic-staff" className="anml-menu-link" onClick={handleLinkClick}>
              <FaUsers className="anml-menu-icon" />
              {isOpen && <span>Clinic Staff</span>}
            </Link>
          </li>

          <li className={`anml-menu-item ${location.pathname === "/services" ? "anml-active" : ""}`}>
            <Link to="/services" className="anml-menu-link" onClick={handleLinkClick}>
              <FaThList className="anml-menu-icon" />
              {isOpen && <span>Services</span>}
            </Link>
          </li>
          
          <li className={`anml-menu-item ${location.pathname === "/appointments" ? "anml-active" : ""}`}>
            <Link to="/appointments" className="anml-menu-link" onClick={handleLinkClick}>
              <FaCalendarAlt className="anml-menu-icon" />
              {isOpen && <span>Appointments</span>}
            </Link>
          </li>
          
          <li className={`anml-menu-item ${location.pathname === "/payments" ? "anml-active" : ""}`}>
            <Link to="/payments" className="anml-menu-link" onClick={handleLinkClick}>
              <FaCreditCard className="anml-menu-icon" />
              {isOpen && <span>Payments</span>}
            </Link>
          </li>
          
          <li className={`anml-menu-item ${location.pathname === "/medical-history" ? "anml-active" : ""}`}>
            <Link to="/medical-history" className="anml-menu-link" onClick={handleLinkClick}>
              <FaHistory className="anml-menu-icon" />
              {isOpen && <span>Medical History</span>}
            </Link>
          </li>
        </ul>
      </div>

      <div className="anml-sidebar-footer">
        <button className="logout-button" onClick={handleLogout}>
          <MdLogout className="logout-icon"/>
          {isOpen && <span>LOGOUT</span>}
        </button>
      </div>  
    </div>
    </>
  );
}

export default Sidebar;