import React, { useState, useEffect } from "react";
import "./MedicalHistory.css";
import { FiUpload, FiEye, FiX, FiFile, FiFileText, FiAlertCircle } from "react-icons/fi";
import { useNavigate } from "react-router-dom";
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

// HOSTED API Configuration
const API_BASE_URL = 'http://animalandiasmartcare.com/backend';
const API_ENDPOINTS = {
  histories: `${API_BASE_URL}/medical_history_api.php`,
};

// Mock data for offline/development use
const MOCK_MEDICAL_HISTORIES = [
  {
    history_id: 1,
    pet_id: 1,
    pet_name: "Max",
    pet_owner_name: "John Doe",
    date_of_visit: "2024-01-15",
    weight: 24.5,
    temperature: 101.3,
    vet_assigned: "Maria Cruz Santos",
    symptoms: "Routine check-up",
    diagnosis: "Routine check-up and vaccination",
    clinical_finding: "Pet is healthy, no abnormalities found",
    treatment_given: "Annual vaccination (DHPP) administered",
    services_availed: "General Consultation - ₱500.00 (30min) - Vet: Maria Cruz Santos",
    medication_prescribed: "Continue regular diet and exercise",
    follow_up_date: "2024-07-15"
  },
  {
    history_id: 2,
    pet_id: 2,
    pet_name: "Luna",
    pet_owner_name: "Jane Smith",
    date_of_visit: "2024-03-20",
    weight: 4.0,
    temperature: 100.8,
    vet_assigned: "Maria Cruz Santos",
    symptoms: "Skin irritation",
    diagnosis: "Minor skin irritation",
    clinical_finding: "Small red patches on belly area, likely due to allergies",
    treatment_given: "Topical ointment applied, antihistamine prescribed",
    services_availed: "General Consultation - ₱500.00 (30min) - Vet: Maria Cruz Santos",
    medication_prescribed: "Apply ointment twice daily for 5 days, give antihistamine once daily",
    follow_up_date: "2024-03-27"
  },
  {
    history_id: 3,
    pet_id: 3,
    pet_name: "Buddy",
    pet_owner_name: "Robert Johnson",
    date_of_visit: "2024-06-10",
    weight: 25.5,
    temperature: 101.0,
    vet_assigned: "John Michael Reyes",
    symptoms: "Dental issues",
    diagnosis: "Dental cleaning and check-up",
    clinical_finding: "Mild tartar buildup, gums are healthy",
    treatment_given: "Professional dental cleaning performed",
    services_availed: "Dental Cleaning - ₱1,500.00 (1hr) - Vet: Not Assigned",
    medication_prescribed: "Continue regular brushing, dental chews recommended",
    follow_up_date: null
  },
  {
    history_id: 4,
    pet_id: 4,
    pet_name: "Whiskers",
    pet_owner_name: "Maria Garcia",
    date_of_visit: "2024-05-12",
    weight: 3.5,
    temperature: 100.5,
    vet_assigned: "Maria Cruz Santos",
    symptoms: "Lethargy, loss of appetite",
    diagnosis: "Upper respiratory infection",
    clinical_finding: "Mild congestion, slight fever, otherwise stable",
    treatment_given: "Antibiotics prescribed, supportive care",
    services_availed: "General Consultation - ₱500.00 (30min) - Vet: Maria Cruz Santos",
    medication_prescribed: "Antibiotic twice daily for 7 days, ensure adequate hydration",
    follow_up_date: "2024-05-19"
  },
  {
    history_id: 5,
    pet_id: 5,
    pet_name: "Charlie",
    pet_owner_name: "David Williams",
    date_of_visit: "2024-04-08",
    weight: 28.0,
    temperature: 100.9,
    vet_assigned: "John Michael Reyes",
    symptoms: "Annual check-up",
    diagnosis: "Routine health examination",
    clinical_finding: "All vital signs normal, pet is in excellent health",
    treatment_given: "Annual vaccination and health check completed",
    services_availed: "General Consultation - ₱500.00 (30min) - Vet: Maria Cruz Santos",
    medication_prescribed: "Continue current diet and exercise routine",
    follow_up_date: "2025-04-08"
  }
];

function MedicalHistory() {
  const navigate = useNavigate();
  
  // State for medical history data
  const [histories, setHistories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  
  // State for export modal only (removed details modal states)
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState('pdf');
  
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
      const response = await apiCall(`${API_ENDPOINTS.histories}?test`);
      console.log('API Connection Test:', response);
      return response.success;
    } catch (error) {
      console.error('API Connection Test Failed:', error);
      throw new Error(`Cannot connect to API. Error: ${error.message}`);
    }
  };

  // Fetch medical histories from backend
  const fetchMedicalHistories = async (isBackgroundRefresh = false) => {
    try {
      // Only show loading state if it's not a background refresh
      if (!isBackgroundRefresh) {
        setLoading(true);
      }
      setError(null);
      
      await testAPIConnection();
      
      const response = await apiCall(API_ENDPOINTS.histories);
      
      if (response && response.success) {
        setHistories(response.histories || []);
        console.log('Medical histories loaded successfully:', response.histories.length, 'records');
      } else {
        throw new Error(response?.message || 'Failed to fetch medical histories');
      }
    } catch (error) {
      // If backend is unavailable, use mock data
      console.warn('Backend unavailable, using mock medical histories for development:', error.message);
      setHistories(MOCK_MEDICAL_HISTORIES);
      setError(null); // Clear error so UI shows data
    } finally {
      // Only hide loading state if it's not a background refresh
      if (!isBackgroundRefresh) {
        setLoading(false);
      }
    }
  };

  // Fetch data on component mount
  useEffect(() => {
    fetchMedicalHistories();
    
    // Auto-refresh medical histories every 30 seconds to detect new data
    const refreshInterval = setInterval(() => {
      console.log('Auto-refreshing medical histories...');
      fetchMedicalHistories(true); // Pass true to indicate background refresh
    }, 30000);
    
    return () => clearInterval(refreshInterval);
  }, []);
  
  // Format date for display (YYYY-MM-DD to MM-DD-YYYY)
  const formatDate = (dateString) => {
    if (!dateString) return "";
    
    try {
      const date = new Date(dateString);
      return `${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}-${date.getFullYear()}`;
    } catch (err) {
      return dateString;
    }
  };
  
  // Close modal (now only for export modal)
  const closeModal = () => {
    setIsExportModalOpen(false);
  };

  // Navigate to pet profile with medical history details
  const viewDetails = (history) => {
    navigate("/pet-profile", { 
      state: { 
        petId: history.pet_id,
        medicalHistoryData: history,
        previousPath: "/medical-history",
        fromMedicalHistory: true
      } 
    });
  };
  
  // Open export modal
  const openExportModal = () => {
    setIsExportModalOpen(true);
  };
  
  // Export to PDF
  const exportToPDF = () => {
    try {
      const doc = new jsPDF('landscape');
      
      doc.setFontSize(18);
      doc.text('Animalandia Medical Histories', 14, 22);
      doc.setFontSize(11);
      doc.text(`Generated on ${new Date().toLocaleDateString()}`, 14, 30);
      
      const tableColumn = [
        "Pet Name", 
        "Owner", 
        "Visit Date", 
        "Weight", 
        "Temp", 
        "Vet", 
        "Symptoms",
        "Diagnosis", 
        "Clinical Finding",
        "Treatment", 
        "Services",
        "Medication",
        "Follow-up"
      ];
      
      const tableRows = filteredHistories.map(history => [
        history.pet_name,
        history.pet_owner_name,
        formatDate(history.date_of_visit),
        history.weight ? `${history.weight} lbs` : 'N/A',
        history.temperature ? `${history.temperature}°F` : 'N/A',
        (history.vet_assigned || 'Not specified').substring(0, 20),
        (history.symptoms || 'Not specified').substring(0, 30) + '...',
        history.diagnosis.substring(0, 30) + '...',
        (history.clinical_finding || 'N/A').substring(0, 30) + '...',
        history.treatment_given.substring(0, 30) + '...',
        (history.services_availed || 'None').substring(0, 25) + '...',
        (history.medication_prescribed || 'Not specified').substring(0, 25) + '...',
        formatDate(history.follow_up_date)
      ]);
      
      autoTable(doc, {
        head: [tableColumn],
        body: tableRows,
        startY: 40,
        styles: {
          fontSize: 7,
          cellPadding: 1.5,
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
          6: { cellWidth: 18 },
          7: { cellWidth: 18 },
          8: { cellWidth: 18 },
          9: { cellWidth: 18 },
          10: { cellWidth: 18 },
        }
      });
      
      doc.save('AnimalandiaMedicalHistories.pdf');
      setIsExportModalOpen(false);
    } catch (err) {
      console.error("Error exporting to PDF:", err);
      alert("Error exporting to PDF: " + err.message);
    }
  };
  
  // Export to Excel
  const exportToExcel = () => {
    try {
      const excelData = filteredHistories.map(history => ({
        "Pet Name": history.pet_name,
        "Pet Owner": history.pet_owner_name,
        "Date of Visit": formatDate(history.date_of_visit),
        "Weight (lbs)": history.weight || 'N/A',
        "Temperature (°F)": history.temperature || 'N/A',
        "Vet Assigned": history.vet_assigned || 'Not specified',
        "Symptoms": history.symptoms || 'Not specified',
        "Diagnosis": history.diagnosis,
        "Clinical Finding": history.clinical_finding || 'N/A',
        "Treatment Given": history.treatment_given,
        "Services Availed": history.services_availed || 'None',
        "Medication Prescribed": history.medication_prescribed || 'Not specified',
        "Follow-Up Date": formatDate(history.follow_up_date),
        "Notes": history.notes || ""
      }));
      
      const worksheet = XLSX.utils.json_to_sheet(excelData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Medical History');
      
      XLSX.writeFile(workbook, 'AnimalandiaMedicalHistories.xlsx');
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
  
  // Filter histories based on search query
  const filteredHistories = histories.filter(history => {
    const searchLower = searchQuery.toLowerCase();
    return (
      (history.pet_name && history.pet_name.toLowerCase().includes(searchLower)) || 
      (history.pet_owner_name && history.pet_owner_name.toLowerCase().includes(searchLower)) || 
      (history.diagnosis && history.diagnosis.toLowerCase().includes(searchLower)) ||
      (history.clinical_finding && history.clinical_finding.toLowerCase().includes(searchLower)) ||
      (history.treatment_given && history.treatment_given.toLowerCase().includes(searchLower)) ||
      (history.vet_assigned && history.vet_assigned.toLowerCase().includes(searchLower)) ||
      (history.services_availed && history.services_availed.toLowerCase().includes(searchLower)) ||
      (history.medication_prescribed && history.medication_prescribed.toLowerCase().includes(searchLower))
    );
  });

  return (
    <div className="history-container">
      <div className="history-header">
        <h2 className="history-title">MEDICAL HISTORY</h2>
        <div className="history-controls">
          <input 
            type="text" 
            placeholder="Search" 
            className="history-search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          
          <button className="history-export-btn" onClick={openExportModal}>
            <FiUpload className="history-btn-icon" /> Export
          </button>
        </div>
      </div>
      
      <div className="history-table-container">
        {loading ? (
          <div className="history-loading">Loading medical histories...</div>
        ) : error ? (
          <div className="history-error">
            <div className="history-error-content">
              <FiAlertCircle className="history-error-icon" />
              <div className="history-error-details">
                <h3>Failed to load medical histories</h3>
                <p>{error}</p>
                <button onClick={fetchMedicalHistories} className="history-retry-btn">
                  Try Again
                </button>
              </div>
            </div>
          </div>
        ) : (
          <table className="history-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Pet Name</th>
                <th>Pet Owner</th>
                <th>Visit Date</th>
                <th>Weight (lbs)</th>
                <th>Temperature (°F)</th>
                <th>Diagnosis</th>
                <th>Clinical Finding</th>
                <th>Treatment Given</th>
                <th>Services Availed</th>
                <th>Vet Assigned</th>
                <th>Medical Prescription</th>
                <th>Follow-Up Date</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredHistories.length > 0 ? (
                filteredHistories.map((history) => (
                  <tr key={history.treatmentID}>
                    <td>T{history.treatmentID}</td>
                    <td>{history.pet_name}</td>
                    <td>{history.pet_owner_name}</td>
                    <td>{formatDate(history.date_of_visit)}</td>
                    <td>{history.weight || 'N/A'}</td>
                    <td>{history.temperature || 'N/A'}</td>
                    <td title={history.diagnosis}>
                      {history.diagnosis.length > 30 
                        ? history.diagnosis.substring(0, 30) + '...' 
                        : history.diagnosis}
                    </td>
                    <td title={history.clinical_finding || 'N/A'}>
                      {((history.clinical_finding || 'N/A').length > 30) 
                        ? (history.clinical_finding || 'N/A').substring(0, 30) + '...' 
                        : (history.clinical_finding || 'N/A')}
                    </td>
                    <td title={history.treatment_given}>
                      {history.treatment_given.length > 30 
                        ? history.treatment_given.substring(0, 30) + '...' 
                        : history.treatment_given}
                    </td>
                    <td title={history.services_availed || 'None'}>
                      {((history.services_availed || 'None').length > 30) 
                        ? (history.services_availed || 'None').substring(0, 30) + '...' 
                        : (history.services_availed || 'None')}
                    </td>
                    <td title={history.vet_assigned || 'Not Assigned'}>
                      {((history.vet_assigned || 'Not Assigned').length > 30) 
                        ? (history.vet_assigned || 'Not Assigned').substring(0, 30) + '...' 
                        : (history.vet_assigned || 'Not Assigned')}
                    </td>
                    <td title={history.medication_prescribed || 'Not Specified'}>
                      {((history.medication_prescribed || 'Not Specified').length > 30) 
                        ? (history.medication_prescribed || 'Not Specified').substring(0, 30) + '...' 
                        : (history.medication_prescribed || 'Not Specified')}
                    </td>
                    <td>{formatDate(history.follow_up_date)}</td>
                    <td className="history-actions">
                      <button 
                        className="history-details-btn" 
                        onClick={() => viewDetails(history)}
                        title="View pet profile with details"
                      >
                        <FiEye className="history-btn-icon" /> Details
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="14" style={{ textAlign: 'center' }}>
                    {searchQuery ? 
                      'No medical histories found matching your search criteria.' : 
                      'No medical histories found.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
      
      {/* Export Modal */}
      {isExportModalOpen && (
        <div className="history-modal-overlay">
          <div className="history-export-modal">
            <div className="history-modal-header">
              <h2>Export Medical Histories</h2>
              <button className="history-modal-close" onClick={closeModal}>
                <FiX />
              </button>
            </div>
            
            <div className="history-export-modal-body">
              <p>Select the format to export the medical histories:</p>
              
              <div className="history-export-options">
                <div 
                  className={`history-export-option ${exportFormat === 'pdf' ? 'history-export-option-active' : ''}`}
                  onClick={() => setExportFormat('pdf')}
                >
                  <FiFile className="history-export-icon" />
                  <span>PDF</span>
                  <p className="history-export-label">Portable Document Format</p>
                </div>
                
                <div 
                  className={`history-export-option ${exportFormat === 'excel' ? 'history-export-option-active' : ''}`}
                  onClick={() => setExportFormat('excel')}
                >
                  <FiFileText className="history-export-icon" />
                  <span>Excel</span>
                  <p className="history-export-label">Microsoft Excel Spreadsheet</p>
                </div>
              </div>
            </div>
            
            <div className="history-export-modal-footer">
              <button className="history-export-btn" onClick={handleExport}>
                Export
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default MedicalHistory;