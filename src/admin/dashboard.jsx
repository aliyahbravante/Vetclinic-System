import React, { useState, useEffect } from 'react';
import { FiChevronLeft, FiChevronRight, FiChevronDown, FiX, FiAlertCircle, FiUser } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import './Dashboard.css';

// HOSTED API Configuration
const API_BASE_URL = 'http://animalandiasmartcare.com/backend';

const API_ENDPOINTS = {
  dashboard: `${API_BASE_URL}/dashboard_api.php`
};

// Mock data for offline/development use
const MOCK_DASHBOARD_STATS = {
  total_pets: 25,
  total_appointments: 48,
  recent_appointments: 5,
  appointment_status_counts: {
    Pending: 3,
    Confirmed: 8,
    Completed: 32,
    Cancelled: 5
  }
};

const MOCK_APPOINTMENTS = [
  {
    appointment_id: 1,
    pet_id: 1,
    petName: "Max",
    pet_name: "Max",
    petOwnerName: "John Doe",
    pet_owner_name: "John Doe",
    service: "General Consultation",
    services: "General Consultation",
    vet_assigned: "Maria Cruz Santos",
    vetAssigned: "Maria Cruz Santos",
    appointment_date: new Date().toISOString().split('T')[0],
    appointmentDate: new Date().toISOString().split('T')[0],
    appointment_time: "10:00",
    appointmentTime: "10:00",
    status: "Pending",
    total_price: 500,
    total_duration: 30
  },
  {
    appointment_id: 2,
    pet_id: 2,
    petName: "Luna",
    pet_name: "Luna",
    petOwnerName: "Jane Smith",
    pet_owner_name: "Jane Smith",
    service: "Vaccination",
    services: "Vaccination",
    vet_assigned: "Maria Cruz Santos",
    vetAssigned: "Maria Cruz Santos",
    appointment_date: new Date().toISOString().split('T')[0],
    appointmentDate: new Date().toISOString().split('T')[0],
    appointment_time: "14:00",
    appointmentTime: "14:00",
    status: "Confirmed",
    total_price: 800,
    total_duration: 15
  }
];

const MOCK_SERVICE_STATS = [
  { name: "General Consultation", count: 15 },
  { name: "Vaccination", count: 12 },
  { name: "Blood Test", count: 8 },
  { name: "Dental Cleaning", count: 5 }
];

const MOCK_CALENDAR_DATA = {
  appointment_days: {
    [new Date().getDate()]: { count: 2 }
  },
  holiday_days: {}
};

const Dashboard = () => {
  const navigate = useNavigate();
  
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date().getDate());
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentAppointment, setCurrentAppointment] = useState(null);
  const [selectedServiceCategory, setSelectedServiceCategory] = useState('Services Offered');
  const [isFilterDropdownOpen, setIsFilterDropdownOpen] = useState(false);
  const [selectedAppointmentFilter, setSelectedAppointmentFilter] = useState('Today');
  const [isAppointmentFilterOpen, setIsAppointmentFilterOpen] = useState(false);
  const [showDateAppointments, setShowDateAppointments] = useState(false);

  const [dashboardStats, setDashboardStats] = useState({
    total_pets: 0,
    total_appointments: 0,
    recent_appointments: 0,
    appointment_status_counts: {}
  });
  
  const [filteredAppointments, setFilteredAppointments] = useState([]);
  const [selectedDateAppointments, setSelectedDateAppointments] = useState([]);
  const [serviceStats, setServiceStats] = useState([]);
  const [calendarData, setCalendarData] = useState({
    appointment_days: {},
    holiday_days: {}
  });
  
  const [loading, setLoading] = useState({
    stats: true,
    appointments: true,
    services: true,
    calendar: false
  });
  const [error, setError] = useState(null);

  const [formData, setFormData] = useState({
    petName: "",
    petOwnerName: "",
    vetAssigned: "",
    service: "",
    appointmentDate: "",
    appointmentTime: "",
    reasonForVisit: "",
    status: "Pending",
    notes: ""
  });

  // Pie chart colors
  const PIE_COLORS = [
    '#2563EB', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6',
    '#EC4899', '#06B6D4', '#84CC16', '#F97316', '#6366F1'
  ];

  const apiCall = async (url, options = {}) => {
    try {
      const response = await fetch(url, {
        headers: {
          'Content-Type': 'application/json',
          ...options.headers
        },
        ...options
      });

      const responseText = await response.text();
      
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
        throw new Error(`Server returned invalid JSON. Response: ${responseText.substring(0, 200)}`);
      }
      
      return data;
    } catch (error) {
      console.error('API call failed:', error);
      throw error;
    }
  };

  const fetchDashboardStats = async () => {
    try {
      setLoading(prev => ({ ...prev, stats: true }));
      const response = await apiCall(`${API_ENDPOINTS.dashboard}?stats`);
      
      if (response && response.success) {
        setDashboardStats(response.stats);
      } else {
        throw new Error(response?.message || 'Failed to fetch dashboard stats');
      }
    } catch (error) {
      // If backend is unavailable, use mock data
      console.warn('Backend unavailable, using mock dashboard stats for development:', error.message);
      setDashboardStats(MOCK_DASHBOARD_STATS);
    } finally {
      setLoading(prev => ({ ...prev, stats: false }));
    }
  };

  const fetchFilteredAppointments = async (filter) => {
    try {
      setLoading(prev => ({ ...prev, appointments: true }));
      let endpoint = '';
      
      switch(filter) {
        case 'Today':
          endpoint = `${API_ENDPOINTS.dashboard}?appointments&today=1`;
          break;
        case 'Upcoming':
          endpoint = `${API_ENDPOINTS.dashboard}?appointments&upcoming=1`;
          break;
        case 'Last Month':
          endpoint = `${API_ENDPOINTS.dashboard}?appointments&last_month=1`;
          break;
        case 'Last Year':
          endpoint = `${API_ENDPOINTS.dashboard}?appointments&last_year=1`;
          break;
        default:
          endpoint = `${API_ENDPOINTS.dashboard}?appointments&today=1`;
      }
      
      const response = await apiCall(endpoint);
      
      if (response && response.success) {
        setFilteredAppointments(response.appointments || []);
        setShowDateAppointments(false);
      } else {
        throw new Error(response?.message || 'Failed to fetch filtered appointments');
      }
    } catch (error) {
      // If backend is unavailable, use mock data
      console.warn('Backend unavailable, using mock appointments for development:', error.message);
      setFilteredAppointments(MOCK_APPOINTMENTS);
      setShowDateAppointments(false);
    } finally {
      setLoading(prev => ({ ...prev, appointments: false }));
    }
  };

  const fetchDateAppointments = async (date) => {
    try {
      setLoading(prev => ({ ...prev, appointments: true }));
      
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(selectedDate).padStart(2, '0');
      const dateString = `${year}-${month}-${day}`;
      
      const response = await apiCall(`${API_ENDPOINTS.dashboard}?appointments&date=${dateString}`);
      
      if (response && response.success) {
        setSelectedDateAppointments(response.appointments || []);
      } else {
        throw new Error(response?.message || 'Failed to fetch date appointments');
      }
    } catch (error) {
      // If backend is unavailable, use mock data
      console.warn('Backend unavailable, using mock date appointments for development:', error.message);
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(selectedDate).padStart(2, '0');
      const dateString = `${year}-${month}-${day}`;
      setSelectedDateAppointments(MOCK_APPOINTMENTS.filter(apt => 
        apt.appointment_date === dateString
      ));
    } finally {
      setLoading(prev => ({ ...prev, appointments: false }));
    }
  };

  const handleDateClick = (day) => {
    if (!day) return;
    setSelectedDate(day);
    setShowDateAppointments(true);
    
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const dateObj = new Date(year, month, day);
    
    fetchDateAppointments(dateObj);
  };

  const fetchCalendarData = async (date) => {
    try {
      setLoading(prev => ({ ...prev, calendar: true }));
      
      const year = date.getFullYear();
      const month = date.getMonth() + 1;
      
      const response = await apiCall(`${API_ENDPOINTS.dashboard}?calendar&year=${year}&month=${month}`);
      
      if (response && response.success) {
        setCalendarData(response.calendar_data || {
          appointment_days: {},
          holiday_days: {}
        });
      } else {
        setCalendarData(MOCK_CALENDAR_DATA);
      }
    } catch (error) {
      // If backend is unavailable, use mock data
      console.warn('Backend unavailable, using mock calendar data for development:', error.message);
      setCalendarData(MOCK_CALENDAR_DATA);
    } finally {
      setLoading(prev => ({ ...prev, calendar: false }));
    }
  };

  const fetchServiceStats = async (category = 'Services Offered') => {
    try {
      setLoading(prev => ({ ...prev, services: true }));
      const response = await apiCall(`${API_ENDPOINTS.dashboard}?services&category=${encodeURIComponent(category)}`);
      
      if (response && response.success) {
        setServiceStats(response.services || []);
      } else {
        throw new Error(response?.message || 'Failed to fetch service stats');
      }
    } catch (error) {
      // If backend is unavailable, use mock data
      console.warn('Backend unavailable, using mock service stats for development:', error.message);
      setServiceStats(MOCK_SERVICE_STATS);
    } finally {
      setLoading(prev => ({ ...prev, services: false }));
    }
  };

  const navigateToPetProfile = (petId) => {
    if (!petId) {
      alert("Error: Pet ID not found");
      return;
    }
    
    console.log("Navigating to pet profile with ID:", petId);
    console.log("Current appointment data:", currentAppointment);
    
    navigate("/pet-profile", { 
      state: { 
        petId: petId,
        previousPath: '/dashboard',
        appointmentData: currentAppointment ? {
          appointment_id: currentAppointment.appointment_id,
          service: currentAppointment.service || currentAppointment.services,
          vet_assigned: currentAppointment.vet_assigned,
          total_price: currentAppointment.total_price,
          total_duration: currentAppointment.total_duration,
          appointment_date: currentAppointment.appointment_date,
          appointment_time: currentAppointment.appointment_time
        } : null
      } 
    });
  };

  useEffect(() => {
    const loadData = async () => {
      await Promise.all([
        fetchDashboardStats(),
        fetchFilteredAppointments('Today'),
        fetchServiceStats(selectedServiceCategory),
        fetchCalendarData(currentDate)
      ]);
    };
    loadData();
  }, []);

  useEffect(() => {
    fetchCalendarData(currentDate);
  }, [currentDate]);

  useEffect(() => {
    fetchServiceStats(selectedServiceCategory);
  }, [selectedServiceCategory]);

  useEffect(() => {
    fetchFilteredAppointments(selectedAppointmentFilter);
  }, [selectedAppointmentFilter]);

  useEffect(() => {
    if (selectedDate) {
      fetchDateAppointments(currentDate);
    }
  }, [selectedDate, currentDate]);

  useEffect(() => {
    if (currentAppointment) {
      setFormData({
        petName: currentAppointment.petName || currentAppointment.pet_name || "",
        petOwnerName: currentAppointment.petOwnerName || currentAppointment.pet_owner_name || "",
        vetAssigned: currentAppointment.vetAssigned || currentAppointment.vet_assigned || "",
        service: currentAppointment.service || currentAppointment.services || "",
        appointmentDate: currentAppointment.appointmentDate || currentAppointment.appointment_date || "",
        appointmentTime: currentAppointment.appointmentTime || currentAppointment.appointment_time || "",
        reasonForVisit: currentAppointment.reasonForVisit || "",
        status: currentAppointment.status || "Pending",
        notes: currentAppointment.notes || ""
      });
    }
  }, [currentAppointment]);

  const calculatePieChart = () => {
    const total = serviceStats.reduce((sum, service) => sum + service.count, 0);
    if (total === 0) return [];

    let currentAngle = -90;
    
    return serviceStats.map((service, index) => {
      const percentage = (service.count / total) * 100;
      const angle = (service.count / total) * 360;
      const startAngle = currentAngle;
      const endAngle = currentAngle + angle;
      
      currentAngle = endAngle;
      
      return {
        ...service,
        percentage: percentage.toFixed(1),
        startAngle,
        endAngle,
        color: PIE_COLORS[index % PIE_COLORS.length]
      };
    });
  };

  const createPieSlicePath = (startAngle, endAngle, radius = 100) => {
    const centerX = 120;
    const centerY = 120;
    
    const startRad = (startAngle * Math.PI) / 180;
    const endRad = (endAngle * Math.PI) / 180;
    
    const x1 = centerX + radius * Math.cos(startRad);
    const y1 = centerY + radius * Math.sin(startRad);
    const x2 = centerX + radius * Math.cos(endRad);
    const y2 = centerY + radius * Math.sin(endRad);
    
    const largeArc = endAngle - startAngle > 180 ? 1 : 0;
    
    return `M ${centerX} ${centerY} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`;
  };

  const pieData = calculatePieChart();

  const hasAppointments = (day) => {
    return calendarData.appointment_days && calendarData.appointment_days[day];
  };

  const hasHolidays = (day) => {
    return calendarData.holiday_days && calendarData.holiday_days[day];
  };

  const getDayClasses = (day) => {
    if (!day) return 'calendar-day empty';
    
    const baseClasses = ['calendar-day'];
    
    if (day === selectedDate) baseClasses.push('selected');
    if (isToday(day)) baseClasses.push('today');
    
    const hasAppt = hasAppointments(day);
    const hasHol = hasHolidays(day);
    
    if (hasAppt && hasHol) {
      baseClasses.push('has-both');
    } else if (hasAppt) {
      baseClasses.push('has-appointment');
    } else if (hasHol) {
      baseClasses.push('has-holiday');
    }
    
    return baseClasses.join(' ');
  };

  const getDayTooltip = (day) => {
    if (!day) return '';
    
    const tooltips = [];
    const appointmentInfo = hasAppointments(day);
    const holidayInfo = hasHolidays(day);
    
    if (appointmentInfo) {
      tooltips.push(`${appointmentInfo.count} appointment${appointmentInfo.count > 1 ? 's' : ''}`);
    }
    
    if (holidayInfo) {
      const holidayNames = holidayInfo.holidays.map(h => h.name).join(', ');
      tooltips.push(`Holiday: ${holidayNames}`);
    }
    
    return tooltips.join(' | ');
  };

  const navigateMonth = (direction) => {
    const newDate = new Date(currentDate);
    if (direction === 'prev') {
      newDate.setMonth(newDate.getMonth() - 1);
    } else {
      newDate.setMonth(newDate.getMonth() + 1);
    }
    setCurrentDate(newDate);
  };

  const getDaysInMonth = (year, month) => {
    return new Date(year, month + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (year, month) => {
    return new Date(year, month, 1).getDay();
  };

  const openViewModal = (appointment) => {
    console.log("Opening modal with appointment:", appointment);
    console.log("Pet ID:", appointment.pet_id);
    setCurrentAppointment(appointment);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setCurrentAppointment(null);
    setError(null);
  };

  const generateCalendarDays = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const daysInMonth = getDaysInMonth(year, month);
    const firstDay = getFirstDayOfMonth(year, month);
    
    const adjustedFirstDay = firstDay === 0 ? 6 : firstDay - 1;
    
    const days = [];
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(i);
    }
    
    const rows = [];
    let cells = [];
    
    for (let i = 0; i < adjustedFirstDay; i++) {
      cells.push(null);
    }
    
    days.forEach((day) => {
      cells.push(day);
      if (cells.length === 7) {
        rows.push(cells);
        cells = [];
      }
    });
    
    if (cells.length > 0) {
      while (cells.length < 7) {
        cells.push(null);
      }
      rows.push(cells);
    }
    
    return rows;
  };

  const calendarRows = generateCalendarDays();

  const formatMonth = (date) => {
    return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(date);
  };

  const isToday = (day) => {
    const today = new Date();
    return day === today.getDate() && 
           currentDate.getMonth() === today.getMonth() && 
           currentDate.getFullYear() === today.getFullYear();
  };

  const getCurrentTime = () => {
    const now = new Date();
    const options = { 
      weekday: 'long', 
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true 
    };
    return now.toLocaleDateString('en-US', options);
  };

  const formatDate = (dateString) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    return `${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}-${date.getFullYear()}`;
  };

  const formatTime = (timeString) => {
    if (!timeString) return "";
    
    if (timeString.includes(' - ')) {
      const [startTime, endTime] = timeString.split(' - ');
      return `${convertTo12Hour(startTime)} - ${convertTo12Hour(endTime)}`;
    }
    
    return convertTo12Hour(timeString);
  };

  const convertTo12Hour = (time) => {
    if (!time) return "";
    
    const [hours, minutes] = time.split(':');
    const hour = parseInt(hours, 10);
    const ampm = hour >= 12 ? 'pm' : 'am';
    const hour12 = hour % 12 || 12;
    
    return `${hour12}:${minutes} ${ampm}`;
  };

  const getDisplayedAppointments = () => {
    const appointments = showDateAppointments ? selectedDateAppointments : filteredAppointments;
    // Filter out appointments with status "Complete" or "Completed"
    return appointments.filter(appointment => {
      const status = (appointment.status || '').toLowerCase();
      return status !== 'complete' && status !== 'completed';
    });
  };

  const getAppointmentHeaderText = () => {
    if (showDateAppointments) {
      const year = currentDate.getFullYear();
      const month = currentDate.getMonth();
      const dateObj = new Date(year, month, selectedDate);
      return dateObj.toLocaleDateString('en-US', { 
        month: 'long', 
        day: 'numeric',
        year: 'numeric'
      });
    }
    return selectedAppointmentFilter;
  };

  return (
    <div className="dashboard-container">
      <div className="dashboard-header">
        <h1 className="dashboard-title">DASHBOARD</h1>
        <div className="dashboard-time">
          {getCurrentTime()}
        </div>
      </div>
      
      {error && (
        <div className="dashboard-error-alert">
          <div className="dashboard-error-content">
            <FiAlertCircle className="dashboard-error-icon" />
            <span className="dashboard-error-message">{error}</span>
            <button 
              className="dashboard-error-close" 
              onClick={() => setError(null)}
            >
              <FiX />
            </button>
          </div>
        </div>
      )}
      
      <div className="dashboard-content">
        <div className="dashboard-top-section">
        <div className="dash">
          <div className="calendar-section">
            <div className="calendar-header">
              <button className="nav-btn" onClick={() => navigateMonth('prev')}>
                <FiChevronLeft />
              </button>
              <h2 className="calendar-title">{formatMonth(currentDate)}</h2>
              <button className="nav-btn" onClick={() => navigateMonth('next')}>
                <FiChevronRight />
              </button>
            </div>
            
            <div className="calendar-grid">
              <div className="weekdays-row">
                <div className="weekday">Mo</div>
                <div className="weekday">Tu</div>
                <div className="weekday">We</div>
                <div className="weekday">Th</div>
                <div className="weekday">Fr</div>
                <div className="weekday">Sa</div>
                <div className="weekday">Su</div>
              </div>
              
              {calendarRows.map((row, rowIndex) => (
                <div key={`row-${rowIndex}`} className="calendar-row">
                  {row.map((day, colIndex) => (
                    <div 
                      key={`cell-${rowIndex}-${colIndex}`} 
                      className={getDayClasses(day)}
                      onClick={() => handleDateClick(day)}
                      title={getDayTooltip(day)}
                    >
                      <span className="calendar-day-number">{day}</span>
                      {day && (hasAppointments(day) || hasHolidays(day)) && (
                        <div className="calendar-indicators">
                          {hasAppointments(day) && (
                            <span className="appointment-indicator">•</span>
                          )}
                          {hasHolidays(day) && (
                            <span className="holiday-indicator">★</span>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
          
          <div className="chart-section-full">
            <div className="chart-header">
              <h3 className="section-title">Total Number of Availed Service</h3>
              <div className="filter-container">
                <button 
                  className="filter-btn"
                  onClick={() => setIsFilterDropdownOpen(!isFilterDropdownOpen)}
                >
                  {selectedServiceCategory} <FiChevronDown />
                </button>
                {isFilterDropdownOpen && (
                  <div className="filter-menu">
                    {['Services Offered', 'Laboratory Services'].map(category => (
                      <div 
                        key={category} 
                        className={`filter-item ${category === selectedServiceCategory ? 'selected' : ''}`}
                        onClick={() => {
                          setSelectedServiceCategory(category);
                          setIsFilterDropdownOpen(false);
                        }}
                      >
                        {category}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            
            <div className="pie-chart-container">
              {loading.services ? (
                <div className="loading-chart">Loading services...</div>
              ) : serviceStats.length > 0 ? (
                <>
                  <svg className="pie-chart-svg" viewBox="0 0 240 240">
                    {pieData.map((slice, index) => (
                      <g key={slice.id}>
                        <path
                          d={createPieSlicePath(slice.startAngle, slice.endAngle)}
                          fill={slice.color}
                          className="pie-slice"
                        />
                      </g>
                    ))}
                  </svg>
                  <div className="pie-legend">
                    {pieData.map((slice) => (
                      <div key={slice.id} className="legend-item">
                        <div 
                          className="legend-color" 
                          style={{ backgroundColor: slice.color }}
                        ></div>
                        <div className="legend-text">
                          <span className="legend-name">{slice.name}</span>
                          <span className="legend-value">{slice.count} ({slice.percentage}%)</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="no-services">No services found</div>
              )}
            </div>
          </div>
        </div>
        </div>
          
          <div className="stats-and-appointments-section">
            <div className="stats-cards-row">
              <div className="stats-card">
                <div className="stats-label">Total No. of Pets</div>
                <div className="stats-value">
                  {loading.stats ? 'Loading...' : dashboardStats.total_pets}
                </div>
              </div>
              
              <div className="stats-card">
                <div className="stats-label">Total No. of Appointments</div>
                <div className="stats-value">
                  {loading.stats ? 'Loading...' : dashboardStats.total_appointments}
                </div>
              </div>
            </div>
            
            <div className="appointments-summary-section">
              <div className="appointments-header">
                <div className="appointments-title-row">
                  <h3>Appointment Summary</h3>
                  <div className="filter-container">
                    <button 
                      className="today-filter"
                      onClick={() => setIsAppointmentFilterOpen(!isAppointmentFilterOpen)}
                    >
                      <span>{getAppointmentHeaderText()}</span>
                      <FiChevronDown />
                    </button>
                    {isAppointmentFilterOpen && (
                      <div className="appointment-filter-menu">
                        {['Today', 'Upcoming', 'Last Month', 'Last Year'].map(filter => (
                          <div 
                            key={filter} 
                            className={`filter-item ${filter === selectedAppointmentFilter ? 'selected' : ''}`}
                            onClick={() => {
                              setSelectedAppointmentFilter(filter);
                              setIsAppointmentFilterOpen(false);
                              setShowDateAppointments(false);
                              fetchFilteredAppointments(filter);
                            }}
                          >
                            {filter}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="appointments-list">
                {loading.appointments ? (
                  <div className="loading-appointments">Loading appointments...</div>
                ) : getDisplayedAppointments().length > 0 ? (
                  getDisplayedAppointments().map(appointment => (
                    <div key={appointment.appointment_id} className="appointment-card">
                      <div className="appointment-info">
                        <div className="appointment-header-row">
                          <div className="appointment-service">{appointment.service}</div>
                        </div>
                        <div className="appointment-details">
                          <div><strong>Pet Name:</strong> {appointment.pet_name}</div>
                          <div><strong>Pet Owner Name:</strong> {appointment.pet_owner_name}</div>
                          <div className="appointment-time">{formatTime(appointment.appointment_time)}</div>
                          <div className="appointment-date">{formatDate(appointment.appointment_date)}</div>
                        </div>
                      </div>
                      <button 
                        className="see-details-btn" 
                        onClick={() => openViewModal(appointment)}
                      >
                        See Details
                      </button>
                    </div>
                  ))
                ) : (
                  <div className="no-appointments">No appointments found</div>
                )}
              </div>
            </div>
          </div>
        </div>
        
      
      {isModalOpen && currentAppointment && (
        <div className="modal-overlay-dh">
          <div className="modal-dh">
            <div className="modal-header-dh">
              <h2>APPOINTMENT DETAILS</h2>
              <button className="modal-close" onClick={closeModal}>
                <FiX />
              </button>
            </div>
            
            <div className="modal-body">
              <div className="form-row-1">
                <div className="form-group-d">
                  <label>Pet Name</label>
                  <input type="text" value={formData.petName} readOnly className="input-readonly" />
                </div>
                
                <div className="form-group-d">
                  <label>Pet Owner Name</label>
                  <input type="text" value={formData.petOwnerName} readOnly className="input-readonly" />
                </div>
              </div>
              
              <div className="form-row-1">
                <div className="form-group-d">
                  <label>Vet Assigned</label>
                  <input type="text" value={formData.vetAssigned || "Not assigned"} readOnly className="input-readonly" />
                </div>
                
                <div className="form-group-d">
                  <label>Service</label>
                  <input type="text" value={formData.service} readOnly className="input-readonly" />
                </div>
              </div>
              
              <div className="form-row-1">
                <div className="form-group-d">
                  <label>Appointment Date</label>
                  <input type="text" value={formatDate(formData.appointmentDate)} readOnly className="input-readonly" />
                </div>
                
                <div className="form-group-d">
                  <label>Appointment Time</label>
                  <input type="text" value={formatTime(formData.appointmentTime)} readOnly className="input-readonly" />
                </div>
              </div>
              
              <div className="form-row-1">
                <div className="form-group-d">
                  <label>Total Price</label>
                  <input type="text" value={`₱${currentAppointment.total_price || 0}`} readOnly className="input-readonly" />
                </div>
                
                <div className="form-group-d">
                  <label>Status</label>
                  <input type="text" value={formData.status} readOnly className={`input-readonly status-${formData.status.toLowerCase()}`} />
                </div>
              </div>
              
              <div className="form-group-d">
                <label>Notes</label>
                <textarea value={formData.notes} readOnly className="textarea-readonly" placeholder="No notes available" />
              </div>
            </div>
            
            <div className="modal-footer-dh">
              {selectedAppointmentFilter !== 'Upcoming' && currentAppointment && currentAppointment.pet_id ? (
                <button 
                  className="profile-btn-dh" 
                  onClick={() => navigateToPetProfile(currentAppointment.pet_id)}
                >
                  <FiUser /> View Pet Profile
                </button>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;