import React, { useState, useEffect, useRef } from "react";
import "./Notification.css";
import { FiBell, FiX, FiCheck, FiClock, FiCalendar, FiUser, FiRefreshCw } from "react-icons/fi";

// API Configuration - HOSTED VERSION
const API_BASE_URL = 'http://animalandiasmartcare.com/backend';

// Mock data for offline/development use
const MOCK_NOTIFICATIONS = [
  {
    notification_id: 1,
    type: 'appointment',
    title: 'New Appointment Request',
    message: 'John Doe has requested an appointment for Max',
    pet_name: 'Max',
    appointment_id: 1,
    appointment_status: 'Pending',
    appointment_date: new Date().toISOString().split('T')[0],
    appointment_time: '10:00',
    total_duration: 15, // 15 minutes - will auto-approve
    is_read: 'no',
    created_at: new Date(Date.now() - 300000).toISOString()
  },
  {
    notification_id: 2,
    type: 'appointment',
    title: 'New Appointment Request',
    message: 'Jane Smith has requested an appointment for Luna',
    pet_name: 'Luna',
    appointment_id: 2,
    appointment_status: 'Pending',
    appointment_date: new Date(Date.now() + 86400000).toISOString().split('T')[0],
    appointment_time: '14:00',
    total_duration: 30, // 30 minutes - will NOT auto-approve (exceeds 15)
    is_read: 'no',
    created_at: new Date(Date.now() - 1800000).toISOString()
  },
  {
    notification_id: 3,
    type: 'appointment',
    title: 'Appointment Confirmed',
    message: 'Appointment for Buddy has been confirmed',
    pet_name: 'Buddy',
    appointment_id: 3,
    appointment_status: 'Confirmed',
    appointment_date: new Date(Date.now() + 172800000).toISOString().split('T')[0],
    appointment_time: '09:00',
    is_read: 'yes',
    created_at: new Date(Date.now() - 3600000).toISOString()
  },
  {
    notification_id: 4,
    type: 'appointment',
    title: 'Appointment Completed',
    message: 'Appointment for Whiskers has been completed',
    pet_name: 'Whiskers',
    appointment_id: 4,
    appointment_status: 'Completed',
    appointment_date: new Date(Date.now() - 86400000).toISOString().split('T')[0],
    appointment_time: '11:00',
    is_read: 'yes',
    created_at: new Date(Date.now() - 7200000).toISOString()
  }
];

function Notification() {
  const [notifications, setNotifications] = useState([]);
  const [isExpanded, setIsExpanded] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastFetchTime, setLastFetchTime] = useState(null);
  const [countdowns, setCountdowns] = useState({});
  
  const intervalRef = useRef(null);
  const timeoutRefs = useRef({});
  const countdownIntervals = useRef({});
  const previousNotificationIds = useRef([]);
  const dismissedNotificationIds = useRef(new Set()); // Track dismissed notifications
  const MAX_CONCURRENT_TIMERS = 8; // Maximum number of concurrent auto-approve timers

  // Fetch notifications from API
  const fetchNotifications = async (isManual = false) => {
    try {
      if (isManual) setIsRefreshing(true);
      
      const response = await fetch(`${API_BASE_URL}/notification_api.php?timestamp=${Date.now()}`);
      const data = await response.json();
      
      if (data.success) {
        const newNotifications = data.notifications || [];
        
        // Detect truly NEW notifications
        const newIds = newNotifications.map(n => n.notification_id);
        const genuinelyNew = newNotifications.filter(
          n => !previousNotificationIds.current.includes(n.notification_id) && 
               n.is_read === 'no'
        );
        
        // If there are new pending appointments, start timers (only for ≤15min duration)
        if (genuinelyNew.length > 0) {
          console.log(`🔔 ${genuinelyNew.length} NEW notification(s) detected!`);
          
          genuinelyNew.forEach(async (notification) => {
            if (notification.type === 'appointment' && 
                notification.appointment_status === 'Pending') {
              await checkDurationAndStartTimer(notification);
            }
          });
        }
        
        // Update previous IDs
        previousNotificationIds.current = newIds;
        
        // Update state
        setNotifications(newNotifications);
        
        // Count unread
        const unread = newNotifications.filter(n => n.is_read === 'no').length;
        setUnreadCount(unread);
        
        setLastFetchTime(new Date());
      }
    } catch (error) {
      // If backend is unavailable, use mock data
      console.warn('Backend unavailable, using mock notifications for development:', error.message);
      
      // Filter out dismissed notifications from mock data
      const filteredMockNotifications = MOCK_NOTIFICATIONS.filter(
        n => !dismissedNotificationIds.current.has(n.notification_id)
      );
      
      // Preserve current read state from existing notifications
      const newNotifications = filteredMockNotifications.map(mockNotif => {
        const existingNotif = notifications.find(n => n.notification_id === mockNotif.notification_id);
        if (existingNotif) {
          // Preserve the current state (read/unread) from existing notifications
          return { ...mockNotif, is_read: existingNotif.is_read };
        }
        return mockNotif;
      });
      
      // Detect truly NEW notifications
      const newIds = newNotifications.map(n => n.notification_id);
      const genuinelyNew = newNotifications.filter(
        n => !previousNotificationIds.current.includes(n.notification_id) && 
             n.is_read === 'no'
      );
      
      // If there are new pending appointments, start timers (only for ≤15min duration)
      if (genuinelyNew.length > 0) {
        console.log(`🔔 ${genuinelyNew.length} NEW notification(s) detected!`);
        
        genuinelyNew.forEach(async (notification) => {
          if (notification.type === 'appointment' && 
              notification.appointment_status === 'Pending') {
            await checkDurationAndStartTimer(notification);
          }
        });
      }
      
      // Update previous IDs
      previousNotificationIds.current = newIds;
      
      // Update state
      setNotifications(newNotifications);
      
      // Count unread
      const unread = newNotifications.filter(n => n.is_read === 'no').length;
      setUnreadCount(unread);
      
      setLastFetchTime(new Date());
    } finally {
      if (isManual) {
        setTimeout(() => setIsRefreshing(false), 500);
      }
    }
  };

  // Count active timers
  const getActiveTimerCount = () => {
    return Object.keys(timeoutRefs.current).length;
  };

  // Fetch appointment details to get duration
  const fetchAppointmentDetails = async (appointmentId) => {
    try {
      const response = await fetch(`${API_BASE_URL}/appointment_api.php?id=${appointmentId}`);
      const data = await response.json();
      
      if (data.success && data.appointment) {
        return data.appointment;
      }
      return null;
    } catch (error) {
      // If backend is unavailable, use mock data
      console.warn('Backend unavailable, using mock appointment details:', error.message);
      
      // Mock appointment details based on appointment_id
      const mockAppointments = {
        1: { total_duration: 15, appointment_date: new Date().toISOString().split('T')[0], appointment_time: '10:00' },
        2: { total_duration: 30, appointment_date: new Date(Date.now() + 86400000).toISOString().split('T')[0], appointment_time: '14:00' },
        3: { total_duration: 10, appointment_date: new Date(Date.now() + 172800000).toISOString().split('T')[0], appointment_time: '09:00' },
        4: { total_duration: 45, appointment_date: new Date(Date.now() - 86400000).toISOString().split('T')[0], appointment_time: '11:00' }
      };
      
      return mockAppointments[appointmentId] || null;
    }
  };

  // Fetch appointments by date and time to check for conflicts
  const fetchAppointmentsByDateTime = async (date, time) => {
    try {
      const response = await fetch(`${API_BASE_URL}/appointment_api.php`);
      const data = await response.json();
      
      if (data.success && data.appointments) {
        // Filter appointments by same date and time
        const sameDateTimeAppointments = data.appointments.filter(apt => {
          // Normalize time format for comparison (handle "09:00", "09:00 - 10:00", "9:00 AM", etc.)
          const aptTime = apt.appointment_time ? apt.appointment_time.split(' - ')[0].trim() : '';
          const compareTime = time ? time.split(' - ')[0].trim() : '';
          
          // Normalize times to 24-hour format for comparison
          const normalizeTime = (timeStr) => {
            if (!timeStr) return '';
            let t = timeStr.replace(/AM|am|PM|pm/gi, '').trim();
            const [hours, minutes] = t.split(':');
            let h = parseInt(hours, 10);
            const m = minutes ? parseInt(minutes, 10) : 0;
            
            // Check if original had PM
            if (timeStr.toUpperCase().includes('PM') && h !== 12) {
              h += 12;
            } else if (timeStr.toUpperCase().includes('AM') && h === 12) {
              h = 0;
            }
            
            return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
          };
          
          return apt.appointment_date === date && normalizeTime(aptTime) === normalizeTime(compareTime);
        });
        
        return sameDateTimeAppointments;
      }
      return [];
    } catch (error) {
      // If backend is unavailable, use mock data
      console.warn('Backend unavailable, using mock appointments for date/time check:', error.message);
      
      // Filter mock appointments by date and time
      const sameDateTimeAppointments = MOCK_NOTIFICATIONS.filter(notif => {
        if (!notif.appointment_date || !notif.appointment_time) return false;
        const notifTime = notif.appointment_time.split(' - ')[0].trim();
        const compareTime = time ? time.split(' - ')[0].trim() : '';
        return notif.appointment_date === date && notifTime === compareTime;
      }).map(notif => ({
        appointment_id: notif.appointment_id,
        status: notif.appointment_status
      }));
      
      return sameDateTimeAppointments;
    }
  };

  // Check if appointment duration is 15 minutes or less
  const checkDurationAndStartTimer = async (notification) => {
    // Check if we've reached the maximum concurrent timers
    const activeTimerCount = getActiveTimerCount();
    if (activeTimerCount >= MAX_CONCURRENT_TIMERS) {
      console.log(`⏸️ Maximum concurrent timers (${MAX_CONCURRENT_TIMERS}) reached. Skipping notification #${notification.notification_id}`);
      return false;
    }

    // Check if duration is available in notification
    let duration = notification.total_duration || notification.duration;
    let appointmentDate = notification.appointment_date;
    let appointmentTime = notification.appointment_time;
    
    // If duration not in notification, fetch appointment details
    if (!duration && notification.appointment_id) {
      console.log(`📋 Fetching appointment details for #${notification.appointment_id} to check duration...`);
      const appointmentDetails = await fetchAppointmentDetails(notification.appointment_id);
      
      if (appointmentDetails) {
        duration = appointmentDetails.total_duration || appointmentDetails.duration;
        appointmentDate = appointmentDetails.appointment_date || appointmentDate;
        appointmentTime = appointmentDetails.appointment_time || appointmentTime;
      }
    }

    // Check if duration is 15 minutes or less
    if (duration && duration > 15) {
      console.log(`⏸️ Appointment #${notification.appointment_id} has duration ${duration} minutes (exceeds 15 minutes). Auto-approve skipped.`);
      return false;
    }

    // If no duration found, skip auto-approve (safety measure)
    if (!duration) {
      console.log(`⚠️ No duration found for appointment #${notification.appointment_id}. Auto-approve skipped.`);
      return false;
    }

    // Check if there are other appointments with the same date and time
    if (!appointmentDate || !appointmentTime) {
      console.log(`⚠️ Missing date or time for appointment #${notification.appointment_id}. Auto-approve skipped.`);
      return false;
    }

    console.log(`🔍 Checking for appointments with same date (${appointmentDate}) and time (${appointmentTime})...`);
    const sameDateTimeAppointments = await fetchAppointmentsByDateTime(appointmentDate, appointmentTime);
    
    // Filter out the current appointment to check for OTHER appointments with same date/time
    const otherSameDateTimeAppointments = sameDateTimeAppointments.filter(apt => 
      apt.appointment_id !== notification.appointment_id
    );

    // Count how many are already approved (excluding current appointment)
    const approvedCount = otherSameDateTimeAppointments.filter(apt => 
      apt.status === 'Approved'
    ).length;

    console.log(`📊 Found ${sameDateTimeAppointments.length} appointment(s) with same date/time (${otherSameDateTimeAppointments.length} others). ${approvedCount} already approved.`);

    // Check if there are OTHER appointments with same date and time (excluding current)
    const hasSameDateTime = otherSameDateTimeAppointments.length > 0;
    
    if (!hasSameDateTime) {
      console.log(`⏸️ No other appointments found with same date and time. Auto-approve skipped (requires same date/time appointments).`);
      return false;
    }

    // Check if 5 or more appointments are already approved for this date/time
    if (approvedCount >= 5) {
      console.log(`⏸️ Already ${approvedCount} appointment(s) approved for this date/time (limit: 5). Auto-approve skipped.`);
      return false;
    }

    // Duration is 15 minutes or less, has same date/time appointments, and less than 5 approved - start timer
    console.log(`✅ Appointment #${notification.appointment_id} meets all criteria (duration: ${duration}min, same date/time exists, approved count: ${approvedCount}/5). Starting auto-approve timer.`);
    startAutoApproveTimer(notification);
    return true;
  };

  // Start auto-approve timer with countdown
  const startAutoApproveTimer = (notification) => {
    const notifId = notification.notification_id;
    
    // Clear existing timers
    if (timeoutRefs.current[notifId]) {
      clearTimeout(timeoutRefs.current[notifId]);
    }
    if (countdownIntervals.current[notifId]) {
      clearInterval(countdownIntervals.current[notifId]);
    }

    // Initialize countdown at 10 seconds
    setCountdowns(prev => ({ ...prev, [notifId]: 10 }));

    // Update countdown every second
    let secondsLeft = 10;
    countdownIntervals.current[notifId] = setInterval(() => {
      secondsLeft--;
      setCountdowns(prev => ({ ...prev, [notifId]: secondsLeft }));
      
      if (secondsLeft <= 0) {
        clearInterval(countdownIntervals.current[notifId]);
      }
    }, 1000);

    // Auto-approve after 10 seconds
    timeoutRefs.current[notifId] = setTimeout(() => {
      console.log(`✅ Auto-approving appointment #${notification.appointment_id}`);
      autoApproveAppointment(notification);
    }, 10000);
  };

  // Auto-approve appointment
  const autoApproveAppointment = async (notification) => {
    if (!notification.appointment_id) return;

    try {
      console.log(`📤 Sending approval request for appointment #${notification.appointment_id}`);
      
      // Update appointment status to Approved
      const appointmentResponse = await fetch(
        `${API_BASE_URL}/appointment_api.php?id=${notification.appointment_id}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ status: 'Approved' })
        }
      );

      const appointmentData = await appointmentResponse.json();

      if (appointmentData.success) {
        console.log(`✅ Appointment #${notification.appointment_id} approved successfully`);
        
        // Mark notification as read
        await markAsRead(notification.notification_id);
        
        // Clean up timers
        cleanupTimers(notification.notification_id);
        
        // Mark as dismissed so it won't reappear
        dismissedNotificationIds.current.add(notification.notification_id);
        
        // Remove from notifications list
        setNotifications(prev => 
          prev.filter(n => n.notification_id !== notification.notification_id)
        );
        
        // Update unread count
        setUnreadCount(prev => Math.max(0, prev - 1));
        
        // Force immediate refresh (but dismissed notifications won't reappear)
        setTimeout(() => fetchNotifications(), 500);
        
      } else {
        console.error('Failed to approve appointment:', appointmentData.message);
      }
    } catch (error) {
      console.error('Error auto-approving appointment:', error);
    }
  };

  // Clean up timers
  const cleanupTimers = (notificationId) => {
    if (timeoutRefs.current[notificationId]) {
      clearTimeout(timeoutRefs.current[notificationId]);
      delete timeoutRefs.current[notificationId];
    }
    if (countdownIntervals.current[notificationId]) {
      clearInterval(countdownIntervals.current[notificationId]);
      delete countdownIntervals.current[notificationId];
    }
    setCountdowns(prev => {
      const newCountdowns = { ...prev };
      delete newCountdowns[notificationId];
      return newCountdowns;
    });
  };

  // Mark notification as read
  const markAsRead = async (notificationId) => {
    // Update local state immediately (works with mock data)
    setNotifications(prev =>
      prev.map(n =>
        n.notification_id === notificationId
          ? { ...n, is_read: 'yes' }
          : n
      )
    );
    
    setUnreadCount(prev => Math.max(0, prev - 1));
    
    // Also try to update on backend (will fail gracefully with mock data)
    try {
      const response = await fetch(
        `${API_BASE_URL}/notification_api.php?id=${notificationId}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ is_read: 'yes' })
        }
      );

      const data = await response.json();
      
      if (data.success) {
        console.log('Notification marked as read on backend');
      }
    } catch (error) {
      // Backend unavailable - local state already updated, so this is fine
      console.warn('Backend unavailable, notification state updated locally:', error.message);
    }
  };

  // Dismiss notification (cancel auto-approve)
  const dismissNotification = async (notificationId) => {
    console.log(`❌ Dismissing notification #${notificationId}`);
    
    cleanupTimers(notificationId);
    
    // Add to dismissed set so it won't reappear
    dismissedNotificationIds.current.add(notificationId);
    
    // Mark as read and remove from notifications immediately
    await markAsRead(notificationId);
    
    // Remove from notifications list immediately
    setNotifications(prev => 
      prev.filter(n => n.notification_id !== notificationId)
    );
    
    // Update unread count
    setUnreadCount(prev => Math.max(0, prev - 1));
  };

  // Manual approve
  const handleApprove = async (notification) => {
    console.log(`👆 Manual approve for appointment #${notification.appointment_id}`);
    
    cleanupTimers(notification.notification_id);
    await autoApproveAppointment(notification);
  };

  // Manual refresh
  const handleManualRefresh = () => {
    console.log('🔄 Manual refresh triggered');
    fetchNotifications(true);
  };

  // Format date
  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
    });
  };

  // Initial fetch and polling
  useEffect(() => {
    console.log('🚀 Notification system initialized');
    fetchNotifications();
    
    // Poll every 3 seconds
    intervalRef.current = setInterval(() => {
      fetchNotifications();
    }, 3000);

    return () => {
      console.log('🛑 Notification system cleanup');
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
      
      // Clear all timers
      Object.values(timeoutRefs.current).forEach(timeout => {
        clearTimeout(timeout);
      });
      Object.values(countdownIntervals.current).forEach(interval => {
        clearInterval(interval);
      });
    };
  }, []);

  // Filter for unread notifications
  const unreadNotifications = notifications.filter(n => n.is_read === 'no');

  return (
    <div className="notification-container">
      {/* Notification Bell Icon */}
      <div 
        className="notification-bell"
        onClick={() => setIsExpanded(!isExpanded)}
        title={`${unreadCount} unread notification(s)`}
      >
        <FiBell className="bell-icon" />
        {unreadCount > 0 && (
          <span className="notification-badge">{unreadCount}</span>
        )}
      </div>

      {/* Notification Bubbles (Auto-display for unread) */}
      <div className="notification-bubbles">
        {unreadNotifications.slice(0, 3).map((notification) => (
          <div 
            key={notification.notification_id}
            className={`notification-bubble ${notification.type}`}
          >
            <div className="bubble-header">
              <div className="bubble-icon">
                {notification.type === 'appointment' ? (
                  <FiCalendar />
                ) : (
                  <FiBell />
                )}
              </div>
              <button
                className="bubble-close"
                onClick={() => dismissNotification(notification.notification_id)}
                title="Dismiss"
              >
                <FiX />
              </button>
            </div>

            <div className="bubble-content">
              <h4 className="bubble-title">{notification.title}</h4>
              <p className="bubble-message">{notification.message}</p>
              
              {notification.pet_name && (
                <div className="bubble-details">
                  <FiUser className="detail-icon" />
                  <span>{notification.pet_name}</span>
                </div>
              )}
              
              {notification.appointment_date && (
                <div className="bubble-details">
                  <FiCalendar className="detail-icon" />
                  <span>
                    {new Date(notification.appointment_date).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric'
                    })}
                    {notification.appointment_time && ` at ${notification.appointment_time}`}
                  </span>
                </div>
              )}

              {notification.appointment_status === 'Pending' && (
                <div className="bubble-actions">
                  <button
                    className="approve-btn"
                    onClick={() => handleApprove(notification)}
                  >
                    <FiCheck /> Approve Now
                  </button>
                  
                  {/* Countdown Timer */}
                  {countdowns[notification.notification_id] !== undefined && (
                    <div className="countdown-container">
                      <div className="countdown-bar-wrapper">
                        <div 
                          className="countdown-bar"
                          style={{
                            width: `${(countdowns[notification.notification_id] / 10) * 100}%`,
                            transition: 'width 1s linear'
                          }}
                        />
                      </div>
                      <div className="countdown-text">
                        <FiClock />
                        <span>Auto-approving in {countdowns[notification.notification_id]}s</span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Expanded Notification Panel */}
      {isExpanded && (
        <div className="notification-panel">
          <div className="panel-header">
            <h3>Notifications</h3>
            <div className="panel-header-actions">
              <button 
                className="panel-close"
                onClick={() => setIsExpanded(false)}
              >
                <FiX />
              </button>
            </div>
          </div>

          <div 
            className="panel-content"
            style={{
              maxHeight: '500px',
              overflowY: 'auto',
              overflowX: 'hidden'
            }}
          >
            {notifications.length === 0 ? (
              <div className="empty-notifications">
                <FiBell className="empty-icon" />
                <p>No notifications</p>
              </div>
            ) : (
              notifications.map((notification) => (
                <div
                  key={notification.notification_id}
                  className={`notification-item ${notification.is_read === 'no' ? 'unread' : ''}`}
                >
                  <div className="item-icon">
                    {notification.type === 'appointment' ? (
                      <FiCalendar />
                    ) : (
                      <FiBell />
                    )}
                  </div>

                  <div className="item-content">
                    <h4>{notification.title}</h4>
                    <p>{notification.message}</p>
                    
                    {notification.pet_name && (
                      <span className="item-detail">
                        Pet: {notification.pet_name}
                      </span>
                    )}
                    
                    <span className="item-time">
                      {formatDate(notification.created_at)}
                    </span>
                  </div>

                  {notification.is_read === 'no' && (
                    <button
                      className="item-dismiss"
                      onClick={() => dismissNotification(notification.notification_id)}
                      title="Mark as read"
                    >
                      <FiX />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default Notification;