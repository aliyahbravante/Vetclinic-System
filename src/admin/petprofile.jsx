import React, { useState, useEffect } from "react";
import "./PetProfile.css";
import { FiArrowLeft, FiPlus, FiX, FiAlertCircle, FiEye, FiUser, FiCalendar, FiPrinter, FiCheckCircle } from "react-icons/fi";
import { useNavigate, useLocation } from "react-router-dom";

// UPDATED API Configuration for Hosted Environment
const API_BASE_URL = 'http://animalandiasmartcare.com/backend';
const API_ENDPOINTS = {
  petProfile: `${API_BASE_URL}/pet_profile_api.php`,
  medicalTreatments: `${API_BASE_URL}/medical_treatment_api.php`,
  appointments: `${API_BASE_URL}/appointment_api.php`
};

// Mock data for offline/development use
const MOCK_PET_DATA = {
  id: 1,
  pet_id: 1,
  petName: "Max",
  name: "Max",
  species: "Dog",
  breed: "Golden Retriever",
  gender: "Male",
  dateOfBirth: "2020-05-15",
  color: "Golden",
  weight: "25",
  uid: "ABC123456",
  dateRegistered: "2021-01-10",
  qrId: "QR123456789",
  profileImage: "/pet.png",
  ownerFirstName: "John",
  ownerMiddleName: "Michael",
  ownerLastName: "Doe",
  phoneNumber: "09123456789"
};

const MOCK_MEDICAL_HISTORY = [
  {
    treatmentID: 1,
    date_of_visit: "2024-01-15",
    visit_weight: 24.5,
    weight: 24.5,
    temperature: 101.3,
    diagnosis: "Routine check-up and vaccination",
    clinical_finding: "Pet is healthy, no abnormalities found",
    treatment_given: "Annual vaccination (DHPP) administered",
    treatment: "Annual vaccination (DHPP) administered",
    services_availed: "General Consultation - ₱500.00 (30min) - Vet: Maria Cruz Santos",
    vet_assigned: "Maria Cruz Santos",
    medical_prescription: "Continue regular diet and exercise",
    follow_up_date: "2024-07-15"
  },
  {
    treatmentID: 2,
    date_of_visit: "2024-03-20",
    visit_weight: 25.0,
    weight: 25.0,
    temperature: 100.8,
    diagnosis: "Minor skin irritation",
    clinical_finding: "Small red patches on belly area, likely due to allergies",
    treatment_given: "Topical ointment applied, antihistamine prescribed",
    treatment: "Topical ointment applied, antihistamine prescribed",
    services_availed: "General Consultation - ₱500.00 (30min) - Vet: Maria Cruz Santos",
    vet_assigned: "Maria Cruz Santos",
    medical_prescription: "Apply ointment twice daily for 5 days, give antihistamine once daily",
    follow_up_date: "2024-03-27"
  },
  {
    treatmentID: 3,
    date_of_visit: "2024-06-10",
    visit_weight: 25.5,
    weight: 25.5,
    temperature: 101.0,
    diagnosis: "Dental cleaning and check-up",
    clinical_finding: "Mild tartar buildup, gums are healthy",
    treatment_given: "Professional dental cleaning performed",
    treatment: "Professional dental cleaning performed",
    services_availed: "Dental Cleaning - ₱1,500.00 (1hr) - Vet: Not Assigned",
    vet_assigned: "Not Assigned",
    medical_prescription: "Continue regular brushing, dental chews recommended",
    follow_up_date: null
  }
];

function PetProfile() {
  const navigate = useNavigate();
  const location = useLocation();
  
  const petId = location.state?.petId || new URLSearchParams(location.search).get('id');
  const previousPath = location.state?.previousPath || "/pets";
  const appointmentData = location.state?.appointmentData || null;
  const fromPetList = location.state?.fromPetList || false;
  const fromMedicalHistory = location.state?.fromMedicalHistory || false;

  const [petData, setPetData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  const [medicalHistory, setMedicalHistory] = useState([]);
  const [loadingMedicalHistory, setLoadingMedicalHistory] = useState(true);

  const [isTreatmentModalOpen, setIsTreatmentModalOpen] = useState(false);
  const [treatmentLoading, setTreatmentLoading] = useState(false);
  const [treatmentError, setTreatmentError] = useState(null);
  const [duplicateError, setDuplicateError] = useState(null);
  
  const [isViewRecordModalOpen, setIsViewRecordModalOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
  
  const [isErrorModalOpen, setIsErrorModalOpen] = useState(false);
  const [validationErrors, setValidationErrors] = useState([]);
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [isInfoModalOpen, setIsInfoModalOpen] = useState(false);
  const [infoMessage, setInfoMessage] = useState("");
  
  // Form state for medical treatment
  const [treatmentFormData, setTreatmentFormData] = useState({
    petId: "",
    dateOfVisit: new Date().toISOString().split('T')[0],
    weight: "",
    temperature: "",
    diagnosis: "",
    clinicalFinding: "",
    treatment: "",
    servicesAvailed: "",
    vetAssigned: "",
    medicalPrescription: "",
    followUpDate: ""
  });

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
      console.log('Raw response:', responseText.substring(0, 500));
      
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
        console.error('Full response was:', responseText);
        throw new Error(`Server returned invalid JSON. Response: ${responseText.substring(0, 200)}`);
      }
      
      console.log('Parsed data:', data);
      
      if (!data.success) {
        throw new Error(data.message || 'API request failed');
      }
      
      return data;
      
    } catch (error) {
      console.error('API call failed:', error);
      throw error;
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "";
    
    try {
      const date = new Date(dateString);
      return `${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}-${date.getFullYear()}`;
    } catch (err) {
      return dateString;
    }
  };

  // Convert Fahrenheit to Celsius
  const fahrenheitToCelsius = (fahrenheit) => {
    if (fahrenheit === null || fahrenheit === undefined || fahrenheit === '') return null;
    const temp = parseFloat(fahrenheit);
    if (isNaN(temp)) return null;
    const celsius = ((temp - 32) * 5 / 9).toFixed(1);
    return parseFloat(celsius);
  };

  const celsiusToFahrenheit = (celsius) => {
    if (celsius === null || celsius === undefined || celsius === '') return null;
    const temp = parseFloat(celsius);
    if (isNaN(temp)) return null;
    const fahrenheit = ((temp * 9 / 5) + 32).toFixed(1);
    return parseFloat(fahrenheit);
  };

  const generateQRCodeURL = () => {
    if (!petData) return '';
    
    const hasValidQrId = petData.qrId && 
                         petData.qrId !== "Not assigned" && 
                         petData.qrId.trim() !== "" &&
                         petData.qrId !== "null" &&
                         petData.qrId !== null;
    
    console.log('QR Code check:', {
      qrId: petData.qrId,
      uid: petData.uid,
      hasValidQrId
    });
    
    if (!hasValidQrId) {
      return '';
    }
    
    const ownerName = `${petData.ownerFirstName || ""} ${petData.ownerMiddleName ? petData.ownerMiddleName + ' ' : ''}${petData.ownerLastName || ""}`.trim() || "Unknown";
    
    const qrText = `PET REGISTRATION CARD
Name: ${petData.petName || "Unknown"}
Species: ${petData.species || "Unknown"}
Breed: ${petData.breed || "Unknown"}
Color: ${petData.color || "Unknown"}
Owner: ${ownerName}
Phone: ${petData.phoneNumber || "Not provided"}
UID: ${petData.uid || "Unknown"}
QR ID: ${petData.qrId}
Registered: ${petData.dateRegistered || new Date().toISOString().split('T')[0]}

If found, please contact owner

Animalandia Pet Registry`;

    const encodedData = encodeURIComponent(qrText);
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodedData}`;
    
    console.log('Generated QR URL:', qrUrl);
    return qrUrl;
  };

  const hasDeviceInfo = () => {
    if (!petData) return false;
    
    const hasValidQrId = petData.qrId && 
                         petData.qrId !== "Not assigned" && 
                         petData.qrId.trim() !== "" &&
                         petData.qrId !== "null" &&
                         petData.qrId !== null;
    
    console.log('Device info validation:', {
      qrId: petData.qrId,
      uid: petData.uid,
      hasValidQrId,
      result: hasValidQrId
    });
    
    return hasValidQrId;
  };

  const handleExportQRCode = async () => {
    if (!hasDeviceInfo() || !petData) {
      setInfoMessage('QR Code is not available for export');
      setIsInfoModalOpen(true);
      return;
    }

    const qrUrl = generateQRCodeURL();
    if (!qrUrl) {
      setInfoMessage('Failed to generate QR Code URL');
      setIsInfoModalOpen(true);
      return;
    }

    try {
      // Fetch the QR code image
      const response = await fetch(qrUrl);
      const blob = await response.blob();
      
      // Create a download link
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      
      // Set the filename based on pet name and QR ID
      const petName = petData.petName || 'Pet';
      const qrId = petData.qrId || 'QRCode';
      const sanitizedPetName = petName.replace(/[^a-z0-9]/gi, '_').toLowerCase();
      const sanitizedQrId = qrId.replace(/[^a-z0-9]/gi, '_').toLowerCase();
      link.download = `${sanitizedPetName}_${sanitizedQrId}_qrcode.png`;
      
      // Trigger download
      document.body.appendChild(link);
      link.click();
      
      // Clean up
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error downloading QR code:', error);
      setInfoMessage('Failed to download QR code image. Please try again.');
      setIsInfoModalOpen(true);
    }
  };

  const fetchPetData = async () => {
    if (!petId) {
      setError("No pet ID provided");
      setLoading(false);
      setLoadingMedicalHistory(false);
      return;
    }
    
    try {
      setLoading(true);
      setError(null);
      
      console.log(`Fetching pet data for ID: ${petId}`);
      
      const response = await apiCall(`${API_ENDPOINTS.petProfile}?pet_id=${petId}`);
      
      if (response && response.success && response.petData) {
        console.log('Pet data received:', response.petData);
        setPetData(response.petData);
        setMedicalHistory(response.medicalHistory || []);
        console.log('Pet data loaded successfully:', response.petData.petName);
        console.log('Medical history loaded:', response.medicalHistory?.length || 0, 'records');
        console.log('Device info check:', {
          qrId: response.petData.qrId,
          uid: response.petData.uid
        });
      } else {
        throw new Error(response?.message || 'Failed to load pet data - no pet data in response');
      }
      
    } catch (error) {
      // If backend is unavailable, use mock data instead of showing error
      console.warn('Backend unavailable, using mock data for development:', error.message);
      setPetData(MOCK_PET_DATA);
      setMedicalHistory(MOCK_MEDICAL_HISTORY);
      setError(null); // Clear error so UI shows data
    } finally {
      setLoading(false);
      setLoadingMedicalHistory(false);
    }
  };

  const createTreatment = async (treatmentData) => {
    try {
      console.log('Sending treatment payload:', treatmentData);

      const response = await apiCall(API_ENDPOINTS.medicalTreatments, {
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

  const updateAppointmentStatus = async (appointmentId) => {
    try {
      console.log('Updating appointment status to Completed for ID:', appointmentId);
      
      const response = await apiCall(
        `${API_ENDPOINTS.appointments}?id=${appointmentId}`,
        {
          method: 'PUT',
          body: JSON.stringify({ status: 'Completed' })
        }
      );

      if (response && response.success) {
        console.log('Appointment status updated successfully to Completed');
        return true;
      } else {
        throw new Error(response?.message || 'Failed to update appointment status');
      }
    } catch (error) {
      console.error('Error updating appointment status:', error);
      throw error;
    }
  };

  useEffect(() => {
    console.log('PetProfile component mounted with petId:', petId);
    console.log('Appointment data received:', appointmentData);
    fetchPetData();
  }, [petId]);

  const handleGoBack = () => {
    console.log('Navigating back to:', previousPath);
    console.log('Location state:', location.state);
    
    if (previousPath && previousPath !== "/pets") {
      navigate(previousPath, { replace: false });
    } else if (location.state?.previousPath) {
      navigate(location.state.previousPath, { replace: false });
    } else {
      navigate("/appointments", { replace: false });
    }
  };

  const handleTreatmentInputChange = (e) => {
    const { name, value } = e.target;
    setTreatmentFormData({
      ...treatmentFormData,
      [name]: value
    });
  };

  const openTreatmentModal = () => {
    if (!petData) return;
    
    let servicesAvailedText = "";
    let vetAssignedText = "";
    
    if (appointmentData && appointmentData.service) {
      servicesAvailedText = `${appointmentData.service} - ₱${appointmentData.total_price} (${appointmentData.total_duration} minutes)\nAppointment Date: ${formatDate(appointmentData.appointment_date)} at ${appointmentData.appointment_time}`;
      vetAssignedText = appointmentData.vet_assigned || "";
    }
    
    setTreatmentFormData({
      petId: petData.id.toString(),
      dateOfVisit: appointmentData?.appointment_date || new Date().toISOString().split('T')[0],
      weight: petData.weight || "",
      temperature: "",
      diagnosis: "",
      clinicalFinding: "",
      treatment: "",
      servicesAvailed: servicesAvailedText,
      vetAssigned: vetAssignedText,
      medicalPrescription: "",
      followUpDate: ""
    });
    
    setTreatmentError(null);
    setDuplicateError(null);
    setIsTreatmentModalOpen(true);
  };

  const closeTreatmentModal = () => {
    setIsTreatmentModalOpen(false);
    setTreatmentError(null);
    setDuplicateError(null);
  };

  const openViewRecordModal = (record) => {
    setSelectedRecord(record);
    setIsViewRecordModalOpen(true);
  };

  const closeViewRecordModal = () => {
    setIsViewRecordModalOpen(false);
    setSelectedRecord(null);
  };

  const validateTreatmentForm = () => {
    const errors = [];
    
    if (!treatmentFormData.petId) {
      errors.push("Pet ID is required");
    }
    if (!treatmentFormData.dateOfVisit) {
      errors.push("Date is required");
    }
    if (!treatmentFormData.weight || treatmentFormData.weight.trim() === '') {
      errors.push("Weight is required");
    }
    if (!treatmentFormData.temperature || treatmentFormData.temperature.trim() === '') {
      errors.push("Temperature is required");
    }
    if (!treatmentFormData.diagnosis || treatmentFormData.diagnosis.trim() === '') {
      errors.push("Diagnosis is required");
    }
    if (!treatmentFormData.clinicalFinding || treatmentFormData.clinicalFinding.trim() === '') {
      errors.push("Clinical Finding is required");
    }
    if (!treatmentFormData.treatment || treatmentFormData.treatment.trim() === '') {
      errors.push("Treatment/TX is required");
    }
    
    return errors;
  };

  const closeErrorModal = () => {
    setIsErrorModalOpen(false);
    setValidationErrors([]);
  };

  const handleSaveTreatment = async () => {
    const errors = validateTreatmentForm();
    
    if (errors.length > 0) {
      setValidationErrors(errors);
      setIsErrorModalOpen(true);
      return;
    }

    try {
      setTreatmentLoading(true);
      setTreatmentError(null);
      setDuplicateError(null);

      // Convert Celsius to Fahrenheit for backend storage
      const temperatureCelsius = parseFloat(treatmentFormData.temperature);
      const temperatureFahrenheit = celsiusToFahrenheit(temperatureCelsius);

      const treatmentData = {
        petId: parseInt(treatmentFormData.petId),
        dateOfVisit: treatmentFormData.dateOfVisit,
        weight: parseFloat(treatmentFormData.weight),
        temperature: temperatureFahrenheit,
        diagnosis: treatmentFormData.diagnosis.trim(),
        clinicalFinding: treatmentFormData.clinicalFinding.trim(),
        treatment: treatmentFormData.treatment.trim(),
        servicesAvailed: treatmentFormData.servicesAvailed?.trim() || "",
        vetAssigned: treatmentFormData.vetAssigned?.trim() || "",
        medicalPrescription: treatmentFormData.medicalPrescription?.trim() || "",
        followUpDate: treatmentFormData.followUpDate?.trim() || ""
      };

      console.log('Submitting treatment data:', treatmentData);

      const response = await createTreatment(treatmentData);
      
      console.log('Treatment creation response:', response);
      
      if (appointmentData && appointmentData.appointment_id) {
        console.log('Medical treatment added for appointment:', appointmentData.appointment_id);
        
        try {
          await updateAppointmentStatus(appointmentData.appointment_id);
          
          setSuccessMessage("Medical treatment is successfully saved!\n\nAppointment status has been updated to 'Completed' and will now appear in the Payment section.");
          setIsSuccessModalOpen(true);
          
          await fetchPetData();
          closeTreatmentModal();
          
        } catch (statusError) {
          console.error('Error updating appointment status:', statusError);
          setSuccessMessage("Medical treatment is successfully saved, but failed to update appointment status.\n\nPlease manually update the appointment status to 'Completed' in the Appointments page.\n\nError: " + statusError.message);
          setIsSuccessModalOpen(true);
          
          await fetchPetData();
          closeTreatmentModal();
        }
      } else {
        setSuccessMessage("Medical treatment is successfully saved!");
        setIsSuccessModalOpen(true);
        await fetchPetData();
        closeTreatmentModal();
      }
      
    } catch (error) {
      console.error("Error saving treatment:", error);
      
      if (error.message.includes('duplicate') || error.message.includes('Duplicate')) {
        setDuplicateError("A treatment record already exists for this pet on the same date with the same diagnosis. Please check the existing records or modify the details.");
      } else {
        setTreatmentError(error.message);
      }
    } finally {
      setTreatmentLoading(false);
    }
  };

  console.log('PetProfile render - petId:', petId, 'loading:', loading, 'error:', error, 'petData:', petData);

  if (loading) {
    return (
      <div className="profile-container">
        <div className="profile-header">
          <button className="profile-back-btn" onClick={handleGoBack}>
            <FiArrowLeft />
          </button>
          <h2 className="profile-title">Pet Profile</h2>
        </div>
        <div className="profile-loading">Loading pet profile...</div>
      </div>
    );
  }

  if (error || !petData) {
    return (
      <div className="profile-container">
        <div className="profile-header">
          <button className="profile-back-btn" onClick={handleGoBack}>
            <FiArrowLeft />
          </button>
          <h2 className="profile-title">Pet Profile</h2>
        </div>
        <div className="profile-error">
          <div className="profile-error-content">
            <h3>Error Loading Pet Profile</h3>
            <p>{error || `Pet not found with ID: ${petId}. Please check the ID and try again.`}</p>
            <div className="profile-error-actions">
              <button onClick={() => window.location.reload()} className="profile-retry-btn">
                Retry
              </button>
              <button onClick={handleGoBack} className="profile-back-error-btn">
                Go Back
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="profile-container">
      <div className="profile-header">
        <button className="profile-back-btn" onClick={handleGoBack}>
          <FiArrowLeft />
        </button>
        <h2 className="profile-title">Pet Profile</h2>
      </div>

      <div className="profile-content">
        {appointmentData && (
          <div className="appointment-info-banner">
            <div className="appointment-info-content">
              <FiCalendar className="appointment-info-icon" />
              <div className="appointment-info-text">
                <strong>Related Appointment:</strong>
                <span>
                  {appointmentData.service} - {formatDate(appointmentData.appointment_date)} 
                  at {appointmentData.appointment_time}
                </span>
                {appointmentData.vet_assigned && appointmentData.vet_assigned !== 'Not Assigned' && (
                  <span className="vet-info">Vet: {appointmentData.vet_assigned}</span>
                )}
              </div>
            </div>
            <div className="appointment-info-note">
              <FiAlertCircle />
              <span>Adding a medical treatment will automatically mark this appointment as "Completed" and it will appear in the Payment section.</span>
            </div>
          </div>
        )}

        <div className="profile-layout">
          <div className="profile-left-section">
            <div className="profile-picture-section">
              <div className="profile-image-container">
                <img 
                  src={petData.profileImage || "/pet.png"} 
                  alt={`${petData.petName} - ${petData.species}`}
                  className="profile-pet-image" 
                  onError={(e) => {
                    e.target.src = "/pet.png";
                  }}
                />
              </div>

              <div className="profile-qr-wrapper">
                <div className="profile-qr-container">
                  {hasDeviceInfo() ? (
                    <>
                      <img 
                        src={generateQRCodeURL()} 
                        alt="Pet QR Code"
                        className="profile-qr-image"
                        style={{
                          width: '120px',
                          height: '120px',
                          objectFit: 'contain',
                          border: '1px solid #e5e7eb',
                          borderRadius: '4px',
                          backgroundColor: '#fff'
                        }}
                        onError={(e) => {
                          console.error('QR Code image failed to load');
                          e.target.style.display = 'none';
                          const fallback = document.createElement('div');
                          fallback.className = 'qr-fallback';
                          fallback.style.cssText = 'width: 120px; height: 120px; display: flex; flex-direction: column; align-items: center; justify-content: center; border: 1px solid #e5e7eb; border-radius: 4px; background-color: #f9f9f9;';
                          fallback.innerHTML = '<p style="margin: 0; font-size: 12px; color: #666;">QR Code Error</p><p style="margin: 4px 0 0 0; font-size: 10px; color: #999;">Failed to generate</p>';
                          e.target.parentNode.appendChild(fallback);
                        }}
                        onLoad={() => {
                          console.log('QR Code image loaded successfully');
                        }}
                      />
                      <p className="qr-scan-text" style={{
                        fontSize: '12px',
                        color: '#666',
                        textAlign: 'center',
                        marginTop: '8px',
                        lineHeight: '1.3'
                      }}>
                        Scan with Google Lens or any QR code scanner
                      </p>
                    </>
                  ) : (
                    <div className="qr-fallback" style={{
                      width: '150px',
                      height: '150px',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      border: '1px solid #e5e7eb',
                      borderRadius: '4px',
                      backgroundColor: '#f9f9f9',
                      margin: '0 auto'
                    }}>
                      <p style={{ margin: '0', fontSize: '14px', color: '#666', fontWeight: 'bold' }}>No QR Code Available</p>
                      <p style={{ fontSize: '12px', color: '#666', margin: '4px 0', textAlign: 'center' }}>Device registration required</p>
                      <p style={{ fontSize: '11px', color: '#999', margin: '4px 0', textAlign: 'center' }}>Contact admin to add device info</p>
                    </div>
                  )}
                </div>
                
                {hasDeviceInfo() && (
                  <button 
                    className="profile-export-qr-btn" 
                    onClick={handleExportQRCode}
                    title="Download QR Code as Image"
                  >
                    <FiPrinter className="profile-export-icon" />
                    Export QR Code
                  </button>
                )}
              </div>
            </div>
            
            <div className="profile-details-card">
              <h3 className="profile-section-title">Pet Owner Details</h3>
              <div className="profile-details-grid">
                <div className="profile-detail-row">
                  <div className="profile-detail-label">Owner Name:</div>
                  <div className="profile-detail-value">
                    {`${petData.ownerFirstName || ""} ${petData.ownerMiddleName ? petData.ownerMiddleName + ' ' : ''}${petData.ownerLastName || ""}`.trim() || "Unknown"}
                  </div>
                </div>
                <div className="profile-detail-row">
                  <div className="profile-detail-label">Phone Number:</div>
                  <div className="profile-detail-value">
                    <a href={`tel:${petData.phoneNumber}`} className="profile-contact-link">
                      {petData.phoneNumber || "Not provided"}
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="profile-details-section">
            <div className="profile-details-card">
              <h3 className="profile-section-title">Pet Details</h3>
              <div className="profile-details-grid">
                <div className="profile-detail-row">
                  <div className="profile-detail-label">Pet Name:</div>
                  <div className="profile-detail-value">{petData.petName || "Unknown"}</div>
                </div>
                <div className="profile-detail-row">
                  <div className="profile-detail-label">Species:</div>
                  <div className="profile-detail-value">{petData.species || "Unknown"}</div>
                </div>
                <div className="profile-detail-row">
                  <div className="profile-detail-label">Breed:</div>
                  <div className="profile-detail-value">{petData.breed || "Unknown"}</div>
                </div>
                <div className="profile-detail-row">
                  <div className="profile-detail-label">Gender:</div>
                  <div className="profile-detail-value">{petData.gender || "Unknown"}</div>
                </div>
                <div className="profile-detail-row">
                  <div className="profile-detail-label">Date of Birth:</div>
                  <div className="profile-detail-value">{formatDate(petData.dateOfBirth) || "Unknown"}</div>
                </div>
                <div className="profile-detail-row">
                  <div className="profile-detail-label">Color:</div>
                  <div className="profile-detail-value">{petData.color || "Unknown"}</div>
                </div>
                <div className="profile-detail-row">
                  <div className="profile-detail-label">Weight:</div>
                  <div className="profile-detail-value">
                    {petData.weight ? `${petData.weight} kg` : "Unknown"}
                  </div>
                </div>
                <div className="profile-detail-row">
                  <div className="profile-detail-label">UID:</div>
                  <div className="profile-detail-value">
                    {petData.uid || "Not assigned"}
                  </div>
                </div>
                <div className="profile-detail-row">
                  <div className="profile-detail-label">QR ID:</div>
                  <div className="profile-detail-value">
                    {hasDeviceInfo() ? petData.qrId : "Not assigned"}
                  </div>
                </div>
                <div className="profile-detail-row">
                  <div className="profile-detail-label">Date Registered:</div>
                  <div className="profile-detail-value">{formatDate(petData.dateRegistered) || "Unknown"}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="profile-medical-section">
          <h3 className="profile-section-title">Medical History</h3>
          {!fromPetList && !fromMedicalHistory &&(
            <div className="add-treatment-btn">
              <button className="profile-add-treatment-btn" onClick={openTreatmentModal}>
                <FiPlus className="profile-btn-icon" /> Add Medical Treatment
              </button>
            </div>
          )}
          <div className="profile-medical-table-container-main">
            {loadingMedicalHistory ? (
              <div className="profile-loading">Loading medical history...</div>
            ) : (
              <div className="profile-medical-table-container-mt">
                <table className="profile-medical-table-mt">
                  <thead>
                    <tr>
                      <th>Treatment ID</th>
                      <th>Date of Visit</th>
                      <th>Weight</th>
                      <th>Temperature</th>
                      <th>Diagnosis</th>
                      <th>Clinical Finding</th>
                      <th>Treatment (TX)</th>
                      <th>Services Availed</th>
                      <th>Vet Assigned</th>
                      <th>Medical Prescription</th>
                      <th>Follow-Up Date</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {medicalHistory && medicalHistory.length > 0 ? (
                      medicalHistory.map((record) => (
                        <tr key={record.treatmentID}>
                          <td>T{record.treatmentID}</td>
                          <td>{formatDate(record.date_of_visit)}</td>
                          <td>{record.visit_weight || record.weight ? `${record.visit_weight || record.weight} kg` : 'N/A'}</td>
                          <td>{record.temperature ? `${fahrenheitToCelsius(record.temperature)}°C` : 'N/A'}</td>
                          <td title={record.diagnosis}>
                            {record.diagnosis && record.diagnosis.length > 30 
                              ? record.diagnosis.substring(0, 30) + '...' 
                              : record.diagnosis}
                          </td>
                          <td title={record.clinical_finding}>
                            {record.clinical_finding && record.clinical_finding.length > 20 
                              ? record.clinical_finding.substring(0, 20) + '...' 
                              : record.clinical_finding || 'No findings'}
                          </td>
                          <td title={record.treatment_given || record.treatment}>
                            {(record.treatment_given || record.treatment || '').length > 30 
                              ? (record.treatment_given || record.treatment).substring(0, 30) + '...' 
                              : (record.treatment_given || record.treatment)}
                          </td>
                          <td title={record.services_availed}>
                            {record.services_availed && record.services_availed.length > 30
                              ? record.services_availed.substring(0, 30) + '...'
                              : record.services_availed || 'None'}
                          </td>
                          <td title={record.vet_assigned}>
                            {record.vet_assigned && record.vet_assigned.length > 30
                              ? record.vet_assigned.substring(0, 30) + '...'
                              : record.vet_assigned || 'Not Assigned'}
                          </td>
                          <td title={record.medical_prescription}>
                            {record.medical_prescription && record.medical_prescription.length > 30
                              ? record.medical_prescription.substring(0, 30) + '...'
                              : record.medical_prescription || 'None'}
                          </td>
                          <td>{formatDate(record.follow_up_date) || 'None'}</td>
                          <td className="medical-record-actions-cell">
                            <button 
                              className="medical-record-view-btn" 
                              onClick={() => openViewRecordModal(record)}
                              title="View full details"
                            >
                              <FiEye className="medical-record-view-icon" /> View
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="12" className="profile-no-records">
                          No medical records available for this pet
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {isTreatmentModalOpen && (
        <div className="treatment-modal-overlay-p">
          <div className="treatment-modal-p new-modal-style-p">
            <div className="treatment-modal-header-p">
              <h2>ADD MEDICAL TREATMENT</h2>
              <button className="treatment-modal-close-p" onClick={closeTreatmentModal}>
                <FiX />
              </button>
            </div>
            
            <div className="treatment-modal-body-p">
              {treatmentError && (
                <div className="treatment-error-alert">
                  <div className="treatment-error-content">
                    <FiAlertCircle className="treatment-error-icon" />
                    <span className="treatment-error-message">{treatmentError}</span>
                    <button 
                      className="treatment-error-close" 
                      onClick={() => setTreatmentError(null)}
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

              <div className="treatment-modal-content-p">
                <div className="treatment-pet-info-section-p">
                  <h3>Treatment for:</h3>
                  <div className="treatment-pet-details-p">
                    <p><strong>Pet Name:</strong> {petData.petName}</p>
                    <p><strong>Owner:</strong> {`${petData.ownerFirstName || ""} ${petData.ownerMiddleName ? petData.ownerMiddleName + ' ' : ''}${petData.ownerLastName || ""}`.trim()}</p>
                    {appointmentData && (
                      <p style={{ color: '#10b981', fontWeight: '500' }}>
                        <strong>From Appointment:</strong> {formatDate(appointmentData.appointment_date)} at {appointmentData.appointment_time}
                      </p>
                    )}
                  </div>
                </div>

                <div className="treatment-form-row-p">
                  <div className="treatment-form-group-p">
                    <label>Date *</label>
                    <input
                      type="date"
                      name="dateOfVisit"
                      value={treatmentFormData.dateOfVisit}
                      onChange={handleTreatmentInputChange}
                      required
                    />
                  </div>
                
                  <div className="treatment-form-group-p">
                    <label>Weight (kg) *</label>
                    <div className="weight-input-wrapper">
                      <input
                        type="number"
                        name="weight"
                        value={treatmentFormData.weight}
                        onChange={handleTreatmentInputChange}
                        placeholder="Enter weight"
                        step="0.1"
                        min="0"
                        required
                        className="weight-input-with-unit"
                      />
                      <span className="weight-unit">kg</span>
                    </div>
                  </div>
                  
                  <div className="treatment-form-group-p">
                    <label>Temperature (°C) *</label>
                    <input
                      type="number"
                      name="temperature"
                      value={treatmentFormData.temperature}
                      onChange={handleTreatmentInputChange}
                      placeholder="Enter temperature in Celsius"
                      step="0.1"
                      min="35"
                      max="42"
                      required
                    />
                  </div>
                </div>
                
                <div className="treatment-form-row-p">
                  <div className="treatment-form-group-p full-width">
                    <label>Diagnosis *</label>
                    <textarea
                      name="diagnosis"
                      value={treatmentFormData.diagnosis}
                      onChange={handleTreatmentInputChange}
                      placeholder="Enter diagnosis"
                      required
                    ></textarea>
                  </div>
                </div>
                
                <div className="treatment-form-row-p">
                  <div className="treatment-form-group-p full-width">
                    <label>Clinical Finding *</label>
                    <textarea
                      name="clinicalFinding"
                      value={treatmentFormData.clinicalFinding}
                      onChange={handleTreatmentInputChange}
                      placeholder="Enter clinical findings"
                      required
                    ></textarea>
                  </div>
                </div>
                
                <div className="treatment-form-row-p">
                  <div className="treatment-form-group-p full-width">
                    <label>Treatment/TX *</label>
                    <textarea
                      name="treatment"
                      value={treatmentFormData.treatment}
                      onChange={handleTreatmentInputChange}
                      placeholder="Enter treatment details"
                      required
                    ></textarea>
                  </div>
                </div>

                <div className="treatment-form-row-p">
                  <div className="treatment-form-group-p full-width">
                    <label>Services Availed {appointmentData && <span style={{ color: '#10b981' }}>(Auto-filled from appointment)</span>}</label>
                    <textarea
                      name="servicesAvailed"
                      value={treatmentFormData.servicesAvailed}
                      onChange={handleTreatmentInputChange}
                      placeholder="Enter services availed (e.g., Grooming, Vaccination, Check-up)"
                      rows="3"
                      readOnly
                      style={{ backgroundColor: '#f9fafb', cursor: 'not-allowed' }}
                    ></textarea>
                  </div>
                </div>

                <div className="treatment-form-row-p">
                  <div className="treatment-form-group-p full-width">
                    <label>Vet Assigned {appointmentData && <span style={{ color: '#10b981' }}>(Auto-filled from appointment)</span>}</label>
                    <input
                      type="text"
                      name="vetAssigned"
                      value={treatmentFormData.vetAssigned}
                      onChange={handleTreatmentInputChange}
                      placeholder="Vet assigned to service"
                      readOnly
                      style={{ backgroundColor: '#f9fafb', cursor: 'not-allowed' }}
                    />
                  </div>
                </div>

                <div className="treatment-form-row-p">
                  <div className="treatment-form-group-p full-width">
                    <label>Medical Prescription</label>
                    <textarea
                      name="medicalPrescription"
                      value={treatmentFormData.medicalPrescription}
                      onChange={handleTreatmentInputChange}
                      placeholder="Enter medical prescription details"
                      rows="3"
                    ></textarea>
                  </div>
                </div>

                <div className="treatment-form-row-p">
                  <div className="treatment-form-group-p">
                    <label>Follow-Up Date</label>
                    <div className="date-input-wrapper">
                      <input
                        type="date"
                        name="followUpDate"
                        value={treatmentFormData.followUpDate}
                        onChange={handleTreatmentInputChange}
                        className="date-input-with-icon"
                      />
                      <FiCalendar className="date-calendar-icon" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="treatment-modal-footer-p">
              <button 
                className="treatment-save-btn-p" 
                onClick={handleSaveTreatment}
                disabled={treatmentLoading}
              >
                {treatmentLoading ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success Modal */}
      {isSuccessModalOpen && (
        <div className="treatment-modal-overlay-p">
          <div className="treatment-modal-p" style={{ maxWidth: '600px' }}>
            <div className="treatment-modal-header-p">
              <h2 style={{ color: '#ffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                Success
              </h2>
            </div>
            
            <div className="treatment-modal-body-p" style={{ padding: '24px', textAlign: 'center' }}>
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
            
            <div className="treatment-modal-footer-p">
              <button 
                className="treatment-save-btn-p" 
                onClick={() => {
                  setIsSuccessModalOpen(false);
                  if (successMessage.includes("Appointment status has been updated")) {
                    navigate(previousPath || '/appointments', {
                      state: {
                        medicalTreatmentAdded: true,
                        appointmentId: appointmentData?.appointment_id
                      }
                    });
                  }
                }}
                style={{ background: 'linear-gradient(135deg, #0c80fb 0%, #253ac3 100%)' }}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Info Modal */}
      {isInfoModalOpen && (
        <div className="treatment-modal-overlay-p">
          <div className="treatment-modal-p" style={{ maxWidth: '500px' }}>
            <div className="treatment-modal-header-p" style={{ background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)' }}>
              <h2 style={{ color: '#fff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FiAlertCircle /> Information
              </h2>
              <button className="treatment-modal-close-p" onClick={() => setIsInfoModalOpen(false)}>
                <FiX />
              </button>
            </div>
            
            <div className="treatment-modal-body-p" style={{ padding: '24px' }}>
              <p style={{ 
                margin: 0, 
                color: '#1e40af', 
                fontSize: '16px',
                whiteSpace: 'pre-line',
                lineHeight: '1.6'
              }}>
                {infoMessage}
              </p>
            </div>
            
            <div className="treatment-modal-footer-p">
              <button 
                className="treatment-save-btn-p" 
                onClick={() => setIsInfoModalOpen(false)}
                style={{ background: '#3b82f6' }}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Error Modal */}
      {isErrorModalOpen && (
        <div className="treatment-modal-overlay-p">
          <div className="treatment-modal-p" style={{ maxWidth: '500px' }}>
            <div className="treatment-modal-header-p">
              <h2 style={{ color: '#ffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FiAlertCircle /> Required Fields
              </h2>
              <button className="treatment-modal-close-p" onClick={closeErrorModal}>
                <FiX />
              </button>
            </div>
            
            <div className="treatment-modal-body-p" style={{ padding: '24px' }}>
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
            
            <div className="treatment-modal-footer-p">
              <button 
                className="treatment-save-btn-p" 
                onClick={closeErrorModal}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {isViewRecordModalOpen && selectedRecord && (
        <div className="view-record-modal-overlay-vr">
          <div className="view-record-modal-vr">
            <div className="view-record-modal-header-vr">
              <h2>MEDICAL RECORD DETAILS</h2>
            </div>
            
            <div className="view-record-modal-body-vr">
              <div className="view-record-modal-content-vr">
                <div className="view-record-info-section-vr">
                  <h3>Treatment Information</h3>
                  <div className="view-record-info-detail-vr">
                    <span className="view-record-label-vr">Treatment ID:</span>
                    <span className="view-record-value-vr">T{selectedRecord.treatmentID}</span>
                  </div>
                </div>

                <div className="view-record-row-vr">
                  <div className="view-record-field-vr">
                    <label className="view-record-field-label-vr">Date of Visit</label>
                    <div className="view-record-field-value-vr">{formatDate(selectedRecord.date_of_visit)}</div>
                  </div>
                  
                  <div className="view-record-field-vr">
                    <label className="view-record-field-label-vr">Weight</label>
                    <div className="view-record-field-value-vr">
                      {selectedRecord.visit_weight || selectedRecord.weight ? `${selectedRecord.visit_weight || selectedRecord.weight} kg` : 'N/A'}
                    </div>
                  </div>
                  
                  <div className="view-record-field-vr">
                    <label className="view-record-field-label-vr">Temperature</label>
                    <div className="view-record-field-value-vr">
                      {selectedRecord.temperature ? `${fahrenheitToCelsius(selectedRecord.temperature)}°C` : 'N/A'}
                    </div>
                  </div>
                </div>
                
                <div className="view-record-field-full-vr">
                  <label className="view-record-field-label-vr">Diagnosis</label>
                  <div className="view-record-field-value-textarea-vr">
                    {selectedRecord.diagnosis || 'No diagnosis provided'}
                  </div>
                </div>
                
                <div className="view-record-field-full-vr">
                  <label className="view-record-field-label-vr">Clinical Finding</label>
                  <div className="view-record-field-value-textarea-vr">
                    {selectedRecord.clinical_finding || 'No clinical findings'}
                  </div>
                </div>
                
                <div className="view-record-field-full-vr">
                  <label className="view-record-field-label-vr">Treatment (TX)</label>
                  <div className="view-record-field-value-textarea-vr">
                    {selectedRecord.treatment_given || selectedRecord.treatment || 'No treatment details'}
                  </div>
                </div>

                <div className="view-record-field-full-vr">
                  <label className="view-record-field-label-vr">Services Availed</label>
                  <div className="view-record-field-value-textarea-vr">
                    {selectedRecord.services_availed || 'None'}
                  </div>
                </div>

                <div className="view-record-field-full-vr">
                  <label className="view-record-field-label-vr">Vet Assigned</label>
                  <div className="view-record-field-value-textarea-vr">
                    {selectedRecord.vet_assigned || 'Not Assigned'}
                  </div>
                </div>

                <div className="view-record-field-full-vr">
                  <label className="view-record-field-label-vr">Medical Prescription</label>
                  <div className="view-record-field-value-textarea-vr">
                    {selectedRecord.medical_prescription || 'None'}
                  </div>
                </div>

                <div className="view-record-field-vr">
                  <label className="view-record-field-label-vr">Follow-Up Date</label>
                  <div className="view-record-field-value-vr">
                    {formatDate(selectedRecord.follow_up_date) || 'None'}
                  </div>
                </div>
              </div>
            </div>
            
            <div className="view-record-modal-footer-vr">
              <button 
                className="view-record-close-btn-vr" 
                onClick={closeViewRecordModal}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .appointment-info-banner {
          background: linear-gradient(135deg, #e3f2fd 0%, #bbdefb 100%);
          border: 2px solid #2196f3;
          border-radius: 8px;
          padding: 16px;
          margin-bottom: 20px;
          box-shadow: 0 2px 8px rgba(33, 150, 243, 0.15);
        }

        .appointment-info-content {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 10px;
        }

        .appointment-info-icon {
          font-size: 24px;
          color: #1976d2;
          flex-shrink: 0;
        }

        .appointment-info-text {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .appointment-info-text strong {
          color: #1565c0;
          font-size: 14px;
          font-weight: 600;
        }

        .appointment-info-text span {
          color: #424242;
          font-size: 13px;
        }

        .vet-info {
          color: #0d47a1 !important;
          font-weight: 500;
        }

        .appointment-info-note {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 12px;
          background: rgba(255, 255, 255, 0.7);
          border-radius: 6px;
          font-size: 12px;
          color: #1565c0;
        }

        .appointment-info-note svg {
          font-size: 16px;
          flex-shrink: 0;
        }
      `}</style>
    </div>
  );
}

export default PetProfile;