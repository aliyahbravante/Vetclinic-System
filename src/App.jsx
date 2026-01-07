import React from "react";
import { HashRouter as Router, Route, Routes, useNavigate } from "react-router-dom";
import AdminLogin from "./admin/adminlogin";
import PetList from "./admin/petlist";
import ClinicStaff from "./admin/clinicstaff";
import Service from "./admin/service";
import Appointment from "./admin/appointment";
import Payment from "./admin/payment";
import Message from "./admin/message";
import MedicalTreatment from "./admin/medicaltreatment";
import MedicalHistory from "./admin/medicalhistory";
import PetProfile from "./admin/petprofile";
import Dashboard from "./admin/dashboard";
import Sidebar from "./admin/sidebar";
import WalkIn from "./admin/walkin";
import Notification from "./admin/notification";
import GlobalRFIDDetector from "./components/GlobalRFIDDetector";
import './App.css';

function App() {
  // DashboardLayout component with navigation logic
  const DashboardLayout = ({ children }) => {
    const navigate = useNavigate();
    return (
      <>
        <Notification />
        <div className="main-layout">
          <div className="sidebar-container">
            <Sidebar />
          </div>
          {children}
        </div>
      </>
    );
  };
  
  return (
    <Router>
      <GlobalRFIDDetector />
      <Routes>
        <Route path="/" element={<AdminLogin />} />
        <Route
          path="/dashboard"
          element={
            <DashboardLayout>
              <Dashboard />
            </DashboardLayout>
          }
        />
        <Route
          path="/pets"
          element={
            <DashboardLayout>
              <PetList />
            </DashboardLayout>
          }
        />
        <Route
          path="/pet-profile"
          element={
            <DashboardLayout>
              <PetProfile />
            </DashboardLayout>
          }
        />
        <Route
          path="/walk-in"
          element={
            <DashboardLayout>
              <WalkIn />
            </DashboardLayout>
          }
        />
        <Route
          path="/clinic-staff"
          element={
            <DashboardLayout>
              <ClinicStaff />
            </DashboardLayout>
          }
        />
        <Route
          path="/services"
          element={
            <DashboardLayout>
              <Service />
            </DashboardLayout>
          }
        />
        <Route
          path="/appointments"
          element={
            <DashboardLayout>
              <Appointment />
            </DashboardLayout>
          }
        />
        <Route
          path="/payments"
          element={
            <DashboardLayout>
              <Payment />
            </DashboardLayout>
          }
        />
        <Route
          path="/medical-treatments"
          element={
            <DashboardLayout>
              <MedicalTreatment />
            </DashboardLayout>
          }
        />
        <Route
          path="/medical-history"
          element={
            <DashboardLayout>
              <MedicalHistory />
            </DashboardLayout>
          }
        />
        <Route
          path="/messages"
          element={
            <DashboardLayout>
              <Message />
            </DashboardLayout>
          }
        />
      </Routes>
    </Router>
  );
}

export default App;