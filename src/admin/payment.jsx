import React, { useState, useEffect } from "react";
import "./Payment.css";
import { FiFilter, FiUpload, FiChevronDown, FiX, FiEye, FiDollarSign, FiPlus, FiTrash, FiFile, FiFileText, FiDownload, FiAlertCircle, FiCalendar, FiClock, FiCheckCircle } from "react-icons/fi";
import { BsCashStack } from "react-icons/bs";
import { MdClose } from "react-icons/md";
import animalandiaLogo from '/src/assets/animalandialogo.png';

// API Configuration - UPDATED FOR HOSTED ENVIRONMENT
const API_BASE_URL = 'http://animalandiasmartcare.com/backend';
const API_ENDPOINTS = {
  payments: `${API_BASE_URL}/payment_api.php`,
  appointments: `${API_BASE_URL}/payment_api.php?appointments`
};

// Mock data for offline/development use
const MOCK_APPOINTMENTS = [
  {
    appointment_id: 1,
    pet_id: 1,
    pet_name: "Max",
    pet_owner_name: "John Doe",
    service: "General Consultation (500.00)",
    services: "General Consultation (500.00)",
    total_cost: 500,
    appointment_status: "Completed",
    status: "Unpaid",
    record_type: "Appointment",
    date_of_visit: new Date().toISOString().split('T')[0],
    vet_assigned: "Maria Cruz Santos"
  },
  {
    appointment_id: 2,
    pet_id: 2,
    pet_name: "Luna",
    pet_owner_name: "Jane Smith",
    service: "Vaccination (800.00)",
    services: "Vaccination (800.00)",
    total_cost: 800,
    appointment_status: "Completed",
    status: "Unpaid",
    record_type: "Appointment",
    date_of_visit: new Date().toISOString().split('T')[0],
    vet_assigned: "Maria Cruz Santos"
  },
  {
    appointment_id: 3,
    pet_id: 3,
    pet_name: "Buddy",
    pet_owner_name: "Robert Johnson",
    service: "Blood Test (1200.00)",
    services: "Blood Test (1200.00)",
    total_cost: 1200,
    appointment_status: "Completed",
    status: "Paid",
    record_type: "Appointment",
    date_of_visit: new Date(Date.now() - 86400000).toISOString().split('T')[0],
    vet_assigned: "John Michael Reyes"
  },
  {
    appointment_id: 4,
    pet_id: 4,
    pet_name: "Whiskers",
    pet_owner_name: "Maria Garcia",
    service: "Dental Cleaning (1500.00)",
    services: "Dental Cleaning (1500.00)",
    total_cost: 1500,
    appointment_status: "Completed",
    status: "Unpaid",
    record_type: "Walk-in",
    date_of_visit: new Date().toISOString().split('T')[0],
    vet_assigned: "Not Assigned"
  }
];

function Payment() {
  // State for appointments and payments data
  const [appointments, setAppointments] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // State for modal control
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState('pdf');
  const [currentTreatment, setCurrentTreatment] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterOption, setFilterOption] = useState("");
  const [selectedMonth, setSelectedMonth] = useState("");
  const [selectedYear, setSelectedYear] = useState("");
  const [selectedService, setSelectedService] = useState("");
  const [modalError, setModalError] = useState("");
  const [change, setChange] = useState("0.00");
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
  const [isWarningModalOpen, setIsWarningModalOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [warningMessage, setWarningMessage] = useState("");
  
  // Form state
  const [formData, setFormData] = useState({
    appointment_id: "",
    pet_id: "",
    pet_name: "",
    pet_owner_name: "",
    services: "",
    total_cost: "0",
    amount_paid: "0",
    payment_date: new Date().toISOString().split('T')[0],
    status: "Unpaid",
    notes: "",
    date_of_visit: "",
    record_type: "Appointment"
  });

  // API call helper function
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

  // Test API connection
  const testAPIConnection = async () => {
    try {
      const response = await apiCall(`${API_ENDPOINTS.payments}?test`);
      console.log('Payment API Connection Test:', response);
      return response.success;
    } catch (error) {
      console.error('Payment API Connection Test Failed:', error);
      throw new Error(`Cannot connect to Payment API. Error: ${error.message}`);
    }
  };

  // Fetch appointments for payment (only COMPLETED appointments and walk-ins)
  const fetchAppointments = async (isBackgroundRefresh = false) => {
    try {
      // Only show loading state if it's not a background refresh
      if (!isBackgroundRefresh) {
        setLoading(true);
      }
      setError(null);
      
      console.log('Fetching completed appointments and walk-ins for payment...');
      await testAPIConnection();
      
      const response = await apiCall(API_ENDPOINTS.appointments);
      
      if (response && response.success) {
        const filteredRecords = (response.appointments || []).filter(record => {
          console.log(`Record ${record.appointment_id}:`, {
            type: record.record_type,
            appointmentStatus: record.appointment_status,
            paymentStatus: record.status
          });
          
          if (record.record_type === 'Walk-in') {
            return true;
          }
          
          if (record.record_type === 'Appointment' || !record.record_type) {
            return record.appointment_status === 'Completed';
          }
          
          return false;
        });
        
        console.log('Total records fetched:', response.appointments.length);
        console.log('Filtered records (Completed appointments + Walk-ins):', filteredRecords.length);
        console.log('Filtered records:', filteredRecords);
        
        setAppointments(filteredRecords);
      } else {
        throw new Error(response?.message || 'Failed to fetch appointments');
      }
    } catch (error) {
      // If backend is unavailable, use mock data
      console.warn('Backend unavailable, using mock appointments for development:', error.message);
      const filteredRecords = MOCK_APPOINTMENTS.filter(record => {
        if (record.record_type === 'Walk-in') {
          return true;
        }
        if (record.record_type === 'Appointment' || !record.record_type) {
          return record.appointment_status === 'Completed';
        }
        return false;
      });
      setAppointments(filteredRecords);
      setError(null); // Clear error so UI shows data
    } finally {
      // Only hide loading state if it's not a background refresh
      if (!isBackgroundRefresh) {
        setLoading(false);
      }
    }
  };

  // Load data on component mount
  useEffect(() => {
    fetchAppointments();
    
    // Auto-refresh payments every 30 seconds to detect new data
    const refreshInterval = setInterval(() => {
      console.log('Auto-refreshing payments...');
      fetchAppointments(true); // Pass true to indicate background refresh
    }, 30000);
    
    return () => clearInterval(refreshInterval);
  }, []);

  // Helper to parse services string
  const parseServices = (servicesString) => {
    if (!servicesString) return [];
    return servicesString.split(',').map(s => {
      const match = s.trim().match(/^(.+)\((\d+(\.\d+)?)\)$/);
      if (match) {
        return { name: match[1].trim(), cost: parseFloat(match[2]) };
      }
      return { name: s.trim(), cost: 0 };
    }).filter(Boolean);
  };

  // Extract unique service names from appointments
  const getUniqueServices = () => {
    const serviceSet = new Set();
    appointments.forEach(item => {
      if (item.service) {
        const services = parseServices(item.service);
        services.forEach(service => {
          serviceSet.add(service.name);
        });
      }
    });
    return Array.from(serviceSet).sort();
  };

  // Open payment modal
  const openPaymentModal = (appointment) => {
    console.log('Opening payment modal for:', appointment);
    
    if (appointment.record_type === 'Appointment' && appointment.appointment_status !== 'Completed') {
      alert('This appointment must be marked as "Completed" before payment can be processed.');
      return;
    }
    
    setModalError("");
    setChange("0.00");
    
    let servicesArr = parseServices(appointment.service || "");
    const totalCost = appointment.total_cost || servicesArr.reduce((sum, s) => sum + s.cost, 0);
    
    setFormData({
      appointment_id: appointment.appointment_id,
      pet_id: appointment.pet_id,
      pet_name: appointment.pet_name,
      pet_owner_name: appointment.pet_owner_name,
      services: appointment.service || "",
      total_cost: totalCost,
      amount_paid: appointment.amount_paid || "",
      payment_date: appointment.payment_date || new Date().toISOString().split('T')[0],
      status: appointment.status || "Unpaid",
      notes: appointment.notes || "",
      date_of_visit: appointment.date_of_visit,
      record_type: appointment.record_type || "Appointment"
    });
    setCurrentTreatment(appointment);
    setIsPaymentModalOpen(true);
  };

  // Open export modal
  const openExportModal = () => {
    setIsExportModalOpen(true);
  };

  // Auto-calculate change and prevent save if amount_paid < total_cost
  useEffect(() => {
    const servicesArr = parseServices(formData.services);
    const total = formData.total_cost || servicesArr.reduce((sum, s) => sum + s.cost, 0);
    
    setFormData(prev => ({
      ...prev,
      total_cost: total,
      status: (parseFloat(prev.amount_paid) >= total && total > 0) ? 'Paid' : 'Unpaid'
    }));
    const changeVal = (parseFloat(formData.amount_paid) || 0) - total;
    setChange(changeVal > 0 ? changeVal.toFixed(2) : "0.00");
  }, [formData.services, formData.amount_paid]);

  // Handle form input changes
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  // Save payment
  const handleSave = async () => {
    if (!currentTreatment) return;
    
    const totalCost = parseFloat(formData.total_cost) || 0;
    const amountPaid = parseFloat(formData.amount_paid) || 0;
    
    if (amountPaid < totalCost) {
      setWarningMessage(`Amount paid (₱${amountPaid.toFixed(2)}) is less than the total cost (₱${totalCost.toFixed(2)}).\n\nPlease enter an amount equal to or greater than the total cost.`);
      setIsWarningModalOpen(true);
      return;
    }
    
    try {
      setLoading(true);
      setModalError("");
      
      const paymentData = {
        total_cost: formData.total_cost,
        amount_paid: formData.amount_paid,
        payment_date: formData.payment_date,
        notes: formData.notes,
        record_type: formData.record_type
      };
      
      if (formData.record_type === 'Walk-in') {
        paymentData.walk_in_id = formData.appointment_id;
      } else {
        paymentData.appointment_id = formData.appointment_id;
      }
      
      console.log('Saving payment for:', formData.record_type, 'with data:', paymentData);
      
      const response = await apiCall(API_ENDPOINTS.payments, {
        method: 'POST',
        body: JSON.stringify(paymentData)
      });
      
      if (response && response.success) {
        setSuccessMessage(`Payment saved successfully!\n\nStatus: ${response.status}\nService Type: ${response.service_type || formData.record_type}`);
        setIsSuccessModalOpen(true);
        await fetchAppointments();
        closeModal();
      } else {
        throw new Error(response?.message || "Failed to save payment");
      }
      
    } catch (error) {
      console.error("Error saving payment:", error);
      setModalError(error.message);
    } finally {
      setLoading(false);
    }
  };

  // Close modal
  const closeModal = () => {
    setIsPaymentModalOpen(false);
    setIsDetailsModalOpen(false);
    setIsExportModalOpen(false);
    setCurrentTreatment(null);
    setModalError("");
    setChange("0.00");
    setFormData({
      appointment_id: "",
      pet_id: "",
      pet_name: "",
      pet_owner_name: "",
      services: "",
      total_cost: "0",
      amount_paid: "0",
      payment_date: new Date().toISOString().split('T')[0],
      status: "Unpaid",
      notes: "",
      date_of_visit: "",
      record_type: "Appointment"
    });
  };

  const closeSuccessModal = () => {
    setIsSuccessModalOpen(false);
    setSuccessMessage("");
  };

  const closeWarningModal = () => {
    setIsWarningModalOpen(false);
    setWarningMessage("");
  };

  // View details
  const viewDetails = (treatment) => {
    if (treatment.status !== "Unpaid") {
      let serviceList = parseServices(treatment.service);
      
      setCurrentTreatment({
        ...treatment, 
        serviceList,
        change_amount: treatment.change_amount || "0.00"
      });
      setIsDetailsModalOpen(true);
    } else {
      alert("No payment information found for this treatment.");
    }
  };

  // Format date for display (YYYY-MM-DD to MM-DD-YYYY)
  const formatDate = (dateString) => {
    if (!dateString) return "";
    
    const date = new Date(dateString);
    return `${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}-${date.getFullYear()}`;
  };

  // Format currency with proper peso sign
  const formatCurrency = (amount) => {
    const numAmount = parseFloat(amount) || 0;
    return `₱${numAmount.toFixed(2)}`;
  };

  // Format currency specifically for receipt
  const formatReceiptCurrency = (amount) => {
    const numAmount = parseFloat(amount) || 0;
    return `&#8369;${numAmount.toFixed(2)}`;
  };

  // Function to convert image to base64 data URL
  const getLogoDataUrl = () => {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function() {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = this.width;
        canvas.height = this.height;
        ctx.drawImage(this, 0, 0);
        const dataURL = canvas.toDataURL('image/png');
        resolve(dataURL);
      };
      img.onerror = function() {
        resolve(animalandiaLogo);
      };
      img.src = animalandiaLogo;
    });
  };

  // Export to PDF
  const handleExport = async () => {
    if (!currentTreatment) return;
    
    let serviceList = [];
    
    if (currentTreatment.serviceList) {
      serviceList = currentTreatment.serviceList;
    } else if (isPaymentModalOpen) {
      serviceList = parseServices(formData.services);
    }

    const logoDataUrl = await getLogoDataUrl();
    
    const receiptContent = `
      <html>
        <head>
          <title>Payment Receipt - ${currentTreatment.record_type}-${currentTreatment.appointment_id}</title>
          <meta charset="UTF-8">
          <style>
            body {
              font-family: Arial, sans-serif;
              margin: 0;
              padding: 20px;
              background: #f0f0f0;
            }
            
            .receipt-container {
              max-width: 600px;
              margin: 0 auto;
              background: white;
              border-radius: 8px;
              overflow: hidden;
              box-shadow: 0 4px 8px rgba(0,0,0,0.1);
            }
            
            .receipt-header {
              background: linear-gradient(135deg, #0c80fb 0%, #253ac3 100%);
              color: white;
              padding: 20px;
              text-align: center;
            }
            
            .clinic-logo-img {
              width: 100px;
              height: 100px;
              border-radius: 8px;
              margin: 0 auto 15px;
              display: block;
              object-fit: contain;
              margin-bottom: -20px;
            }
            
            .clinic-name {
              font-size: 28px;
              font-weight: bold;
              margin: 0 0 5px 0;
              letter-spacing: 1px;
              color: #e70000ff;
            }
            
            .clinic-subtitle {
              font-size: 14px;
              margin: 0;
              opacity: 0.9;
              color: #333;
            }
            
            .clinic-details {
              font-size: 12px;
              color: #2222 !important;
            }
            
            .receipt-body {
              padding: 30px;
            }
            
            .info-section {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 20px;
              margin-bottom: 30px;
              padding: 20px;
              background: #f8f9fa;
              border-radius: 8px;
            }
            
            .info-item {
              margin-bottom: 12px;
            }
            
            .info-label {
              font-weight: 600;
              color: #333;
              font-size: 14px;
              margin-bottom: 2px;
              display: block;
            }
            
            .info-value {
              color: #666;
              font-size: 14px;
            }
            
            .services-section {
              margin-bottom: 25px;
            }
            
            .section-title {
              font-size: 18px;
              font-weight: bold;
              color: #333;
              margin-bottom: 15px;
              padding-bottom: 8px;
              border-bottom: 2px solid #0c80fb;
            }
            
            .items-table {
              width: 100%;
              border-collapse: collapse;
              margin-bottom: 15px;
            }
            
            .items-table th {
              background: #f1f8ff;
              color: #333;
              padding: 12px;
              text-align: left;
              font-weight: 600;
              border-bottom: 2px solid #0c80fb;
            }
            
            .items-table th:last-child {
              text-align: right;
            }
            
            .items-table td {
              padding: 10px 12px;
              border-bottom: 1px solid #eee;
            }
            
            .items-table td:last-child {
              text-align: right;
              font-weight: 600;
              color: #0c80fb;
            }
            
            .total-section {
              background: #f8f9fa;
              padding: 20px;
              border-radius: 8px;
              margin-top: 20px;
            }
            
            .total-row {
              display: flex;
              justify-content: space-between;
              align-items: center;
              padding: 8px 0;
              font-size: 16px;
            }
            
            .total-main {
              border-top: 2px solid #0c80fb;
              margin-top: 10px;
              padding-top: 15px;
              font-weight: bold;
              font-size: 18px;
              color: #333;
            }
            
            .payment-info {
              margin-top: 15px;
              padding-top: 15px;
              border-top: 1px solid #ddd;
            }
            
            .status-paid {
              background: #d4edda;
              color: #155724;
              padding: 4px 12px;
              border-radius: 15px;
              font-size: 14px;
              font-weight: 600;
            }

            .status-walk-in {
              background: #d1ecf1;
              color: #0c5460;
              padding: 4px 12px;
              border-radius: 15px;
              font-size: 14px;
              font-weight: 600;
            }
            
            .footer {
              text-align: center;
              margin-top: 30px;
              padding-top: 20px;
              border-top: 1px solid #eee;
              color: #666;
              font-size: 14px;
            }
            
            .footer-thanks {
              font-size: 16px;
              font-weight: 600;
              color: #0c80fb;
              margin-bottom: 5px;
            }
            
            @media print {
              body { 
                padding: 0;
                background: white;
              }
              .receipt-container {
                box-shadow: none;
                max-width: none;
              }
            }
          </style>
        </head>
        <body>
          <div class="receipt-container">
            <div class="receipt-header">
              <img src="${logoDataUrl}" alt="Animalandia Logo" class="clinic-logo-img" />       
              <div class="clinic-name">Animalandia</div>
              <div class="clinic-subtitle">VETERINARY CLINIC AND GROOMING CENTER</div>
              <div class="clinic-details">
                San Vicente Road Brgy. Lag-on, Dao, Capiz and Nueva Norte<br>
                09952031630 | 09396736772
              </div>
            </div>
            
            <div class="receipt-body">
              <div class="info-section">
                <div>
                  <div class="info-item">
                    <span class="info-label">Pet Name:</span>
                    <span class="info-value">${currentTreatment.pet_name}</span>
                  </div>
                  <div class="info-item">
                    <span class="info-label">Pet Owner:</span>
                    <span class="info-value">${currentTreatment.pet_owner_name}</span>
                  </div>
                  <div class="info-item">
                    <span class="info-label">Service Type:</span>
                    <span class="info-value ${currentTreatment.record_type === 'Walk-in' ? 'status-walk-in' : ''}">${currentTreatment.record_type || 'Appointment'}</span>
                  </div>
                </div>
                <div>
                  <div class="info-item">
                    <span class="info-label">Visit Date:</span>
                    <span class="info-value">${formatDate(currentTreatment.date_of_visit)}</span>
                  </div>
                  <div class="info-item">
                    <span class="info-label">Payment Date:</span>
                    <span class="info-value">${formatDate(currentTreatment.payment_date)}</span>
                  </div>
                </div>
              </div>
              
              <div class="services-section">
                <table class="items-table">
                  <thead>
                    <tr>
                      <th>Service Description</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${serviceList.map(service => `
                      <tr>
                        <td>${service.name}</td>
                        <td>${formatReceiptCurrency(service.cost)}</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
              
              <div class="total-section">
                <div class="total-row total-main">
                  <span>Total Amount:</span>
                  <span>${formatReceiptCurrency(currentTreatment.total_cost)}</span>
                </div>
                
                <div class="payment-info">
                  <div class="total-row">
                    <span>Amount Paid:</span>
                    <span>${formatReceiptCurrency(currentTreatment.amount_paid)}</span>
                  </div>
                  <div class="total-row">
                    <span>Change:</span>
                    <span>${formatReceiptCurrency(currentTreatment.change_amount || "0.00")}</span>
                  </div>
                  <div class="total-row">
                    <span>Status:</span>
                    <span class="status-paid">${currentTreatment.status}</span>
                  </div>
                </div>
              </div>
              
              <div class="footer">
                <div class="footer-thanks">Thank you for choosing Animalandia Veterinary Clinic!</div>
                <div>Generated on ${new Date().toLocaleString()}</div>
              </div>
            </div>
          </div>
        </body>
      </html>
    `;
    
    const blob = new Blob([receiptContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    
    const receiptWindow = window.open(url, '_blank');
    receiptWindow.onload = () => {
      receiptWindow.print();
    };
    
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
    closeModal();
  };

  // Filter displayed data
  const filteredData = appointments
    .filter(item => {
      const searchLower = searchQuery.toLowerCase();
      const matchesSearch = 
        item.pet_name.toLowerCase().includes(searchLower) || 
        item.pet_owner_name.toLowerCase().includes(searchLower) ||
        (item.diagnosis && item.diagnosis.toLowerCase().includes(searchLower)) ||
        (item.record_type && item.record_type.toLowerCase().includes(searchLower));
      
      // Filter by status/type
      let matchesFilter = true;
      if (filterOption === 'paid') {
        matchesFilter = item.status === 'Paid';
      } else if (filterOption === 'unpaid') {
        matchesFilter = item.status === 'Unpaid';
      } else if (filterOption === 'appointment') {
        matchesFilter = (item.record_type === 'Appointment' || !item.record_type);
      } else if (filterOption === 'walk-in') {
        matchesFilter = item.record_type === 'Walk-in';
      }
      
      // Filter by month and year
      let matchesDate = true;
      if (selectedMonth || selectedYear) {
        if (item.date_of_visit) {
          const visitDate = new Date(item.date_of_visit);
          const visitMonth = String(visitDate.getMonth() + 1).padStart(2, '0');
          const visitYear = visitDate.getFullYear().toString();
          
          if (selectedMonth && visitMonth !== selectedMonth) {
            matchesDate = false;
          }
          if (selectedYear && visitYear !== selectedYear) {
            matchesDate = false;
          }
        } else {
          matchesDate = false;
        }
      }
      
      // Filter by service type
      let matchesService = true;
      if (selectedService) {
        const itemServices = parseServices(item.service || "");
        matchesService = itemServices.some(service => service.name === selectedService);
      }
      
      return matchesSearch && matchesFilter && matchesDate && matchesService;
    })
    .sort((a, b) => {
      // Sort by date descending (newest first) by default
      const dateA = new Date(a.date_of_visit);
      const dateB = new Date(b.date_of_visit);
      return dateB - dateA;
    });

  return (
    <div className="payment-container">
      <div className="payment-header">
        <h2 className="payment-title">PAYMENT</h2>
        <div className="payment-controls">
          <input 
            type="text" 
            placeholder="Search" 
            className="payment-search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          
          <div className="payment-custom-select">
            <select 
              value={filterOption}
              onChange={(e) => setFilterOption(e.target.value)}
            >
              <option value="">All Records</option>
              <option value="paid">Paid</option>
              <option value="unpaid">Unpaid</option>
              <option value="appointment">Appointments</option>
              <option value="walk-in">Walk-ins</option>
            </select>
            <FiChevronDown className="payment-dropdown-icon" />
          </div>

          <div className="payment-custom-select">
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
            <FiChevronDown className="payment-dropdown-icon" />
          </div>

          <div className="payment-custom-select">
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
            <FiChevronDown className="payment-dropdown-icon" />
          </div>

          <div className="payment-custom-select">
            <select 
              value={selectedService}
              onChange={(e) => setSelectedService(e.target.value)}
            >
              <option value="">All Services</option>
              {getUniqueServices().map(service => (
                <option key={service} value={service}>{service}</option>
              ))}
            </select>
            <FiChevronDown className="payment-dropdown-icon" />
          </div>
          
          <button className="payment-export-btn-main" onClick={openExportModal}>
            <FiDownload className="payment-btn-icon" /> Export
          </button>
        </div>
      </div>
      
      <div className="payment-table-container">
        {loading ? (
          <div className="payment-loading">Loading payments...</div>
        ) : error ? (
          <div className="payment-error">
            <FiAlertCircle /> {error}
            <button onClick={fetchAppointments} style={{ marginLeft: '10px' }}>
              Retry
            </button>
          </div>
        ) : (
          <table className="payment-table">
            <thead>
              <tr>
                <th>No.</th>
                <th>Type</th>
                <th>Pet Name</th>
                <th>Pet Owner Name</th>
                <th>Date of Visit</th>
                <th>Services</th>
                <th>Total Cost</th>
                <th>Payment Date</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredData.length > 0 ? (
                filteredData.map((item, index) => (
                  <tr key={`${item.record_type}-${item.appointment_id}-${index}`}>
                    <td>{item.record_type === 'Walk-in' ? 'W' : 'A'}{item.appointment_id}</td>
                    <td>
                      <span className={`service-type-badge-p ${item.record_type === 'Walk-in' ? 'walk-in-badge' : 'appointment-badge'}`}>
                        {item.record_type === 'Walk-in' && <FiClock style={{ marginRight: '4px' }} />}
                        {(item.record_type === 'Appointment' || !item.record_type) && <FiCalendar style={{ marginRight: '4px' }} />}
                        {item.record_type || 'Appointment'}
                      </span>
                    </td>
                    <td>{item.pet_name}</td>
                    <td>{item.pet_owner_name}</td>
                    <td>{formatDate(item.date_of_visit)}</td>
                    <td title={item.service}>
                      {item.service && item.service.length > 30 
                        ? item.service.substring(0, 30) + '...' 
                        : item.service || 'No services'}
                    </td>
                    <td>{formatCurrency(item.total_cost)}</td>
                    <td>{formatDate(item.payment_date)}</td>
                    <td>
                      <span className={`payment-status ${item.status.toLowerCase().replace(/\s+/g, '-')}`}>
                        {item.status}
                      </span>
                    </td>
                    <td className="payment-actions">
                      <div className="payment-action-buttons">
                        {item.status !== "Paid" && (
                          <button 
                            className="payment-pay-btn" 
                            onClick={() => openPaymentModal(item)}
                          >
                            <BsCashStack  className="payment-btn-icon" />
                            Pay
                          </button>
                        )}
                        {item.status !== "Unpaid" && (
                          <button 
                            className="payment-details-btn-p" 
                            onClick={() => viewDetails(item)}
                          >
                            <FiEye className="payment-btn-icon" /> See Details
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="11" style={{ textAlign: 'center' }}>
                    {searchQuery || filterOption || selectedMonth || selectedYear || selectedService ? 
                      'No payments found matching your criteria.' : 
                      'No completed appointments or walk-ins found. Appointments must be marked as "Completed" to appear here.'
                    }
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
      
      {/* Payment Modal */}
      {isPaymentModalOpen && currentTreatment && (
        <div className="payment-modal-overlay">
          <div className="payment-modal-content payment-new-modal-style">
            <div className="payment-details-header-pays">
              <h2>Payment Information - {formData.record_type}</h2>
              <button className="payment-close-btn" onClick={closeModal}>
                <MdClose />
              </button>
            </div>
            
            <div className="payment-modal-body-pl">
              {modalError && (
                <div className="payment-error-alert">
                  <div className="payment-error-content">
                    <FiAlertCircle className="payment-error-icon" />
                    <span className="payment-error-message">{modalError}</span>
                    <button 
                      className="payment-error-close" 
                      onClick={() => setModalError("")}
                    >
                      <FiX />
                    </button>
                  </div>
                </div>
              )}

              <div className="payment-modal-top-section">
                <div className="payment-basic-info-section">
                  <div className="payment-form-row-pl">
                    <div className="payment-form-group-pl">
                      <label>Pet Name</label>
                      <input
                        type="text"
                        name="pet_name"
                        value={formData.pet_name}
                        readOnly
                        className="payment-readonly-input-pl"
                      />
                    </div>
                    
                    <div className="payment-form-group-pl">
                      <label>Pet Owner Name</label>
                      <input
                        type="text"
                        name="pet_owner_name"
                        value={formData.pet_owner_name}
                        readOnly
                        className="payment-readonly-input-pl"
                      />
                    </div>
                  </div>

                  <div className="payment-form-row-pl">
                    <div className="payment-form-group-pl">
                      <label>Date of Visit</label>
                      <input
                        type="date"
                        name="date_of_visit"
                        value={formData.date_of_visit}
                        readOnly
                        className="payment-readonly-input-pl"
                      />
                    </div>
                    
                    <div className="payment-form-group-pl">
                      <label>Service Type</label>
                      <input
                        type="text"
                        name="record_type"
                        value={formData.record_type}
                        readOnly
                        className="payment-readonly-input-pl"
                      />
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="payment-services-container-pl">
                <div className="payment-services-header-pl">
                  <h3 className="payment-services-title-pl">Services</h3>
                </div>
                
                <div className="payment-services-list-pl">
                  {parseServices(formData.services).map((service, index) => (
                    <div key={index} className="payment-service-row-pl">
                      <input
                        type="text"
                        placeholder="Service name"
                        value={service.name}
                        readOnly
                        className="payment-service-name-pl"
                      />
                      <input
                        type="text"
                        placeholder="0.00"
                        value={formatCurrency(service.cost)}
                        readOnly
                        className="payment-service-cost-pl"
                      />
                    </div>
                  ))}
                </div>
              </div>
              <div className="payment-services-container-pl">
                <div className="payment-services-header-pl">
                  <h3 className="payment-services-title-pl">Payment Details</h3>
                </div>
              <div className="payment-form-row-pl">
                <div className="payment-form-group-pl">
                  <label>Total Service Cost</label>
                  <input
                    type="text"
                    name="total_cost"
                    value={formatCurrency(formData.total_cost)}
                    readOnly
                    className="payment-readonly-input-pl"
                  />
                </div>
                <div className="payment-form-group-pl">
                  <label>Amount Paid</label>
                  <input
                    type="number"
                    name="amount_paid"
                    value={formData.amount_paid}
                    onChange={handleInputChange}
                    className="payment-input-pl"
                    placeholder="Enter amount"
                  />
                </div>

                <div className="payment-form-group-pl">
                  <label>Change</label>
                  <input
                    type="text"
                    name="change"
                    value={formatCurrency(change)}
                    readOnly
                    className="payment-readonly-input-pl"
                  />
                </div>
              </div>
              
              <div className="payment-form-row-pl">
                <div className="payment-form-group-pl">
                  <label>Payment Date</label>
                  <input
                    type="date"
                    name="payment_date"
                    value={formData.payment_date}
                    onChange={handleInputChange}
                    className="payment-input-pl"
                  />
                </div>
                
                <div className="payment-form-group-pl">
                  <label>Status</label>
                  <input
                    type="text"
                    name="status"
                    value={formData.status}
                    readOnly
                    className="payment-readonly-input-pl"
                  />
                </div>
              </div>
              
              <div className="payment-form-row-pl">
                <div className="payment-form-group-pl payment-full-width-pl">
                  <label>Notes</label>
                  <textarea
                    name="notes"
                    value={formData.notes}
                    onChange={handleInputChange}
                    placeholder="Add notes here..."
                    className="payment-textarea-pl"
                  ></textarea>
                </div>
              </div>
            </div>
            </div>
            <div className="payment-modal-footer-pl">
              <button 
                className="payment-save-btn-pl" 
                onClick={handleSave}
                disabled={loading}
              >
                {loading ? 'SAVING...' : 'SAVE PAYMENT'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Details Modal */}
      {isDetailsModalOpen && currentTreatment && (
        <div className="payment-modal-overlay">
          <div className="payment-details-modal">
            <div className="payment-details-header">
              <h2>PAYMENT DETAILS - {currentTreatment.record_type || 'Appointment'}</h2>
              <button className="payment-details-close" onClick={closeModal}>
                <FiX />
              </button>
            </div>
            
            <div className="payment-details-body">
              <div className="payment-details-section">
                <div className="payment-details-row">
                  <div className="payment-details-field">
                    <p>{formatDate(currentTreatment.payment_date)}</p>
                    <label>Payment Date</label>
                  </div>
                  <div className="payment-details-export">
                    <button className="payment-details-export-btn" onClick={handleExport}>
                      <FiUpload className="payment-btn-icon" /> Export
                    </button>
                  </div>
                </div>

                <div className="payment-details-row">
                  <div className="payment-details-field">
                    <label>Pet Name:</label>
                    <p>{currentTreatment.pet_name}</p>
                  </div>
                  
                  <div className="payment-details-field">
                    <label>Pet Owner Name</label>
                    <p>{currentTreatment.pet_owner_name}</p>
                  </div>
                </div>

                <div className="payment-details-row">
                  <div className="payment-details-field">
                    <label>Date of Visit</label>
                    <p>{formatDate(currentTreatment.date_of_visit)}</p>
                  </div>
                  
                  <div className="payment-details-field">
                    <label>Service Type</label>
                    <p>
                      <span className={`service-type-badge ${currentTreatment.record_type === 'Walk-in' ? 'walk-in-badge' : 'appointment-badge'}`}>
                        {currentTreatment.record_type === 'Walk-in' && <FiClock style={{ marginRight: '4px' }} />}
                        {(currentTreatment.record_type === 'Appointment' || !currentTreatment.record_type) && <FiCalendar style={{ marginRight: '4px' }} />}
                        {currentTreatment.record_type || 'Appointment'}
                      </span>
                    </p>
                  </div>
                </div>
                
                {currentTreatment.serviceList && currentTreatment.serviceList.length > 0 && (
                  <div className="payment-details-row">
                    <div className="payment-details-field full-width">
                      <label>Services</label>
                      <div className="payment-services-details">
                        {currentTreatment.serviceList.map((service, index) => (
                          <div key={index} className="payment-service-detail">
                            <span>{service.name}</span>
                            <span>{formatCurrency(service.cost)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                <div className="payment-details-row">
                  <div className="payment-details-field">
                    <label>Total Service Cost</label>
                    <p>{formatCurrency(currentTreatment.total_cost)}</p>
                  </div>
                  <div className="payment-details-field">
                    <label>Amount Paid</label>
                    <p>{formatCurrency(currentTreatment.amount_paid)}</p>
                  </div>
                </div>

                <div className="payment-details-row">
                  <div className="payment-details-field">
                    <label>Change (Sukli)</label>
                    <p className="payment-change">{formatCurrency(currentTreatment.change_amount || "0.00")}</p>
                  </div>
                  
                  <div className="payment-details-field">
                    <label>Status</label>
                    <p>
                      <span className={`payment-status ${currentTreatment.status.toLowerCase().replace(/\s+/g, '-')}`}>
                        {currentTreatment.status}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="payment-details-row">
                  <div className="payment-details-field full-width">
                    <label>Notes</label>
                    <p>{currentTreatment.notes}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Export Modal */}
      {isExportModalOpen && (
        <div className="payment-modal-overlay">
          <div className="payment-export-modal-pl">
            <div className="payment-modal-header-pl">
              <h2>Export Payments</h2>
              <button className="payment-close-btn" onClick={closeModal}>
                <FiX />
              </button>
            </div>
            
            <div className="payment-export-modal-body-pl">
              <p>Select the format to export the payments:</p>
              
              <div className="payment-export-options-pl">
                <div 
                  className={`payment-export-option-pl ${exportFormat === 'pdf' ? 'payment-export-option-active-pl' : ''}`}
                  onClick={() => setExportFormat('pdf')}
                >
                  <FiFile className="payment-export-icon-pl" />
                  <span>PDF</span>
                  <p className="payment-export-label-pl">Portable Document Format</p>
                </div>
                
                <div 
                  className={`payment-export-option-pl ${exportFormat === 'excel' ? 'payment-export-option-active-pl' : ''}`}
                  onClick={() => setExportFormat('excel')}
                >
                  <FiFileText className="payment-export-icon-pl" />
                  <span>Excel</span>
                  <p className="payment-export-label-pl">Microsoft Excel Spreadsheet</p>
                </div>
              </div>
            </div>
            
            <div className="payment-export-modal-footer-pl">
              <button className="payment-export-btn-pl" onClick={handleExport}>
                Export
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success Modal */}
      {isSuccessModalOpen && (
        <div className="payment-modal-overlay">
          <div className="payment-modal-content" style={{ maxWidth: '600px' }}>
            <div className="payment-details-header-pays">
              <h2 style={{ color: '#ffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                Success
              </h2>
            </div>
            
            <div className="payment-modal-body-pl" style={{ padding: '24px', textAlign: 'center' }}>
              <div style={{ 
                display: 'flex', 
                flexDirection: 'column', 
                alignItems: 'center', 
                gap: '16px' 
              }}>
                <FiCheckCircle style={{ fontSize: '48px', color: '#0c80fb' }} />
                <p style={{ 
                  fontSize: '16px', 
                  color: '#374151', 
                  margin: 0,
                  whiteSpace: 'pre-line',
                  lineHeight: '1.6'
                }}>
                  {successMessage}
                </p>
              </div>
            </div>
            
            <div className="payment-modal-footer-pl">
              <button 
                className="payment-save-btn-pl" 
                onClick={closeSuccessModal}
                style={{ background: 'linear-gradient(135deg, #0c80fb 0%, #253ac3 100%)' }}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Warning Modal */}
      {isWarningModalOpen && (
        <div className="payment-modal-overlay">
          <div className="payment-modal-content" style={{ maxWidth: '600px' }}>
            <div className="payment-details-header-pays">
              <h2 style={{ color: '#ffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FiAlertCircle /> Warning
              </h2>
              <button className="payment-close-btn" onClick={closeWarningModal}>
                <FiX />
              </button>
            </div>
            
            <div className="payment-modal-body-pl" style={{ padding: '24px', textAlign: 'center' }}>
              <div style={{ 
                display: 'flex', 
                flexDirection: 'column', 
                alignItems: 'center', 
                gap: '16px' 
              }}>
                <FiAlertCircle style={{ fontSize: '48px', color: '#f59e0b' }} />
                <p style={{ 
                  fontSize: '16px', 
                  color: '#374151', 
                  margin: 0,
                  whiteSpace: 'pre-line',
                  lineHeight: '1.6'
                }}>
                  {warningMessage}
                </p>
              </div>
            </div>
            
            <div className="payment-modal-footer-pl">
              <button 
                className="payment-save-btn-pl" 
                onClick={closeWarningModal}
                style={{ background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)' }}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .service-type-badge, .service-type-badge-p {
          display: inline-flex;
          align-items: center;
          padding: 4px 8px;
          border-radius: 12px;
          font-size: 12px;
          font-weight: 500;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
        
        .appointment-badge {
          background-color: rgba(59, 130, 246, 0.1);
          color: #1e40af;
          border: 1px solid rgba(59, 130, 246, 0.2);
        }
        
        .walk-in-badge {
          background-color: rgba(34, 197, 94, 0.1);
          color: #166534;
          border: 1px solid rgba(34, 197, 94, 0.2);
        }
      `}</style>
    </div>
  );
}

export default Payment;