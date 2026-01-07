import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { FiX, FiUser, FiCalendar, FiActivity } from "react-icons/fi";
import "./GlobalRFIDDetector.css";

// API Configuration - UPDATED TO USE HOSTED API
const API_BASE_URL = "http://animalandiasmartcare.com/backend";

function GlobalRFIDDetector() {
  const navigate = useNavigate();

  const [rfidPetData, setRfidPetData] = useState(null);
  const [isRfidModalOpen, setIsRfidModalOpen] = useState(false);
  const [rfidConnectionStatus, setRfidConnectionStatus] = useState("disconnected");
  const [recentMedicalHistory, setRecentMedicalHistory] = useState([]);
  const [loading, setLoading] = useState(false);

  // Listen for RFID events via SSE
  useEffect(() => {
    console.log("🔍 Setting up global RFID detection...");
    const eventSource = new EventSource("http://localhost:5000/events");

    eventSource.onopen = () => {
      console.log("✅ Global RFID EventSource connection opened");
      setRfidConnectionStatus("connected");
    };

    eventSource.onmessage = async (event) => {
      console.log("📡 RFID Event received:", event.data);
      try {
        const { uid } = JSON.parse(event.data);
        console.log("🔍 UID detected:", uid);
        await fetchPetData(uid);
      } catch (parseErr) {
        console.error("❌ Error parsing RFID event data:", parseErr);
      }
    };

    eventSource.onerror = (err) => {
      console.error("❌ SSE error:", err);
      setRfidConnectionStatus("error");
    };

    return () => {
      console.log("🔌 Closing RFID EventSource connection");
      eventSource.close();
    };
  }, []);

  // Fetch pet data by UID
  const fetchPetData = async (uid) => {
    try {
      setLoading(true);
      console.log("🌐 Fetching pet data for UID:", uid);

      const res = await fetch(
        `${API_BASE_URL}/getPetByUid.php?uid=${encodeURIComponent(uid)}`
      );
      const text = await res.text();

      if (!text) {
        throw new Error("Empty response from server");
      }

      let data;
      try {
        data = JSON.parse(text);
      } catch (parseErr) {
        console.error("❌ Non-JSON response:", text);
        throw new Error(
          "Invalid JSON from server: " +
            (text.length > 200 ? text.slice(0, 200) + "..." : text)
        );
      }

      if (data.success && data.pet) {
        console.log("✅ Pet found:", data.pet);
        setRfidPetData(data.pet);
        setRecentMedicalHistory(data.pet.medical_history || []);
        setIsRfidModalOpen(true);
      } else {
        console.warn("⚠️ No pet found:", data.message);
        alert(data.message || `No pet found for UID: ${uid}`);
      }
    } catch (err) {
      console.error("❌ Error fetching pet data:", err);
      alert(`Error fetching pet data: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "";
    try {
      const date = new Date(dateString);
      return `${(date.getMonth() + 1)
        .toString()
        .padStart(2, "0")}-${date
        .getDate()
        .toString()
        .padStart(2, "0")}-${date.getFullYear()}`;
    } catch {
      return dateString;
    }
  };

  const closeModal = () => {
    setIsRfidModalOpen(false);
    setRfidPetData(null);
    setRecentMedicalHistory([]);
  };

  const goToPetProfile = () => {
    if (!rfidPetData) return;
    closeModal();
    navigate(`/pet-profile?id=${rfidPetData.id}`, {
      state: { petId: rfidPetData.id, previousPath: window.location.pathname },
    });
  };

  return (
    <>
      {/* RFID Status Indicator */}
      <div className="rfid-status-indicator">
        <div className={`rfid-status-dot ${rfidConnectionStatus}`}></div>
        <span className="rfid-status-text">
          RFID: {rfidConnectionStatus.toUpperCase()}
        </span>
      </div>

      {/* RFID Modal */}
      {isRfidModalOpen && rfidPetData && (
        <div className="rfid-modal-overlay">
          <div className="rfid-modal">
            <div className="rfid-modal-header">
              <h2>🔍 RFID Card Detected</h2>
              <button onClick={closeModal} className="rfid-modal-close">
                <FiX />
              </button>
            </div>

            <div className="rfid-modal-body">
              <div className="rfid-pet-info">
                <div className="pet-avatar">
                  {rfidPetData.profileImage && rfidPetData.profileImage !== '/pet.png' ? (
                    <img src={rfidPetData.profileImage} alt="Pet" style={{ width: '80px', height: '80px', borderRadius: '50%', objectFit: 'cover' }} />
                  ) : (
                    <FiUser size={40} />
                  )}
                </div>
                <h3>{rfidPetData.petName}</h3>

                <div className="pet-details">
                  <p>
                    <strong>Owner:</strong> {rfidPetData.ownerName}
                  </p>
                  <p>
                    <strong>Contact:</strong> {rfidPetData.contact}
                  </p>
                  <p>
                    <strong>Email:</strong> {rfidPetData.email || 'N/A'}
                  </p>
                  <p>
                    <strong>Species:</strong> {rfidPetData.species} • {" "}
                    <strong>Breed:</strong> {rfidPetData.breed}
                  </p>
                  <p>
                    <strong>Gender:</strong> {rfidPetData.gender}
                  </p>
                  <p>
                    <strong>UID:</strong> {rfidPetData.uid}
                  </p>
                  {rfidPetData.qrId && rfidPetData.qrId !== 'Not assigned' && (
                    <p>
                      <strong>QR ID:</strong> {rfidPetData.qrId}
                    </p>
                  )}
                </div>
              </div>

              <div className="rfid-medical-history">
                <h4>
                  <FiActivity className="icon" />Medical History
                </h4>
                {loading ? (
                  <div className="loading">Loading medical history...</div>
                ) : recentMedicalHistory && recentMedicalHistory.length > 0 ? (
                  <div className="medical-history-list">
                    {recentMedicalHistory.slice(0, 5).map((rec, idx) => (
                      <div
                        key={rec.treatment_id || idx}
                        className="medical-record"
                      >
                        <div className="record-header">
                          <span className="record-date">
                            <FiCalendar className="icon" />{" "}
                            {formatDate(rec.date_of_visit)}
                          </span>
                          <span className="record-id">
                            #{rec.treatment_id}
                          </span>
                        </div>
                        <div className="record-details">
                          {rec.diagnosis && (
                            <p>
                              <strong>Diagnosis:</strong> {rec.diagnosis}
                            </p>
                          )}
                          {rec.clinical_finding && (
                            <p>
                              <strong>Clinical Finding:</strong> {rec.clinical_finding}
                            </p>
                          )}
                          {rec.treatment && (
                            <p>
                              <strong>Treatment:</strong> {rec.treatment}
                            </p>
                          )}
                          {rec.weight &&(
                            <p>
                              <strong>Weight:</strong> {rec.weight} lbs •
                            </p>
                          )}
                          {rec.temperature && (
                            <p>
                              <strong>Temp:</strong> {rec.temperature}°F
                            </p>
                          )}
                          {rec.follow_up_date && (
                            <p>
                              <strong>Follow-up:</strong> {formatDate(rec.follow_up_date)}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                    {recentMedicalHistory.length > 5 && (
                      <div className="more-records">
                        <p>+ {recentMedicalHistory.length - 5} more record(s)</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="no-history">
                    <p>No medical history available.</p>
                  </div>
                )}
              </div>
            </div>

            <div className="rfid-modal-footer">
              <button className="rfid-continue-btn" onClick={goToPetProfile}>
                View Full Pet Profile
              </button>
              <button className="rfid-cancel-btn" onClick={closeModal}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default GlobalRFIDDetector;