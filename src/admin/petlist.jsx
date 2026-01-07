// PetList.jsx - WITH NFC INTEGRATION
import React, { useState, useRef, useEffect } from "react";
import "./PetList.css";
import { FiChevronDown, FiPlus, FiDownload, FiEye, FiEyeOff, FiUpload, FiX, FiFile, FiFileText, FiUserPlus, FiEdit, FiCalendar, FiAlertCircle, FiCheckCircle, FiInfo } from "react-icons/fi";
import { MdClose } from "react-icons/md";
import { useNavigate } from "react-router-dom";
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';


const API_BASE_URL = 'http://animalandiasmartcare.com/backend';
const NFC_SERVER_URL = "http://localhost:5000";

const API_ENDPOINTS = {
  pets: `${API_BASE_URL}/pet_api.php`
};

// Breed options by species
const BREED_OPTIONS = {
  Dog: [
    "Golden Retriever",
    "German Shepherd", 
    "Labrador Retriever",
    "Bulldog",
    "Poodle",
    "Beagle",
    "Rottweiler",
    "Yorkshire Terrier",
    "Dachshund",
    "Siberian Husky",
    "Other"
  ],
  Cat: [
    "Persian",
    "Siamese", 
    "Maine Coon",
    "British Shorthair",
    "Ragdoll",
    "Bengal",
    "Abyssinian",
    "Russian Blue",
    "Scottish Fold",
    "Sphynx",
    "Other"
  ],
};

// Color options
const COLOR_OPTIONS = [
  "Golden",
  "Brown", 
  "Black",
  "White",
  "Gray",
  "Cream",
  "Silver",
  "Mixed",
  "Other"
];

// Mock data for offline/development use
const MOCK_PETS = [
  {
    pet_id: 1,
    petId: 1,
    id: 1,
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
    petOwnerName: "John Michael Doe",
    phoneNumber: "09123456789"
  },
  {
    pet_id: 2,
    petId: 2,
    id: 2,
    petName: "Luna",
    name: "Luna",
    species: "Cat",
    breed: "Persian",
    gender: "Female",
    dateOfBirth: "2021-03-20",
    color: "White",
    weight: "4",
    uid: "DEF789012",
    dateRegistered: "2021-06-15",
    qrId: "",
    profileImage: "/pet.png",
    ownerFirstName: "Jane",
    ownerMiddleName: "",
    ownerLastName: "Smith",
    petOwnerName: "Jane Smith",
    phoneNumber: "09987654321"
  },
  {
    pet_id: 3,
    petId: 3,
    id: 3,
    petName: "Buddy",
    name: "Buddy",
    species: "Dog",
    breed: "German Shepherd",
    gender: "Male",
    dateOfBirth: "2019-08-12",
    color: "Black",
    weight: "30",
    uid: "GHI345678",
    dateRegistered: "2020-02-05",
    qrId: "QR987654321",
    profileImage: "/pet.png",
    ownerFirstName: "Robert",
    ownerMiddleName: "James",
    ownerLastName: "Johnson",
    petOwnerName: "Robert James Johnson",
    phoneNumber: "09111222333"
  },
  {
    pet_id: 4,
    petId: 4,
    id: 4,
    petName: "Whiskers",
    name: "Whiskers",
    species: "Cat",
    breed: "Siamese",
    gender: "Male",
    dateOfBirth: "2022-01-10",
    color: "Gray",
    weight: "3.5",
    uid: "JKL901234",
    dateRegistered: "2022-03-20",
    qrId: "",
    profileImage: "/pet.png",
    ownerFirstName: "Maria",
    ownerMiddleName: "Cruz",
    ownerLastName: "Garcia",
    petOwnerName: "Maria Cruz Garcia",
    phoneNumber: "09444555666"
  },
  {
    pet_id: 5,
    petId: 5,
    id: 5,
    petName: "Charlie",
    name: "Charlie",
    species: "Dog",
    breed: "Labrador Retriever",
    gender: "Male",
    dateOfBirth: "2020-11-25",
    color: "Brown",
    weight: "28",
    uid: "MNO567890",
    dateRegistered: "2021-04-12",
    qrId: "QR555666777",
    profileImage: "/pet.png",
    ownerFirstName: "David",
    ownerMiddleName: "",
    ownerLastName: "Williams",
    petOwnerName: "David Williams",
    phoneNumber: "09777888999"
  }
];

// API helper function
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

// QR Code component using QR Server API
const QRCodeSVG = ({ value, size = 128 }) => {
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(value)}`;
  
  return (
    <div 
      style={{ 
        width: size, 
        height: size, 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center',
        backgroundColor: '#fff',
        border: '1px solid #e5e7eb',
        borderRadius: '4px',
        padding: '4px'
      }}
    >
      <img 
        src={qrCodeUrl}
        alt="QR Code"
        style={{ 
          width: size - 8, 
          height: size - 8,
          objectFit: 'contain'
        }}
        onError={(e) => {
          e.target.style.display = 'none';
          e.target.parentNode.innerHTML = '<div style="display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; color: #666; font-size: 12px;">QR Code</div>';
        }}
      />
    </div>
  );
};

// Image component with proper error handling
const PetImage = ({ src, alt, className, style }) => {
  const [imageError, setImageError] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const getImageSrc = () => {
    if (!src || imageError) {
      return "/pet.png";
    }
    
    if (src.startsWith('data:image/')) {
      return src;
    }
    
    if (src.startsWith('http://') || src.startsWith('https://')) {
      return src;
    }
    
    return src;
  };

  return (
    <div style={{ position: 'relative', ...style }}>
      {isLoading && src && !imageError && (
        <div 
          className={className}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#f0f0f0',
            borderRadius: '50%',
            zIndex: 1
          }}
        >
          <div style={{ 
            width: '20px', 
            height: '20px', 
            border: '2px solid #ccc',
            borderTop: '2px solid #666',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite'
          }}></div>
        </div>
      )}
      <img 
        src={getImageSrc()}
        alt={alt}
        className={className}
        style={style}
        onLoad={() => setIsLoading(false)}
        onError={(e) => {
          setImageError(true);
          setIsLoading(false);
        }}
      />
    </div>
  );
};

function PetList() {
  const navigate = useNavigate();
  
  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [showDeviceSection, setShowDeviceSection] = useState(false);
  const [showEditDeviceSection, setShowEditDeviceSection] = useState(false);
  
  // NFC state
  const [nfcConnectionStatus, setNfcConnectionStatus] = useState("disconnected");
  const [lastScannedUID, setLastScannedUID] = useState("");
  
  // Form data
  const [selectedImage, setSelectedImage] = useState(null);
  const [selectedEditImage, setSelectedEditImage] = useState(null);
  const fileInputRef = useRef(null);
  const editFileInputRef = useRef(null);
  const [petData, setPetData] = useState({
    name: "",
    species: "",
    breed: "",
    gender: "Female",
    dateOfBirth: "",
    color: "",
    weight: "",
    uid: "",
    dateRegistered: new Date().toISOString().split('T')[0],
    qrId: "",
    ownerFirstName: "",
    ownerMiddleName: "",
    ownerLastName: "",
    phoneNumber: "",
    username: "",
    password: "",
    confirmPassword: ""
  });

  // Edit form data
  const [editPetData, setEditPetData] = useState({
    petId: "",
    name: "",
    species: "",
    breed: "",
    gender: "Female",
    dateOfBirth: "",
    color: "",
    weight: "",
    uid: "",
    dateRegistered: "",
    qrId: "",
    ownerFirstName: "",
    ownerMiddleName: "",
    ownerLastName: "",
    phoneNumber: ""
  });
  
  // State for current pet being edited
  const [currentEditPet, setCurrentEditPet] = useState(null);
  
  // State for custom inputs when "Other" is selected
  const [customBreed, setCustomBreed] = useState("");
  const [customColor, setCustomColor] = useState("");
  const [isCustomBreed, setIsCustomBreed] = useState(false);
  const [isCustomColor, setIsCustomColor] = useState(false);

  // State for edit custom inputs
  const [editCustomBreed, setEditCustomBreed] = useState("");
  const [editCustomColor, setEditCustomColor] = useState("");
  const [isEditCustomBreed, setIsEditCustomBreed] = useState(false);
  const [isEditCustomColor, setIsEditCustomColor] = useState(false);
  
  // State for pets data and filters
  const [pets, setPets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterOption, setFilterOption] = useState("");
  
  // Export format state
  const [exportFormat, setExportFormat] = useState('pdf');
  
  // QR code state
  const [qrValue, setQrValue] = useState("");
  const [editQrValue, setEditQrValue] = useState("");
  
  // Saving state
  const [isSaving, setIsSaving] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  
  // Add state for owner existence check
  const [ownerExists, setOwnerExists] = useState(false);
  const [checkingOwner, setCheckingOwner] = useState(false);
  
  // Password visibility state
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  
  // Error modal state
  const [isErrorModalOpen, setIsErrorModalOpen] = useState(false);
  const [validationErrors, setValidationErrors] = useState([]);
  
  // Success modal state
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  
  // No change modal state
  const [isNoChangeModalOpen, setIsNoChangeModalOpen] = useState(false);
  const [originalEditPetData, setOriginalEditPetData] = useState(null);
  
  // UseEffect hooks
  
  // NFC Reader Integration
  useEffect(() => {
    console.log("🔍 Setting up NFC detection for PetList...");
    const eventSource = new EventSource(`${NFC_SERVER_URL}/events`);

    eventSource.onopen = () => {
      console.log("✅ NFC EventSource connection opened");
      setNfcConnectionStatus("connected");
    };

    eventSource.onmessage = (event) => {
      console.log("📡 NFC Event received:", event.data);
      try {
        const { uid } = JSON.parse(event.data);
        console.log("🔍 UID detected:", uid);
        setLastScannedUID(uid);
        
        // Auto-populate UID in the appropriate modal
        if (isModalOpen) {
          console.log("✅ Populating UID in Add Pet modal");
          setPetData(prev => ({ ...prev, uid: uid }));
        } else if (isEditModalOpen) {
          console.log("✅ Populating UID in Edit Pet modal");
          setEditPetData(prev => ({ ...prev, uid: uid }));
        }
      } catch (parseErr) {
        console.error("❌ Error parsing NFC event data:", parseErr);
      }
    };

    eventSource.onerror = (err) => {
      console.error("❌ NFC SSE error:", err);
      setNfcConnectionStatus("error");
    };

    return () => {
      console.log("🔌 Closing NFC EventSource connection");
      eventSource.close();
    };
  }, [isModalOpen, isEditModalOpen]);
  
  // Debug effect for edit modal
  useEffect(() => {
    console.log('Edit modal state changed:', isEditModalOpen);
    if (isEditModalOpen) {
      console.log('Edit pet data:', editPetData);
      console.log('Show device section:', showEditDeviceSection);
    }
  }, [isEditModalOpen, editPetData, showEditDeviceSection]);
  
  // Load pets when component mounts
  useEffect(() => {
    loadPets();
    
    // Auto-refresh pets every 30 seconds to detect new data
    const refreshInterval = setInterval(() => {
      console.log('Auto-refreshing pets...');
      loadPets(true); // Pass true to indicate background refresh
    }, 30000);
    
    return () => clearInterval(refreshInterval);
  }, []);

  // Update QR code when pet data changes
  useEffect(() => {
    if (isModalOpen && showDeviceSection) {
      setQrValue(generateQRData());
    }
  }, [petData, isModalOpen, showDeviceSection]);

  // Update edit QR code when edit pet data changes
  useEffect(() => {
    if (isEditModalOpen && showEditDeviceSection && editPetData.qrId) {
      const qrData = generateEditQRData();
      setEditQrValue(qrData);
      console.log('Generated edit QR data:', qrData);
    }
  }, [editPetData, isEditModalOpen, showEditDeviceSection]);

  // Reset breed when species changes
  useEffect(() => {
    if (petData.species) {
      setPetData(prev => ({ ...prev, breed: "" }));
      setCustomBreed("");
      setIsCustomBreed(false);
    }
  }, [petData.species]);

  // Track if modal was just opened to prevent breed reset on initial load
  const [justOpenedEditModal, setJustOpenedEditModal] = useState(false);

  // Reset edit breed when species changes (but not during initial modal opening)
  useEffect(() => {
    // Don't reset breed when modal first opens
    if (justOpenedEditModal) {
      setJustOpenedEditModal(false);
      return;
    }
    
    // Only reset breed if species actually changed (user manually changed it)
    if (isEditModalOpen && editPetData.species && editPetData.petId) {
      const availableBreeds = BREED_OPTIONS[editPetData.species] || [];
      const currentBreed = isEditCustomBreed ? editCustomBreed : editPetData.breed;
      
      // Only reset if breed exists and is not valid for the new species
      if (currentBreed && !isEditCustomBreed && !availableBreeds.includes(currentBreed)) {
        console.log('Species changed, resetting invalid breed:', currentBreed);
        setEditPetData(prev => ({ ...prev, breed: "" }));
        setEditCustomBreed("");
        setIsEditCustomBreed(false);
      }
    }
  }, [editPetData.species, isEditModalOpen]);

  // Check owner existence when phone number changes
  useEffect(() => {
    if (petData.phoneNumber && petData.phoneNumber.length >= 10) {
      checkOwnerExists(petData.phoneNumber);
    } else {
      setOwnerExists(false);
    }
  }, [petData.phoneNumber]);
  
  // API Functions
  
  // Load all pets from backend
  const loadPets = async (isBackgroundRefresh = false) => {
    // Only show loading state if it's not a background refresh
    if (!isBackgroundRefresh) {
      setLoading(true);
    }
    setError(null);
    try {
      const response = await apiCall(API_ENDPOINTS.pets);
      
      if (response && response.success) {
        console.log('Pets loaded successfully:', response.pets);
        setPets(response.pets || []);
      } else {
        // If backend response is unexpected, use mock data
        console.warn('Backend response unexpected, using mock data');
        setPets(MOCK_PETS);
      }
    } catch (err) {
      // If backend is unavailable, use mock data instead of showing error
      console.warn('Backend unavailable, using mock data for development:', err.message);
      setPets(MOCK_PETS);
    } finally {
      // Only hide loading state if it's not a background refresh
      if (!isBackgroundRefresh) {
        setLoading(false);
      }
    }
  };

  // Add function to check if owner exists
  const checkOwnerExists = async (phoneNumber) => {
    setCheckingOwner(true);
    try {
      const response = await apiCall(`${API_ENDPOINTS.pets}?check_owner=1&phone=${encodeURIComponent(phoneNumber)}`);
      if (response && response.success && response.owner_exists) {
        setOwnerExists(true);
        // If owner exists, populate owner fields
        if (response.owner_data) {
          setPetData(prev => ({
            ...prev,
            ownerFirstName: response.owner_data.first_name || prev.ownerFirstName,
            ownerMiddleName: response.owner_data.middle_name || prev.ownerMiddleName,
            ownerLastName: response.owner_data.last_name || prev.ownerLastName
          }));
        }
      } else {
        setOwnerExists(false);
      }
    } catch (err) {
      console.error("Error checking owner:", err);
      setOwnerExists(false);
    } finally {
      setCheckingOwner(false);
    }
  };

  // Save pet to backend
  const savePet = async () => {
    setIsSaving(true);
    try {
      const finalBreed = isCustomBreed ? customBreed : petData.breed;
      const finalColor = isCustomColor ? customColor : petData.color;

      const petPayload = {
        ...petData,
        breed: finalBreed,
        color: finalColor,
        profileImage: selectedImage,
        ownerExists: ownerExists
      };

      console.log('Sending pet payload:', {
        ...petPayload,
        profileImage: selectedImage ? selectedImage.substring(0, 100) + '...' : null
      });

      const response = await apiCall(API_ENDPOINTS.pets, {
        method: 'POST',
        body: JSON.stringify(petPayload)
      });

      if (response && response.success) {
        await loadPets();
        closeModal();
        if (ownerExists) {
          setSuccessMessage("Pet information added successfully to existing owner!");
        } else {
          setSuccessMessage("Pet information and user account created successfully!");
        }
        setIsSuccessModalOpen(true);
      } else {
        const errorMsg = response?.message || "Unknown error occurred";
        setValidationErrors([`Error saving pet: ${errorMsg}`]);
        setIsErrorModalOpen(true);
      }
    } catch (err) {
      console.error("Error saving pet:", err);
      setValidationErrors([`Error saving pet information: ${err.message || "Unknown error"}`]);
      setIsErrorModalOpen(true);
    } finally {
      setIsSaving(false);
    }
  };

  // Update existing pet with device info and QR code data
  const updatePet = async () => {
    setIsUpdating(true);
    try {
      const finalBreed = isEditCustomBreed ? editCustomBreed : editPetData.breed;
      const finalColor = isEditCustomColor ? editCustomColor : editPetData.color;

      const updatePayload = {
        petId: editPetData.petId,
        petName: editPetData.name,
        species: editPetData.species,
        breed: finalBreed,
        gender: editPetData.gender,
        dateOfBirth: editPetData.dateOfBirth,
        color: finalColor,
        weight: editPetData.weight,
        uid: editPetData.uid,
        qrId: editPetData.qrId,
        qrCodeData: editQrValue,
        profileImage: selectedEditImage
      };

      console.log('Sending update payload:', {
        ...updatePayload,
        profileImage: selectedEditImage ? selectedEditImage.substring(0, 100) + '...' : 'no change'
      });

      const response = await apiCall(API_ENDPOINTS.pets, {
        method: 'PUT',
        body: JSON.stringify(updatePayload)
      });

      if (response && response.success) {
        await loadPets();
        closeEditModal();
        setSuccessMessage("Pet information updated successfully!");
        setIsSuccessModalOpen(true);
      } else {
        const errorMsg = response?.message || "Unknown error occurred";
        setValidationErrors([`Error updating pet: ${errorMsg}`]);
        setIsErrorModalOpen(true);
      }
    } catch (err) {
      console.error("Error updating pet:", err);
      setValidationErrors([`Error updating pet information: ${err.message || "Unknown error"}`]);
      setIsErrorModalOpen(true);
    } finally {
      setIsUpdating(false);
    }
  };

  // Generate device information - Only for dogs
  const generateDeviceInfo = async () => {
    try {
      if (petData.species !== "Dog") {
        alert("Device generation is only available for dogs.");
        return null;
      }

      const qrId = "QR" + Date.now() + Math.floor(Math.random() * 1000);
      const dateRegistered = new Date().toISOString().split('T')[0];
      
      setPetData(prev => ({
        ...prev,
        qrId: qrId,
        dateRegistered: dateRegistered
      }));
      
      setShowDeviceSection(true);
      
      return {
        success: true,
        qrId,
        dateRegistered
      };
      
    } catch (err) {
      console.error("Error generating device info:", err);
      alert("Error generating device information: " + err.message);
      return null;
    }
  };

  // Generate device information for edit - Only for dogs
  const generateEditDeviceInfo = async () => {
    try {
      if (editPetData.species !== "Dog") {
        alert("Device generation is only available for dogs.");
        return null;
      }

      const qrId = "QR" + Date.now() + Math.floor(Math.random() * 1000);
      
      setEditPetData(prev => ({
        ...prev,
        qrId: qrId
      }));
      
      setShowEditDeviceSection(true);
      
      return {
        success: true,
        qrId
      };
      
    } catch (err) {
      console.error("Error generating edit device info:", err);
      alert("Error generating device information: " + err.message);
      return null;
    }
  };

  // Generate QR code
  const generateQRCode = async () => {
    try {
      if (!petData.qrId) {
        alert("Please generate device information first");
        return null;
      }

      const qrData = generateQRData();
      setQrValue(qrData);
      return qrData;
      
    } catch (err) {
      console.error("Error generating QR code:", err);
      alert("Error generating QR code: " + err.message);
      return null;
    }
  };

  // Generate edit QR code
  const generateEditQRCode = async () => {
    try {
      if (!editPetData.qrId) {
        alert("Please generate device information first");
        return null;
      }

      const qrData = generateEditQRData();
      setEditQrValue(qrData);
      console.log('Manual QR generation:', qrData);
      return qrData;
      
    } catch (err) {
      console.error("Error generating edit QR code:", err);
      alert("Error generating QR code: " + err.message);
      return null;
    }
  };
  
  // Event handlers
  
  // Create QR data locally for preview
  const generateQRData = () => {
    const ownerName = `${petData.ownerFirstName || ""} ${petData.ownerLastName || ""}`.trim() || "Unknown";
    const finalBreed = isCustomBreed ? customBreed : petData.breed;
    const finalColor = isCustomColor ? customColor : petData.color;
    
    const qrText = `PET REGISTRATION CARD
Name: ${petData.name || "Unknown"}
Species: ${petData.species || "Unknown"}
Breed: ${finalBreed || "Unknown"}
Color: ${finalColor || "Unknown"}
Owner: ${ownerName}
Phone: ${petData.phoneNumber || "Not provided"}
UID: ${petData.uid || "Unknown"}
QR ID: ${petData.qrId || "Not assigned"}
Registered: ${petData.dateRegistered || new Date().toISOString().split('T')[0]}

If found, please contact owner

Animalandia Pet Registry`;
    
    return qrText;
  };

  // Create edit QR data locally for preview
  const generateEditQRData = () => {
    const ownerName = `${editPetData.ownerFirstName || ""} ${editPetData.ownerLastName || ""}`.trim() || "Unknown";
    const finalBreed = isEditCustomBreed ? editCustomBreed : editPetData.breed;
    const finalColor = isEditCustomColor ? editCustomColor : editPetData.color;
    
    const qrText = `PET REGISTRATION CARD
Name: ${editPetData.name || "Unknown"}
Species: ${editPetData.species || "Unknown"}
Breed: ${finalBreed || "Unknown"}
Color: ${finalColor || "Unknown"}
Owner: ${ownerName}
Phone: ${editPetData.phoneNumber || "Not provided"}
UID: ${editPetData.uid || "Unknown"}
QR ID: ${editPetData.qrId || "Not assigned"}
Registered: ${editPetData.dateRegistered || new Date().toISOString().split('T')[0]}

If found, please contact owner

Animalandia Pet Registry`;
    
    return qrText;
  };
  
  const openModal = () => {
    resetFormData();
    setIsModalOpen(true);
  };

  // Open edit modal with complete proper pet data population - FIXED VERSION
  const openEditModal = (pet) => {
    console.log('Opening edit modal for pet:', pet);
    console.log('Pet breed fields:', { 
      breed: pet.breed, 
      breedName: pet.breedName,
      petBreed: pet.petBreed,
      allKeys: Object.keys(pet)
    });
    setCurrentEditPet(pet);
    
    // Prepare the edit data - ensure breed is retrieved correctly from multiple possible field names
    const retrievedBreed = pet.breed || pet.breedName || pet.petBreed || "";
    console.log('Retrieved breed value:', retrievedBreed);
    
    const editData = {
      petId: pet.pet_id || pet.petId || pet.id,
      name: pet.petName || pet.name || "",
      species: pet.species || "",
      breed: retrievedBreed,
      gender: pet.gender || "Female",
      dateOfBirth: pet.dateOfBirth || "",
      color: pet.color || "",
      weight: pet.weight || "",
      uid: pet.uid || "",
      dateRegistered: pet.dateRegistered || pet.dateOfRegistration || "",
      qrId: pet.qrId || pet.qr_id || "",
      ownerFirstName: pet.ownerFirstName || "",
      ownerMiddleName: pet.ownerMiddleName || "",
      ownerLastName: pet.ownerLastName || "",
      phoneNumber: pet.phoneNumber || ""
    };
    
    console.log('Setting edit pet data:', editData);
    console.log('Breed value in editData:', editData.breed);
    
    // Handle custom breed detection - check if breed exists and if it's in standard list
    let customBreedValue = "";
    let isCustomBreedFlag = false;
    
    if (editData.species && editData.breed && editData.breed.trim() !== "") {
      const availableBreeds = BREED_OPTIONS[editData.species] || [];
      console.log('Available breeds for', editData.species, ':', availableBreeds);
      console.log('Current breed from pet:', editData.breed);
      console.log('Breed match check:', availableBreeds.includes(editData.breed));
      
      // Check if breed is in the standard list
      if (!availableBreeds.includes(editData.breed)) {
        console.log('Breed not in standard list, setting as custom. Original breed:', editData.breed);
        isCustomBreedFlag = true;
        customBreedValue = editData.breed;
        editData.breed = "Other";
      } else {
        console.log('Breed found in standard list, keeping:', editData.breed);
      }
    } else {
      console.log('Breed validation failed:', {
        hasSpecies: !!editData.species,
        hasBreed: !!editData.breed,
        breedValue: editData.breed,
        breedTrimmed: editData.breed?.trim()
      });
    }
    
    // Handle custom color detection
    let customColorValue = "";
    let isCustomColorFlag = false;
    if (editData.color) {
      console.log('Available colors:', COLOR_OPTIONS);
      console.log('Current color:', editData.color);
      
      if (!COLOR_OPTIONS.includes(editData.color)) {
        console.log('Color not in standard list, setting as custom');
        isCustomColorFlag = true;
        customColorValue = editData.color;
        editData.color = "Other";
      } else {
        console.log('Color found in standard list');
      }
    }
    
    // Set all states together - ensure breed is set correctly
    console.log('Final breed state before setting:', {
      editDataBreed: editData.breed,
      isCustomBreedFlag: isCustomBreedFlag,
      customBreedValue: customBreedValue
    });
    
    setEditPetData(editData);
    setIsEditCustomBreed(isCustomBreedFlag);
    setEditCustomBreed(customBreedValue);
    setIsEditCustomColor(isCustomColorFlag);
    setEditCustomColor(customColorValue);
    
    console.log('Edit modal states set. Breed should be:', {
      inEditPetData: editData.breed,
      isCustom: isCustomBreedFlag,
      customValue: customBreedValue
    });
    
    // Check if pet has device info
    const hasDeviceInfo = editData.qrId && 
                         editData.qrId !== "Not assigned" &&
                         editData.qrId.trim() !== "" &&
                         editData.qrId !== "null";
    
    console.log('Has device info:', hasDeviceInfo, 'QR ID:', editData.qrId);
    
    if (hasDeviceInfo && editData.species === "Dog") {
      setShowEditDeviceSection(true);
      
      // Generate QR data immediately
      const ownerName = `${editData.ownerFirstName || ""} ${editData.ownerLastName || ""}`.trim() || "Unknown";
      const finalBreed = isCustomBreedFlag ? customBreedValue : editData.breed;
      const finalColor = isCustomColorFlag ? customColorValue : editData.color;
      
      const qrText = `PET REGISTRATION CARD
Name: ${editData.name || "Unknown"}
Species: ${editData.species || "Unknown"}
Breed: ${finalBreed || "Unknown"}
Color: ${finalColor || "Unknown"}
Owner: ${ownerName}
Phone: ${editData.phoneNumber || "Not provided"}
UID: ${editData.uid || "Unknown"}
QR ID: ${editData.qrId || "Not assigned"}
Registered: ${editData.dateRegistered || new Date().toISOString().split('T')[0]}

If found, please contact owner

Animalandia Pet Registry`;
      
      setEditQrValue(qrText);
      console.log('Generated QR for existing device:', qrText);
    } else {
      setShowEditDeviceSection(false);
      setEditQrValue("");
    }

    setSelectedEditImage(null);
    setJustOpenedEditModal(true); // Flag to prevent breed reset on modal open
    
    // Store original data for change detection
    const originalData = {
      ...editData,
      breed: isCustomBreedFlag ? customBreedValue : editData.breed,
      color: isCustomColorFlag ? customColorValue : editData.color
    };
    setOriginalEditPetData(originalData);
    
    setIsEditModalOpen(true);
  };
  
  const resetFormData = () => {
    setPetData({
      name: "",
      species: "",
      breed: "",
      gender: "Female",
      dateOfBirth: "",
      color: "",
      weight: "",
      uid: "",
      dateRegistered: new Date().toISOString().split('T')[0],
      qrId: "",
      ownerFirstName: "",
      ownerMiddleName: "",
      ownerLastName: "",
      phoneNumber: "",
      username: "",
      password: "",
      confirmPassword: ""
    });
    
    setSelectedImage(null);
    setShowDeviceSection(false);
    setQrValue("");
    setCustomBreed("");
    setCustomColor("");
    setIsCustomBreed(false);
    setIsCustomColor(false);
    setOwnerExists(false);
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const resetEditFormData = () => {
    setEditPetData({
      petId: "",
      name: "",
      species: "",
      breed: "",
      gender: "Female",
      dateOfBirth: "",
      color: "",
      weight: "",
      uid: "",
      dateRegistered: "",
      qrId: "",
      ownerFirstName: "",
      ownerMiddleName: "",
      ownerLastName: "",
      phoneNumber: ""
    });
    
    setSelectedEditImage(null);
    setShowEditDeviceSection(false);
    setEditQrValue("");
    setEditCustomBreed("");
    setEditCustomColor("");
    setIsEditCustomBreed(false);
    setIsEditCustomColor(false);
    setCurrentEditPet(null);
  };
  
  const closeModal = () => {
    setIsModalOpen(false);
    resetFormData();
  };

  const closeEditModal = () => {
    setIsEditModalOpen(false);
    resetEditFormData();
    setOriginalEditPetData(null);
  };
  
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    
    // Special handling for phone number
    if (name === 'phoneNumber') {
      // Only allow digits
      const digitsOnly = value.replace(/\D/g, '');
      // Limit to 11 characters
      const limitedValue = digitsOnly.slice(0, 11);
      setPetData(prev => ({
        ...prev,
        [name]: limitedValue,
      }));
    } else {
      setPetData(prev => ({
        ...prev,
        [name]: value,
      }));
    }
  };

  const handleEditInputChange = (e) => {
    const { name, value } = e.target;
    setEditPetData(prev => ({
      ...prev,
      [name]: value,
    }));
  };

  // Handle breed selection
  const handleBreedChange = (e) => {
    const value = e.target.value;
    if (value === "Other") {
      setIsCustomBreed(true);
      setPetData(prev => ({ ...prev, breed: "" }));
    } else {
      setIsCustomBreed(false);
      setCustomBreed("");
      setPetData(prev => ({ ...prev, breed: value }));
    }
  };

  // Handle edit breed selection
  const handleEditBreedChange = (e) => {
    const value = e.target.value;
    console.log('Edit breed changed to:', value);
    if (value === "Other") {
      setIsEditCustomBreed(true);
      setEditPetData(prev => ({ ...prev, breed: "" }));
    } else {
      setIsEditCustomBreed(false);
      setEditCustomBreed("");
      setEditPetData(prev => ({ ...prev, breed: value }));
    }
  };

  // Handle color selection
  const handleColorChange = (e) => {
    const value = e.target.value;
    if (value === "Other") {
      setIsCustomColor(true);
      setPetData(prev => ({ ...prev, color: "" }));
    } else {
      setIsCustomColor(false);
      setCustomColor("");
      setPetData(prev => ({ ...prev, color: value }));
    }
  };

  // Handle edit color selection
  const handleEditColorChange = (e) => {
    const value = e.target.value;
    console.log('Edit color changed to:', value);
    if (value === "Other") {
      setIsEditCustomColor(true);
      setEditPetData(prev => ({ ...prev, color: "" }));
    } else {
      setIsEditCustomColor(false);
      setEditCustomColor("");
      setEditPetData(prev => ({ ...prev, color: value }));
    }
  };
  
  const handleImageClick = () => {
    fileInputRef.current?.click();
  };

  const handleEditImageClick = () => {
    editFileInputRef.current?.click();
  };

  // Image handling
  const handleImageChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      
      if (file.size > 5 * 1024 * 1024) {
        alert("Image size should be less than 5MB");
        return;
      }
      
      if (!file.type.startsWith('image/')) {
        alert("Please select a valid image file");
        return;
      }
      
      const reader = new FileReader();
      
      reader.onload = (event) => {
        const dataURL = event.target.result;
        setSelectedImage(dataURL);
      };
      
      reader.onerror = () => {
        alert("Error reading file");
      };
      
      reader.readAsDataURL(file);
    }
  };

  // Handle edit image change
  const handleEditImageChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      
      if (file.size > 5 * 1024 * 1024) {
        alert("Image size should be less than 5MB");
        return;
      }
      
      if (!file.type.startsWith('image/')) {
        alert("Please select a valid image file");
        return;
      }
      
      const reader = new FileReader();
      
      reader.onload = (event) => {
        const dataURL = event.target.result;
        setSelectedEditImage(dataURL);
      };
      
      reader.onerror = () => {
        alert("Error reading file");
      };
      
      reader.readAsDataURL(file);
    }
  };

  // Handle Add Device button click
  const handleAddDevice = async () => {
    const deviceInfo = await generateDeviceInfo();
    if (deviceInfo && deviceInfo.success) {
      setTimeout(() => {
        generateQRCode();
      }, 100);
    }
  };

  // Handle Add Device button click for edit
  const handleEditAddDevice = async () => {
    console.log('Adding device for edit...');
    const deviceInfo = await generateEditDeviceInfo();
    if (deviceInfo && deviceInfo.success) {
      console.log('Device info generated successfully:', deviceInfo);
    }
  };

  // Generate QR Code button
  const handleGenerateQRCode = async () => {
    if (petData.qrId) {
      await generateQRCode();
    } else {
      alert("Please add device information first");
    }
  };

  // Generate edit QR Code button
  const handleEditGenerateQRCode = async () => {
    console.log('Generating QR code for edit...', editPetData.qrId);
    if (editPetData.qrId) {
      await generateEditQRCode();
    } else {
      alert("Please add device information first");
    }
  };
  
  // Validate form data with owner existence check - Returns errors array
  const validateFormData = () => {
    const errors = [];
    const finalBreed = isCustomBreed ? customBreed : petData.breed;
    const finalColor = isCustomColor ? customColor : petData.color;

    if (!petData.name.trim()) {
      errors.push("Pet name is required");
    }
    
    if (!petData.species) {
      errors.push("Species is required");
    }
    
    if (!finalBreed.trim()) {
      errors.push("Breed is required");
    }
    
    if (isCustomBreed && !customBreed.trim()) {
      errors.push("Please enter a custom breed");
    }
    
    if (!petData.dateOfBirth) {
      errors.push("Date of birth is required");
    }
    
    if (!finalColor.trim()) {
      errors.push("Color is required");
    }
    
    if (isCustomColor && !customColor.trim()) {
      errors.push("Please enter a custom color");
    }
    
    if (!petData.weight.trim()) {
      errors.push("Weight is required");
    }

    if (!petData.uid.trim()) {
      errors.push("UID is required");
    }
    
    if (!petData.dateRegistered) {
      errors.push("Registration date is required");
    }
    
    if (!petData.ownerFirstName.trim()) {
      errors.push("Owner first name is required");
    }
    
    if (!petData.ownerLastName.trim()) {
      errors.push("Owner last name is required");
    }
    
    if (!petData.phoneNumber.trim()) {
      errors.push("Phone number is required");
    } else {
      const phoneNumber = petData.phoneNumber.trim();
      if (!phoneNumber.startsWith('09')) {
        errors.push("Phone number must start with '09'");
      }
      if (phoneNumber.length !== 11) {
        errors.push("Phone number must be exactly 11 characters");
      }
      if (!/^\d+$/.test(phoneNumber)) {
        errors.push("Phone number must contain only numbers");
      }
    }

    // Only require username/password if owner doesn't exist
    if (!ownerExists) {
      if (!petData.username.trim()) {
        errors.push("Username is required for new pet owners");
      }

      if (petData.username.trim() && petData.username.length < 3) {
        errors.push("Username must be at least 3 characters long");
      }

      if (!petData.password.trim()) {
        errors.push("Password is required for new pet owners");
      }

      if (petData.password.trim() && petData.password.length < 6) {
        errors.push("Password must be at least 6 characters long");
      }

      if (petData.password && petData.confirmPassword && petData.password !== petData.confirmPassword) {
        errors.push("Passwords do not match");
      }
    }
    
    if (petData.dateOfBirth) {
      const birthDate = new Date(petData.dateOfBirth);
      const today = new Date();
      
      if (birthDate > today) {
        errors.push("Date of birth cannot be in the future");
      }
      
      if (petData.dateRegistered) {
        const regDate = new Date(petData.dateRegistered);
        
        if (regDate > today) {
          errors.push("Registration date cannot be in the future");
        }
        
        if (birthDate > regDate) {
          errors.push("Registration date cannot be before birth date");
        }
      }
    }
    
    return errors;
  };

  // Validate edit form data
  const validateEditFormData = () => {
    const finalBreed = isEditCustomBreed ? editCustomBreed : editPetData.breed;
    const finalColor = isEditCustomColor ? editCustomColor : editPetData.color;

    if (!editPetData.name.trim()) {
      alert("Pet name is required");
      return false;
    }
    
    if (!editPetData.species) {
      alert("Species is required");
      return false;
    }
    
    if (!finalBreed.trim()) {
      alert("Breed is required");
      return false;
    }
    
    if (isEditCustomBreed && !editCustomBreed.trim()) {
      alert("Please enter a custom breed");
      return false;
    }
    
    if (!editPetData.dateOfBirth) {
      alert("Date of birth is required");
      return false;
    }
    
    if (!finalColor.trim()) {
      alert("Color is required");
      return false;
    }
    
    if (isEditCustomColor && !editCustomColor.trim()) {
      alert("Please enter a custom color");
      return false;
    }
    
    if (!editPetData.weight.trim()) {
      alert("Weight is required");
      return false;
    }

    if (!editPetData.uid.trim()) {
      alert("UID is required");
      return false;
    }
    
    const birthDate = new Date(editPetData.dateOfBirth);
    const today = new Date();
    
    if (birthDate > today) {
      alert("Date of birth cannot be in the future");
      return false;
    }
    
    return true;
  };
  
  // Save pet data
  const handleSave = async () => {
    const errors = validateFormData();
    
    if (errors.length > 0) {
      setValidationErrors(errors);
      setIsErrorModalOpen(true);
      return;
    }
    
    try {
      await savePet();
    } catch (err) {
      console.error("Error in handleSave:", err);
      setValidationErrors([`Error saving pet information: ${err.message || "Unknown error"}`]);
      setIsErrorModalOpen(true);
    }
  };

  // Close error modal
  const closeErrorModal = () => {
    setIsErrorModalOpen(false);
    setValidationErrors([]);
  };

  // Close success modal
  const closeSuccessModal = () => {
    setIsSuccessModalOpen(false);
    setSuccessMessage("");
  };

  // Close no change modal
  const closeNoChangeModal = () => {
    setIsNoChangeModalOpen(false);
  };

  // Check if edit form data has changed
  const hasEditFormDataChanged = () => {
    if (!originalEditPetData || !isEditModalOpen) return true;
    
    const finalBreed = isEditCustomBreed ? editCustomBreed : editPetData.breed;
    const finalColor = isEditCustomColor ? editCustomColor : editPetData.color;
    
    // Convert values to strings for consistent comparison
    const currentName = String(editPetData.name || "").trim();
    const originalName = String(originalEditPetData.name || "").trim();
    const currentSpecies = String(editPetData.species || "").trim();
    const originalSpecies = String(originalEditPetData.species || "").trim();
    const currentBreed = String(finalBreed || "").trim();
    const originalBreed = String(originalEditPetData.breed || "").trim();
    const currentGender = String(editPetData.gender || "").trim();
    const originalGender = String(originalEditPetData.gender || "").trim();
    const currentDateOfBirth = String(editPetData.dateOfBirth || "").trim();
    const originalDateOfBirth = String(originalEditPetData.dateOfBirth || "").trim();
    const currentColor = String(finalColor || "").trim();
    const originalColor = String(originalEditPetData.color || "").trim();
    const currentWeight = String(editPetData.weight || "").trim();
    const originalWeight = String(originalEditPetData.weight || "").trim();
    const currentUid = String(editPetData.uid || "").trim();
    const originalUid = String(originalEditPetData.uid || "").trim();
    
    // Compare image - check if selectedEditImage is different from original
    const imageChanged = selectedEditImage !== null && selectedEditImage !== undefined;
    
    return (
      currentName !== originalName ||
      currentSpecies !== originalSpecies ||
      currentBreed !== originalBreed ||
      currentGender !== originalGender ||
      currentDateOfBirth !== originalDateOfBirth ||
      currentColor !== originalColor ||
      currentWeight !== originalWeight ||
      currentUid !== originalUid ||
      imageChanged
    );
  };

  // Save edit pet data
  const handleEditSave = async () => {
    if (!validateEditFormData()) {
      return;
    }
    
    // Check if there are any changes
    if (!hasEditFormDataChanged()) {
      setIsNoChangeModalOpen(true);
      return;
    }
    
    try {
      await updatePet();
    } catch (err) {
      console.error("Error in handleEditSave:", err);
      setValidationErrors([`Error updating pet information: ${err.message || "Unknown error"}`]);
      setIsErrorModalOpen(true);
    }
  };

  // Export Modal Functions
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
      doc.text('Animalandia Pet List', 14, 22);
      doc.setFontSize(11);
      doc.text(`Generated on ${new Date().toLocaleDateString()}`, 14, 30);
      doc.text(`Total pets: ${filteredPets.length}`, 14, 37);
      
      const tableColumn = ["Pet Name", "Owner", "Species", "Breed", "Phone"];
      const tableRows = filteredPets.map(pet => [
        pet.petName || pet.name || 'N/A',
        pet.petOwnerName || `${pet.ownerFirstName || ""} ${pet.ownerLastName || ""}`.trim() || 'N/A',
        pet.species || 'N/A',
        pet.breed || 'N/A',
        pet.phoneNumber || 'N/A'
      ]);
      
      autoTable(doc, {
        head: [tableColumn],
        body: tableRows,
        startY: 45,
        styles: {
          fontSize: 9,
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
        },
        columnStyles: {
          0: { cellWidth: 30 },
          1: { cellWidth: 40 },
          2: { cellWidth: 25 },
          3: { cellWidth: 35 },
          4: { cellWidth: 35 }
        }
      });
      
      doc.save('AnimalandiaPetList.pdf');
      setIsExportModalOpen(false);
    } catch (err) {
      console.error("Error exporting to PDF:", err);
      alert("Error exporting to PDF: " + err.message);
    }
  };
  
  // Export to Excel
  const exportToExcel = () => {
    try {
      const excelData = filteredPets.map(pet => ({
        "Pet Name": pet.petName || pet.name || 'N/A',
        "Pet Owner": pet.petOwnerName || `${pet.ownerFirstName || ""} ${pet.ownerLastName || ""}`.trim() || 'N/A',
        "Phone Number": pet.phoneNumber || 'N/A',
        "Species": pet.species || 'N/A',
        "Breed": pet.breed || 'N/A',
        "Gender": pet.gender || 'N/A',
        "Color": pet.color || 'N/A',
        "Weight": pet.weight || 'N/A',
        "Date of Birth": pet.dateOfBirth || 'N/A',
        "Date Registered": pet.dateRegistered || 'N/A',
        "QR ID": pet.qrId || pet.qr_id || 'N/A'
      }));
      
      const worksheet = XLSX.utils.json_to_sheet(excelData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Pets');
      
      const colWidths = [];
      Object.keys(excelData[0] || {}).forEach(() => {
        colWidths.push({ wch: 15 });
      });
      worksheet['!cols'] = colWidths;
      
      XLSX.writeFile(workbook, 'AnimalandiaPetList.xlsx');
      setIsExportModalOpen(false);
    } catch (err) {
      console.error("Error exporting to Excel:", err);
      alert("Error exporting to Excel: " + err.message);
    }
  };
  
  // Handle export
  const handleExport = () => {
    if (filteredPets.length === 0) {
      alert("No data to export");
      return;
    }
    
    if (exportFormat === 'pdf') {
      exportToPDF();
    } else {
      exportToExcel();
    }
  };
  
  // Navigate to pet profile page
 // Navigate to pet profile page
const navigateToPetProfile = (pet) => {
  const petId = pet.pet_id || pet.petId || pet.id;
  
  if (!petId) {
    alert("Error: Pet ID not found. Please try refreshing the page.");
    return;
  }
  
  console.log("Navigating to pet profile with ID:", petId);
  
  navigate("/pet-profile", { 
    state: { 
      petId: petId,
      petData: pet,
      previousPath: "/pets",
      fromPetList: true  // Add this flag
    } 
  });
};

  // Navigate to walk-in page
  const navigateToWalkIn = (pet) => {
    const petId = pet.pet_id || pet.petId || pet.id;
    
    if (!petId) {
      alert("Error: Pet ID not found. Please try refreshing the page.");
      return;
    }
    
    navigate("/walk-in", { 
      state: { 
        petId: petId,
        petData: pet,
        previousPath: "/pets"
      } 
    });
  };
  
  // Filter pets
  const filteredPets = pets.filter(pet => {
    if (!pet) return false;
    
    const searchLower = searchQuery.toLowerCase();
    const petName = (pet.petName || pet.name || "").toLowerCase();
    const ownerName = (pet.petOwnerName || 
      `${pet.ownerFirstName || ""} ${pet.ownerLastName || ""}`.trim()).toLowerCase();
    const phoneNumber = (pet.phoneNumber || "").toLowerCase();
    const species = (pet.species || "").toLowerCase();
    
    const matchesSearch = !searchQuery || 
      petName.includes(searchLower) || 
      ownerName.includes(searchLower) ||
      phoneNumber.includes(searchLower);
      
    const matchesFilter = !filterOption || 
      species === filterOption.toLowerCase();
    
    return matchesSearch && matchesFilter;
  });

  // Get available breeds based on selected species
  const getAvailableBreeds = () => {
    if (!petData.species) return [];
    return BREED_OPTIONS[petData.species] || [];
  };

  // Get available breeds for edit form
  const getEditAvailableBreeds = () => {
    if (!editPetData.species) return [];
    return BREED_OPTIONS[editPetData.species] || [];
  };
  
  // Return JSX for rendering
  return (
    <div className="petlist-container">
{/* NFC Status Indicator */}
<div className="petlist-nfc-indicator">
        <div className={`petlist-nfc-status-dot ${nfcConnectionStatus}`}></div>
        <span className="petlist-nfc-status-text">
          NFC: {nfcConnectionStatus.toUpperCase()}
        </span>
        {lastScannedUID && (
          <span className="petlist-nfc-last-uid">
            Last: {lastScannedUID}
          </span>
        )}
      </div>
      <div className="petlist-header">
        <h2 className="petlist-title">PET LIST</h2>
        <div className="controls">
          <input 
            type="text" 
            placeholder="Search pets, owners, or phone..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          
          <div className="custom-select">
            <select 
              value={filterOption}
              onChange={(e) => setFilterOption(e.target.value)}
            >
              <option value="">All Species</option>
              <option value="dog">Dog</option>
              <option value="cat">Cat</option>
            </select>
            <FiChevronDown className="dropdown-icon" />
          </div>

          <button 
            className="export-btn" 
            onClick={openExportModal}
            disabled={filteredPets.length === 0}
          >
            <FiDownload className="btn-icon" />
            Export {filteredPets.length > 0 && `(${filteredPets.length})`}
          </button>
          <button className="add-pet" onClick={openModal}>
            <FiPlus className="btn-add-icon" /> PET
          </button>
        </div>
      </div>

      <div className="petlist-table-container">
        {loading ? (
          <div style={{ textAlign: 'center', padding: '2rem' }}>
            <p>Loading pets...</p>
          </div>
        ) : error ? (
          <div style={{ textAlign: 'center', padding: '2rem', color: '#e74c3c' }}>
            <p>Error: {error}</p>
            <button 
              onClick={loadPets} 
              style={{ 
                marginTop: '1rem', 
                padding: '0.5rem 1rem', 
                backgroundColor: '#3498db', 
                color: 'white', 
                border: 'none', 
                borderRadius: '4px',
                cursor: 'pointer'
              }}
            >
              Retry
            </button>
          </div>
        ) : (
          <table className="pet-table">
            <thead>
              <tr>
                <th>Profile</th>
                <th>Pet Name</th>
                <th>Species</th>
                <th>Pet Owner Name</th>
                <th>Phone Number</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredPets.length > 0 ? (
                filteredPets.map((pet) => (
                  <tr key={pet.id || pet.petId || Math.random()}>
                    <td>
                      <PetImage 
                        src={pet.profileImage} 
                        className="pet-img" 
                        alt={pet.petName || pet.name || "Pet"}
                        style={{ 
                          width: '40px', 
                          height: '40px', 
                          borderRadius: '50%', 
                          objectFit: 'cover' 
                        }}
                      />
                    </td>
                    <td>{pet.petName || pet.name || 'N/A'}</td>
                    <td>{pet.species || 'N/A'}</td>
                    <td>
                      {pet.petOwnerName || 
                       `${pet.ownerFirstName || ""} ${pet.ownerLastName || ""}`.trim() || 
                       'N/A'}
                    </td>
                    <td>{pet.phoneNumber || 'N/A'}</td>
                    <td>
                      <div className="action-button-pl">
                        <button 
                          className="see-details-btn-pla" 
                          onClick={() => navigateToPetProfile(pet)}
                        >
                          <FiEye className="btn-icon" />
                          Details
                        </button>
                        <button 
                          className="walk-in-btn-pla" 
                          onClick={() => navigateToWalkIn(pet)}
                        >
                          <FiUserPlus className="btn-icon" />
                          Walk-in
                        </button>
                        <button 
                          className="edit-btn-pla" 
                          onClick={() => openEditModal(pet)}
                        >
                          <FiEdit className="btn-icon" />
                          Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '2rem' }}>
                    {searchQuery || filterOption ? 
                      "No pets found matching your search criteria." : 
                      "No pets found. Please add a pet to get started."
                    }
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Add Pet Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content new-modal-style">
            <div className="modal-header-pl">
              <h2>Pet Information & User Account</h2>
              <button className="close-btn" onClick={closeModal}>
                <MdClose />
              </button>
            </div>
            
            <div className="modal-body">
              <div className="modal-top-section">
                <div className="profile-section">
                  <div className="form-group-p">
                    <label>Profile</label>
                    <div className="upload-placeholder" onClick={handleImageClick}>
                      {selectedImage ? (
                        <img 
                          src={selectedImage} 
                          alt="Profile Preview" 
                          className="profile-preview" 
                        />
                      ) : (
                        <div style={{ textAlign: 'center' }}>
                          <FiUpload size={24} color="#999" />
                          <p style={{ margin: '8px 0 0 0', fontSize: '12px', color: '#999' }}>
                            Click to upload
                          </p>
                        </div>
                      )}
                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleImageChange}
                        accept="image/*"
                        style={{ display: 'none' }}
                      />
                    </div>
                  </div>
                </div>
                
                <div className="pet-info-section">
                  <div className="form-row">
                    <div className="form-group">
                      <label>Pet Name *</label>
                      <input
                        type="text"
                        name="name"
                        placeholder="Enter Pet Name"
                        value={petData.name}
                        onChange={handleInputChange}
                        required
                      />
                    </div>
                    
                    <div className="form-group">
                      <label>Species *</label>
                      <div className="select-wrapper">
                        <select
                          name="species"
                          value={petData.species}
                          onChange={handleInputChange}
                          required
                        >
                          <option value="">Select Species</option>
                          <option value="Dog">Dog</option>
                          <option value="Cat">Cat</option>
                        </select>
                        <FiChevronDown className="select-icon" />
                      </div>
                    </div>
                    
                    <div className="form-group">
                      <label>Gender</label>
                      <div className="select-wrapper">
                        <select 
                          name="gender"
                          value={petData.gender}
                          onChange={handleInputChange}
                        >
                          <option value="Female">Female</option>
                          <option value="Male">Male</option>
                        </select>
                        <FiChevronDown className="select-icon" />
                      </div>
                    </div>
                  </div>
                  
                  <div className="form-row">
                    <div className="form-group">
                      <label>Weight (kg) *</label>
                      <div className="weight-input-wrapper">
                        <input
                          type="text"
                          name="weight"
                          placeholder="Enter Weight"
                          value={petData.weight}
                          onChange={handleInputChange}
                          required
                          className="weight-input-with-unit"
                        />
                        <span className="weight-unit">kg</span>
                      </div>
                    </div>
                    
                    <div className="form-group">
                      <label>Breed *</label>
                      {isCustomBreed ? (
                        <input
                          type="text"
                          placeholder="Enter custom breed"
                          value={customBreed}
                          onChange={(e) => setCustomBreed(e.target.value)}
                          required
                        />
                      ) : (
                        <div className="select-wrapper">
                          <select
                            value={petData.breed}
                            onChange={handleBreedChange}
                            required
                          >
                            <option value="">Select Breed</option>
                            {getAvailableBreeds().map(breed => (
                              <option key={breed} value={breed}>
                                {breed}
                              </option>
                            ))}
                          </select>
                          <FiChevronDown className="select-icon" />
                        </div>
                      )}
                    </div>
                    
                    <div className="form-group">
                      <label>Color *</label>
                      {isCustomColor ? (
                        <input
                          type="text"
                          placeholder="Enter custom color"
                          value={customColor}
                          onChange={(e) => setCustomColor(e.target.value)}
                          required
                        />
                      ) : (
                        <div className="select-wrapper">
                          <select
                            value={petData.color}
                            onChange={handleColorChange}
                            required
                          >
                            <option value="">Select Color</option>
                            {COLOR_OPTIONS.map(color => (
                              <option key={color} value={color}>
                                {color}
                              </option>
                            ))}
                          </select>
                          <FiChevronDown className="select-icon" />
                        </div>
                      )}
                    </div>
                  </div>
                  
                  <div className="form-row">
                    <div className="form-group">
                      <label>Date of Birth *</label>
                      <div className="date-input-wrapper">
                        <input
                          type="date"
                          name="dateOfBirth"
                          value={petData.dateOfBirth}
                          onChange={handleInputChange}
                          max={new Date().toISOString().split('T')[0]}
                          required
                          className="date-input-with-icon"
                        />
                        <FiCalendar className="date-calendar-icon" />
                      </div>
                    </div>
                    <div className="form-group">
                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        UID * 
                        {nfcConnectionStatus === 'connected' && (
                          <span style={{ 
                            fontSize: '11px', 
                            color: '#2563EB',
                            backgroundColor: '#f0f1fdff',
                            padding: '2px 8px',
                            borderRadius: '4px',
                            fontWeight: '500'
                          }}>
                            Tap NFC card
                          </span>
                        )}
                      </label>
                      <input
                        type="text"
                        name="uid"
                        placeholder="Tap NFC card or enter manually"
                        value={petData.uid}
                        onChange={handleInputChange}
                        required
                        style={{
                          backgroundColor: petData.uid && petData.uid === lastScannedUID ? '#f0f1fdff' : '#fff'
                        }}
                      />
                    </div>
                    
                    <div className="form-group">
                      <label>Date of Registered *</label>
                      <div className="date-input-wrapper">
                        <input
                          type="date"
                          name="dateRegistered"
                          value={petData.dateRegistered}
                          onChange={handleInputChange}
                          max={new Date().toISOString().split('T')[0]}
                          required
                          readOnly
                          className="date-input-with-icon"
                          style={{ backgroundColor: '#f5f5f5', cursor: 'not-allowed' }}
                        />
                        <FiCalendar className="date-calendar-icon" style={{ color: '#9ca3af' }} />
                      </div>
                      {!showDeviceSection && petData.species === "Dog" && (
                        <button 
                          type="button" 
                          className="add-device-btn"
                          onClick={handleAddDevice}
                          style={{ marginTop: '8px', width: '100%' }}
                        >
                          Generate QR Code
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {showDeviceSection && (
                  <div className="qr-section">
                    <div className="form-group qr-container">
                      <div className="qr-header">
                        <div className="generate-qr-btn">
                          Generate QR Code
                        </div>
                      </div>
                      <div className="qr-display">
                        <QRCodeSVG value={qrValue || "Animalandia Pet Registry"} size={120} />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Owner section */}
              <div className="owner-section">
                <h3>Pet Owner Details</h3>
                {checkingOwner && (
                  <p style={{ color: '#007bff', fontSize: '14px' }}>Checking owner...</p>
                )}
                {ownerExists && (
                  <p style={{ color: '#28a745', fontSize: '14px' }}>✓ Existing owner found - pet will be added to existing account</p>
                )}
                <div className="owner-grid">
                  <div className="form-row">
                    <div className="form-group">
                      <label>First Name *</label>
                      <input
                        type="text"
                        name="ownerFirstName"
                        placeholder="Enter First Name"
                        value={petData.ownerFirstName}
                        onChange={handleInputChange}
                        required
                      />
                    </div>
                    
                    <div className="form-group">
                      <label>Middle Name</label>
                      <input
                        type="text"
                        name="ownerMiddleName"
                        placeholder="Enter Middle Name"
                        value={petData.ownerMiddleName}
                        onChange={handleInputChange}
                      />
                    </div>
                    
                    <div className="form-group">
                      <label>Last Name *</label>
                      <input
                        type="text"
                        name="ownerLastName"
                        placeholder="Enter Last Name"
                        value={petData.ownerLastName}
                        onChange={handleInputChange}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label>Phone Number *</label>
                      <input
                        type="tel"
                        name="phoneNumber"
                        placeholder="09XXXXXXXXX (11 digits)"
                        value={petData.phoneNumber}
                        onChange={handleInputChange}
                        maxLength={11}
                        pattern="09[0-9]{9}"
                        required
                        style={{
                          borderColor: petData.phoneNumber && 
                            (petData.phoneNumber.length > 0 && petData.phoneNumber.length < 11) || 
                            (petData.phoneNumber && !petData.phoneNumber.startsWith('09'))
                            ? '#ef4444' : undefined
                        }}
                      />
                      {petData.phoneNumber && (
                        <small style={{
                          display: 'block',
                          marginTop: '4px',
                          fontSize: '12px',
                          color: 
                            petData.phoneNumber.startsWith('09') && petData.phoneNumber.length === 11
                              ? '#22c55e'
                              : petData.phoneNumber.length > 0
                              ? '#ef4444'
                              : '#666'
                        }}>
                          {petData.phoneNumber.startsWith('09') && petData.phoneNumber.length === 11
                            ? '✓ Valid format'
                            : petData.phoneNumber.length > 0
                            ? `Must start with '09' and be 11 digits (${petData.phoneNumber.length}/11)`
                            : 'Format: 09XXXXXXXXX (11 digits)'}
                        </small>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {!ownerExists && (
                <div className="user-account-section">
                  <h3>Create User Account</h3>
                  <p style={{ color: '#666', fontSize: '14px', marginBottom: '1rem' }}>
                    New owner detected - user account creation required
                  </p>
                  <div className="user-grid">
                    <div className="form-row">
                      <div className="form-group">
                        <label>Username *</label>
                        <input
                          type="text"
                          name="username"
                          placeholder="Enter Username"
                          value={petData.username}
                          onChange={handleInputChange}
                          required={!ownerExists}
                          minLength={3}
                        />
                      </div>
                      
                      <div className="form-group">
                        <label>Password *</label>
                        <div style={{ position: 'relative' }}>
                          <input
                            type={showPassword ? "text" : "password"}
                            name="password"
                            placeholder="Enter Password"
                            value={petData.password}
                            onChange={handleInputChange}
                            required={!ownerExists}
                            minLength={6}
                            style={{ paddingRight: '40px' }}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            style={{
                              position: 'absolute',
                              right: '10px',
                              top: '50%',
                              transform: 'translateY(-50%)',
                              background: 'none',
                              border: 'none',
                              cursor: 'pointer',
                              padding: '4px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: '#666',
                              transition: 'color 0.2s'
                            }}
                            onMouseEnter={(e) => e.target.style.color = '#333'}
                            onMouseLeave={(e) => e.target.style.color = '#666'}
                          >
                            {showPassword ? <FiEyeOff size={18} /> : <FiEye size={18} />}
                          </button>
                        </div>
                      </div>
                      
                      <div className="form-group">
                        <label>Confirm Password *</label>
                        <div style={{ position: 'relative' }}>
                          <input
                            type={showConfirmPassword ? "text" : "password"}
                            name="confirmPassword"
                            placeholder="Confirm Password"
                            value={petData.confirmPassword}
                            onChange={handleInputChange}
                            required={!ownerExists}
                            minLength={6}
                            style={{ paddingRight: '40px' }}
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            style={{
                              position: 'absolute',
                              right: '10px',
                              top: '50%',
                              transform: 'translateY(-50%)',
                              background: 'none',
                              border: 'none',
                              cursor: 'pointer',
                              padding: '4px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: '#666',
                              transition: 'color 0.2s'
                            }}
                            onMouseEnter={(e) => e.target.style.color = '#333'}
                            onMouseLeave={(e) => e.target.style.color = '#666'}
                          >
                            {showConfirmPassword ? <FiEyeOff size={18} /> : <FiEye size={18} />}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {showDeviceSection && (
                <div className="device-section">
                  <h3>Device Information</h3>
                  <div className="form-row">
                    <div className="form-group">
                      <label>QR ID</label>
                      <input
                        type="text"
                        name="qrId"
                        placeholder="Auto-generated"
                        value={petData.qrId}
                        readOnly
                        style={{ backgroundColor: '#f5f5f5' }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
            
            <div className="modal-footer-pl">
              <button 
                className="save-btn-pl" 
                onClick={handleSave}
                disabled={isSaving}
                style={{ opacity: isSaving ? 0.7 : 1 }}
              >
                {isSaving ? 'SAVING...' : ownerExists ? 'SAVE PET' : 'SAVE & CREATE ACCOUNT'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Pet Modal */}
      {isEditModalOpen && (
        <div className="modal-overlay" style={{ zIndex: 9999 }}>
          <div className="modal-content new-modal-style">
            <div className="modal-header-pl">
              <h2>Edit Pet Information</h2>
              <button className="close-btn" onClick={closeEditModal}>
                <MdClose />
              </button>
            </div>
            
            <div className="modal-body">
              <div className="modal-top-section">
                <div className="profile-section">
                  <div className="form-group">
                    <label>Profile</label>
                    <div className="upload-placeholder" onClick={handleEditImageClick}>
                      {selectedEditImage ? (
                        <img 
                          src={selectedEditImage} 
                          alt="Profile Preview" 
                          className="profile-preview" 
                        />
                      ) : currentEditPet?.profileImage ? (
                        <img 
                          src={currentEditPet.profileImage} 
                          alt="Current Profile" 
                          className="profile-preview" 
                        />
                      ) : (
                        <div style={{ textAlign: 'center' }}>
                          <FiUpload size={24} color="#999" />
                          <p style={{ margin: '8px 0 0 0', fontSize: '12px', color: '#999' }}>
                            Click to upload new image
                          </p>
                        </div>
                      )}
                      <input
                        type="file"
                        ref={editFileInputRef}
                        onChange={handleEditImageChange}
                        accept="image/*"
                        style={{ display: 'none' }}
                      />
                    </div>
                  </div>
                </div>
                
                <div className="pet-info-section">
                  <div className="form-row">
                    <div className="form-group">
                      <label>Pet Name *</label>
                      <input
                        type="text"
                        name="name"
                        placeholder="Enter Pet Name"
                        value={editPetData.name}
                        onChange={handleEditInputChange}
                        required
                      />
                    </div>
                    
                    <div className="form-group">
                      <label>Species *</label>
                      <div className="select-wrapper">
                        <select
                          name="species"
                          value={editPetData.species}
                          onChange={handleEditInputChange}
                          required
                        >
                          <option value="">Select Species</option>
                          <option value="Dog">Dog</option>
                          <option value="Cat">Cat</option>
                        </select>
                        <FiChevronDown className="select-icon" />
                      </div>
                    </div>
                    
                    <div className="form-group">
                      <label>Gender</label>
                      <div className="select-wrapper">
                        <select 
                          name="gender"
                          value={editPetData.gender}
                          onChange={handleEditInputChange}
                        >
                          <option value="Female">Female</option>
                          <option value="Male">Male</option>
                        </select>
                        <FiChevronDown className="select-icon" />
                      </div>
                    </div>
                  </div>
                  
                  <div className="form-row">
                    <div className="form-group">
                      <label>Weight (kg) *</label>
                      <div className="weight-input-wrapper">
                        <input
                          type="text"
                          name="weight"
                          placeholder="Enter Weight"
                          value={editPetData.weight}
                          onChange={handleEditInputChange}
                          required
                          className="weight-input-with-unit"
                        />
                        <span className="weight-unit">kg</span>
                      </div>
                    </div>
                    
                    <div className="form-group">
                      <label>Breed *</label>
                      {isEditCustomBreed ? (
                        <input
                          type="text"
                          placeholder="Enter custom breed"
                          value={editCustomBreed}
                          onChange={(e) => setEditCustomBreed(e.target.value)}
                          required
                        />
                      ) : (
                        <div className="select-wrapper">
                          <select
                            value={editPetData.breed}
                            onChange={handleEditBreedChange}
                            required
                          >
                            <option value="">Select Breed</option>
                            {getEditAvailableBreeds().map(breed => (
                              <option key={breed} value={breed}>
                                {breed}
                              </option>
                            ))}
                          </select>
                          <FiChevronDown className="select-icon" />
                        </div>
                      )}
                    </div>
                    
                    <div className="form-group">
                      <label>Color *</label>
                      {isEditCustomColor ? (
                        <input
                          type="text"
                          placeholder="Enter custom color"
                          value={editCustomColor}
                          onChange={(e) => setEditCustomColor(e.target.value)}
                          required
                        />
                      ) : (
                        <div className="select-wrapper">
                          <select
                            value={editPetData.color}
                            onChange={handleEditColorChange}
                            required
                          >
                            <option value="">Select Color</option>
                            {COLOR_OPTIONS.map(color => (
                              <option key={color} value={color}>
                                {color}
                              </option>
                            ))}
                          </select>
                          <FiChevronDown className="select-icon" />
                        </div>
                      )}
                    </div>
                  </div>
                  
                  <div className="form-row">
                    <div className="form-group">
                      <label>Date of Birth *</label>
                      <div className="date-input-wrapper">
                        <input
                          type="date"
                          name="dateOfBirth"
                          value={editPetData.dateOfBirth}
                          onChange={handleEditInputChange}
                          max={new Date().toISOString().split('T')[0]}
                          required
                          className="date-input-with-icon"
                        />
                        <FiCalendar className="date-calendar-icon" />
                      </div>
                    </div>

                    <div className="form-group">
                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        UID *
                        {nfcConnectionStatus === 'connected' && (
                          <span style={{ 
                            fontSize: '11px', 
                            color: '#22c55e',
                            backgroundColor: '#f0fdf4',
                            padding: '2px 8px',
                            borderRadius: '4px',
                            fontWeight: '500'
                          }}>
                            📡 Tap NFC card
                          </span>
                        )}
                      </label>
                      <input
                        type="text"
                        name="uid"
                        placeholder="Tap NFC card or enter manually"
                        value={editPetData.uid}
                        onChange={handleEditInputChange}
                        required
                        style={{
                          backgroundColor: editPetData.uid && editPetData.uid === lastScannedUID ? '#f0fdf4' : '#fff'
                        }}
                      />
                    </div>
                  </div>
                  
                  <div className="form-row">
                    <div className="form-group">
                      <label>Date of Registered</label>
                      <div className="date-input-wrapper">
                        <input
                          type="date"
                          value={editPetData.dateRegistered || ''}
                          readOnly
                          className="date-input-with-icon"
                          style={{ backgroundColor: '#f5f5f5', cursor: 'not-allowed' }}
                        />
                        <FiCalendar className="date-calendar-icon" style={{ color: '#9ca3af' }} />
                      </div>
                    </div>
                    
                    <div className="form-group">
                      <label>Device Management</label>
                      <div style={{ marginBottom: '8px' }}>
                        <span style={{ padding: '8px', color: '#666', fontSize: '14px', display: 'block' }}>
                          {editPetData.qrId && editPetData.qrId !== "Not assigned" ? 
                            'Device Assigned' : 'No Device'}
                        </span>
                      </div>
                      {(!editPetData.qrId || 
                        editPetData.qrId === "Not assigned" ||
                        editPetData.qrId === "null") && 
                        editPetData.species === "Dog" && (
                        <button 
                          type="button" 
                          className="add-device-btn"
                          onClick={handleEditAddDevice}
                          style={{ width: '100%' }}
                        >
                          Generate QR Code
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* QR Section - Show when device section is visible */}
                {showEditDeviceSection && (
                  <div className="qr-section">
                    <div className="form-group qr-container">
                      <div className="qr-header">
                        <div className="generate-qr-btn">
                          Generate QR Code
                        </div>
                      </div>
                      <div className="qr-display">
                        <QRCodeSVG value={editQrValue || "Animalandia Pet Registry"} size={120} />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Owner section - Read only in edit mode */}
              <div className="owner-section">
                <h3>Pet Owner Details (Read Only)</h3>
                <div className="owner-grid">
                  <div className="form-row">
                    <div className="form-group">
                      <label>First Name</label>
                      <input
                        type="text"
                        value={editPetData.ownerFirstName}
                        readOnly
                        style={{ backgroundColor: '#f5f5f5' }}
                      />
                    </div>
                    
                    <div className="form-group">
                      <label>Middle Name</label>
                      <input
                        type="text"
                        value={editPetData.ownerMiddleName || ''}
                        readOnly
                        style={{ backgroundColor: '#f5f5f5' }}
                      />
                    </div>
                    
                    <div className="form-group">
                      <label>Last Name</label>
                      <input
                        type="text"
                        value={editPetData.ownerLastName}
                        readOnly
                        style={{ backgroundColor: '#f5f5f5' }}
                      />
                    </div>
                    
                    <div className="form-group">
                      <label>Phone Number</label>
                      <input
                        type="tel"
                        value={editPetData.phoneNumber}
                        readOnly
                        style={{ backgroundColor: '#f5f5f5' }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Device section - Show device info when available */}
              {showEditDeviceSection && (
                <div className="device-section">
                  <h3>Device Information</h3>
                  <div className="form-row">
                    <div className="form-group">
                      <label>QR ID</label>
                      <input
                        type="text"
                        value={editPetData.qrId || ''}
                        readOnly
                        style={{ backgroundColor: '#f5f5f5' }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
            
            <div className="modal-footer-pl">
              <button 
                className="save-btn-pl" 
                onClick={handleEditSave}
                disabled={isUpdating}
                style={{ opacity: isUpdating ? 0.7 : 1 }}
              >
                {isUpdating ? 'UPDATING...' : 'UPDATE PET'}
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Error Modal */}
      {isErrorModalOpen && (
        <div className="petlist-modal-overlay">
          <div className="petlist-export-modal petlist-error-modal">
            <div className="petlist-error-modal-header">
              <h2>
                <FiAlertCircle /> Required Fields
              </h2>
              <button className="petlist-modal-close" onClick={closeErrorModal}>
                <FiX />
              </button>
            </div>
            
            <div className="petlist-error-modal-body">
              <p>Please fill in the following required fields:</p>
              
              <ul className="error-modal-list">
                {validationErrors.map((error, index) => (
                  <li key={index}>
                    <FiAlertCircle />
                    <span>{error}</span>
                  </li>
                ))}
              </ul>
            </div>
            
            <div className="petlist-error-modal-footer">
              <button 
                className="petlist-error-close-btn" 
                onClick={closeErrorModal}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success Modal */}
      {isSuccessModalOpen && (
        <div className="petlist-modal-overlay">
          <div className="petlist-export-modal petlist-success-modal">
            <div className="petlist-success-modal-header">
              <h2>Success</h2>
            </div>
            
            <div className="petlist-success-modal-body">
              <div className="petlist-success-modal-content">
                <FiCheckCircle />
                <p>{successMessage}</p>
              </div>
            </div>
            
            <div className="petlist-success-modal-footer">
              <button 
                className="petlist-success-ok-btn" 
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
        <div className="petlist-modal-overlay pet-no-change-overlay">
          <div className="petlist-export-modal pet-no-change-modal">
            <div className="petlist-export-modal-header">
              <h2 className="pet-no-change-modal-title">
                No Changes Detected
              </h2>
              <button className="petlist-modal-close" onClick={closeNoChangeModal}>
                <FiX />
              </button>
            </div>
            
            <div className="petlist-export-modal-body pet-no-change-modal-body">
              <div className="pet-no-change-modal-content">
                <FiInfo className="pet-no-change-icon" />
                <p className="pet-no-change-message">
                  No changes were made to the pet information. Please modify at least one field before updating.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Export Modal */}
      {isExportModalOpen && (
        <div className="petlist-modal-overlay">
          <div className="petlist-export-modal">
            <div className="petlist-export-modal-header">
              <h2>Export Pet List</h2>
              <button className="petlist-modal-close" onClick={closeExportModal}>
                <FiX />
              </button>
            </div>
            
            <div className="petlist-export-modal-body">
              <p>Select the format to export the pet list:</p>
              
              <div className="petlist-export-options">
                <div 
                  className={`petlist-export-option ${exportFormat === 'pdf' ? 'petlist-export-option-active' : ''}`}
                  onClick={() => setExportFormat('pdf')}
                >
                  <FiFile className="petlist-export-icon" />
                  <span>PDF</span>
                  <p className="petlist-export-label">Portable Document Format</p>
                </div>
                
                <div 
                  className={`petlist-export-option ${exportFormat === 'excel' ? 'petlist-export-option-active' : ''}`}
                  onClick={() => setExportFormat('excel')}
                >
                  <FiFileText className="petlist-export-icon" />
                  <span>Excel</span>
                  <p className="petlist-export-label">Microsoft Excel Spreadsheet</p>
                </div>
              </div>
            </div>
            
            <div className="petlist-export-modal-footer">
              <button 
                className="petlist-export-confirm-btn" 
                onClick={handleExport}
                disabled={filteredPets.length === 0}
              >
                Export
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default PetList;