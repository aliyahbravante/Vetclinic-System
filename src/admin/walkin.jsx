// WalkIn.jsx - Updated with vet assignment and mandatory medical treatment
import React, { useState, useEffect } from "react";
import "./PetProfile.css";
import "./Appointment.css";
import "./walkin.css";
import { FiArrowLeft, FiPlus, FiX, FiAlertCircle, FiCheck, FiCheckCircle, FiClock, FiCalendar, FiUser } from "react-icons/fi";
import { useNavigate, useLocation } from "react-router-dom";

// API Configuration
const API_BASE_URL = 'http://animalandiasmartcare.com/backend';
const API_ENDPOINTS = {
  petProfile: `${API_BASE_URL}/pet_profile_api.php`,
  services: `${API_BASE_URL}/walkin_api.php?services`,
  walkIn: `${API_BASE_URL}/walkin_api.php`,
  medicalTreatments: `${API_BASE_URL}/medical_treatment_api.php`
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
  }
];

const MOCK_SERVICES = [
  {
    service_id: 1,
    serviceID: 1,
    name: "General Consultation",
    description: "Comprehensive health check-up for your pet",
    price: "500.00",
    duration: 30,
    type: "Services Offered",
    status: "Available",
    vetName: "Maria Cruz Santos",
    vetStatus: "Active",
    vetAssignedId: 1
  },
  {
    service_id: 2,
    serviceID: 2,
    name: "Vaccination",
    description: "Complete vaccination services",
    price: "800.00",
    duration: 15,
    type: "Services Offered",
    status: "Available",
    vetName: "Maria Cruz Santos",
    vetStatus: "Active",
    vetAssignedId: 1
  },
  {
    service_id: 3,
    serviceID: 3,
    name: "Blood Test",
    description: "Complete blood count and chemistry analysis",
    price: "1200.00",
    duration: 45,
    type: "Laboratory Services",
    status: "Available",
    vetName: "John Michael Reyes",
    vetStatus: "Active",
    vetAssignedId: 2
  },
  {
    service_id: 4,
    serviceID: 4,
    name: "Dental Cleaning",
    description: "Professional dental cleaning",
    price: "1500.00",
    duration: 60,
    type: "Services Offered",
    status: "Available",
    vetName: null,
    vetStatus: null,
    vetAssignedId: null
  }
];

function WalkIn() {
  const navigate = useNavigate();
  const location = useLocation();
  
  const petId = location.state?.petId || new URLSearchParams(location.search).get('id');
  const previousPath = location.state?.previousPath || "/pets";
  
  const [petData, setPetData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  const [services, setServices] = useState([]);
  const [selectedServices, setSelectedServices] = useState([]);
  const [servicesLoading, setServicesLoading] = useState(true);
  
  const [medicalHistory, setMedicalHistory] = useState([]);
  const [loadingMedicalHistory, setLoadingMedicalHistory] = useState(true);

  const [isTreatmentModalOpen, setIsTreatmentModalOpen] = useState(false);
  const [treatmentLoading, setTreatmentLoading] = useState(false);
  const [treatmentError, setTreatmentError] = useState(null);
  const [duplicateError, setDuplicateError] = useState(null);
  const [hasMedicalTreatment, setHasMedicalTreatment] = useState(false);
  
  const [isErrorModalOpen, setIsErrorModalOpen] = useState(false);
  const [validationErrors, setValidationErrors] = useState([]);
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [isRequiredModalOpen, setIsRequiredModalOpen] = useState(false);
  const [requiredMessage, setRequiredMessage] = useState("");
  
  const [treatmentFormData, setTreatmentFormData] = useState({
    petId: "",
    dateOfVisit: new Date().toISOString().split('T')[0],
    weight: "",
    temperature: "",
    diagnosis: "",
    clinicalFinding: "",
    treatment: "",
    followUpDate: ""
  });
  
  const [walkInData, setWalkInData] = useState({
    visitDate: new Date().toISOString().split('T')[0],
    visitTime: new Date().toLocaleTimeString('en-US', { 
      hour12: false, 
      hour: '2-digit', 
      minute: '2-digit' 
    }),
    notes: ""
  });
  
  const [isSaving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);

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
    return `https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodedData}`;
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

  const fetchServices = async () => {
    try {
      setServicesLoading(true);
      const response = await apiCall(API_ENDPOINTS.services);
      if (response && response.success) {
        // Map services with vet information
        const servicesWithVet = (response.services || []).map(service => ({
          service_id: service.serviceID || service.service_id,
          name: service.name,
          description: service.description,
          price: service.price,
          duration: parseInt(service.duration), // Convert to minutes
          type: service.type,
          status: service.status,
          vetName: service.vetName || null,
          vetStatus: service.vetStatus || null,
          vetAssignedId: service.vetAssignedId || null
        }));
        
        setServices(servicesWithVet);
        console.log('Services loaded successfully:', servicesWithVet.length, 'records');
        console.log('First 3 services with vet info:');
        servicesWithVet.slice(0, 3).forEach(s => {
          console.log(`  - ${s.name}: Vet=${s.vetName || 'None'}, Status=${s.vetStatus || 'N/A'}`);
        });
      }
    } catch (error) {
      // If backend is unavailable, use mock data
      console.warn('Backend unavailable, using mock services data for development:', error.message);
      const servicesWithVet = MOCK_SERVICES.map(service => ({
        service_id: service.serviceID || service.service_id,
        name: service.name,
        description: service.description,
        price: service.price,
        duration: parseInt(service.duration),
        type: service.type,
        status: service.status,
        vetName: service.vetName || null,
        vetStatus: service.vetStatus || null,
        vetAssignedId: service.vetAssignedId || null
      }));
      setServices(servicesWithVet);
    } finally {
      setServicesLoading(false);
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

  useEffect(() => {
    console.log('WalkIn component mounted with petId:', petId);
    fetchPetData();
    fetchServices();
  }, [petId]);

  const handleGoBack = () => {
    navigate(previousPath);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setWalkInData({
      ...walkInData,
      [name]: value
    });
  };

  const handleTreatmentInputChange = (e) => {
    const { name, value } = e.target;
    setTreatmentFormData({
      ...treatmentFormData,
      [name]: value
    });
  };

  const toggleService = (service) => {
    const isAlreadySelected = selectedServices.some(s => s.service_id === service.service_id);
    
    if (isAlreadySelected) {
      // Remove service
      console.log('Removing service:', service.name);
      setSelectedServices(prev => prev.filter(s => s.service_id !== service.service_id));
      return;
    }
    
    // FIXED: Allow service selection regardless of vet assignment
    // Check if assigned vet is on leave (only if vet is assigned)
    const hasVet = service.vetName && service.vetName.trim() !== '';
    
    if (hasVet && service.vetStatus === 'On Leave') {
      setRequiredMessage(`Warning: The assigned veterinarian (${service.vetName}) for service "${service.name}" is currently on leave.`);
      setIsRequiredModalOpen(true);
    }

    // Add service with its assigned vet (or 'Not Assigned' if no vet)
    const serviceWithVet = {
      ...service,
      vet_assigned: hasVet ? service.vetName : 'Not Assigned'
    };

    console.log('Adding service:', {
      name: service.name,
      vet: serviceWithVet.vet_assigned,
      vetStatus: service.vetStatus
    });

    setSelectedServices(prev => [...prev, serviceWithVet]);
  };

  const removeService = (serviceId) => {
    setSelectedServices(prev => prev.filter(s => s.service_id !== serviceId));
  };

  const calculateTotalPrice = () => {
    return selectedServices.reduce((total, service) => {
      const price = parseFloat(service.price);
      return total + price;
    }, 0);
  };

  const calculateTotalDuration = () => {
    return selectedServices.reduce((total, service) => {
      const duration = parseInt(service.duration);
      return total + duration;
    }, 0);
  };

  const formatDuration = (duration) => {
    // Handle both string and number formats
    let minutes = 0;
    
    if (typeof duration === 'string') {
      // Extract number from strings like "30 minutes", "1 hour"
      if (duration.includes('hour')) {
        const hours = parseFloat(duration);
        minutes = hours * 60;
      } else {
        minutes = parseInt(duration);
      }
    } else {
      minutes = parseInt(duration);
    }
    
    if (isNaN(minutes) || minutes === 0) return '';
    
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

  const openTreatmentModal = () => {
    if (!petData) return;
    
    if (selectedServices.length === 0) {
      setRequiredMessage("Please select at least one service before adding medical treatment");
      setIsRequiredModalOpen(true);
      return;
    }

    // Auto-fill services availed with selected services AND VETS
    const servicesAvailedText = selectedServices.map(service => {
      const vetInfo = service.vet_assigned || 'Not Assigned';
      return `${service.name} - ₱${service.price} (${formatDuration(service.duration)}) - Vet: ${vetInfo}`;
    }).join('\n');

    // Get all unique vets assigned
    const vetsAssigned = [...new Set(
      selectedServices
        .map(s => s.vet_assigned)
        .filter(v => v && v !== 'Not Assigned')
    )].join(', ') || 'Not Assigned';
    
    console.log('Opening treatment modal with:');
    console.log('- Services text:', servicesAvailedText);
    console.log('- Vets assigned:', vetsAssigned);
    
    setTreatmentFormData({
      petId: petData.id.toString(),
      dateOfVisit: walkInData.visitDate,
      weight: petData.weight || "",
      temperature: "",
      diagnosis: "",
      clinicalFinding: "",
      treatment: "",
      servicesAvailed: servicesAvailedText,
      vetAssigned: vetsAssigned,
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
        followUpDate: treatmentFormData.followUpDate || null
      };

      await createTreatment(treatmentData);
      setSuccessMessage("Treatment added successfully!");
      setIsSuccessModalOpen(true);
      
      setHasMedicalTreatment(true);
      await fetchPetData();
      closeTreatmentModal();
      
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

  const handleSaveWalkIn = async () => {
    if (selectedServices.length === 0) {
      setRequiredMessage("Please select at least one service");
      setIsRequiredModalOpen(true);
      return;
    }

    if (!hasMedicalTreatment) {
      setRequiredMessage("Please add medical treatment before saving walk-in record");
      setIsRequiredModalOpen(true);
      return;
    }

    setSaving(true);
    setSaveError(null);

    try {
      const walkInPayload = {
        petId: parseInt(petId),
        visitDate: walkInData.visitDate,
        visitTime: walkInData.visitTime,
        services: selectedServices.map(service => ({
          service_id: service.service_id,
          service_name: service.name,
          service_price: parseFloat(service.price),
          service_duration: parseInt(service.duration),
          vet_assigned: service.vet_assigned || 'Not Assigned'
        })),
        totalPrice: calculateTotalPrice(),
        totalDuration: calculateTotalDuration(),
        notes: walkInData.notes
      };

      console.log('Sending walk-in payload with vet assignments:', walkInPayload);
      console.log('Services with vets:', selectedServices.map(s => ({
        name: s.name,
        vet: s.vet_assigned
      })));

      const response = await apiCall(API_ENDPOINTS.walkIn, {
        method: 'POST',
        body: JSON.stringify(walkInPayload)
      });

      if (response && response.success) {
        setSuccessMessage(`Walk-in record created successfully!\n\nTotal: ₱${calculateTotalPrice()}\nDuration: ${formatDuration(calculateTotalDuration())}`);
        setIsSuccessModalOpen(true);
      } else {
        throw new Error(response?.message || "Failed to save walk-in record");
      }
      
    } catch (error) {
      console.error("Error saving walk-in:", error);
      setSaveError(error.message);
    } finally {
      setSaving(false);
    }
  };

  console.log('WalkIn render - petId:', petId, 'loading:', loading, 'error:', error, 'petData:', petData);

  if (loading) {
    return (
      <div className="profile-container">
        <div className="profile-header">
          <button className="profile-back-btn" onClick={handleGoBack}>
            <FiArrowLeft />
          </button>
          <h2 className="profile-title">Walk-in Service</h2>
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
          <h2 className="profile-title">Walk-in Service</h2>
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
        <h2 className="profile-title">Walk-in Service</h2>
      </div>

      <div className="profile-content">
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

              <div className="profile-qr-container">
                {generateQRCodeURL() ? (
                  <>
                    <img 
                      src={generateQRCodeURL()} 
                      alt="Pet QR Code"
                      className="profile-qr-image"
                      onError={(e) => {
                        e.target.style.display = 'none';
                        const fallback = document.createElement('div');
                        fallback.className = 'qr-fallback';
                        fallback.textContent = 'QR Code Unavailable';
                        e.target.parentNode.appendChild(fallback);
                      }}
                    />
                    <p className="qr-scan-text">
                      Scan with Google Lens or any QR code scanner
                    </p>
                  </>
                ) : (
                  <div className="qr-fallback">
                    <p>No QR Code Available</p>
                    <p style={{ fontSize: '12px', color: '#666' }}>Device registration required</p>
                  </div>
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
                  <div className="profile-detail-value">{petData.weight || "Unknown"}</div>
                </div>
                <div className="profile-detail-row">
                  <div className="profile-detail-label">UID:</div>
                  <div className="profile-detail-value">{petData.uid || "Not assigned"}</div>
                </div>
                <div className="profile-detail-row">
                  <div className="profile-detail-label">QR ID:</div>
                  <div className="profile-detail-value">{petData.qrId || "Not assigned"}</div>
                </div>
                <div className="profile-detail-row">
                  <div className="profile-detail-label">Date Registered:</div>
                  <div className="profile-detail-value">{formatDate(petData.dateRegistered) || "Unknown"}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Walk-in Service Section */}
        <div className="appointment-new-modal-body">
          {saveError && (
            <div className="appointment-new-error-alert">
              <div className="appointment-new-error-content">
                <FiAlertCircle className="appointment-new-error-icon" />
                <span className="appointment-new-error-message">{saveError}</span>
                <button 
                  className="appointment-new-error-close" 
                  onClick={() => setSaveError(null)}
                >
                  <FiX />
                </button>
              </div>
            </div>
          )}

          <div className="appointment-new-modal-content">
            <h3 style={{ marginBottom: '20px', color: '#333', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FiCalendar />
              Walk-in Service Details
            </h3>

            <div className="appointment-new-form-row">
              <div className="appointment-new-form-group">
                <label>Visit Date *</label>
                <input
                  type="date"
                  name="visitDate"
                  value={walkInData.visitDate}
                  onChange={handleInputChange}
                  max={new Date().toISOString().split('T')[0]}
                  required
                />
              </div>
              
              <div className="appointment-new-form-group">
                <label style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <FiClock />
                  Visit Time *
                </label>
                <input
                  type="time"
                  name="visitTime"
                  value={walkInData.visitTime}
                  onChange={handleInputChange}
                  required
                />
              </div>
            </div>
            
            <div className="appointment-new-form-group">
              <label>Services * (Click to select)</label>
              <p className="appointment-new-subtitle">Select services (vet assignment optional)</p>
              
              {servicesLoading ? (
                <div style={{ textAlign: 'center', padding: '20px' }}>
                  Loading services...
                </div>
              ) : (
                <div className="appointment-new-services-container">
                  {services.map(service => {
                    const hasVet = service.vetName && service.vetName.trim() !== '';
                    const vetOnLeave = service.vetStatus === 'On Leave';
                    const isSelected = selectedServices.some(s => s.service_id === service.service_id);
                    
                    return (
                      <button
                        key={service.service_id}
                        type="button"
                        className={`appointment-new-service-btn ${isSelected ? 'appointment-new-service-selected' : ''}`}
                        onClick={() => toggleService(service)}
                        style={{
                          position: 'relative'
                        }}
                      >
                        <span className="appointment-new-service-name">{service.name}</span>
                        <span className="appointment-new-service-price">₱{service.price}</span>
                        {service.duration > 0 && (
                          <span className="appointment-new-service-duration">
                            {formatDuration(service.duration)}
                          </span>
                        )}
                        {hasVet ? (
                          <span style={{ 
                            fontSize: '11px', 
                            color: vetOnLeave ? '#f59e0b' : '#059669',
                            marginTop: '4px',
                            display: 'block'
                          }}>
                            <FiUser size={10} style={{ marginRight: '4px' }} />
                            {service.vetName}
                            {vetOnLeave && ' (On Leave)'}
                          </span>
                        ) : (
                          <span style={{ 
                            fontSize: '11px', 
                            color: '#6b7280',
                            marginTop: '4px',
                            display: 'block',
                            fontStyle: 'italic'
                          }}>
                            No vet assigned
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            
            {selectedServices.length > 0 && (
              <div className="appointment-new-selected-services">
                <h4>Selected Services with Assigned Vets:</h4>
                <div className="appointment-new-selected-list">
                  {selectedServices.map((service, index) => (
                    <div key={index} className="appointment-new-selected-tag" style={{ 
                      display: 'flex', 
                      flexDirection: 'column', 
                      alignItems: 'flex-start',
                      padding: '12px',
                      gap: '4px'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                        <span style={{ fontWeight: '600' }}>
                          {service.name} - ₱{service.price} ({formatDuration(service.duration)})
                        </span>
                        <button onClick={() => removeService(service.service_id)} style={{ 
                          background: 'none', 
                          border: 'none', 
                          cursor: 'pointer',
                          padding: '4px'
                        }}>
                          <FiX />
                        </button>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: service.vet_assigned === 'Not Assigned' ? '#6b7280' : '#059669' }}>
                        <FiUser size={14} />
                        <span>Vet: {service.vet_assigned}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="appointment-new-total">
                  <span>Total: ₱{calculateTotalPrice()}</span>
                  <span>Duration: {formatDuration(calculateTotalDuration())}</span>
                </div>
              </div>
            )}

            <div className="appointment-new-form-group">
              <label>Notes</label>
              <textarea
                name="notes"
                value={walkInData.notes}
                onChange={handleInputChange}
                placeholder="Additional notes or observations..."
                rows="3"
              />
            </div>

            {/* Medical Treatment Requirement Notice */}
            <div style={{
              marginTop: '20px',
              padding: '16px',
              backgroundColor: hasMedicalTreatment ? '#d1fae5' : '#fef3c7',
              borderRadius: '8px',
              border: `2px solid ${hasMedicalTreatment ? '#10b981' : '#f59e0b'}`
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                {hasMedicalTreatment ? (
                  <FiCheck style={{ color: '#10b981', fontSize: '20px' }} />
                ) : (
                  <FiAlertCircle style={{ color: '#f59e0b', fontSize: '20px' }} />
                )}
                <h4 style={{ margin: 0, color: hasMedicalTreatment ? '#065f46' : '#92400e' }}>
                  {hasMedicalTreatment ? 'Medical Treatment Added ✓' : 'Medical Treatment Required'}
                </h4>
              </div>
              <p style={{ margin: '4px 0 12px 28px', fontSize: '14px', color: hasMedicalTreatment ? '#065f46' : '#92400e' }}>
                {hasMedicalTreatment 
                  ? 'Medical treatment has been added. You can now save the walk-in record.'
                  : 'Please add medical treatment before saving the walk-in record.'}
              </p>
              <button 
                className="profile-add-treatment-btn"
                onClick={openTreatmentModal}
                disabled={selectedServices.length === 0}
                style={{
                  marginLeft: '28px',
                  opacity: selectedServices.length === 0 ? 0.5 : 1,
                  cursor: selectedServices.length === 0 ? 'not-allowed' : 'pointer'
                }}
              >
                <FiPlus className="profile-btn-icon" /> 
                {hasMedicalTreatment ? 'Update Medical Treatment' : 'Add Medical Treatment'}
              </button>
              {selectedServices.length === 0 && (
                <p style={{ marginLeft: '28px', marginTop: '8px', fontSize: '12px', color: '#666', fontStyle: 'italic' }}>
                  Select at least one service first
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Medical History Section */}
        <div className="profile-medical-section">
          <h3 className="profile-section-title">Medical History</h3>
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
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="11" className="profile-no-records">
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

        {/* Save Button */}
        <div className="appointment-new-modal-footer">
          <button 
            className="appointment-new-save-btn" 
            onClick={handleSaveWalkIn}
            disabled={selectedServices.length === 0 || !hasMedicalTreatment || isSaving}
            style={{
              opacity: (selectedServices.length === 0 || !hasMedicalTreatment || isSaving) ? 0.5 : 1,
              cursor: (selectedServices.length === 0 || !hasMedicalTreatment || isSaving) ? 'not-allowed' : 'pointer'
            }}
          >
            {isSaving ? 'SAVING...' : `SAVE WALK-IN ${selectedServices.length > 0 ? `(${selectedServices.length} SERVICES)` : ''}`}
          </button>
          {!hasMedicalTreatment && (
            <p style={{ 
              textAlign: 'center', 
              color: '#dc2626', 
              fontSize: '13px', 
              marginTop: '8px',
              fontWeight: '500' 
            }}>
              Medical treatment must be added before saving
            </p>
          )}
        </div>
      </div>

      {/* Medical Treatment Modal */}
      {isTreatmentModalOpen && (
        <div className="treatment-modal-overlay-w">
          <div className="treatment-modal-w new-modal-style-w">
            <div className="treatment-modal-header-w">
              <h2>ADD MEDICAL TREATMENT</h2>
              <button className="treatment-modal-close-w" onClick={closeTreatmentModal}>
                <FiX />
              </button>
            </div>
            
            <div className="treatment-modal-body-w">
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

              <div className="treatment-modal-content-w">
                <div className="treatment-pet-info-section-w">
                  <h3>Treatment for:</h3>
                  <div className="treatment-pet-details-w">
                    <p><strong>Pet Name:</strong> {petData.petName}</p>
                    <p><strong>Owner:</strong> {`${petData.ownerFirstName || ""} ${petData.ownerMiddleName ? petData.ownerMiddleName + ' ' : ''}${petData.ownerLastName || ""}`.trim()}</p>
                  </div>
                </div>

                <div className="treatment-form-row-w">
                  <div className="treatment-form-group-w">
                    <label>Date *</label>
                    <input
                      type="date"
                      name="dateOfVisit"
                      value={treatmentFormData.dateOfVisit}
                      onChange={handleTreatmentInputChange}
                      required
                    />
                  </div>
                
                  <div className="treatment-form-group-w">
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
                  
                  <div className="treatment-form-group-w">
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
                
                <div className="treatment-form-row-w">
                  <div className="treatment-form-group-w full-width">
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
                
                <div className="treatment-form-row-w">
                  <div className="treatment-form-group-w full-width">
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
                
                <div className="treatment-form-row-w">
                  <div className="treatment-form-group-w full-width">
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

                <div className="treatment-form-row-w">
                  <div className="treatment-form-group-w full-width">
                    <label>Services Availed <span style={{ color: '#10b981' }}>(Auto-filled from selected services)</span></label>
                    <textarea
                      name="servicesAvailed"
                      value={treatmentFormData.servicesAvailed}
                      onChange={handleTreatmentInputChange}
                      placeholder="Services will be auto-filled"
                      rows="4"
                      readOnly
                      style={{ backgroundColor: '#f9fafb', cursor: 'not-allowed' }}
                    ></textarea>
                  </div>
                </div>

                <div className="treatment-form-row-w">
                  <div className="treatment-form-group-w full-width">
                    <label>Vet Assigned <span style={{ color: '#10b981' }}>(Auto-filled from services)</span></label>
                    <input
                      type="text"
                      name="vetAssigned"
                      value={treatmentFormData.vetAssigned}
                      onChange={handleTreatmentInputChange}
                      placeholder="Vet(s) will be auto-filled"
                      readOnly
                      style={{ backgroundColor: '#f9fafb', cursor: 'not-allowed' }}
                    />
                  </div>
                </div>

                <div className="treatment-form-row-w">
                  <div className="treatment-form-group-w full-width">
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

                <div className="treatment-form-row-w">
                  <div className="treatment-form-group-w">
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
            
            <div className="treatment-modal-footer-w">
              <button 
                className="treatment-save-btn-w" 
                onClick={handleSaveTreatment}
                disabled={treatmentLoading}
              >
                {treatmentLoading ? 'Saving...' : 'Save Treatment'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success Modal */}
      {isSuccessModalOpen && (
        <div className="treatment-modal-overlay-w">
          <div className="treatment-modal-w" style={{ maxWidth: '600px' }}>
            <div className="treatment-modal-header-w">
              <h2 style={{ color: '#ffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                Success
              </h2>
            </div>
            
            <div className="treatment-modal-body-w" style={{ padding: '24px', textAlign: 'center' }}>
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
            
            <div className="treatment-modal-footer-w">
              <button 
                className="treatment-save-btn-w" 
                onClick={() => {
                  setIsSuccessModalOpen(false);
                  if (successMessage.includes('Walk-in record created successfully')) {
                    navigate(previousPath);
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

      {/* Required Fields Modal */}
      {isRequiredModalOpen && (
        <div className="treatment-modal-overlay-w">
          <div className="treatment-modal-w" style={{ maxWidth: '500px' }}>
            <div className="treatment-modal-header-w" style={{ background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)' }}>
              <h2 style={{ color: '#fff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FiAlertCircle /> Required
              </h2>
              <button className="treatment-modal-close-w" onClick={() => setIsRequiredModalOpen(false)}>
                <FiX />
              </button>
            </div>
            
            <div className="treatment-modal-body-w" style={{ padding: '24px' }}>
              <p style={{ 
                margin: 0, 
                color: '#92400e', 
                fontSize: '16px',
                whiteSpace: 'pre-line',
                lineHeight: '1.6'
              }}>
                {requiredMessage}
              </p>
            </div>
            
            <div className="treatment-modal-footer-w">
              <button 
                className="treatment-save-btn-w" 
                onClick={() => setIsRequiredModalOpen(false)}
                style={{ background: '#f59e0b' }}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Error Modal */}
      {isErrorModalOpen && (
        <div className="treatment-modal-overlay-w">
          <div className="treatment-modal-w" style={{ maxWidth: '500px' }}>
            <div className="treatment-modal-header-w">
              <h2 style={{ color: '#ffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FiAlertCircle /> Required Fields
              </h2>
              <button className="treatment-modal-close-w" onClick={closeErrorModal}>
                <FiX />
              </button>
            </div>
            
            <div className="treatment-modal-body-w" style={{ padding: '24px' }}>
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
            
            <div className="treatment-modal-footer-w">
              <button 
                className="treatment-save-btn-w" 
                onClick={closeErrorModal}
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

export default WalkIn;