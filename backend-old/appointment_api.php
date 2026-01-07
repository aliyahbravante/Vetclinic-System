<?php
// appointment_api.php

// Enable error reporting
error_reporting(E_ALL);
ini_set('display_errors', 1);

// CORS headers
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: POST, GET, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");

// Handle preflight requests
if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Database connection setup
$servername = "localhost";
$username = "root";
$password = "";
$dbname = "animalandia";

$conn = new mysqli($servername, $username, $password, $dbname);

// Check the database connection
if ($conn->connect_error) {
    echo json_encode(["success" => false, "message" => "Database connection failed: " . $conn->connect_error]);
    exit();
}

// Get the request method
$method = $_SERVER['REQUEST_METHOD'];

// Get request parameters
$requestUri = $_SERVER['REQUEST_URI'];
$uriParts = explode('/', $requestUri);
$appointmentId = null;

// Extract appointment ID if present in URL
foreach ($uriParts as $part) {
    if (is_numeric($part)) {
        $appointmentId = $part;
        break;
    }
}

// Handle different request methods
switch ($method) {
    case 'GET':
        if ($appointmentId) {
            // Get specific appointment
            getAppointmentById($conn, $appointmentId);
        } else {
            // Get all appointments or filter by search/status
            $search = isset($_GET['search']) ? $_GET['search'] : '';
            $status = isset($_GET['status']) ? $_GET['status'] : '';
            getAllAppointments($conn, $search, $status);
        }
        break;
        
    case 'POST':
        // Add new appointment
        addAppointment($conn);
        break;
        
    case 'PUT':
        // Update appointment
        if ($appointmentId) {
            updateAppointment($conn, $appointmentId);
        } else {
            echo json_encode(["success" => false, "message" => "Appointment ID is required for updates"]);
        }
        break;
        
    case 'DELETE':
        // Delete appointment
        if ($appointmentId) {
            deleteAppointment($conn, $appointmentId);
        } else {
            echo json_encode(["success" => false, "message" => "Appointment ID is required for deletion"]);
        }
        break;
        
    default:
        echo json_encode(["success" => false, "message" => "Invalid request method"]);
        break;
}

// Close the connection
$conn->close();

/**
 * Get all appointments with optional filtering
 */
function getAllAppointments($conn, $search = '', $status = '') {
    // Prepare base query
    $sql = "SELECT * FROM appointments WHERE 1=1";
    $params = [];
    $types = "";
    
    // Add search condition if provided
    if (!empty($search)) {
        $sql .= " AND (pet_name LIKE ? OR pet_owner_name LIKE ? OR vet_assigned LIKE ? OR service LIKE ?)";
        $searchParam = "%$search%";
        $params[] = $searchParam;
        $params[] = $searchParam;
        $params[] = $searchParam;
        $params[] = $searchParam;
        $types .= "ssss";
    }
    
    // Add status filter if provided
    if (!empty($status)) {
        $sql .= " AND status = ?";
        $params[] = $status;
        $types .= "s";
    }
    
    // Add order by
    $sql .= " ORDER BY appointment_date DESC, appointment_time ASC";
    
    // Prepare and execute query
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    
    // Bind parameters if any
    if (!empty($params)) {
        $stmt->bind_param($types, ...$params);
    }
    
    $stmt->execute();
    $result = $stmt->get_result();
    
    // Fetch all appointments
    $appointments = [];
    while ($row = $result->fetch_assoc()) {
        $appointments[] = $row;
    }
    
    echo json_encode(["success" => true, "appointments" => $appointments]);
    
    $stmt->close();
}

/**
 * Get a specific appointment by ID
 */
function getAppointmentById($conn, $appointmentId) {
    // Prepare query
    $sql = "SELECT * FROM appointments WHERE appointment_id = ?";
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    
    // Bind parameter and execute
    $stmt->bind_param("i", $appointmentId);
    $stmt->execute();
    $result = $stmt->get_result();
    
    if ($result->num_rows > 0) {
        $appointment = $result->fetch_assoc();
        echo json_encode(["success" => true, "appointment" => $appointment]);
    } else {
        echo json_encode(["success" => false, "message" => "Appointment not found"]);
    }
    
    $stmt->close();
}

/**
 * Add a new appointment
 */
function addAppointment($conn) {
    // Get JSON data from the request
    $jsonData = file_get_contents('php://input');
    $appointmentData = json_decode($jsonData, true);
    
    if (!$appointmentData) {
        echo json_encode(["success" => false, "message" => "Invalid JSON data"]);
        exit();
    }
    
    // Prepare SQL statement for appointments
    $sql = "INSERT INTO appointments (
                pet_id, 
                pet_name, 
                pet_owner_name, 
                vet_assigned, 
                service, 
                appointment_date, 
                appointment_time, 
                reason_for_visit, 
                status, 
                notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
    
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    
    // Set default status if not provided
    $status = !empty($appointmentData['status']) ? $appointmentData['status'] : 'Pending';
    
    // Bind parameters
    $stmt->bind_param(
        "isssssssss",
        $appointmentData['petId'],
        $appointmentData['petName'],
        $appointmentData['petOwnerName'],
        $appointmentData['vetAssigned'],
        $appointmentData['service'],
        $appointmentData['appointmentDate'],
        $appointmentData['appointmentTime'],
        $appointmentData['reasonForVisit'],
        $status,
        $appointmentData['notes']
    );
    
    // Execute the query
    if ($stmt->execute()) {
        $appointmentId = $conn->insert_id;

        // --- Save to schedule table ---
        $schedule_date = $appointmentData['appointmentDate'];
        $schedule_time = $appointmentData['appointmentTime'];
        $scheduleStmt = $conn->prepare("INSERT INTO schedule (schedule_date, schedule_time) VALUES (?, ?)");
        $scheduleStmt->bind_param("ss", $schedule_date, $schedule_time);
        $scheduleSuccess = $scheduleStmt->execute();
        $scheduleStmt->close();

        if ($scheduleSuccess) {
            echo json_encode([
                "success" => true, 
                "message" => "Appointment and schedule added successfully",
                "appointmentId" => $appointmentId
            ]);
        } else {
            echo json_encode([
                "success" => false, 
                "message" => "Appointment added, but failed to save schedule"
            ]);
        }
        // --- END ---

    } else {
        echo json_encode([
            "success" => false, 
            "message" => "Failed to add appointment: " . $stmt->error
        ]);
    }
    
    $stmt->close();
}

/**
 * Update an existing appointment
 */
function updateAppointment($conn, $appointmentId) {
    // Get JSON data from the request
    $jsonData = file_get_contents('php://input');
    $appointmentData = json_decode($jsonData, true);
    
    if (!$appointmentData) {
        echo json_encode(["success" => false, "message" => "Invalid JSON data"]);
        exit();
    }
    
    // Prepare SQL statement
    $sql = "UPDATE appointments SET
                pet_id = ?, 
                pet_name = ?, 
                pet_owner_name = ?, 
                vet_assigned = ?, 
                service = ?, 
                appointment_date = ?, 
                appointment_time = ?, 
                reason_for_visit = ?, 
                status = ?, 
                notes = ?
            WHERE appointment_id = ?";
    
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    
    // Bind parameters
    $stmt->bind_param(
        "isssssssssi",
        $appointmentData['petId'],
        $appointmentData['petName'],
        $appointmentData['petOwnerName'],
        $appointmentData['vetAssigned'],
        $appointmentData['service'],
        $appointmentData['appointmentDate'],
        $appointmentData['appointmentTime'],
        $appointmentData['reasonForVisit'],
        $appointmentData['status'],
        $appointmentData['notes'],
        $appointmentId
    );
    
    // Execute the query
    if ($stmt->execute()) {
        echo json_encode([
            "success" => true, 
            "message" => "Appointment updated successfully"
        ]);
    } else {
        echo json_encode([
            "success" => false, 
            "message" => "Failed to update appointment: " . $stmt->error
        ]);
    }
    
    $stmt->close();
}

/**
 * Delete an appointment
 */
function deleteAppointment($conn, $appointmentId) {
    // Prepare SQL statement
    $sql = "DELETE FROM appointments WHERE appointment_id = ?";
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    
    // Bind parameter
    $stmt->bind_param("i", $appointmentId);
    
    // Execute the query
    if ($stmt->execute()) {
        echo json_encode([
            "success" => true, 
            "message" => "Appointment deleted successfully"
        ]);
    } else {
        echo json_encode([
            "success" => false, 
            "message" => "Failed to delete appointment: " . $stmt->error
        ]);
    }
    
    $stmt->close();
}
?>