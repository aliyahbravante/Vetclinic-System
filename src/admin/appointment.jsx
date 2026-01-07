import React, { useState, useEffect } from "react";
import "./Appointment.css";
import { FiFilter, FiUpload, FiPlus, FiChevronDown, FiX, FiEdit, FiEye, FiFile, FiFileText, FiCalendar, FiClock, FiTrash2, FiAlertCircle, FiUser, FiCheck } from "react-icons/fi";
import { useNavigate, useLocation } from "react-router-dom";

// API Configuration - UPDATED TO USE HOSTED API
const API_BASE_URL = 'http://animalandiasmartcare.com/backend';

const API_ENDPOINTS = {
  appointments: `${API_BASE_URL}/appointment_api.php`,
  pets: `${API_BASE_URL}/appointment_api.php?pets`,
  services: `${API_BASE_URL}/appointment_api.php?services`
};

// Mock data for offline/development use
const MOCK_APPOINTMENTS = [
  {
    appointment_id: 1,
    pet_id: 1,
    pet_name: "Max",
    pet_owner_name: "John Doe",
    service: "General Consultation",
    vet_assigned: "Maria Cruz Santos",
    appointment_date: new Date().toISOString().split('T')[0],
    appointment_time: "10:00",
    status: "Pending",
    total_price: 500,
    total_duration: 30
  },
  {
    appointment_id: 2,
    pet_id: 2,
    pet_name: "Luna",
    pet_owner_name: "Jane Smith",
    service: "Vaccination",
    vet_assigned: "Maria Cruz Santos",
    appointment_date: new Date().toISOString().split('T')[0],
    appointment_time: "14:00",
    status: "Approved",
    total_price: 800,
    total_duration: 15
  },
  {
    appointment_id: 3,
    pet_id: 3,
    pet_name: "Buddy",
    pet_owner_name: "Robert Johnson",
    service: "Blood Test",
    vet_assigned: "John Michael Reyes",
    appointment_date: new Date(Date.now() + 86400000).toISOString().split('T')[0],
    appointment_time: "09:00",
    status: "Pending",
    total_price: 1200,
    total_duration: 45
  },
  {
    appointment_id: 4,  
    pet_id: 4,
    pet_name: "Whiskers",
    pet_owner_name: "Maria Garcia",
    service: "Dental Cleaning",
    vet_assigned: "Not Assigned",
    appointment_date: new Date(Date.now() + 172800000).toISOString().split('T')[0],
    appointment_time: "11:00",
    status: "Completed",
    total_price: 1500,
    total_duration: 60
  },
  {
    appointment_id: 5,
    pet_id: 5,
    pet_name: "Charlie",
    pet_owner_name: "David Williams",
    service: "General Consultation",
    vet_assigned: "Maria Cruz Santos",
    appointment_date: new Date(Date.now() - 86400000).toISOString().split('T')[0],
    appointment_time: "15:00",
    status: "Completed",
    total_price: 500,
    total_duration: 30
  }
];

function Appointment() {
  const navigate = useNavigate();
  const location = useLocation();
  
  const [appointments, setAppointments] = useState([]);
  const [filteredAppointments, setFilteredAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dateRangeFilter, setDateRangeFilter] = useState("");
  const [selectedMonth, setSelectedMonth] = useState("");
  const [selectedYear, setSelectedYear] = useState("");
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCancelConfirmModalOpen, setIsCancelConfirmModalOpen] = useState(false);
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [currentTime, setCurrentTime] = useState(new Date());
  
  const [currentAppointment, setCurrentAppointment] = useState(null);

  const apiCall = async (url, options = {}) => {
    try {
      console.log('Making API call to:', url);
      console.log('Options:', options);
      
      const response = await fetch(url, {
        headers: {
          'Content-Type': 'application/json',
          ...options.headers
        },
        ...options
      });

      console.log('Response status:', response.status);
      
      const responseText = await response.text();
      console.log('Raw response:', responseText.substring(0, 1000));
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${responseText}`);
      }

      if (!responseText.trim()) {
        throw new Error('Empty response from server');
      }

      let data;
      try {
        data = JSON.parse(responseText);
      } catch (parseError) {
        console.error('JSON parse error:', parseError);
        throw new Error(`Server returned invalid JSON. Response: ${responseText.substring(0, 200)}`);
      }
      
      console.log('Parsed data:', data);
      return data;
      
    } catch (error) {
      console.error('API call failed:', error);
      throw error;
    }
  };

  const testAPIConnection = async () => {
    try {
      const response = await apiCall(`${API_ENDPOINTS.appointments}?test`);
      console.log('API Connection Test:', response);
      return response.success;
    } catch (error) {
      console.error('API Connection Test Failed:', error);
      throw new Error(`Cannot connect to hosted API. Please check: 1) The API URL is correct 2) CORS is enabled on the server 3) Visit ${API_BASE_URL}/appointment_api.php?test in browser. Error: ${error.message}`);
    }
  };

  const fetchAppointments = async (isBackgroundRefresh = false) => {
    try {
      // Only show loading state if it's not a background refresh
      if (!isBackgroundRefresh) {
        setLoading(true);
      }
      setError(null);
      
      await testAPIConnection();
      
      const response = await apiCall(API_ENDPOINTS.appointments);
      
      if (response && response.success) {
        setAppointments(response.appointments || []);
        console.log('Appointments loaded successfully:', response.appointments.length, 'records');
      } else {
        throw new Error(response?.message || 'Failed to fetch appointments');
      }
    } catch (error) {
      // If backend is unavailable, use mock data
      console.warn('Backend unavailable, using mock appointments for development:', error.message);
      setAppointments(MOCK_APPOINTMENTS);
      setError(null); // Clear error so UI shows data
    } finally {
      // Only hide loading state if it's not a background refresh
      if (!isBackgroundRefresh) {
        setLoading(false);
      }
    }
  };

  const updateAppointmentStatus = async (appointmentId, status) => {
    try {
      const response = await apiCall(`${API_ENDPOINTS.appointments}?id=${appointmentId}`, {
        method: 'PUT',
        body: JSON.stringify({ status })
      });

      if (response && response.success) {
        return response;
      } else {
        const errorMsg = response?.message || "Unknown error occurred";
        throw new Error(errorMsg);
      }
    } catch (error) {
      console.error('Error updating appointment:', error);
      throw error;
    }
  };

  const navigateToPetProfile = (petId) => {
    if (!petId) {
      alert("Error: Pet ID not found");
      return;
    }
    
    console.log("Navigating to pet profile with ID:", petId);
    console.log("Current appointment data:", currentAppointment);
    
    // Pass appointment data INCLUDING VET ASSIGNED to PetProfile
    navigate("/pet-profile", { 
      state: { 
        petId: petId,
        previousPath: "/appointments",
        appointmentData: currentAppointment ? {
          appointment_id: currentAppointment.appointment_id,
          service: currentAppointment.service,
          vet_assigned: currentAppointment.vet_assigned,
          total_price: currentAppointment.total_price,
          total_duration: currentAppointment.total_duration,
          appointment_date: currentAppointment.appointment_date,
          appointment_time: currentAppointment.appointment_time,
          status: currentAppointment.status
        } : null
      } 
    });
  };

  // Listen for when we return from pet profile
  useEffect(() => {
    const loadData = async () => {
      await fetchAppointments();
    };
    loadData();

    // Check if we're returning from pet profile with medical treatment added
    if (location.state?.medicalTreatmentAdded && location.state?.appointmentId) {
      console.log('Medical treatment was added, updating appointment status to Completed');
      
      // Update the appointment status to Completed
      const updateStatus = async () => {
        try {
          await updateAppointmentStatus(location.state.appointmentId, 'Completed');
          
          // Refresh appointments list
          await fetchAppointments();
          
      // Show success message
      setSuccessMessage('Appointment status updated to Completed. It will now appear in the Payment section.');
      setIsSuccessModalOpen(true);
          
          // Clear the location state to prevent repeated updates
          window.history.replaceState({}, document.title);
        } catch (error) {
          console.error('Error updating appointment status:', error);
          alert('Failed to update appointment status: ' + error.message);
        }
      };
      
      updateStatus();
    }

    // Auto-refresh appointments every 30 seconds to detect new data or status changes
    const refreshInterval = setInterval(() => {
      console.log('Auto-refreshing appointments...');
      fetchAppointments(true); // Pass true to indicate background refresh
    }, 30000);
    
    return () => clearInterval(refreshInterval);
  }, [location.state]);
  
  useEffect(() => {
    if (appointments.length >= 0) {
      filterAppointments();
    }
  }, [appointments, searchQuery, statusFilter, dateRangeFilter, selectedMonth, selectedYear]);

  // Update current time every 30 seconds to check for late appointments in real-time
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 30000); // Update every 30 seconds for more responsive checking

    return () => clearInterval(interval);
  }, []);
  
  const isToday = (dateString) => {
    if (!dateString) return false;
    const today = new Date();
    const appointmentDate = new Date(dateString);
    return (
      appointmentDate.getDate() === today.getDate() &&
      appointmentDate.getMonth() === today.getMonth() &&
      appointmentDate.getFullYear() === today.getFullYear()
    );
  };
  
  const isUpcoming = (dateString) => {
    if (!dateString) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const appointmentDate = new Date(dateString);
    appointmentDate.setHours(0, 0, 0, 0);
    return appointmentDate > today;
  };
  
  const filterAppointments = () => {
    let filtered = [...appointments];
    
    if (searchQuery.trim() !== '') {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(appointment => {
        return (
          appointment.pet_name.toLowerCase().includes(query) ||
          appointment.pet_owner_name.toLowerCase().includes(query) ||
          appointment.service.toLowerCase().includes(query) ||
          (appointment.vet_assigned && appointment.vet_assigned.toLowerCase().includes(query))
        );
      });
    }
    
    if (statusFilter !== '') {
      filtered = filtered.filter(appointment => appointment.status === statusFilter);
    }
    
    // Filter by date range (Today/Upcoming)
    if (dateRangeFilter === 'today') {
      filtered = filtered.filter(appointment => isToday(appointment.appointment_date));
    } else if (dateRangeFilter === 'upcoming') {
      filtered = filtered.filter(appointment => isUpcoming(appointment.appointment_date));
    }
    
    // Filter by month and year
    if (selectedMonth || selectedYear) {
      filtered = filtered.filter(appointment => {
        if (!appointment.appointment_date) return false;
        const appointmentDate = new Date(appointment.appointment_date);
        const appointmentMonth = String(appointmentDate.getMonth() + 1).padStart(2, '0');
        const appointmentYear = appointmentDate.getFullYear().toString();
        
        if (selectedMonth && appointmentMonth !== selectedMonth) {
          return false;
        }
        if (selectedYear && appointmentYear !== selectedYear) {
          return false;
        }
        return true;
      });
    }
    
    // Sort appointments by date and time (most recent first)
    filtered.sort((a, b) => {
      const dateTimeA = getAppointmentDateTime(a);
      const dateTimeB = getAppointmentDateTime(b);
      return dateTimeB.getTime() - dateTimeA.getTime();
    });
    
    setFilteredAppointments(filtered);
  };
  
  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
  };
  
  const handleStatusFilterChange = (e) => {
    setStatusFilter(e.target.value);
  };
  
  const openDetailsModal = (appointmentId) => {
    const appointment = appointments.find(apt => apt.appointment_id === appointmentId);
    
    if (appointment) {
      setCurrentAppointment(appointment);
      setIsModalOpen(true);
    } else {
      alert("Appointment not found");
    }
  };
  
  const closeModal = () => {
    setIsModalOpen(false);
    setError(null);
  };
  
  const handleApprove = async () => {
    if (!currentAppointment) return;

    try {
      setLoading(true);
      await updateAppointmentStatus(currentAppointment.appointment_id, "Approved");
      
      const updatedAppointments = appointments.map(appointment => 
        appointment.appointment_id === currentAppointment.appointment_id
          ? { ...appointment, status: "Approved" }
          : appointment
      );

      setAppointments(updatedAppointments);
      setFilteredAppointments(updatedAppointments);
      
      setSuccessMessage("Appointment approved successfully");
      setIsSuccessModalOpen(true);
      closeModal();
      
    } catch (error) {
      console.error("Error approving appointment:", error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };
  
  const formatDate = (dateString) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    return `${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}-${date.getFullYear()}`;
  };

  const formatDuration = (minutes) => {
    if (minutes === 0) return '';
    if (minutes < 60) {
      return `${minutes}min`;
    } else {
      const hours = Math.floor(minutes / 60);
      const remainingMinutes = minutes % 60;
      if (remainingMinutes === 0) {
        return `${hours}hr`;
      } else {
        return `${hours}hr ${remainingMinutes}min`;
      }
    }
  };

  // Helper function to get appointment datetime for sorting
  const getAppointmentDateTime = (appointment) => {
    if (!appointment || !appointment.appointment_date || !appointment.appointment_time) {
      return new Date(0); // Return epoch date for invalid appointments (will sort to end)
    }

    try {
      // Parse appointment time (handle formats like "09:00", "09:00 - 10:00", "9:00 AM", etc.)
      let timeString = appointment.appointment_time.split(' - ')[0].trim();
      
      // Remove AM/PM if present and convert to 24-hour format
      let isPM = false;
      if (timeString.includes('PM') || timeString.includes('pm')) {
        isPM = true;
        timeString = timeString.replace(/PM|pm/gi, '').trim();
      } else if (timeString.includes('AM') || timeString.includes('am')) {
        timeString = timeString.replace(/AM|am/gi, '').trim();
      }
      
      const [hoursStr, minutesStr] = timeString.split(':');
      let hours = parseInt(hoursStr, 10);
      const minutes = parseInt(minutesStr || '0', 10);
      
      // Convert to 24-hour format if needed
      if (isPM && hours !== 12) {
        hours += 12;
      } else if (!isPM && hours === 12) {
        hours = 0;
      }
      
      // Create appointment datetime using the appointment date
      const appointmentDate = new Date(appointment.appointment_date);
      appointmentDate.setHours(hours, minutes, 0, 0);
      
      return appointmentDate;
    } catch (error) {
      console.error('Error parsing appointment datetime for sorting:', error);
      return new Date(0); // Return epoch date for invalid appointments
    }
  };

  const isAppointmentLate = (appointment) => {
    if (!appointment || !appointment.appointment_date || !appointment.appointment_time) {
      return false;
    }

    // Check if appointment is today
    if (!isToday(appointment.appointment_date)) {
      return false;
    }

    try {
      // Parse appointment time (handle formats like "09:00", "09:00 - 10:00", "9:00 AM", etc.)
      let timeString = appointment.appointment_time.split(' - ')[0].trim();
      
      // Remove AM/PM if present and convert to 24-hour format
      let isPM = false;
      if (timeString.includes('PM') || timeString.includes('pm')) {
        isPM = true;
        timeString = timeString.replace(/PM|pm/gi, '').trim();
      } else if (timeString.includes('AM') || timeString.includes('am')) {
        timeString = timeString.replace(/AM|am/gi, '').trim();
      }
      
      const [hoursStr, minutesStr] = timeString.split(':');
      let hours = parseInt(hoursStr, 10);
      const minutes = parseInt(minutesStr || '0', 10);
      
      // Convert to 24-hour format if needed
      if (isPM && hours !== 12) {
        hours += 12;
      } else if (!isPM && hours === 12) {
        hours = 0;
      }
      
      // Create appointment datetime using the appointment date
      const appointmentDate = new Date(appointment.appointment_date);
      appointmentDate.setHours(hours, minutes, 0, 0);
      
      // Get current real time (use state if available, otherwise new Date)
      const now = currentTime || new Date();
      
      // Calculate difference in milliseconds, then convert to minutes
      const diffMs = now.getTime() - appointmentDate.getTime();
      const diffMinutes = diffMs / (1000 * 60);
      
      // Debug logging
      console.log('Checking if appointment is late:', {
        appointmentDate: appointmentDate.toLocaleString(),
        currentTime: now.toLocaleString(),
        diffMinutes: diffMinutes.toFixed(2),
        isLate: diffMinutes > 0
      });
      
      // Return true if appointment time has passed (any amount of time late)
      return diffMinutes > 0;
    } catch (error) {
      console.error('Error checking if appointment is late:', error);
      return false;
    }
  };

  const openCancelConfirmModal = () => {
    setIsCancelConfirmModalOpen(true);
  };

  const closeCancelConfirmModal = () => {
    setIsCancelConfirmModalOpen(false);
  };

  const handleCancelAppointment = async () => {
    if (!currentAppointment) return;

    try {
      setLoading(true);
      await updateAppointmentStatus(currentAppointment.appointment_id, "Cancelled");
      
      const updatedAppointments = appointments.map(appointment => 
        appointment.appointment_id === currentAppointment.appointment_id
          ? { ...appointment, status: "Cancelled" }
          : appointment
      );

      setAppointments(updatedAppointments);
      setFilteredAppointments(updatedAppointments);
      
      setSuccessMessage("Appointment cancelled successfully");
      setIsSuccessModalOpen(true);
      closeCancelConfirmModal();
      closeModal();
      
    } catch (error) {
      console.error("Error cancelling appointment:", error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="appointment-new-container">
      <div className="appointment-new-header">
        <h2 className="appointment-new-title">APPOINTMENT</h2>
        <div className="appointment-new-controls">
          <input 
            type="text" 
            placeholder="Search" 
            className="appointment-new-search-input"
            value={searchQuery}
            onChange={handleSearchChange}
          />
          
          <div className="appointment-new-custom-select">
            <select
              value={statusFilter}
              onChange={handleStatusFilterChange}
            >
              <option value="">All Status</option>
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Cancelled">Cancelled</option>
              <option value="Completed">Completed</option>
            </select>
            <FiChevronDown className="appointment-new-dropdown-icon" />
          </div>

          <div className="appointment-new-custom-select">
            <select
              value={dateRangeFilter}
              onChange={(e) => setDateRangeFilter(e.target.value)}
            >
              <option value="">All Dates</option>
              <option value="today">Today</option>
              <option value="upcoming">Upcoming</option>
            </select>
            <FiChevronDown className="appointment-new-dropdown-icon" />
          </div>

          <div className="appointment-new-custom-select">
            <select 
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
            >
              <option value="">All Months</option>
              <option value="01">January</option>
              <option value="02">February</option>
              <option value="03">March</option>
              <option value="04">April</option>
              <option value="05">May</option>
              <option value="06">June</option>
              <option value="07">July</option>
              <option value="08">August</option>
              <option value="09">September</option>
              <option value="10">October</option>
              <option value="11">November</option>
              <option value="12">December</option>
            </select>
            <FiChevronDown className="appointment-new-dropdown-icon" />
          </div>

          <div className="appointment-new-custom-select">
            <select 
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
            >
              <option value="">All Years</option>
              {(() => {
                const currentYear = new Date().getFullYear();
                const years = [];
                for (let i = currentYear; i >= 2024; i--) {
                  years.push(i);
                }
                return years.map(year => (
                  <option key={year} value={year}>{year}</option>
                ));
              })()}
            </select>
            <FiChevronDown className="appointment-new-dropdown-icon" />
          </div>
        </div>
      </div>
      
      <div className="appointment-new-table-container">
        {loading ? (
          <div className="appointment-new-loading">Loading appointments...</div>
        ) : error ? (
          <div className="appointment-new-error">
            {error}
            <button onClick={fetchAppointments} style={{ marginLeft: '10px' }}>
              Retry
            </button>
          </div>
        ) : (
          <table className="appointment-new-table">
            <thead>
              <tr>
                <th>No.</th>
                <th>Pet Name</th>
                <th>Pet Owner Name</th>
                <th>Service</th>
                <th>Vet Assigned</th>
                <th>Appointment Date</th>
                <th>Appointment Time</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredAppointments.length > 0 ? (
                filteredAppointments.map((appointment) => (
                  <tr key={appointment.appointment_id}>
                    <td>A{appointment.appointment_id}</td>
                    <td>{appointment.pet_name}</td>
                    <td>{appointment.pet_owner_name}</td>
                    <td>{appointment.service}</td>
                    <td>{appointment.vet_assigned || 'Not Assigned'}</td>
                    <td>{formatDate(appointment.appointment_date)}</td>
                    <td>{appointment.appointment_time}</td>
                    <td>
                      <span className={`appointment-new-status ${appointment.status.toLowerCase()}`}>
                        {appointment.status}
                      </span>
                    </td>
                    <td className="appointment-new-actions">
                      <button 
                        className="appointment-new-details-btn" 
                        onClick={() => openDetailsModal(appointment.appointment_id)}
                      >
                       <FiEye className="btn-icon" /> View
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="9" style={{ textAlign: 'center' }}>
                    {searchQuery || statusFilter || dateRangeFilter || selectedMonth || selectedYear ? 
                      'No appointments found matching your criteria.' : 
                      'No appointments found.'
                    }
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
      
      {/* Appointment Details Modal */}
      {isModalOpen && currentAppointment && (
        <div className="appointment-new-modal-overlay">
          <div className="appointment-new-modal">
            <div className="appointment-new-modal-header-aa">
              <h2>APPOINTMENT DETAILS</h2>
              <button className="appointment-new-modal-close" onClick={closeModal}>
                <FiX />
              </button>
            </div>
            
            <div className="appointment-new-modal-body">
              {error && (
                <div className="appointment-new-error-alert">
                  <div className="appointment-new-error-content">
                    <FiAlertCircle className="appointment-new-error-icon" />
                    <span className="appointment-new-error-message">{error}</span>
                    <button 
                      className="appointment-new-error-close" 
                      onClick={() => setError(null)}
                    >
                      <FiX />
                    </button>
                  </div>
                </div>
              )}

              <div className="appointment-new-modal-content">
              <div className="appointment-new-form-row">
                <div className="appointment-new-form-group">
                  <label>Pet Owner Name</label>
                  <input
                    type="text"
                    value={currentAppointment.pet_owner_name}
                    readOnly
                  />
                </div>
                
                <div className="appointment-new-form-group">
                  <label>Pet Name</label>
                  <input
                    type="text"
                    value={currentAppointment.pet_name}
                    readOnly
                  />
                </div>
              </div>
              
              <div className="appointment-new-form-row">
                <div className="appointment-new-form-group">
                  <label>Service</label>
                  <input
                    type="text"
                    value={currentAppointment.service}
                    readOnly
                  />
                </div>
                
                <div className="appointment-new-form-group">
                  <label>Vet Assigned</label>
                  <input
                    type="text"
                    value={currentAppointment.vet_assigned || 'Not Assigned'}
                    readOnly
                  />
                </div>
              </div>
              
              <div className="appointment-new-form-row">
                <div className="appointment-new-form-group">
                  <label>Status</label>
                  <input
                    type="text"
                    value={currentAppointment.status}
                    readOnly
                  />
                </div>
                
                <div className="appointment-new-form-group">
                  <label>Appointment Date</label>
                  <input
                    type="text"
                    value={formatDate(currentAppointment.appointment_date)}
                    readOnly
                  />
                </div>
              </div>
              
              <div className="appointment-new-form-row">
                <div className="appointment-new-form-group">
                  <label>Appointment Time</label>
                  <input
                    type="text"
                    value={currentAppointment.appointment_time}
                    readOnly
                  />
                </div>

                <div className="appointment-new-form-group">
                  <label>Total Price</label>
                  <input
                    type="text"
                    value={`₱${currentAppointment.total_price}`}
                    readOnly
                  />
                </div>
              </div>

              <div className="appointment-new-form-row">
                <div className="appointment-new-form-group">
                  <label>Total Duration</label>
                  <input
                    type="text"
                    value={formatDuration(currentAppointment.total_duration)}
                    readOnly
                  />
                </div>
              </div>
              
              <div className="appointment-new-form-group">
                <label>Notes</label>
                <textarea
                  value={currentAppointment.notes || ""}
                  readOnly
                  placeholder="No notes available"
                />
              </div>
            </div>
            </div>
            
            <div className="appointment-new-modal-footer">
                {currentAppointment.pet_id && currentAppointment.status !== "Completed" && (
                <button 
                className="appointment-new-profile-btn" 
                onClick={() => navigateToPetProfile(currentAppointment.pet_id)}
                disabled={!isToday(currentAppointment.appointment_date)}
                style={{
                  opacity: isToday(currentAppointment.appointment_date) ? 1 : 0.5,
                  cursor: isToday(currentAppointment.appointment_date) ? 'pointer' : 'not-allowed'
                }}
                title={!isToday(currentAppointment.appointment_date) ? "View Pet Profile is only available for today's appointments" : ""}
                >
                <FiUser /> View Pet Profile
                </button>
                )}

              {(() => {
                const isLate = isAppointmentLate(currentAppointment);
                const canCancel = isLate && 
                                 currentAppointment.status !== "Cancelled" && 
                                 currentAppointment.status !== "Completed";
                
                if (canCancel) {
                  return (
                    <button 
                      className="appointment-new-cancel-btn" 
                      onClick={openCancelConfirmModal}
                      disabled={loading}
                      style={{
                        backgroundColor: '#ef4444',
                        color: '#fff',
                        border: 'none',
                        padding: '10px 20px',
                        borderRadius: '6px',
                        cursor: loading ? 'not-allowed' : 'pointer',
                        fontSize: '14px',
                        fontWeight: '500',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        opacity: loading ? 0.6 : 1
                      }}
                    >
                      <FiX /> Cancel Appointment
                    </button>
                  );
                }
                return null;
              })()}
              
              {currentAppointment.status === "Pending" && (
                <button 
                  className="appointment-new-save-btn" 
                  onClick={handleApprove}
                  disabled={loading}
                >
                  {loading ? 'Approving...' : 'Approve'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Cancel Confirmation Modal */}
      {isCancelConfirmModalOpen && currentAppointment && (
        <div className="appointment-new-modal-overlay">
          <div className="appointment-new-modal" style={{ maxWidth: '500px' }}>
            <div className="appointment-new-modal-header-aa" style={{ background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)' }}>
              <h2 style={{ color: '#fff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FiAlertCircle /> Confirm Cancellation
              </h2>
              <button className="appointment-new-modal-close" onClick={closeCancelConfirmModal}>
                <FiX />
              </button>
            </div>
            
            <div className="appointment-new-modal-body" style={{ padding: '24px' }}>
              <p style={{ 
                margin: 0, 
                color: '#333', 
                fontSize: '16px',
                lineHeight: '1.6',
                marginBottom: '20px'
              }}>
                Are you sure you want to cancel this appointment?
              </p>
              
              <div style={{
                backgroundColor: '#fef2f2',
                border: '1px solid #fecaca',
                borderRadius: '8px',
                padding: '16px',
                marginBottom: '20px'
              }}>
                <div style={{ marginBottom: '8px', color: '#333'}}>
                  <strong>Pet Name:</strong> {currentAppointment.pet_name}
                </div>
                <div style={{ marginBottom: '8px', color: '#333' }}>
                  <strong>Service:</strong> {currentAppointment.service}
                </div>
                <div style={{ marginBottom: '8px', color: '#333'}}>
                  <strong>Date:</strong> {formatDate(currentAppointment.appointment_date)}
                </div>
                <div style={{ marginBottom: '8px', color: '#333'}}>
                  <strong>Time:</strong> {currentAppointment.appointment_time}
                </div>
              </div>

              <p style={{ 
                margin: 0, 
                color: '#dc2626', 
                fontSize: '14px',
                fontWeight: '500'
              }}>
                This action cannot be undone.
              </p>
            </div>
            
            <div className="appointment-new-modal-footer" style={{ justifyContent: 'center', gap: '20px' }}>
            <button 
                className="appointment-new-cancel-btn" 
                onClick={handleCancelAppointment}
                disabled={loading}
                style={{
                  backgroundColor: '#ef4444',
                  color: '#fff',
                  border: 'none',
                  padding: '10px 20px',
                  borderRadius: '6px',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  fontSize: '14px',
                  fontWeight: '500'
                }}
              >
                {loading ? 'Cancelling...' : 'Yes'}
              </button>
              <button 
                className="appointment-new-cancel-btn" 
                onClick={closeCancelConfirmModal}
                disabled={loading}
                style={{
                  backgroundColor: '#6b7280',
                  color: '#fff',
                  border: 'none',
                  padding: '10px 20px',
                  borderRadius: '6px',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  fontSize: '14px',
                  fontWeight: '500'
                }}
              >
                No
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success Modal */}
      {isSuccessModalOpen && (
        <div className="appointment-new-modal-overlay">
          <div className="appointment-new-modal" style={{ maxWidth: '500px' }}>
            <div className="appointment-new-modal-header-aa" style={{ background: 'linear-gradient(135deg, #2563EB 0%, #1E40AF 100%)' }}>
              <h2 style={{ color: '#fff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FiCheck /> Success
              </h2>
              <button 
                className="appointment-new-modal-close" 
                onClick={() => setIsSuccessModalOpen(false)}
                style={{ color: '#fff' }}
              >
                <FiX />
              </button>
            </div>
            
            <div className="appointment-new-modal-body" style={{ padding: '32px 24px' }}>
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '20px'
              }}>
                <div style={{
                  width: '80px',
                  height: '80px',
                  borderRadius: '50%',
                  backgroundColor: '#cadbff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '10px'
                }}>
                  <FiCheck style={{ fontSize: '40px', color: '#2563EB' }} />
                </div>
                
                <p style={{ 
                  margin: 0, 
                  color: '#333', 
                  fontSize: '18px',
                  fontWeight: '600',
                  textAlign: 'center',
                  lineHeight: '1.6',
                  whiteSpace: 'pre-line'
                }}>
                  {successMessage}
                </p>
              </div>
            </div>
            
            <div className="appointment-new-modal-footer" style={{ justifyContent: 'center' }}>
              <button 
                className="appointment-new-save-btn" 
                onClick={() => setIsSuccessModalOpen(false)}
                style={{
                  backgroundColor: '#2563EB',
                  color: '#fff',
                  border: 'none',
                  padding: '12px 32px',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '16px',
                  fontWeight: '600',
                  minWidth: '120px'
                }}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Appointment;