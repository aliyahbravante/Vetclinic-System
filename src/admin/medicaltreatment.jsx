import React, { useState, useEffect } from "react";
import "./MedicalTreatment.css";
import { FiFilter, FiUpload, FiPlus, FiChevronDown, FiX, FiEye, FiFile, FiFileText, FiAlertCircle } from "react-icons/fi";
import { useNavigate, useLocation } from "react-router-dom";
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

// API Configuration - HOSTED VERSION
const API_BASE_URL = 'http://animalandiasmartcare.com/backend';

const API_ENDPOINTS = {
  treatments: `${API_BASE_URL}/medical_treatment_api.php`,
  pets: `${API_BASE_URL}/medical_treatment_api.php?pets`,
  petOwners: `${API_BASE_URL}/medical_treatment_api.php?petowners`,
  petsByOwner: `${API_BASE_URL}/medical_treatment_api.php?petsByOwner`
};

function MedicalTreatment() {
  const navigate = useNavigate();
  const location = useLocation();
  
  // State for treatments data
  const [treatments, setTreatments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // State for search and filter
  const [searchQuery, setSearchQuery] = useState("");
  const [filterOption, setFilterOption] = useState("");
  
  // State for modals
  const [isTreatmentModalOpen, setIsTreatmentModalOpen] = useState(false);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState('pdf');
  const [currentTreatment, setCurrentTreatment] = useState(null);
  const [modalMode, setModalMode] = useState('add');
  
  // Dropdown options from database
  const [petOwners, setPetOwners] = useState([]);
  const [ownerPets, setOwnerPets] = useState([]);
  
  // Duplicate error state
  const [duplicateError, setDuplicateError] = useState(null);
  
  // Form state
  const [formData, setFormData] = useState({
    petId: "",
    petName: "",
    petOwnerName: "",
    dateOfVisit: new Date().toISOString().split('T')[0],
    weight: "",
    temperature: "",
    diagnosis: "",
    clinicalFinding: "",
    treatment: "",
    followUpDate: ""
  });

  // API Functions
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
      const response = await apiCall(`${API_ENDPOINTS.treatments}?test`);
      console.log('API Connection Test:', response);
      return response.success;
    } catch (error) {
      console.error('API Connection Test Failed:', error);
      throw new Error(`Cannot connect to API. Please check the hosted server. Error: ${error.message}`);
    }
  };

  // Fetch treatments from backend
  const fetchTreatments = async () => {
    try {
      setLoading(true);
      setError(null);
      
      await testAPIConnection();
      
      const response = await apiCall(API_ENDPOINTS.treatments);
      
      if (response && response.success) {
        setTreatments(response.treatments || []);
        console.log('Treatments loaded successfully:', response.treatments.length, 'records');
      } else {
        throw new Error(response?.message || 'Failed to fetch treatments');
      }
    } catch (error) {
      console.error('Error fetching treatments:', error);
      setError(error.message);
      setTreatments([]);
    } finally {
      setLoading(false);
    }
  };

  // Fetch pet owners from backend
  const fetchPetOwners = async () => {
    try {
      const response = await apiCall(API_ENDPOINTS.petOwners);
      if (response && response.success) {
        setPetOwners(response.petOwners || []);
        console.log('Pet owners loaded successfully:', response.petOwners.length, 'records');
      }
    } catch (error) {
      console.error('Error fetching pet owners:', error);
    }
  };

  // Fetch owner's pets from backend
  const fetchOwnerPets = async (ownerId) => {
    try {
      const response = await apiCall(`${API_ENDPOINTS.petsByOwner}=${ownerId}`);
      if (response && response.success) {
        const pets = response.pets || [];
        setOwnerPets(pets);
        
        // If only one pet, auto-select it
        if (pets.length === 1) {
          const pet = pets[0];
          setFormData(prev => ({
            ...prev,
            petId: pet.id,
            petName: pet.pet_name
          }));
        }
        console.log('Owner pets loaded successfully:', pets.length, 'records');
      }
    } catch (error) {
      console.error('Error fetching owner pets:', error);
      setOwnerPets([]);
    }
  };

  // Create treatment
  const createTreatment = async (treatmentData) => {
    try {
      console.log('Sending treatment payload:', treatmentData);

      const response = await apiCall(API_ENDPOINTS.treatments, {
        method: 'POST',
        body: JSON.stringify(treatmentData)
      });

      if (response && response.success) {
        return response;
      } else {
        const errorMsg = response?.message || "Unknown error occurred";
        throw new Error(errorMsg);
      }
    } catch (error) {
      console.error('Error creating treatment:', error);
      throw error;
    }
  };

  // Update treatment
  const updateTreatment = async (treatmentId, treatmentData) => {
    try {
      const response = await apiCall(`${API_ENDPOINTS.treatments}?id=${treatmentId}`, {
        method: 'PUT',
        body: JSON.stringify(treatmentData)
      });

      if (response && response.success) {
        return response;
      } else {
        const errorMsg = response?.message || "Unknown error occurred";
        throw new Error(errorMsg);
      }
    } catch (error) {
      console.error('Error updating treatment:', error);
      throw error;
    }
  };

  // Delete treatment
  const deleteTreatment = async (treatmentId) => {
    try {
      const response = await apiCall(`${API_ENDPOINTS.treatments}?id=${treatmentId}`, {
        method: 'DELETE'
      });

      if (response && response.success) {
        return response;
      } else {
        const errorMsg = response?.message || "Unknown error occurred";
        throw new Error(errorMsg);
      }
    } catch (error) {
      console.error('Error deleting treatment:', error);
      throw error;
    }
  };

  // Load data on component mount
  useEffect(() => {
    const loadData = async () => {
      await Promise.all([
        fetchTreatments(),
        fetchPetOwners()
      ]);
    };
    loadData();
  }, []);
  
  // Fetch owner's pets when pet owner changes
  useEffect(() => {
    const selectedOwner = petOwners.find(owner => 
      owner.full_name === formData.petOwnerName
    );
    
    if (selectedOwner) {
      fetchOwnerPets(selectedOwner.owner_id);
    }
  }, [formData.petOwnerName, petOwners]);
  
  // Handle form input changes
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value
    });
    
    // If pet owner name changes, reset pet selection
    if (name === 'petOwnerName') {
      setFormData(prev => ({
        ...prev,
        petId: "",
        petName: ""
      }));
      setOwnerPets([]);
    }
  };

  // Open treatment modal in add mode
  const openTreatmentModal = () => {
    setFormData({
      petId: "",
      petName: "",
      petOwnerName: "",
      dateOfVisit: new Date().toISOString().split('T')[0],
      weight: "",
      temperature: "",
      diagnosis: "",
      clinicalFinding: "",
      treatment: "",
      followUpDate: ""
    });
    setOwnerPets([]);
    setModalMode('add');
    setError(null);
    setDuplicateError(null);
    setIsTreatmentModalOpen(true);
  };
  
  // Open treatment modal in edit mode
  const openEditModal = (treatmentId) => {
    const treatment = treatments.find(t => t.treatmentID === treatmentId);
    
    if (treatment) {
      setCurrentTreatment(treatment);
      
      // Map the database fields to form fields
      setFormData({
        petId: treatment.pet_id,
        petName: treatment.pet_name,
        petOwnerName: treatment.pet_owner_name,
        dateOfVisit: treatment.date_of_visit,
        weight: treatment.weight || "",
        temperature: treatment.temperature || "",
        diagnosis: treatment.diagnosis,
        clinicalFinding: treatment.clinical_finding || "",
        treatment: treatment.treatment,
        followUpDate: treatment.follow_up_date || ""
      });
      
      setModalMode('edit');
      setError(null);
      setDuplicateError(null);
      setIsTreatmentModalOpen(true);
    }
  };
  
  // Open treatment details modal
  const openDetailsModal = (treatment) => {
    setCurrentTreatment(treatment);
    setIsDetailsModalOpen(true);
  };

  // Close all modals
  const closeModal = () => {
    setIsTreatmentModalOpen(false);
    setIsDetailsModalOpen(false);
    setIsExportModalOpen(false);
    setCurrentTreatment(null);
    setError(null);
    setDuplicateError(null);
  };
  
  // Open export modal
  const openExportModal = () => {
    setIsExportModalOpen(true);
  };

  // Save treatment
  const handleSave = async () => {
    // Validate form data
    if (!formData.petId || !formData.petName || !formData.petOwnerName || 
        !formData.dateOfVisit || !formData.weight || !formData.temperature ||
        !formData.diagnosis || !formData.clinicalFinding || !formData.treatment) {
      alert("Please fill in all required fields");
      return;
    }

    try {
      setLoading(true);
      setError(null);
      setDuplicateError(null);

      const treatmentData = {
        petId: parseInt(formData.petId),
        dateOfVisit: formData.dateOfVisit,
        weight: parseFloat(formData.weight),
        temperature: parseFloat(formData.temperature),
        diagnosis: formData.diagnosis,
        clinicalFinding: formData.clinicalFinding,
        treatment: formData.treatment,
        followUpDate: formData.followUpDate || null
      };

      if (modalMode === 'add') {
        await createTreatment(treatmentData);
        alert("Treatment added successfully!");
      } else {
        await updateTreatment(currentTreatment.treatmentID, treatmentData);
        alert("Treatment updated successfully!");
      }
      
      // Refresh treatments list
      await fetchTreatments();
      closeModal();
      
    } catch (error) {
      console.error("Error saving treatment:", error);
      
      // Check if it's a duplicate treatment error
      if (error.message.includes('duplicate') || error.message.includes('Duplicate')) {
        setDuplicateError("A treatment record already exists for this pet on the same date with the same diagnosis. Please check the existing records or modify the details.");
      } else {
        setError(error.message);
      }
    } finally {
      setLoading(false);
    }
  };
  
  // Delete treatment
  const handleDelete = async (treatmentId) => {
    if (window.confirm("Are you sure you want to delete this treatment record?")) {
      try {
        setLoading(true);
        await deleteTreatment(treatmentId);
        
        // Remove from local state
        const updatedTreatments = treatments.filter(treatment => treatment.treatmentID !== treatmentId);
        setTreatments(updatedTreatments);
        
        alert("Treatment record deleted successfully");
      } catch (error) {
        console.error("Error deleting treatment:", error);
        alert("Error deleting treatment: " + error.message);
      } finally {
        setLoading(false);
      }
    }
  };
  
  // Navigate to pet profile
  const navigateToPetProfile = (treatment) => {
    navigate("/pet-profile", { 
      state: { 
        petId: treatment.pet_id,
        previousPath: location.pathname 
      } 
    });
  };
  
  // Export to PDF
  const exportToPDF = () => {
    try {
      const doc = new jsPDF();
      
      doc.setFontSize(18);
      doc.text('Animalandia Medical Treatments', 14, 22);
      doc.setFontSize(11);
      doc.text(`Generated on ${new Date().toLocaleDateString()}`, 14, 30);
      
      const tableColumn = ["Pet Name", "Owner", "Visit Date", "Weight (lbs)", "Temperature (°F)", "Diagnosis", "Clinical Finding", "Treatment", "Follow-up"];
      
      const tableRows = filteredTreatments.map(treatment => [
        treatment.pet_name,
        treatment.pet_owner_name,
        treatment.date_of_visit,
        treatment.weight,
        treatment.temperature,
        treatment.diagnosis,
        treatment.clinical_finding,
        treatment.treatment,
        treatment.follow_up_date
      ]);
      
      autoTable(doc, {
        head: [tableColumn],
        body: tableRows,
        startY: 40,
        styles: {
          fontSize: 8,
          cellPadding: 2,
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
      
      doc.save('AnimalandiaMedicalTreatments.pdf');
      setIsExportModalOpen(false);
    } catch (err) {
      console.error("Error exporting to PDF:", err);
      alert("Error exporting to PDF: " + err.message);
    }
  };
  
  // Export to Excel
  const exportToExcel = () => {
    try {
      const excelData = filteredTreatments.map(treatment => ({
        "Pet Name": treatment.pet_name,
        "Pet Owner": treatment.pet_owner_name,
        "Date of Visit": treatment.date_of_visit,
        "Weight (lbs)": treatment.weight,
        "Temperature (°F)": treatment.temperature,
        "Diagnosis": treatment.diagnosis,
        "Clinical Finding": treatment.clinical_finding,
        "Treatment": treatment.treatment,
        "Follow-Up Date": treatment.follow_up_date
      }));
      
      const worksheet = XLSX.utils.json_to_sheet(excelData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Treatments');
      XLSX.writeFile(workbook, 'AnimalandiaMedicalTreatments.xlsx');
      setIsExportModalOpen(false);
    } catch (err) {
      console.error("Error exporting to Excel:", err);
      alert("Error exporting to Excel: " + err.message);
    }
  };
  
  // Handle export based on selected format
  const handleExport = () => {
    if (exportFormat === 'pdf') {
      exportToPDF();
    } else {
      exportToExcel();
    }
  };
  
  // Format date for display (YYYY-MM-DD to MM-DD-YYYY)
  const formatDate = (dateString) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    return `${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}-${date.getFullYear()}`;
  };
  
  // Filter treatments based on search query and filter option
  const filteredTreatments = treatments.filter(treatment => {
    const searchLower = searchQuery.toLowerCase();
    const matchesSearch = 
      treatment.pet_name.toLowerCase().includes(searchLower) || 
      treatment.pet_owner_name.toLowerCase().includes(searchLower) || 
      treatment.diagnosis.toLowerCase().includes(searchLower) ||
      treatment.clinical_finding.toLowerCase().includes(searchLower);
      
    return matchesSearch;
  });

  // Return JSX for rendering
  return (
    <div className="treatment-container">
      <div className="treatment-header">
        <h2 className="treatment-title">MEDICAL TREATMENT</h2>
        <div className="treatment-controls">
          <input 
            type="text" 
            placeholder="Search" 
            className="treatment-search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)} 
          />
          
          <button className="treatment-export-btn" onClick={openExportModal}>
            <FiUpload className="treatment-btn-icon" /> Export
          </button>
        
          <button className="treatment-add-btn" onClick={openTreatmentModal}>
            <FiPlus className="treatment-btn-icon" /> ADD
          </button>
        </div>
      </div>
      
      <div className="treatment-table-container">
        {loading ? (
          <div className="treatment-loading">Loading treatments...</div>
        ) : error && !isTreatmentModalOpen ? (
          <div className="treatment-error">
            {error}
            <button onClick={fetchTreatments} style={{ marginLeft: '10px' }}>
              Retry
            </button>
          </div>
        ) : (
          <table className="treatment-table">
            <thead>
              <tr>
                <th>No.</th>
                <th>Pet Name</th>
                <th>Pet Owner Name</th>
                <th>Date</th>
                <th>Weight (lbs)</th>
                <th>Temperature (°F)</th>
                <th>Diagnosis</th>
                <th>Clinical Finding</th>
                <th>Treatment/TX</th>
                <th>Follow-Up Date</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredTreatments.length > 0 ? (
                filteredTreatments.map((treatment) => (
                  <tr key={treatment.treatmentID}>
                    <td>T{treatment.treatmentID}</td>
                    <td>{treatment.pet_name}</td>
                    <td>{treatment.pet_owner_name}</td>
                    <td>{formatDate(treatment.date_of_visit)}</td>
                    <td>{treatment.weight}</td>
                    <td>{treatment.temperature}</td>
                    <td>{treatment.diagnosis}</td>
                    <td>{treatment.clinical_finding}</td>
                    <td>{treatment.treatment}</td>
                    <td>{formatDate(treatment.follow_up_date)}</td>
                    <td className="treatment-actions">
                        <button 
                          className="treatment-details-btn" 
                          onClick={() => navigateToPetProfile(treatment)}
                        >
                          <FiEye className="treatment-btn-icon" /> See Details
                        </button>
                        <button 
                          className="treatment-edit-btn" 
                          onClick={() => openEditModal(treatment.treatmentID)}
                        >
                          Edit
                        </button>
                        <button 
                          className="treatment-delete-btn" 
                          onClick={() => handleDelete(treatment.treatmentID)}
                        >
                          Delete
                        </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="11" style={{ textAlign: 'center' }}>
                    {searchQuery ? 
                      'No treatments found matching your criteria.' : 
                      'No medical treatments found. Please add a treatment.'}
                  </td>
                </tr>
              )}
              {filteredTreatments.length > 0 && filteredTreatments.length < 5 && 
                Array(5 - filteredTreatments.length).fill().map((_, index) => (
                  <tr key={`empty-${index}`} className="treatment-empty-row">
                    <td colSpan="11">&nbsp;</td>
                  </tr>
                ))
              }
            </tbody>
          </table>
        )}
      </div>
      
      {/* Treatment Modal */}
      {isTreatmentModalOpen && (
        <div className="treatment-modal-overlay">
          <div className="treatment-modal">
            <div className="treatment-modal-header">
              <h2>{modalMode === 'add' ? 'ADD MEDICAL TREATMENT' : 'EDIT MEDICAL TREATMENT'}</h2>
              <button className="treatment-modal-close" onClick={closeModal}>
                <FiX />
              </button>
            </div>
            
            <div className="treatment-modal-body">
              {error && (
                <div className="treatment-error-alert">
                  <div className="treatment-error-content">
                    <FiAlertCircle className="treatment-error-icon" />
                    <span className="treatment-error-message">{error}</span>
                    <button 
                      className="treatment-error-close" 
                      onClick={() => setError(null)}
                    >
                      <FiX />
                    </button>
                  </div>
                </div>
              )}

              {duplicateError && (
                <div className="treatment-duplicate-error">
                  <div className="treatment-duplicate-header">
                    <FiAlertCircle className="treatment-duplicate-icon" />
                    <h3>Duplicate Treatment Record</h3>
                    <button 
                      className="treatment-duplicate-close" 
                      onClick={() => setDuplicateError(null)}
                    >
                      <FiX />
                    </button>
                  </div>
                  <div className="treatment-duplicate-content">
                    <p>{duplicateError}</p>
                  </div>
                </div>
              )}

              <div className="treatment-modal-content">
                <div className="treatment-form-row">
                  <div className="treatment-form-group">
                    <label>Pet Owner Name *</label>
                    <div className="treatment-select-wrapper">
                      <select
                        name="petOwnerName"
                        value={formData.petOwnerName}
                        onChange={handleInputChange}
                        disabled={modalMode === 'edit'}
                        required
                      >
                        <option value="">Select Pet Owner</option>
                        {petOwners.map((owner) => (
                          <option key={owner.owner_id} value={owner.full_name}>
                            {owner.full_name}
                          </option>
                        ))}
                      </select>
                      <FiChevronDown className="treatment-select-icon" />
                    </div>
                  </div>
                  
                  <div className="treatment-form-group">
                    <label>Pet Name *</label>
                    <div className="treatment-select-wrapper">
                      <select
                        name="petName"
                        value={formData.petName}
                        onChange={(e) => {
                          const selectedPet = ownerPets.find(pet => pet.pet_name === e.target.value);
                          setFormData({
                            ...formData,
                            petName: e.target.value,
                            petId: selectedPet ? selectedPet.id : ""
                          });
                        }}
                        disabled={ownerPets.length === 0 || modalMode === 'edit'}
                        required
                      >
                        <option value="">Select Pet</option>
                        {ownerPets.map((pet) => (
                          <option key={pet.id} value={pet.pet_name}>
                            {pet.pet_name}
                          </option>
                        ))}
                      </select>
                      <FiChevronDown className="treatment-select-icon" />
                    </div>
                  </div>

                  <div className="treatment-form-group">
                    <label>Date *</label>
                    <input
                      type="date"
                      name="dateOfVisit"
                      value={formData.dateOfVisit}
                      onChange={handleInputChange}
                      required
                    />
                  </div>
                </div>
                
                <div className="treatment-form-row">
                  <div className="treatment-form-group">
                    <label>Weight (lbs) *</label>
                    <input
                      type="number"
                      name="weight"
                      value={formData.weight}
                      onChange={handleInputChange}
                      placeholder="Enter weight in pounds"
                      step="0.1"
                      min="0"
                      required
                    />
                  </div>
                  
                  <div className="treatment-form-group">
                    <label>Temperature (°F) *</label>
                    <input
                      type="number"
                      name="temperature"
                      value={formData.temperature}
                      onChange={handleInputChange}
                      placeholder="Enter temperature in Fahrenheit"
                      step="0.1"
                      min="90"
                      max="110"
                      required
                    />
                  </div>
                  
                  <div className="treatment-form-group">
                    <label>Follow-Up Date</label>
                    <input
                      type="date"
                      name="followUpDate"
                      value={formData.followUpDate}
                      onChange={handleInputChange}
                    />
                  </div>
                </div>
                
                <div className="treatment-form-row">
                  <div className="treatment-form-group full-width">
                    <label>Diagnosis *</label>
                    <textarea
                      name="diagnosis"
                      value={formData.diagnosis}
                      onChange={handleInputChange}
                      placeholder="Enter diagnosis"
                      required
                    ></textarea>
                  </div>
                </div>
                
                <div className="treatment-form-row">
                  <div className="treatment-form-group full-width">
                    <label>Clinical Finding *</label>
                    <textarea
                      name="clinicalFinding"
                      value={formData.clinicalFinding}
                      onChange={handleInputChange}
                      placeholder="Enter clinical findings"
                      required
                    ></textarea>
                  </div>
                </div>
                
                <div className="treatment-form-row">
                  <div className="treatment-form-group full-width">
                    <label>Treatment/TX *</label>
                    <textarea
                      name="treatment"
                      value={formData.treatment}
                      onChange={handleInputChange}
                      placeholder="Enter treatment details"
                      required
                    ></textarea>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="treatment-modal-footer">
              <button 
                className="treatment-save-btn" 
                onClick={handleSave}
                disabled={loading}
              >
                {loading ? 'Saving...' : (modalMode === 'add' ? 'Save' : 'Update')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Treatment Details Modal */}
      {isDetailsModalOpen && currentTreatment && (
        <div className="treatment-modal-overlay">
          <div className="treatment-details-modal">
            <div className="treatment-details-modal-header">
              <h2>TREATMENT DETAILS</h2>
              <button className="treatment-details-modal-close" onClick={closeModal}>
                <FiX />
              </button>
            </div>
            
            <div className="treatment-details-modal-body">
              <div className="treatment-details-modal-content">
                <div className="treatment-details-row">
                  <div className="treatment-details-field">
                    <label>Pet Name:</label>
                    <p>{currentTreatment.pet_name}</p>
                  </div>
                  
                  <div className="treatment-details-field">
                    <label>Pet Owner Name:</label>
                    <p>{currentTreatment.pet_owner_name}</p>
                  </div>
                </div>

                <div className="treatment-details-row">
                  <div className="treatment-details-field">
                    <label>Date:</label>
                    <p>{formatDate(currentTreatment.date_of_visit)}</p>
                  </div>
                  
                  <div className="treatment-details-field">
                    <label>Weight:</label>
                    <p>{currentTreatment.weight} lbs</p>
                  </div>
                  
                  <div className="treatment-details-field">
                    <label>Temperature:</label>
                    <p>{currentTreatment.temperature}°F</p>
                  </div>
                </div>

                <div className="treatment-details-row">
                  <div className="treatment-details-field full-width">
                    <label>Diagnosis:</label>
                    <p>{currentTreatment.diagnosis}</p>
                  </div>
                </div>

                <div className="treatment-details-row">
                  <div className="treatment-details-field full-width">
                    <label>Clinical Finding:</label>
                    <p>{currentTreatment.clinical_finding}</p>
                  </div>
                </div>

                <div className="treatment-details-row">
                  <div className="treatment-details-field full-width">
                    <label>Treatment/TX:</label>
                    <p>{currentTreatment.treatment}</p>
                  </div>
                </div>

                <div className="treatment-details-row">
                  <div className="treatment-details-field">
                    <label>Follow-Up Date:</label>
                    <p>{formatDate(currentTreatment.follow_up_date)}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Export Modal */}
      {isExportModalOpen && (
        <div className="treatment-modal-overlay">
          <div className="treatment-export-modal">
            <div className="treatment-export-modal-header">
              <h2>Export Medical Treatments</h2>
              <button className="treatment-export-modal-close" onClick={closeModal}>
                <FiX />
              </button>
            </div>
            
            <div className="treatment-export-modal-body">
              <p>Select the format to export the medical treatments:</p>
              
              <div className="treatment-export-options">
                <div 
                  className={`treatment-export-option ${exportFormat === 'pdf' ? 'treatment-export-option-active' : ''}`}
                  onClick={() => setExportFormat('pdf')}
                >
                  <FiFile className="treatment-export-icon" />
                  <span>PDF</span>
                  <p className="treatment-export-label">Portable Document Format</p>
                </div>
                
                <div 
                  className={`treatment-export-option ${exportFormat === 'excel' ? 'treatment-export-option-active' : ''}`}
                  onClick={() => setExportFormat('excel')}
                >
                  <FiFileText className="treatment-export-icon" />
                  <span>Excel</span>
                  <p className="treatment-export-label">Microsoft Excel Spreadsheet</p>
                </div>
              </div>
            </div>
            
            <div className="treatment-export-modal-footer">
              <button className="treatment-export-cancel-btn" onClick={closeModal}>Cancel</button>
              <button className="treatment-export-confirm-btn" onClick={handleExport}>
                Export
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default MedicalTreatment;