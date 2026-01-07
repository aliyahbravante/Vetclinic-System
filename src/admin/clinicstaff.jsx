// ClinicStaff.jsx - HOSTED VERSION
import React, { useState, useEffect } from "react";
import "./ClinicStaff.css";
import { FiChevronDown, FiPlus, FiDownload, FiEye, FiEdit, FiFile, FiFileText, FiX, FiCalendar, FiAlertCircle, FiCheckCircle, FiInfo, FiTrash2 } from "react-icons/fi";
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

// API Configuration - UPDATED FOR HOSTED ENVIRONMENT
const API_BASE_URL = 'http://animalandiasmartcare.com/backend';
const API_ENDPOINTS = {
  staff: `${API_BASE_URL}/clinic_staff_api.php`
};

// Mock data for offline/development use
const MOCK_STAFF = [
  {
    staff_id: 1,
    first_name: "Maria",
    middle_name: "Cruz",
    last_name: "Santos",
    gender: "Female",
    contact_number: "09123456789",
    position: "Veterinarian",
    department: "Medical",
    employment_status: "Active",
    date_hired: "2020-01-15"
  },
  {
    staff_id: 2,
    first_name: "John",
    middle_name: "Michael",
    last_name: "Reyes",
    gender: "Male",
    contact_number: "09987654321",
    position: "Veterinary Technician",
    department: "Medical",
    employment_status: "Active",
    date_hired: "2021-03-20"
  },
  {
    staff_id: 3,
    first_name: "Anna",
    middle_name: "",
    last_name: "Garcia",
    gender: "Female",
    contact_number: "09111222333",
    position: "Receptionist",
    department: "Administration",
    employment_status: "Active",
    date_hired: "2022-05-10"
  },
  {
    staff_id: 4,
    first_name: "Robert",
    middle_name: "James",
    last_name: "Torres",
    gender: "Male",
    contact_number: "09444555666",
    position: "Veterinarian",
    department: "Medical",
    employment_status: "On Leave",
    date_hired: "2019-08-12"
  },
  {
    staff_id: 5,
    first_name: "Sarah",
    middle_name: "Jane",
    last_name: "Lopez",
    gender: "Female",
    contact_number: "09777888999",
    position: "Veterinary Assistant",
    department: "Medical",
    employment_status: "Active",
    date_hired: "2023-01-05"
  }
];

function ClinicStaff() {
  // State Management
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('add'); // 'add', 'edit', or 'details'
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState('pdf');
  const [isErrorModalOpen, setIsErrorModalOpen] = useState(false);
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
  const [isNoChangeModalOpen, setIsNoChangeModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [validationErrors, setValidationErrors] = useState([]);
  const [successMessage, setSuccessMessage] = useState("");
  const [originalStaffData, setOriginalStaffData] = useState(null);
  const [currentStaffToDelete, setCurrentStaffToDelete] = useState(null);
  
  const [staffData, setStaffData] = useState({
    firstName: "",
    middleName: "",
    lastName: "",
    gender: "Female",
    contactNumber: "",
    position: "",
    department: "",
    employmentStatus: "Active",
    dateHired: ""
  });
  
  // State for staff list
  const [staffList, setStaffList] = useState([]);
  const [filteredStaffList, setFilteredStaffList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  // State for search and filter
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  
  // Selected staff ID for edit/details
  const [selectedStaffId, setSelectedStaffId] = useState(null);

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
      const response = await apiCall(`${API_ENDPOINTS.staff}?test`);
      console.log('API Connection Test:', response);
      return response.success;
    } catch (error) {
      console.error('API Connection Test Failed:', error);
      throw new Error(`Cannot connect to API: ${error.message}`);
    }
  };

  // Fetch all staff data
  const fetchStaffData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      await testAPIConnection();
      
      const response = await apiCall(API_ENDPOINTS.staff);
      
      if (response && response.success) {
        setStaffList(response.staff || []);
        console.log('Staff loaded successfully:', response.staff.length, 'records');
      } else {
        // If backend response is unexpected, use mock data
        console.warn('Backend response unexpected, using mock data');
        setStaffList(MOCK_STAFF);
      }
    } catch (error) {
      // If backend is unavailable, use mock data instead of showing error
      console.warn('Backend unavailable, using mock data for development:', error.message);
      setStaffList(MOCK_STAFF);
    } finally {
      setLoading(false);
    }
  };

  // Create new staff member
  const createStaffMember = async (staffData) => {
    try {
      console.log('Sending staff payload:', staffData);

      const response = await apiCall(API_ENDPOINTS.staff, {
        method: 'POST',
        body: JSON.stringify(staffData)
      });

      if (response && response.success) {
        return response;
      } else {
        throw new Error(response?.message || "Unknown error occurred");
      }
    } catch (error) {
      console.error('Error creating staff member:', error);
      throw error;
    }
  };

  // Update staff member
  const updateStaffMember = async (staffId, staffData) => {
    try {
      const response = await apiCall(`${API_ENDPOINTS.staff}?id=${staffId}`, {
        method: 'PUT',
        body: JSON.stringify(staffData)
      });

      if (response && response.success) {
        return response;
      } else {
        throw new Error(response?.message || "Unknown error occurred");
      }
    } catch (error) {
      console.error('Error updating staff member:', error);
      throw error;
    }
  };

  // Delete staff member
  const deleteStaffMember = async (staffId) => {
    try {
      const response = await apiCall(`${API_ENDPOINTS.staff}?id=${staffId}`, {
        method: 'DELETE'
      });

      if (response && response.success) {
        return response;
      } else {
        throw new Error(response?.message || "Unknown error occurred");
      }
    } catch (error) {
      console.error('Error deleting staff member:', error);
      throw error;
    }
  };

  // Hooks
  useEffect(() => {
    fetchStaffData();
  }, []);

  useEffect(() => {
    filterStaffList();
  }, [staffList, searchQuery, statusFilter]);
  
  // Filter staff list
  const filterStaffList = () => {
    let filtered = [...staffList];
    
    if (searchQuery.trim() !== '') {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(staff => {
        const fullName = `${staff.first_name} ${staff.middle_name || ''} ${staff.last_name}`.toLowerCase();
        return (
          fullName.includes(query) ||
          staff.position.toLowerCase().includes(query) ||
          staff.department.toLowerCase().includes(query)
        );
      });
    }
    
    if (statusFilter !== '') {
      filtered = filtered.filter(staff => staff.employment_status === statusFilter);
    }
    
    setFilteredStaffList(filtered);
  };
  
  // Handle search input
  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
  };
  
  // Handle status filter change
  const handleStatusFilterChange = (e) => {
    setStatusFilter(e.target.value);
  };

  // Modal Functions
  const openAddModal = () => {
    setModalMode('add');
    setSelectedStaffId(null);
    setStaffData({
      firstName: "",
      middleName: "",
      lastName: "",
      gender: "Female",
      contactNumber: "",
      position: "",
      department: "",
      employmentStatus: "Active",
      dateHired: ""
    });
    setIsModalOpen(true);
  };

  const openEditModal = (staffId) => {
    setModalMode('edit');
    setSelectedStaffId(staffId);
    
    const staff = staffList.find(s => s.staff_id === staffId);
    
    if (staff) {
      const editData = {
        firstName: staff.first_name,
        middleName: staff.middle_name || "",
        lastName: staff.last_name,
        gender: staff.gender,
        contactNumber: staff.contact_number,
        position: staff.position,
        department: staff.department,
        employmentStatus: staff.employment_status,
        dateHired: staff.date_hired
      };
      
      setStaffData(editData);
      // Store original data for change detection
      setOriginalStaffData({ ...editData });
      
      setIsModalOpen(true);
    } else {
      alert("Staff member not found");
    }
  };

  const openDetailsModal = (staffId) => {
    setModalMode('details');
    setSelectedStaffId(staffId);
    
    const staff = staffList.find(s => s.staff_id === staffId);
    
    if (staff) {
      setStaffData({
        firstName: staff.first_name,
        middleName: staff.middle_name || "",
        lastName: staff.last_name,
        gender: staff.gender,
        contactNumber: staff.contact_number,
        position: staff.position,
        department: staff.department,
        employmentStatus: staff.employment_status,
        dateHired: staff.date_hired
      });
      
      setIsModalOpen(true);
    } else {
      alert("Staff member not found");
    }
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setIsExportModalOpen(false);
    setIsDeleteModalOpen(false);
    setOriginalStaffData(null);
    setCurrentStaffToDelete(null);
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

  const openDeleteModal = (staff) => {
    setCurrentStaffToDelete(staff);
    setIsDeleteModalOpen(true);
  };

  const closeDeleteModal = () => {
    setIsDeleteModalOpen(false);
    setCurrentStaffToDelete(null);
  };

  // Validate form data
  const validateFormData = () => {
    const errors = [];
    
    if (!staffData.firstName || staffData.firstName.trim() === '') {
      errors.push("First Name is required");
    }
    if (!staffData.lastName || staffData.lastName.trim() === '') {
      errors.push("Last Name is required");
    }
    if (!staffData.contactNumber || staffData.contactNumber.trim() === '') {
      errors.push("Contact Number is required");
    }
    if (!staffData.position || staffData.position.trim() === '') {
      errors.push("Position is required");
    }
    if (!staffData.department || staffData.department.trim() === '') {
      errors.push("Department is required");
    }
    if (!staffData.dateHired || staffData.dateHired.trim() === '') {
      errors.push("Date Hired is required");
    }
    
    return errors;
  };

  // Check if form data has changed
  const hasFormDataChanged = () => {
    if (modalMode !== 'edit' || !originalStaffData) return true;
    
    // Convert values to strings for consistent comparison
    const currentFirstName = String(staffData.firstName || "").trim();
    const originalFirstName = String(originalStaffData.firstName || "").trim();
    const currentLastName = String(staffData.lastName || "").trim();
    const originalLastName = String(originalStaffData.lastName || "").trim();
    const currentMiddleName = String(staffData.middleName || "").trim();
    const originalMiddleName = String(originalStaffData.middleName || "").trim();
    const currentContact = String(staffData.contactNumber || "").trim();
    const originalContact = String(originalStaffData.contactNumber || "").trim();
    const currentPosition = String(staffData.position || "").trim();
    const originalPosition = String(originalStaffData.position || "").trim();
    const currentDepartment = String(staffData.department || "").trim();
    const originalDepartment = String(originalStaffData.department || "").trim();
    const currentDateHired = String(staffData.dateHired || "").trim();
    const originalDateHired = String(originalStaffData.dateHired || "").trim();
    
    return (
      currentFirstName !== originalFirstName ||
      currentLastName !== originalLastName ||
      currentMiddleName !== originalMiddleName ||
      currentContact !== originalContact ||
      currentPosition !== originalPosition ||
      currentDepartment !== originalDepartment ||
      String(staffData.gender || "").trim() !== String(originalStaffData.gender || "").trim() ||
      String(staffData.employmentStatus || "").trim() !== String(originalStaffData.employmentStatus || "").trim() ||
      currentDateHired !== originalDateHired
    );
  };
  
  // Export Functions
  const openExportModal = () => {
    setIsExportModalOpen(true);
  };
  
  const closeExportModal = () => {
    setIsExportModalOpen(false);
  };
  
  // Export to PDF
  const exportToPDF = () => {
    try {
      const doc = new jsPDF();
      
      doc.setFontSize(18);
      doc.text('Animalandia Clinic Staff List', 14, 22);
      doc.setFontSize(11);
      doc.text(`Generated on ${new Date().toLocaleDateString()}`, 14, 30);
      
      const tableColumn = ["ID", "Name", "Position", "Department", "Contact", "Status"];
      
      const tableRows = filteredStaffList.map(staff => [
        `S${staff.staff_id}`,
        `${staff.first_name} ${staff.middle_name || ''} ${staff.last_name}`,
        staff.position,
        staff.department,
        staff.contact_number,
        staff.employment_status
      ]);
      
      autoTable(doc, {
        head: [tableColumn],
        body: tableRows,
        startY: 40,
        styles: {
          fontSize: 10,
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
      
      doc.save('AnimalandiaStaffList.pdf');
      closeExportModal();
    } catch (err) {
      console.error("Error exporting to PDF:", err);
      alert("Error exporting to PDF: " + err.message);
    }
  };

  // Export to Excel
  const exportToExcel = () => {
    try {
      const excelData = filteredStaffList.map(staff => ({
        "Full Name": `${staff.first_name} ${staff.middle_name || ''} ${staff.last_name}`,
        "Gender": staff.gender,
        "Contact Number": staff.contact_number,
        "Position": staff.position,
        "Department": staff.department,
        "Employment Status": staff.employment_status,
        "Date Hired": formatDate(staff.date_hired)
      }));
      
      const worksheet = XLSX.utils.json_to_sheet(excelData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'StaffList');
      
      XLSX.writeFile(workbook, 'AnimalandiaStaffList.xlsx');
      closeExportModal();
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

  // Form Handling
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setStaffData({
      ...staffData,
      [name]: value,
    });
  };

  const handleSave = async () => {
    // Validate form data
    const errors = validateFormData();
    
    if (errors.length > 0) {
      setValidationErrors(errors);
      setIsErrorModalOpen(true);
      return;
    }
    
    // Check if there are any changes when editing
    if (modalMode === 'edit' && !hasFormDataChanged()) {
      setIsNoChangeModalOpen(true);
      return;
    }
    
    try {
      setLoading(true);
      setError(null);
      
      if (modalMode === 'add') {
        await createStaffMember(staffData);
        setSuccessMessage("Staff member added successfully!");
        setIsSuccessModalOpen(true);
      } else {
        await updateStaffMember(selectedStaffId, staffData);
        setSuccessMessage("Staff member updated successfully!");
        setIsSuccessModalOpen(true);
      }
      
      await fetchStaffData();
      closeModal();
      
    } catch (error) {
      console.error("Error saving staff data:", error);
      setError(error.message);
      setValidationErrors([error.message]);
      setIsErrorModalOpen(true);
    } finally {
      setLoading(false);
    }
  };

  // Delete staff member
  const handleDelete = async () => {
    if (!currentStaffToDelete) return;
    
    try {
      setLoading(true);
      await deleteStaffMember(currentStaffToDelete.staff_id);
      setSuccessMessage("Staff member deleted successfully!");
      setIsSuccessModalOpen(true);
      await fetchStaffData();
      closeDeleteModal();
    } catch (error) {
      console.error("Error deleting staff member:", error);
      setValidationErrors([`Error deleting staff member: ${error.message}`]);
      setIsErrorModalOpen(true);
    } finally {
      setLoading(false);
    }
  };

  // Utility Functions
  const formatDate = (dateString) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    return `${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}-${date.getFullYear()}`;
  };

  const getModalTitle = () => {
    switch (modalMode) {
      case 'add':
        return 'Add Clinic Staff';
      case 'edit':
        return 'Update Clinic Staff';
      case 'details':
        return 'Clinic Staff Details';
      default:
        return 'Clinic Staff';
    }
  };
  
  const getStatusClass = (status) => {
    switch (status.toLowerCase()) {
      case 'active':
        return 'staff-status-active';
      case 'inactive':
        return 'staff-status-inactive';
      case 'on leave':
        return 'staff-status-onleave';
      default:
        return '';
    }
  };

  return (
    <div className="stafflist-container">
      <div className="stafflist-header">
        <h2 className="stafflist-title">CLINIC STAFF</h2>
        <div className="staff-controls">
          <input 
            type="text" 
            placeholder="Search" 
            value={searchQuery}
            onChange={handleSearchChange}
          />
          
          <div className="staff-custom-select">
            <select 
              value={statusFilter}
              onChange={handleStatusFilterChange}
            >
              <option value="">All Status</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
              <option value="On Leave">On Leave</option>
            </select>
            <FiChevronDown className="staff-dropdown-icon" />
          </div>

          <button className="staff-export-btn" onClick={openExportModal}>
            <FiDownload className="staff-btn-icon" />
            Export
          </button>
        
          <button className="staff-add-btn" onClick={openAddModal}>
            <FiPlus className="staff-add-btn-icon" /> STAFF
          </button>
        </div>
      </div>
      
      <div className="stafflist-table-container">
        {loading ? (
          <div className="staff-loading">Loading staff data...</div>
        ) : error ? (
          <div className="staff-error">
            {error}
            <button onClick={fetchStaffData} style={{ marginLeft: '10px' }}>
              Retry
            </button>
          </div>
        ) : (
          <table className="staff-modern-table">
            <thead>
              <tr>
                <th>Full Name</th>
                <th>Position</th>
                <th>Contact Number</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredStaffList.length > 0 ? (
                filteredStaffList.map((staff) => (
                  <tr key={staff.staff_id}>
                    <td>{`${staff.first_name} ${staff.middle_name ? staff.middle_name + ' ' : ''}${staff.last_name}`}</td>
                    <td>{staff.position}</td>
                    <td>{staff.contact_number}</td>
                    <td><span className={`staff-status ${getStatusClass(staff.employment_status)}`}>{staff.employment_status}</span></td>
                    <td className="staff-actions">
                      <button 
                        className="staff-see-details-btn" 
                        onClick={() => openDetailsModal(staff.staff_id)}
                      >
                        <FiEye className="staff-btn-icon" />See Details
                      </button>
                      <button 
                        className="staff-edit-btn" 
                        onClick={() => openEditModal(staff.staff_id)}
                        style={{ marginLeft: '5px' }}
                      >
                        <FiEdit className="staff-btn-icon" />Edit
                      </button>
                      <button 
                        className="staff-delete-btn" 
                        onClick={() => openDeleteModal(staff)}
                        style={{ marginLeft: '5px' }}
                      >
                        <FiTrash2 className="staff-btn-icon" />Delete
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '2rem' }}>
                    {searchQuery || statusFilter ? 
                      'No staff members found matching your criteria.' : 
                      'No staff members found. Please add a staff member.'
                    }
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
      
      {/* Staff Modal */}
      {isModalOpen && (
        <div className="staff-modal-new-overlay">
          <div className="staff-modal-new-content new-modal-style-staff">
            <div className="staff-modal-new-header">
              <h2>{getModalTitle()}</h2>
              <button className="staff-modal-new-close" onClick={closeModal}>
                <FiX />
              </button>
            </div>
            
            <div className="staff-modal-new-body">
              <div className="staff-top-section">
                {/* Personal Information Section */}
                <div className=".staff-info-section">
                  
                  {/* Name Fields */}
                  <div className="staff-form-new-row">
                    <div className="staff-form-new-group">
                      <label>First Name *</label>
                      <input
                        type="text"
                        name="firstName"
                        placeholder="Enter First Name"
                        value={staffData.firstName}
                        onChange={handleInputChange}
                        disabled={modalMode === 'details'}
                        required
                      />
                    </div>
                    
                    <div className="staff-form-new-group">
                      <label>Middle Name</label>
                      <input
                        type="text"
                        name="middleName"
                        placeholder="Enter Middle Name"
                        value={staffData.middleName}
                        onChange={handleInputChange}
                        disabled={modalMode === 'details'}
                      />
                    </div>
                    
                    <div className="staff-form-new-group">
                      <label>Last Name *</label>
                      <input
                        type="text"
                        name="lastName"
                        placeholder="Enter Last Name"
                        value={staffData.lastName}
                        onChange={handleInputChange}
                        disabled={modalMode === 'details'}
                        required
                      />
                    </div>
                  </div>
                  
                  {/* Gender and Contact */}
                  <div className="staff-form-new-row">
                    <div className="staff-form-new-group">
                      <label>Gender *</label>
                      <div className="staff-select-new-wrapper">
                        <select
                          name="gender"
                          value={staffData.gender}
                          onChange={handleInputChange}
                          disabled={modalMode === 'details'}
                        >
                          <option value="Female">Female</option>
                          <option value="Male">Male</option>
                        </select>
                        <FiChevronDown className="staff-select-new-icon" />
                      </div>
                    </div>
                    
                    <div className="staff-form-new-group">
                      <label>Contact Number *</label>
                      <input
                        type="text"
                        name="contactNumber"
                        placeholder="Enter Contact Number"
                        value={staffData.contactNumber}
                        onChange={handleInputChange}
                        disabled={modalMode === 'details'}
                        required
                      />
                    </div>
                  </div>
                  
                  {/* Work Details */}
                  <div className="staff-form-new-row">
                    <div className="staff-form-new-group">
                      <label>Position *</label>
                      <input
                        type="text"
                        name="position"
                        placeholder="Enter Position"
                        value={staffData.position}
                        onChange={handleInputChange}
                        disabled={modalMode === 'details'}
                        required
                      />
                    </div>
                    
                    <div className="staff-form-new-group">
                      <label>Department *</label>
                      <input
                        type="text"
                        name="department"
                        placeholder="Enter Department"
                        value={staffData.department}
                        onChange={handleInputChange}
                        disabled={modalMode === 'details'}
                        required
                      />
                    </div>
                  </div>
                  
                  {/* Employment Status and Date */}
                  <div className="staff-form-new-row">
                    <div className="staff-form-new-group">
                      <label>Employment Status *</label>
                      <div className="staff-select-new-wrapper">
                        <select
                          name="employmentStatus"
                          value={staffData.employmentStatus}
                          onChange={handleInputChange}
                          disabled={modalMode === 'details'}
                        >
                          <option value="Active">Active</option>
                          <option value="Inactive">Inactive</option>
                          <option value="On Leave">On Leave</option>
                        </select>
                        <FiChevronDown className="staff-select-new-icon" />
                      </div>
                    </div>
                    
                    <div className="staff-form-new-group">
                      <label>Date Hired *</label>
                      <div className="date-input-wrapper">
                        <input
                          type="date"
                          name="dateHired"
                          value={staffData.dateHired}
                          onChange={handleInputChange}
                          disabled={modalMode === 'details'}
                          required
                          className="date-input-with-icon"
                        />
                        <FiCalendar className="date-calendar-icon" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="staff-modal-new-footer">
              {modalMode === 'details' ? (
                <div className="staff-modal-actions">
                  
                </div>
              ) : (
                <button 
                  className="staff-save-new-btn" 
                  onClick={handleSave}
                  disabled={loading}
                >
                  {loading ? 'Saving...' : (modalMode === 'add' ? 'SAVE' : 'UPDATE')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      
      {/* Export Modal */}
      {isExportModalOpen && (
        <div className="staff-export-modal-overlay">
          <div className="staff-export-modal">
            <div className="staff-export-modal-header">
              <h2>Export Staff List</h2>
              <button className="staff-export-modal-close" onClick={closeExportModal}>
                <FiX />
              </button>
            </div>
            
            <div className="staff-export-modal-body">
              <p>Select the format to export the staff list:</p>
              
              <div className="staff-export-options">
                <div 
                  className={`staff-export-option ${exportFormat === 'pdf' ? 'staff-export-option-active' : ''}`}
                  onClick={() => setExportFormat('pdf')}
                >
                  <FiFile className="staff-export-icon" />
                  <span>PDF</span>
                  <p className="staff-export-label">Portable Document Format</p>
                </div>
                
                <div 
                  className={`staff-export-option ${exportFormat === 'excel' ? 'staff-export-option-active' : ''}`}
                  onClick={() => setExportFormat('excel')}
                >
                  <FiFileText className="staff-export-icon" />
                  <span>Excel</span>
                  <p className="staff-export-label">Microsoft Excel Spreadsheet</p>
                </div>
              </div>
            </div>
            
            <div className="staff-export-modal-footer">
              <button className="staff-export-btn-print" onClick={handleExport}>
                Export
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Error Modal */}
      {isErrorModalOpen && (
        <div className="staff-modal-new-overlay">
          <div className="staff-modal-new-content" style={{ maxWidth: '500px' }}>
            <div className="staff-modal-new-header">
              <h2 style={{ color: '#ffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FiAlertCircle /> Required Fields
              </h2>
              <button className="staff-modal-new-close" onClick={closeErrorModal}>
                <FiX />
              </button>
            </div>
            
            <div className="staff-modal-new-body" style={{ padding: '24px' }}>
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
            
            <div className="staff-modal-new-footer">
              <button 
                className="staff-save-new-btn" 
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
        <div className="staff-modal-new-overlay">
          <div className="staff-modal-new-content" style={{ maxWidth: '600px' }}>
            <div className="staff-modal-new-header">
              <h2 style={{ color: '#ffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                Success
              </h2>
            </div>
            
            <div className="staff-modal-new-body" style={{ padding: '24px', textAlign: 'center' }}>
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
            
            <div className="staff-modal-new-footer">
              <button 
                className="staff-save-new-btn staff-success-ok-btn" 
                onClick={closeSuccessModal}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* No Change Modal */}
      {isNoChangeModalOpen && (
        <div className="staff-modal-new-overlay">
          <div className="staff-modal-new-content staff-no-change-modal">
            <div className="staff-modal-new-header">
              <h2 className="staff-no-change-modal-title">
                No Changes Detected
              </h2>
              <button className="staff-modal-new-close" onClick={closeNoChangeModal}>
                <FiX />
              </button>
            </div>
            
            <div className="staff-modal-new-body staff-no-change-modal-body">
              <div className="staff-no-change-modal-content">
                <FiInfo className="staff-no-change-icon" />
                <p className="staff-no-change-message">
                  No changes were made to the staff member. Please modify at least one field before updating.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {isDeleteModalOpen && currentStaffToDelete && (
        <div className="staff-modal-new-overlay">
          <div className="staff-modal-new-content" style={{ maxWidth: '600px' }}>
            <div className="staff-modal-new-header">
              <h2 style={{ color: '#ffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                Delete Staff Member
              </h2>
            </div>
            
            <div className="staff-modal-new-body" style={{ padding: '24px', textAlign: 'center' }}>
              <div style={{ 
                display: 'flex', 
                flexDirection: 'column', 
                alignItems: 'center', 
                gap: '16px' 
              }}>
                <FiTrash2 style={{ fontSize: '48px', color: '#ef4444' }} />
                <p style={{ fontSize: '16px', color: '#374151', margin: 0 }}>
                  Are you sure you want to delete {currentStaffToDelete.first_name} {currentStaffToDelete.last_name}? This action cannot be undone.
                </p>
              </div>
            </div>
            
            <div className="staff-modal-new-footer" style={{ display: 'flex', justifyContent: 'center', gap: '12px' }}>
              <button 
                className="staff-save-new-btn" 
                onClick={handleDelete}
                disabled={loading}
                style={{ 
                  background: loading ? '#9ca3af' : 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
                  minWidth: '120px'
                }}
              >
                {loading ? 'Deleting...' : 'Delete'}
              </button>
              <button 
                className="staff-save-new-btn" 
                onClick={closeDeleteModal}
                style={{ 
                  background: '#f3f4f6',
                  color: '#374151',
                  border: '1px solid #d1d5db',
                  minWidth: '120px'
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ClinicStaff;