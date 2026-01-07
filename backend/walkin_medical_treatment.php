<?php
// appointment_api.php - Appointments and Services Management API
error_reporting(E_ALL);
ini_set('display_errors', 1);
ini_set('log_errors', 1);
ini_set('memory_limit', '256M');
ini_set('max_execution_time', 300);

// Start output buffering
ob_start();

// Set headers
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Database configuration
$host = "localhost";
$username = "root";
$password = "";
$database = "capstone_animalandia";

// Response function
function sendResponse($success, $message, $data = null) {
    if (ob_get_level()) {
        ob_clean();
    }
    
    $response = [
        "success" => $success,
        "message" => $message,
        "timestamp" => date('Y-m-d H:i:s')
    ];
    
    if ($data !== null) {
        $response = array_merge($response, $data);
    }
    
    http_response_code($success ? 200 : 400);
    echo json_encode($response, JSON_UNESCAPED_UNICODE);
    exit();
}

// Error logging function
function logError($message, $context = null) {
    $logMessage = date('[Y-m-d H:i:s] APPOINTMENT_API: ') . $message;
    if ($context) {
        $logMessage .= ' - Context: ' . json_encode($context);
    }
    error_log($logMessage);
}

// Database connection function
function createConnection() {
    global $host, $username, $password, $database;
    
    try {
        $conn = new mysqli($host, $username, $password);
        
        if ($conn->connect_error) {
            throw new Exception("Connection failed: " . $conn->connect_error);
        }
        
        if (!$conn->set_charset("utf8mb4")) {
            throw new Exception("Error setting charset: " . $conn->error);
        }
        
        $sql = "CREATE DATABASE IF NOT EXISTS `$database` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci";
        if (!$conn->query($sql)) {
            throw new Exception("Error creating database: " . $conn->error);
        }
        
        if (!$conn->select_db($database)) {
            throw new Exception("Error selecting database: " . $conn->error);
        }
        
        ensureTablesExist($conn);
        
        return $conn;
        
    } catch (Exception $e) {
        logError("Connection failed", ["error" => $e->getMessage()]);
        throw new Exception("Database connection failed: " . $e->getMessage());
    }
}

// Ensure all required tables exist
function ensureTablesExist($conn) {
    try {
        // Check and create services table
        $result = $conn->query("SHOW TABLES LIKE 'services'");
        if ($result && $result->num_rows == 0) {
            createServicesTable($conn);
        }
        
        // Check and create appointments table
        $result = $conn->query("SHOW TABLES LIKE 'appointments'");
        if ($result && $result->num_rows == 0) {
            createAppointmentsTable($conn);
        }
    } catch (Exception $e) {
        logError("Error checking tables", $e->getMessage());
        createServicesTable($conn);
        createAppointmentsTable($conn);
    }
}

// Create services table with sample data
function createServicesTable($conn) {
    $servicesSql = "CREATE TABLE IF NOT EXISTS `services` (
        `service_id` int(11) NOT NULL AUTO_INCREMENT,
        `name` varchar(200) NOT NULL,
        `description` text DEFAULT NULL,
        `price` decimal(10,2) NOT NULL DEFAULT 0.00,
        `duration` varchar(50) DEFAULT '30 minutes',
        `is_active` tinyint(1) NOT NULL DEFAULT 1,
        `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
        `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (`service_id`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
    
    if (!$conn->query($servicesSql)) {
        throw new Exception("Failed to create services table: " . $conn->error);
    }
    
    // Insert sample services
    $sampleServices = [
        ['General Consultation', 'Basic health checkup and consultation', 500.00, '30 minutes'],
        ['Vaccination', 'Pet vaccination service', 800.00, '20 minutes'],
        ['Grooming - Basic', 'Basic grooming service including bath and nail trim', 1200.00, '60 minutes'],
        ['Grooming - Full', 'Complete grooming service with styling', 2000.00, '90 minutes'],
        ['Dental Cleaning', 'Professional dental cleaning', 1500.00, '45 minutes'],
        ['Microchip Implantation', 'Microchip insertion for pet identification', 1000.00, '15 minutes'],
        ['Deworming', 'Internal parasite treatment', 300.00, '15 minutes'],
        ['Flea and Tick Treatment', 'External parasite treatment', 400.00, '20 minutes'],
        ['X-Ray', 'Diagnostic X-ray imaging', 2500.00, '30 minutes'],
        ['Blood Test', 'Comprehensive blood work analysis', 1800.00, '20 minutes'],
        ['Emergency Care', 'Emergency medical treatment', 3000.00, '60 minutes'],
        ['Surgery Consultation', 'Pre-surgery consultation and assessment', 1000.00, '45 minutes']
    ];
    
    $insertStmt = $conn->prepare("INSERT INTO services (name, description, price, duration) VALUES (?, ?, ?, ?)");
    
    foreach ($sampleServices as $service) {
        $insertStmt->bind_param("ssds", $service[0], $service[1], $service[2], $service[3]);
        $insertStmt->execute();
    }
    
    $insertStmt->close();
    logError("Services table created with sample data");
}

// Create appointments table with sample data
function createAppointmentsTable($conn) {
    $appointmentsSql = "CREATE TABLE IF NOT EXISTS `appointments` (
        `appointment_id` int(11) NOT NULL AUTO_INCREMENT,
        `pet_owner_name` varchar(200) NOT NULL,
        `pet_name` varchar(200) NOT NULL,
        `service` varchar(200) NOT NULL,
        `appointment_date` date NOT NULL,
        `appointment_time` time NOT NULL,
        `notes` text DEFAULT NULL,
        `status` enum('Pending','Approved','Cancelled','Completed') NOT NULL DEFAULT 'Pending',
        `total_price` decimal(10,2) NOT NULL DEFAULT 0.00,
        `total_duration` int(11) NOT NULL DEFAULT 30,
        `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
        `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (`appointment_id`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
    
    if (!$conn->query($appointmentsSql)) {
        throw new Exception("Failed to create appointments table: " . $conn->error);
    }
    
    // Insert sample appointments
    $sampleAppointments = [
        ['John Doe', 'Buddy', 'General Consultation', '2025-09-25', '09:00:00', 'Regular checkup', 'Pending', 500.00, 30],
        ['Jane Smith', 'Whiskers', 'Vaccination', '2025-09-24', '10:30:00', 'Annual vaccination', 'Approved', 800.00, 20],
        ['Mike Johnson', 'Rex', 'Grooming - Full', '2025-09-23', '14:00:00', 'Full grooming service', 'Completed', 2000.00, 90],
        ['Sarah Wilson', 'Luna', 'Dental Cleaning', '2025-09-26', '11:00:00', 'Dental health maintenance', 'Pending', 1500.00, 45],
        ['David Brown', 'Max', 'Blood Test', '2025-09-24', '15:30:00', 'Health screening', 'Approved', 1800.00, 20]
    ];
    
    $insertStmt = $conn->prepare("INSERT INTO appointments (pet_owner_name, pet_name, service, appointment_date, appointment_time, notes, status, total_price, total_duration) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
    
    foreach ($sampleAppointments as $appointment) {
        $insertStmt->bind_param("sssssssdi", 
            $appointment[0], $appointment[1], $appointment[2], $appointment[3], 
            $appointment[4], $appointment[5], $appointment[6], $appointment[7], $appointment[8]);
        $insertStmt->execute();
    }
    
    $insertStmt->close();
    logError("Appointments table created with sample data");
}

// Test connection endpoint
if (isset($_GET['test'])) {
    try {
        $conn = createConnection();
        
        $result = $conn->query("SELECT DATABASE() as db_name");
        if (!$result) {
            throw new Exception("Test query failed: " . $conn->error);
        }
        $dbInfo = $result->fetch_assoc();
        
        $serviceCount = $conn->query("SELECT COUNT(*) as count FROM services");
        $serviceCountData = $serviceCount ? $serviceCount->fetch_assoc() : ['count' => 0];
        
        $appointmentCount = $conn->query("SELECT COUNT(*) as count FROM appointments");
        $appointmentCountData = $appointmentCount ? $appointmentCount->fetch_assoc() : ['count' => 0];
        
        $conn->close();
        
        sendResponse(true, "Appointment API test successful", [
            "database" => $dbInfo['db_name'],
            "service_count" => $serviceCountData['count'],
            "appointment_count" => $appointmentCountData['count'],
            "php_version" => phpversion()
        ]);
    } catch (Exception $e) {
        sendResponse(false, "Appointment API test failed: " . $e->getMessage());
    }
}

$method = $_SERVER['REQUEST_METHOD'];

// Handle GET requests
if ($method === 'GET' && !isset($_GET['test'])) {
    $conn = null;
    try {
        $conn = createConnection();
        
        // Check if requesting services specifically
        if (isset($_GET['services'])) {
            $sql = "SELECT 
                        service_id,
                        name,
                        description,
                        price,
                        duration,
                        is_active,
                        created_at
                    FROM services 
                    WHERE is_active = 1 
                    ORDER BY name ASC";
            
            $result = $conn->query($sql);
            
            if (!$result) {
                throw new Exception("Query failed: " . $conn->error);
            }
            
            $services = [];
            while ($row = $result->fetch_assoc()) {
                $services[] = [
                    'service_id' => (int)$row['service_id'],
                    'name' => $row['name'],
                    'description' => $row['description'],
                    'price' => (float)$row['price'],
                    'duration' => $row['duration'],
                    'is_active' => (bool)$row['is_active'],
                    'created_at' => $row['created_at']
                ];
            }
            
            $conn->close();
            
            sendResponse(true, "Services retrieved successfully", [
                "services" => $services,
                "count" => count($services)
            ]);
        }
        
        // Check if requesting pets (placeholder for now)
        if (isset($_GET['pets'])) {
            sendResponse(true, "Pets endpoint not implemented yet", [
                "pets" => [],
                "count" => 0
            ]);
        }
        
        // Default: return appointments
        $sql = "SELECT 
                    appointment_id,
                    pet_owner_name,
                    pet_name,
                    service,
                    appointment_date,
                    appointment_time,
                    notes,
                    status,
                    total_price,
                    total_duration,
                    created_at,
                    updated_at
                FROM appointments 
                ORDER BY appointment_date DESC, appointment_time DESC";
        
        $result = $conn->query($sql);
        
        if (!$result) {
            throw new Exception("Query failed: " . $conn->error);
        }
        
        $appointments = [];
        while ($row = $result->fetch_assoc()) {
            $appointments[] = [
                'appointment_id' => (int)$row['appointment_id'],
                'pet_owner_name' => $row['pet_owner_name'],
                'pet_name' => $row['pet_name'],
                'service' => $row['service'],
                'appointment_date' => $row['appointment_date'],
                'appointment_time' => $row['appointment_time'],
                'notes' => $row['notes'],
                'status' => $row['status'],
                'total_price' => (float)$row['total_price'],
                'total_duration' => (int)$row['total_duration'],
                'created_at' => $row['created_at'],
                'updated_at' => $row['updated_at']
            ];
        }
        
        $conn->close();
        
        sendResponse(true, "Appointments retrieved successfully", [
            "appointments" => $appointments,
            "count" => count($appointments)
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("GET request error", ["error" => $e->getMessage()]);
        sendResponse(false, "Failed to retrieve data: " . $e->getMessage());
    }
}

// Handle POST requests - Create new appointment or service
if ($method === 'POST') {
    $conn = null;
    try {
        $rawInput = file_get_contents('php://input');
        logError("Raw input received", ["length" => strlen($rawInput)]);
        
        if (empty($rawInput)) {
            sendResponse(false, "No data received in request body");
        }
        
        $data = json_decode($rawInput, true);
        if (json_last_error() !== JSON_ERROR_NONE) {
            sendResponse(false, "Invalid JSON data: " . json_last_error_msg());
        }
        
        $conn = createConnection();
        
        // Determine if creating an appointment or service based on data fields
        if (isset($data['pet_owner_name']) || isset($data['pet_name'])) {
            // Create appointment
            $required = ['pet_owner_name', 'pet_name', 'service', 'appointment_date', 'appointment_time'];
            $errors = [];
            
            foreach ($required as $field) {
                if (!isset($data[$field]) || trim($data[$field]) === '') {
                    $errors[] = ucfirst(str_replace('_', ' ', $field)) . " is required";
                }
            }
            
            if (!empty($errors)) {
                sendResponse(false, "Validation failed: " . implode(', ', $errors));
            }
            
            $petOwnerName = trim($data['pet_owner_name']);
            $petName = trim($data['pet_name']);
            $service = trim($data['service']);
            $appointmentDate = $data['appointment_date'];
            $appointmentTime = $data['appointment_time'];
            $notes = isset($data['notes']) ? trim($data['notes']) : null;
            $status = isset($data['status']) ? $data['status'] : 'Pending';
            $totalPrice = isset($data['total_price']) ? floatval($data['total_price']) : 0.00;
            $totalDuration = isset($data['total_duration']) ? intval($data['total_duration']) : 30;
            
            $stmt = $conn->prepare("INSERT INTO appointments (pet_owner_name, pet_name, service, appointment_date, appointment_time, notes, status, total_price, total_duration) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
            $stmt->bind_param("sssssssdi", $petOwnerName, $petName, $service, $appointmentDate, $appointmentTime, $notes, $status, $totalPrice, $totalDuration);
            
            if (!$stmt->execute()) {
                throw new Exception("Failed to insert appointment: " . $stmt->error);
            }
            
            $appointmentId = $conn->insert_id;
            $stmt->close();
            $conn->close();
            
            sendResponse(true, "Appointment created successfully", [
                "appointment_id" => $appointmentId
            ]);
        } else {
            // Create service
            $required = ['name', 'price'];
            $errors = [];
            
            foreach ($required as $field) {
                if (!isset($data[$field]) || trim($data[$field]) === '') {
                    $errors[] = ucfirst($field) . " is required";
                }
            }
            
            if (!empty($errors)) {
                sendResponse(false, "Validation failed: " . implode(', ', $errors));
            }
            
            $name = trim($data['name']);
            $description = isset($data['description']) ? trim($data['description']) : null;
            $price = floatval($data['price']);
            $duration = isset($data['duration']) ? trim($data['duration']) : '30 minutes';
            $isActive = isset($data['is_active']) ? (bool)$data['is_active'] : true;
            
            $stmt = $conn->prepare("INSERT INTO services (name, description, price, duration, is_active) VALUES (?, ?, ?, ?, ?)");
            $stmt->bind_param("ssdsi", $name, $description, $price, $duration, $isActive);
            
            if (!$stmt->execute()) {
                throw new Exception("Failed to insert service: " . $stmt->error);
            }
            
            $serviceId = $conn->insert_id;
            $stmt->close();
            $conn->close();
            
            sendResponse(true, "Service created successfully", [
                "service_id" => $serviceId
            ]);
        }
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("POST request error", $e->getMessage());
        sendResponse(false, "Failed to create record: " . $e->getMessage());
    }
}

// Handle PUT requests - Update appointment or service
if ($method === 'PUT') {
    $conn = null;
    try {
        if (!isset($_GET['id'])) {
            sendResponse(false, "ID is required for update");
        }
        
        $id = intval($_GET['id']);
        if ($id <= 0) {
            sendResponse(false, "Invalid ID");
        }
        
        $rawInput = file_get_contents('php://input');
        
        if (empty($rawInput)) {
            sendResponse(false, "No data received in request body");
        }
        
        $data = json_decode($rawInput, true);
        if (json_last_error() !== JSON_ERROR_NONE) {
            sendResponse(false, "Invalid JSON data: " . json_last_error_msg());
        }
        
        $conn = createConnection();
        
        // Determine if updating appointment or service based on data fields
        if (isset($data['status']) && !isset($data['name'])) {
            // Update appointment status
            $checkStmt = $conn->prepare("SELECT appointment_id FROM appointments WHERE appointment_id = ?");
            $checkStmt->bind_param("i", $id);
            $checkStmt->execute();
            $result = $checkStmt->get_result();
            
            if ($result->num_rows === 0) {
                $checkStmt->close();
                $conn->close();
                sendResponse(false, "Appointment not found");
            }
            $checkStmt->close();
            
            $status = $data['status'];
            $updateStmt = $conn->prepare("UPDATE appointments SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE appointment_id = ?");
            $updateStmt->bind_param("si", $status, $id);
            
            if (!$updateStmt->execute()) {
                throw new Exception("Failed to update appointment: " . $updateStmt->error);
            }
            
            $updateStmt->close();
            $conn->close();
            
            sendResponse(true, "Appointment updated successfully", [
                "appointment_id" => $id
            ]);
        } else {
            // Update service
            $checkStmt = $conn->prepare("SELECT service_id FROM services WHERE service_id = ?");
            $checkStmt->bind_param("i", $id);
            $checkStmt->execute();
            $result = $checkStmt->get_result();
            
            if ($result->num_rows === 0) {
                $checkStmt->close();
                $conn->close();
                sendResponse(false, "Service not found");
            }
            $checkStmt->close();
            
            // Build update query for service
            $updateFields = [];
            $values = [];
            $types = '';
            
            $allowedFields = ['name', 'description', 'price', 'duration', 'is_active'];
            
            foreach ($allowedFields as $field) {
                if (isset($data[$field])) {
                    $updateFields[] = "$field = ?";
                    $values[] = $data[$field];
                    
                    if ($field === 'price') {
                        $types .= 'd';
                    } elseif ($field === 'is_active') {
                        $types .= 'i';
                    } else {
                        $types .= 's';
                    }
                }
            }
            
            if (empty($updateFields)) {
                sendResponse(false, "No valid fields provided for update");
            }
            
            $sql = "UPDATE services SET " . implode(", ", $updateFields) . ", updated_at = CURRENT_TIMESTAMP WHERE service_id = ?";
            $values[] = $id;
            $types .= 'i';
            
            $updateStmt = $conn->prepare($sql);
            $updateStmt->bind_param($types, ...$values);
            
            if (!$updateStmt->execute()) {
                throw new Exception("Failed to update service: " . $updateStmt->error);
            }
            
            $updateStmt->close();
            $conn->close();
            
            sendResponse(true, "Service updated successfully", [
                "service_id" => $id
            ]);
        }
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("PUT request error", $e->getMessage());
        sendResponse(false, "Failed to update record: " . $e->getMessage());
    }
}

// Handle DELETE requests - Remove appointment or service
if ($method === 'DELETE') {
    $conn = null;
    try {
        if (!isset($_GET['id'])) {
            sendResponse(false, "ID is required for deletion");
        }
        
        $id = intval($_GET['id']);
        if ($id <= 0) {
            sendResponse(false, "Invalid ID");
        }
        
        $conn = createConnection();
        
        // Determine if deleting appointment or service based on type parameter
        if (isset($_GET['type']) && $_GET['type'] === 'appointment') {
            // Delete appointment (soft delete by setting status to Cancelled)
            $deleteStmt = $conn->prepare("UPDATE appointments SET status = 'Cancelled', updated_at = CURRENT_TIMESTAMP WHERE appointment_id = ?");
            $deleteStmt->bind_param("i", $id);
            
            if (!$deleteStmt->execute()) {
                throw new Exception("Failed to cancel appointment: " . $deleteStmt->error);
            }
            
            $affectedRows = $deleteStmt->affected_rows;
            $deleteStmt->close();
            $conn->close();
            
            if ($affectedRows === 0) {
                sendResponse(false, "Appointment not found");
            }
            
            sendResponse(true, "Appointment cancelled successfully");
        } else {
            // Delete service (soft delete by setting is_active to 0)
            $deleteStmt = $conn->prepare("UPDATE services SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE service_id = ?");
            $deleteStmt->bind_param("i", $id);
            
            if (!$deleteStmt->execute()) {
                throw new Exception("Failed to delete service: " . $deleteStmt->error);
            }
            
            $affectedRows = $deleteStmt->affected_rows;
            $deleteStmt->close();
            $conn->close();
            
            if ($affectedRows === 0) {
                sendResponse(false, "Service not found");
            }
            
            sendResponse(true, "Service deleted successfully");
        }
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("DELETE request error", $e->getMessage());
        sendResponse(false, "Failed to delete record: " . $e->getMessage());
    }
}

// Method not allowed
sendResponse(false, "Method not allowed: " . $method);
?>