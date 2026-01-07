import React, { useState, useEffect } from "react";
import "./Service.css";
import { FiFilter, FiUpload, FiPlus, FiChevronDown, FiX, FiFile, FiFileText, FiEdit, FiAlertCircle, FiCheckCircle, FiTrash2, FiInfo} from "react-icons/fi";
import { RiDeleteBin5Line } from "react-icons/ri";
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

// UPDATED API Configuration for Hosted Environment
const API_BASE_URL = 'http://animalandiasmartcare.com/backend';

const API_ENDPOINTS = {
  services: `${API_BASE_URL}/service_api.php`,
  staff: `${API_BASE_URL}/clinic_staff_api.php`
};

// Mock data for offline/development use
const MOCK_SERVICES = [
  {
    serviceID: 1,
    name: "General Consultation",
    description: "Comprehensive health check-up for your pet including physical examination and basic assessment",
    price: "₱500.00",
    duration: "30 minutes",
    type: "Services Offered",
    status: "Available",
    vetAssignedId: 1,
    vetName: "Maria Cruz Santos"
  },  
  {
    serviceID: 2,
    name: "Vaccination",
    description: "Complete vaccination services including rabies, distemper, and other essential vaccines",
    price: "₱800.00",
    duration: "15 minutes",
    type: "Services Offered",
    status: "Available",
    vetAssignedId: 1,
    vetName: "Maria Cruz Santos"
  },
  {
    serviceID: 3,
    name: "Blood Test",
    description: "Complete blood count (CBC) and comprehensive blood chemistry analysis",
    price: "₱1,200.00",
    duration: "45 minutes",
    type: "Laboratory Services",
    status: "Available",
    vetAssignedId: 2,
    vetName: "John Michael Reyes"
  },
  {
    serviceID: 4,
    name: "Dental Cleaning",
    description: "Professional dental cleaning and oral health examination for pets",
    price: "₱1,500.00",
    duration: "1 hour",
    type: "Services Offered",
    status: "Available",
    vetAssignedId: null,
    vetName: null
  },
  {
    serviceID: 5,
    name: "X-Ray Examination",
    description: "Digital X-ray imaging for diagnostic purposes",
    price: "₱2,000.00",
    duration: "30 minutes",
    type: "Laboratory Services",
    status: "Unavailable",
    vetAssignedId: 4,
    vetName: "Robert James Torres",
    vetStatus: "On Leave"
  },
  {
    serviceID: 6,
    name: "Surgery Consultation",
    description: "Pre-surgical consultation and assessment for planned procedures",
    price: "₱1,000.00",
    duration: "45 minutes",
    type: "Services Offered",
    status: "Available",
    vetAssignedId: 1,
    vetName: "Maria Cruz Santos"
  }
];

const MOCK_STAFF = [
  {
    staff_id: 1,
    first_name: "Maria",
    middle_name: "Cruz",
    last_name: "Santos",
    position: "Veterinarian",
    employment_status: "Active"
  },
  {
    staff_id: 2,
    first_name: "John",
    middle_name: "Michael",
    last_name: "Reyes",
    position: "Veterinary Technician",
    employment_status: "Active"
  },
  {
    staff_id: 4,
    first_name: "Robert",
    middle_name: "James",
    last_name: "Torres",
    position: "Veterinarian",
    employment_status: "On Leave"
  }
];

function Service() {
  // State for services list
  const [services, setServices] = useState([]);
  const [filteredServices, setFilteredServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // State for clinic staff
  const [clinicStaff, setClinicStaff] = useState([]);
  
  // State for search and filter
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  
  // State for modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState('pdf');
  const [isErrorModalOpen, setIsErrorModalOpen] = useState(false);
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
  const [isNoChangeModalOpen, setIsNoChangeModalOpen] = useState(false);
  const [validationErrors, setValidationErrors] = useState([]);
  const [successMessage, setSuccessMessage] = useState("");
  
  const [currentService, setCurrentService] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  
  // Form state
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    price: "",
    duration: "",
    type: "Services Offered",
    status: "Available",
    vetAssignedId: ""
  });

  // API Functions
  const apiCall = async (url, options = {}) => {
    try {
      console.log('Making API call to:', url);
      
      const response = await fetch(url, {
        headers: {
          'Content-Type': 'application/json',
          ...options.headers
        },
        ...options
      });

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
      
      return data;
      
    } catch (error) {
      console.error('API call failed:', error);
      throw error;
    }
  };

  // Test API connection
  const testAPIConnection = async () => {
    try {
      const response = await apiCall(`${API_ENDPOINTS.services}?test`);
      console.log('API Connection Test:', response);
      return response.success;
    } catch (error) {
      console.error('API Connection Test Failed:', error);
      throw new Error(`Cannot connect to API: ${error.message}`);
    }
  };

  // Fetch clinic staff
  const fetchClinicStaff = async () => {
    try {
      const response = await apiCall(API_ENDPOINTS.staff);
      
      if (response && response.success) {
        // Only get active staff members
        const activeStaff = (response.staff || []).filter(staff => 
          staff.employment_status === 'Active'
        );
        setClinicStaff(activeStaff);
        console.log('Clinic staff loaded:', activeStaff.length, 'active members');
      } else {
        // If backend response is unexpected, use mock data
        console.warn('Backend response unexpected, using mock staff data');
        const activeStaff = MOCK_STAFF.filter(staff => 
          staff.employment_status === 'Active'
        );
        setClinicStaff(activeStaff);
      }
    } catch (error) {
      // If backend is unavailable, use mock data
      console.warn('Backend unavailable, using mock staff data for development:', error.message);
      const activeStaff = MOCK_STAFF.filter(staff => 
        staff.employment_status === 'Active'
      );
      setClinicStaff(activeStaff);
    }
  };

  // Fetch all services from backend
  const fetchServices = async () => {
    try {
      setLoading(true);
      setError(null);
      
      await testAPIConnection();
      
      const response = await apiCall(API_ENDPOINTS.services);
      
      if (response && response.success) {
        setServices(response.services || []);
        console.log('Services loaded successfully:', response.services.length, 'records');
      } else {
        // If backend response is unexpected, use mock data
        console.warn('Backend response unexpected, using mock data');
        setServices(MOCK_SERVICES);
      }
    } catch (error) {
      // If backend is unavailable, use mock data instead of showing error
      console.warn('Backend unavailable, using mock data for development:', error.message);
      setServices(MOCK_SERVICES);
    } finally {
      setLoading(false);
    }
  };

  // Create new service
  const createService = async (serviceData) => {
    try {
      console.log('Sending service payload:', serviceData);

      const response = await apiCall(API_ENDPOINTS.services, {
        method: 'POST',
        body: JSON.stringify(serviceData)
      });

      if (response && response.success) {
        return response;
      } else {
        throw new Error(response?.message || "Unknown error occurred");
      }
    } catch (error) {
      console.error('Error creating service:', error);
      throw error;
    }
  };

  // Update service
  const updateService = async (serviceId, serviceData) => {
    try {
      const response = await apiCall(`${API_ENDPOINTS.services}?id=${serviceId}`, {
        method: 'PUT',
        body: JSON.stringify(serviceData)
      });

      if (response && response.success) {
        return response;
      } else {
        throw new Error(response?.message || "Unknown error occurred");
      }
    } catch (error) {
      console.error('Error updating service:', error);
      throw error;
    }
  };

  // Delete service
  const deleteService = async (serviceId) => {
    try {
      const response = await apiCall(`${API_ENDPOINTS.services}?id=${serviceId}`, {
        method: 'DELETE'
      });

      if (response && response.success) {
        return response;
      } else {
        throw new Error(response?.message || "Unknown error occurred");
      }
    } catch (error) {
      console.error('Error deleting service:', error);
      throw error;
    }
  };

  // Load services and staff on component mount
  useEffect(() => {
    fetchServices();
    fetchClinicStaff();
  }, []);
  
  // Apply filter and search whenever services list changes
  useEffect(() => {
    if (services.length > 0 || services.length === 0) {
      filterServices();
    }
  }, [services, searchQuery, statusFilter]);
  
  // Filter services based on search query and status filter
  const filterServices = () => {
    let filtered = [...services];
    
    if (searchQuery.trim() !== '') {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(service => {
        return (
          service.name.toLowerCase().includes(query) ||
          service.description.toLowerCase().includes(query) ||
          (service.vetName && service.vetName.toLowerCase().includes(query))
        );
      });
    }
    
    if (statusFilter !== '') {
      filtered = filtered.filter(service => service.status === statusFilter);
    }
    
    setFilteredServices(filtered);
  };
  
  // Handle search input
  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
  };
  
  // Handle status filter change
  const handleStatusFilterChange = (e) => {
    setStatusFilter(e.target.value);
  };

  // Form handling
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value
    });
  };

  // Modal control functions
  const openAddModal = () => {
    setIsEditing(false);
    setFormData({
      name: "",
      description: "",
      price: "",
      duration: "",
      type: "Services Offered",
      status: "Available",
      vetAssignedId: ""
    });
    setIsAddModalOpen(true);
  };

  const openEditModal = (serviceId) => {
    setIsEditing(true);
    
    const service = services.find(s => s.serviceID === serviceId);
    if (service) {
      setFormData({
        name: service.name,
        description: service.description,
        price: service.price,
        duration: service.duration,
        type: service.type,
        status: service.status,
        vetAssignedId: service.vetAssignedId || ""
      });
      setCurrentService(service);
      setIsAddModalOpen(true);
    } else {
      alert("Service not found");
    }
  };

  const openDeleteModal = (service) => {
    setCurrentService(service);
    setIsDeleteModalOpen(true);
  };
  
  const openExportModal = () => {
    setIsExportModalOpen(true);
  };
  
  const closeModal = () => {
    setIsAddModalOpen(false);
    setIsDeleteModalOpen(false);
    setIsExportModalOpen(false);
    setError(null);
  };

  const closeErrorModal = () => {
    setIsErrorModalOpen(false);
    setValidationErrors([]);
  };

  const closeSuccessModal = () => {
    setIsSuccessModalOpen(false);
    setSuccessMessage("");
  };

  const closeNoChangeModal = () => {
    setIsNoChangeModalOpen(false);
  };

  // Check if form data has changed
  const hasFormDataChanged = () => {
    if (!isEditing || !currentService) return true;
    
    // Convert values to strings for consistent comparison
    const formPrice = String(formData.price || "").trim();
    const servicePrice = String(currentService.price || "").trim();
    const formVetId = String(formData.vetAssignedId || "").trim();
    const serviceVetId = String(currentService.vetAssignedId || "").trim();
    
    return (
      String(formData.name || "").trim() !== String(currentService.name || "").trim() ||
      String(formData.description || "").trim() !== String(currentService.description || "").trim() ||
      formPrice !== servicePrice ||
      String(formData.duration || "").trim() !== String(currentService.duration || "").trim() ||
      String(formData.type || "").trim() !== String(currentService.type || "").trim() ||
      String(formData.status || "").trim() !== String(currentService.status || "").trim() ||
      formVetId !== serviceVetId
    );
  };

  // Validate form data
  const validateFormData = () => {
    const errors = [];
    
    if (!formData.name || formData.name.trim() === '') {
      errors.push("Service Name is required");
    }
    if (!formData.description || formData.description.trim() === '') {
      errors.push("Description is required");
    }
    if (!formData.price || formData.price.trim() === '') {
      errors.push("Price is required");
    }
    if (!formData.duration || formData.duration.trim() === '') {
      errors.push("Duration is required");
    }
    
    return errors;
  };

  // Save/update service
  const handleSave = async () => {
    // Validate form data
    const errors = validateFormData();
    
    if (errors.length > 0) {
      setValidationErrors(errors);
      setIsErrorModalOpen(true);
      return;
    }
    
    // Check if there are any changes when editing
    if (isEditing && currentService && !hasFormDataChanged()) {
      setIsNoChangeModalOpen(true);
      return;
    }
    
    try {
      setLoading(true);
      setError(null);
      
      if (isEditing && currentService) {
        await updateService(currentService.serviceID, formData);
        setSuccessMessage("Service updated successfully!");
        setIsSuccessModalOpen(true);
      } else {
        await createService(formData);
        setSuccessMessage("Service added successfully!");
        setIsSuccessModalOpen(true);
      }
      
      await fetchServices();
      closeModal();
      
    } catch (error) {
      console.error("Error saving service:", error);
      setError(error.message);
      setValidationErrors([error.message]);
      setIsErrorModalOpen(true);
    } finally {
      setLoading(false);
    }
  };

  // Delete service
  const handleDelete = async () => {
    if (currentService) {
      try {
        setLoading(true);
        await deleteService(currentService.serviceID);
        alert("Service deleted successfully!");
        
        await fetchServices();
        closeModal();
      } catch (error) {
        console.error("Error deleting service:", error);
        setError(error.message);
      } finally {
        setLoading(false);
      }
    }
  };
  
  // Export to PDF
  const exportToPDF = () => {
    try {
      const doc = new jsPDF();
      
      doc.setFontSize(18);
      doc.text('Animalandia Clinic Services', 14, 22);
      doc.setFontSize(11);
      doc.text(`Generated on ${new Date().toLocaleDateString()}`, 14, 30);
      
      const tableColumn = ["ID", "Service Name", "Vet Assigned", "Price", "Duration", "Type", "Status"];
      
      const tableRows = filteredServices.map(service => [
        `S${service.serviceID}`,
        service.name,
        service.vetName || 'Not Assigned',
        service.price,
        service.duration,
        service.type,
        service.status
      ]);
      
      autoTable(doc, {
        head: [tableColumn],
        body: tableRows,
        startY: 40,
        styles: {
          fontSize: 9,
          cellPadding: 3,
          lineColor: [200, 200, 200]
        },
        headStyles: {
          fillColor: [0, 204, 255],
          textColor: [255, 255, 255],
          fontStyle: 'bold'
        },
        alternateRowStyles: {
          fillColor: [240, 240, 240]
        }
      });
      
      doc.save('AnimalandiaServicesList.pdf');
      setIsExportModalOpen(false);
    } catch (err) {
      console.error("Error exporting to PDF:", err);
      alert("Error exporting to PDF: " + err.message);
    }
  };

  // Export to Excel
  const exportToExcel = () => {
    try {
      const excelData = filteredServices.map(service => ({
        "Service ID": `S${service.serviceID}`,
        "Service Name": service.name,
        "Vet Assigned": service.vetName || 'Not Assigned',
        "Description": service.description,
        "Price": service.price,
        "Duration": service.duration,
        "Type": service.type,
        "Status": service.status
      }));
      
      const worksheet = XLSX.utils.json_to_sheet(excelData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'ServicesList');
      
      XLSX.writeFile(workbook, 'AnimalandiaServicesList.xlsx');
      setIsExportModalOpen(false);
    } catch (err) {
      console.error("Error exporting to Excel:", err);
      alert("Error exporting to Excel: " + err.message);
    }
  };

  // Handle export
  const handleExport = () => {
    if (exportFormat === 'pdf') {
      exportToPDF();
    } else {
      exportToExcel();
    }
  };

  return (
    <div className="service-container">
      <div className="service-header">
        <h2 className="service-title">SERVICES</h2>
        <div className="service-controls">
          <input 
            type="text" 
            placeholder="Search" 
            className="service-search-input"
            value={searchQuery}
            onChange={handleSearchChange}
          />
          
          <div className="service-custom-select">
            <select
              value={statusFilter}
              onChange={handleStatusFilterChange}
            >
              <option value="">All Status</option>
              <option value="Available">Available</option>
              <option value="Unavailable">Unavailable</option>
            </select>
            <FiChevronDown className="service-dropdown-icon" />
          </div>
          
          <button className="service-export-btn" onClick={openExportModal}>
            <FiUpload className="service-btn-icon" /> Export
          </button>
        
          <button className="service-add-btn" onClick={openAddModal}>
            <FiPlus className="service-add-btn-icon" /> SERVICES
          </button>
        </div>
      </div>
      
      <div className="service-table-container">
        {loading ? (
          <div className="service-loading">Loading services...</div>
        ) : error && !isAddModalOpen && !isDeleteModalOpen && !isExportModalOpen ? (
          <div className="service-error">
            {error}
            <button onClick={fetchServices} style={{ marginLeft: '10px' }}>
              Retry
            </button>
          </div>
        ) : (
          <div className="service-table-container-spl">
          <table className="service-table-spl">
            <thead>
              <tr>
                <th>Service Name</th>
                <th>Vet Assigned</th>
                <th>Price</th>
                <th>Duration</th>
                <th>Type</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredServices.length > 0 ? (
                filteredServices.map((service) => (
                  <tr key={service.serviceID}>
                    <td>{service.name}</td>
                    <td>
                      {service.vetName ? (
                        <span>
                          {service.vetName}
                          {service.vetStatus === 'On Leave' && (
                            <span style={{ 
                              marginLeft: '8px', 
                              fontSize: '11px', 
                              color: '#f59e0b',
                              backgroundColor: '#fef3c7',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontWeight: '500'
                            }}>
                              On Leave
                            </span>
                          )}
                        </span>
                      ) : (
                        <span style={{ color: '#999', fontStyle: 'italic' }}>Not Assigned</span>
                      )}
                    </td>
                    <td>{service.price}</td>
                    <td>{service.duration}</td>
                    <td>{service.type}</td>
                    <td>
                      <span className={`service-status ${service.status.toLowerCase()}`}>
                        {service.status}
                        {service.vetStatus === 'On Leave' && service.status === 'Unavailable' && (
                          <span style={{ 
                            display: 'block',
                            fontSize: '10px',
                            marginTop: '2px',
                            fontStyle: 'italic'
                          }}>
                            (Vet on leave)
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="service-actions">
                      <button 
                        className="service-edit-btn" 
                        onClick={() => openEditModal(service.serviceID)}
                      >
                        <FiEdit className="btn-icon" />
                        Edit
                      </button>
                      <button 
                        className="service-delete-btn" 
                        onClick={() => openDeleteModal(service)}
                      >
                      <RiDeleteBin5Line className="btn-icon" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center' }}>
                    {searchQuery || statusFilter ? 
                      'No services found matching your criteria.' : 
                      'No services found. Please add a service.'
                    }
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          </div>
        )}
      </div>
      
      {/* Add/Edit Service Modal */}
      {isAddModalOpen && (
        <div className="service-modal-overlay">
          <div className="service-modal service-new-modal-style">
            <div className="service-modal-header">
              <h2>{isEditing ? "Edit Service" : "Add Service"}</h2>
              <button className="service-modal-close" onClick={closeModal}>
                <FiX />
              </button>
            </div>
            
            <div className="service-modal-body">
              {error && (
                <div className="service-error-alert">
                  <div className="service-error-content">
                    <FiX className="service-error-icon" />
                    <span className="service-error-message">{error}</span>
                    <button 
                      className="service-error-close" 
                      onClick={() => setError(null)}
                    >
                      <FiX />
                    </button>
                  </div>
                </div>
              )}
              
              <div className="service-modal-content">
              <div className="service-form-group">
                <label>Service Name *</label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="Enter service name"
                  required
                />
              </div>
              
              <div className="service-form-group">
                <label>Description *</label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  placeholder="Enter description"
                  required
                />
              </div>
              
              <div className="service-form-row">
                <div className="service-form-group">
                  <label>Vet Assigned</label>
                  <div className="service-select-wrapper">
                    <select
                      name="vetAssignedId"
                      value={formData.vetAssignedId}
                      onChange={handleInputChange}
                    >
                      <option value="">Select Vet (Optional)</option>
                      {clinicStaff.map(staff => (
                        <option key={staff.staff_id} value={staff.staff_id}>
                          {`${staff.first_name} ${staff.last_name} - ${staff.position}`}
                        </option>
                      ))}
                    </select>
                    <FiChevronDown className="service-select-icon" />
                  </div>
                  {clinicStaff.length === 0 && (
                    <p style={{ fontSize: '12px', color: '#f59e0b', marginTop: '4px' }}>
                      No active staff available. Please add clinic staff first.
                    </p>
                  )}
                </div>
                
                <div className="service-form-group">
                  <label>Price *</label>
                  <input
                    type="text"
                    name="price"
                    value={formData.price}
                    onChange={handleInputChange}
                    placeholder="Enter price"
                    required
                  />
                </div>
              </div>
              
              <div className="service-form-row">
                <div className="service-form-group">
                  <label>Duration *</label>
                  <div className="service-select-wrapper">
                    <select
                      name="duration"
                      value={formData.duration}
                      onChange={handleInputChange}
                      required
                    >
                      <option value="">Select duration</option>
                      <option value="5 minutes">5 minutes</option>
                      <option value="10 minutes">10 minutes</option>
                      <option value="15 minutes">15 minutes</option>
                      <option value="20 minutes">20 minutes</option>
                      <option value="25 minutes">25 minutes</option>
                      <option value="30 minutes">30 minutes</option>
                      <option value="45 minutes">45 minutes</option>
                      <option value="50 minutes">50 minutes</option>
                      <option value="55 minutes">55 minutes</option>
                      <option value="60 minutes">60 minutes</option>
                      <option value="65 minutes">65 minutes</option>
                      <option value="70 minutes">70 minutes</option>
                      <option value="75 minutes">75 minutes</option>
                      <option value="80 minutes">80 minutes</option>
                      <option value="85 minutes">85 minutes</option>
                      <option value="90 minutes">90 minutes</option>
                    </select>
                    <FiChevronDown className="service-select-icon" />
                  </div>
                </div>
                
                <div className="service-form-group">
                  <label>Service Type *</label>
                  <div className="service-select-wrapper">
                    <select
                      name="type"
                      value={formData.type}
                      onChange={handleInputChange}
                    >
                      <option value="Services Offered">Services Offered</option>
                      <option value="Laboratory Services">Laboratory Services</option>
                    </select>
                    <FiChevronDown className="service-select-icon" />
                  </div>
                </div>
              </div>
              
              <div className="service-form-row">
                <div className="service-form-group">
                  <label>Status *</label>
                  <div className="service-select-wrapper">
                    <select
                      name="status"
                      value={formData.status}
                      onChange={handleInputChange}
                    >
                      <option value="Available">Available</option>
                      <option value="Unavailable">Unavailable</option>
                    </select>
                    <FiChevronDown className="service-select-icon" />
                  </div>
                  <p style={{ fontSize: '12px', color: '#666', marginTop: '4px' }}>
                    Note: Service will be automatically unavailable if assigned vet is on leave
                  </p>
                </div>
              </div>
            </div>
            </div>
            <div className="service-modal-footer">
              <button 
                className="service-save-btn" 
                onClick={handleSave}
                disabled={loading}
              >
                {loading ? 'Saving...' : (isEditing ? "UPDATE" : "SAVE")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Error Modal */}
      {isErrorModalOpen && (
        <div className="service-modal-overlay">
          <div className="service-modal" style={{ maxWidth: '500px' }}>
            <div className="service-modal-header">
              <h2 style={{ color: '#ffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FiAlertCircle /> Required Fields
              </h2>
              <button className="service-modal-close" onClick={closeErrorModal}>
                <FiX />
              </button>
            </div>
            
            <div className="service-modal-body" style={{ padding: '24px' }}>
              <p style={{ marginBottom: '16px', color: '#666' }}>
                Please fill in the following required fields:
              </p>
              
              <ul style={{ 
                listStyle: 'none', 
                padding: 0, 
                margin: 0,
                maxHeight: '300px',
                overflowY: 'auto'
              }} className="error-modal-list">
                {validationErrors.map((error, index) => (
                  <li 
                    key={index}
                    style={{
                      padding: '10px 12px',
                      marginBottom: '8px',
                      backgroundColor: '#fee2e2',
                      borderLeft: '4px solid #ef4444',
                      borderRadius: '4px',
                      color: '#991b1b',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '8px'
                    }}
                  >
                    <FiAlertCircle style={{ flexShrink: 0, marginTop: '2px' }} />
                    <span>{error}</span>
                  </li>
                ))}
              </ul>
            </div>
            
            <div className="service-modal-footer">
              <button 
                className="service-save-btn" 
                onClick={closeErrorModal}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success Modal */}
      {isSuccessModalOpen && (
        <div className="service-modal-overlay">
          <div className="service-modal" style={{ maxWidth: '600px' }}>
            <div className="service-modal-header">
              <h2 style={{ color: '#ffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                 Success
              </h2>
            </div>
            
            <div className="service-modal-body" style={{ padding: '24px', textAlign: 'center' }}>
              <div style={{ 
                display: 'flex', 
                flexDirection: 'column', 
                alignItems: 'center', 
                gap: '16px' 
              }}>
                <FiCheckCircle style={{ fontSize: '48px', color: '#0c80fb' }} />
                <p style={{ fontSize: '16px', color: '#374151', margin: 0 }}>
                  {successMessage}
                </p>
              </div>
            </div>
            
            <div className="service-modal-footer">
              <button 
                className="service-save-btn" 
                onClick={closeSuccessModal}
                style={{ background: 'linear-gradient(135deg, #0c80fb 0%, #253ac3 100%)' }}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* No Change Modal */}
      {isNoChangeModalOpen && (
        <div className="service-modal-overlay">
          <div className="service-modal service-no-change-modal">
            <div className="service-modal-header">
              <h2 className="service-no-change-modal-title">
                No Changes Detected
              </h2>
              <button className="service-modal-close" onClick={closeNoChangeModal}>
                <FiX />
              </button>
            </div>
            
            <div className="service-modal-body service-no-change-modal-body">
              <div className="service-no-change-modal-content">
                <FiInfo className="service-no-change-icon" />
                <p className="service-no-change-message">
                  No changes were made to the service. Please modify at least one field before updating.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {isDeleteModalOpen && (
        <div className="service-modal-overlay">
          <div className="service-modal service-delete-modal">
            <div className="service-modal-header">
              <h2 className="service-delete-modal-title">
                Delete Service
              </h2>
            </div>
            
            <div className="service-modal-body service-delete-modal-body">
              <div className="service-delete-modal-content">
                <FiTrash2 className="service-delete-icon" />
                <p className="service-delete-message">
                  Are you sure you want to delete this service?
                </p>
              </div>
            </div>
            
            <div className="service-modal-footer service-delete-modal-footer">
            <button 
                className="service-confirm-delete-btn" 
                onClick={handleDelete}
                disabled={loading}
              >
                {loading ? 'Deleting...' : 'Delete'}
              </button>              
              <button 
                className="service-cancel-btn" 
                onClick={closeModal}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Export Modal */}
      {isExportModalOpen && (
        <div className="service-modal-overlay">
          <div className="service-export-modal">
            <div className="service-export-modal-header">
              <h2>Export Services List</h2>
              <button className="service-modal-close" onClick={closeModal}>
                <FiX />
              </button>
            </div>
            
            <div className="service-export-modal-body">
              <p>Select the format to export the services list:</p>
              
              <div className="service-export-options">
                <div 
                  className={`service-export-option ${exportFormat === 'pdf' ? 'service-export-option-active' : ''}`}
                  onClick={() => setExportFormat('pdf')}
                >
                  <FiFile className="service-export-icon" />
                  <span>PDF</span>
                  <p className="service-export-label">Portable Document Format</p>
                </div>
                
                <div 
                  className={`service-export-option ${exportFormat === 'excel' ? 'service-export-option-active' : ''}`}
                  onClick={() => setExportFormat('excel')}
                >
                  <FiFileText className="service-export-icon" />
                  <span>Excel</span>
                  <p className="service-export-label">Microsoft Excel Spreadsheet</p>
                </div>
              </div>
            </div>
            
            <div className="service-export-modal-footer">
                <button className="service-export-confirm-btn" onClick={handleExport}>
                Export
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Service;