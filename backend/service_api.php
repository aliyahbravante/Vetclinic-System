<?php
// service_api.php - UPDATED FOR HOSTED ENVIRONMENT WITH VET ASSIGNMENT
error_reporting(E_ALL);
ini_set('display_errors', 0);
ini_set('log_errors', 1);
ini_set('memory_limit', '256M');
ini_set('max_execution_time', 300);

while (ob_get_level()) {
    ob_end_clean();
}
ob_start();

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// HOSTED DATABASE CREDENTIALS
$host = "localhost";
$username = "u572625467_Animalandia_2";
$password = "AnimalandiaCapstone2";
$database = "u572625467_animalandia";

function sendResponse($success, $message, $data = null) {
    while (ob_get_level()) {
        ob_end_clean();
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

function logError($message, $context = null) {
    $logMessage = date('[Y-m-d H:i:s] SERVICE_API: ') . $message;
    if ($context) {
        $logMessage .= ' - Context: ' . json_encode($context);
    }
    error_log($logMessage);
}

function createConnection() {
    global $host, $username, $password, $database;
    
    try {
        $conn = new mysqli($host, $username, $password, $database);
        
        if ($conn->connect_error) {
            throw new Exception("Connection failed: " . $conn->connect_error);
        }
        
        if (!$conn->set_charset("utf8mb4")) {
            throw new Exception("Error setting charset: " . $conn->error);
        }
        
        ensureTablesExist($conn);
        
        return $conn;
        
    } catch (Exception $e) {
        logError("Connection failed", ["error" => $e->getMessage()]);
        throw new Exception("Database connection failed: " . $e->getMessage());
    }
}

function ensureTablesExist($conn) {
    try {
        $result = $conn->query("SHOW TABLES LIKE 'services'");
        if ($result && $result->num_rows == 0) {
            createServicesTable($conn);
        } else {
            // Check if vet_assigned_id column exists, add if not
            $checkColumn = $conn->query("SHOW COLUMNS FROM services LIKE 'vet_assigned_id'");
            if ($checkColumn && $checkColumn->num_rows == 0) {
                $conn->query("ALTER TABLE services ADD COLUMN vet_assigned_id INT(11) DEFAULT NULL AFTER status");
                $conn->query("ALTER TABLE services ADD FOREIGN KEY (vet_assigned_id) REFERENCES clinic_staff_info(staff_id) ON DELETE SET NULL");
                logError("Added vet_assigned_id column to services table");
            }
        }
    } catch (Exception $e) {
        logError("Error checking tables", $e->getMessage());
    }
}

function createServicesTable($conn) {
    $sql = "CREATE TABLE IF NOT EXISTS `services` (
        `service_id` int(11) NOT NULL AUTO_INCREMENT,
        `name` varchar(200) NOT NULL,
        `description` text NOT NULL,
        `price` varchar(50) NOT NULL,
        `duration` varchar(50) NOT NULL,
        `type` enum('Services Offered','Laboratory Services') NOT NULL DEFAULT 'Services Offered',
        `status` enum('Available','Unavailable') NOT NULL DEFAULT 'Available',
        `vet_assigned_id` int(11) DEFAULT NULL,
        `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
        `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (`service_id`),
        UNIQUE KEY `service_name` (`name`),
        FOREIGN KEY (`vet_assigned_id`) REFERENCES `clinic_staff_info`(`staff_id`) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
    
    if (!$conn->query($sql)) {
        logError("Error creating services table", $conn->error);
        throw new Exception("Failed to create services table: " . $conn->error);
    }
    
    logError("Services table created successfully");
}

// Function to check vet status and update service availability
function updateServiceAvailability($conn, $serviceId) {
    try {
        // Get service with vet info
        $stmt = $conn->prepare("
            SELECT s.service_id, s.status, s.vet_assigned_id, c.employment_status
            FROM services s
            LEFT JOIN clinic_staff_info c ON s.vet_assigned_id = c.staff_id
            WHERE s.service_id = ?
        ");
        $stmt->bind_param("i", $serviceId);
        $stmt->execute();
        $result = $stmt->get_result();
        
        if ($result->num_rows > 0) {
            $service = $result->fetch_assoc();
            
            // If vet is assigned and is on leave, make service unavailable
            if ($service['vet_assigned_id'] && $service['employment_status'] === 'On Leave') {
                $updateStmt = $conn->prepare("UPDATE services SET status = 'Unavailable' WHERE service_id = ?");
                $updateStmt->bind_param("i", $serviceId);
                $updateStmt->execute();
                $updateStmt->close();
                
                logError("Service automatically set to unavailable due to vet on leave", ["serviceId" => $serviceId]);
            }
        }
        
        $stmt->close();
    } catch (Exception $e) {
        logError("Error updating service availability", $e->getMessage());
    }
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
        
        $conn->close();
        
        sendResponse(true, "Database test successful", [
            "database" => $dbInfo['db_name'],
            "service_count" => $serviceCountData['count'],
            "php_version" => phpversion()
        ]);
    } catch (Exception $e) {
        sendResponse(false, "Database test failed: " . $e->getMessage());
    }
}

$method = $_SERVER['REQUEST_METHOD'];

// GET - Retrieve services with vet information
if ($method === 'GET') {
    $conn = null;
    try {
        $conn = createConnection();
        
        if (isset($_GET['id'])) {
            $serviceId = intval($_GET['id']);
            $stmt = $conn->prepare("
                SELECT s.*, 
                       CONCAT(c.first_name, ' ', c.last_name) as vet_name,
                       c.employment_status as vet_status
                FROM services s
                LEFT JOIN clinic_staff_info c ON s.vet_assigned_id = c.staff_id
                WHERE s.service_id = ?
            ");
            $stmt->bind_param("i", $serviceId);
            $stmt->execute();
            $result = $stmt->get_result();
            
            if ($result->num_rows === 0) {
                sendResponse(false, "Service not found");
            }
            
            $service = $result->fetch_assoc();
            $stmt->close();
            $conn->close();
            
            sendResponse(true, "Service retrieved successfully", [
                "service" => $service
            ]);
        }
        
        // Get all services with vet information
        $sql = "SELECT s.*, 
                       CONCAT(c.first_name, ' ', c.last_name) as vet_name,
                       c.employment_status as vet_status
                FROM services s
                LEFT JOIN clinic_staff_info c ON s.vet_assigned_id = c.staff_id
                ORDER BY s.created_at DESC";
        
        $result = $conn->query($sql);
        
        if (!$result) {
            throw new Exception("Query failed: " . $conn->error);
        }
        
        $services = [];
        while ($row = $result->fetch_assoc()) {
            // Automatically set unavailable if vet is on leave
            $actualStatus = $row['status'];
            if ($row['vet_assigned_id'] && $row['vet_status'] === 'On Leave') {
                $actualStatus = 'Unavailable';
                
                // Update in database if needed
                if ($row['status'] !== 'Unavailable') {
                    $updateStmt = $conn->prepare("UPDATE services SET status = 'Unavailable' WHERE service_id = ?");
                    $updateStmt->bind_param("i", $row['service_id']);
                    $updateStmt->execute();
                    $updateStmt->close();
                }
            }
            
            $services[] = [
                'serviceID' => (int)$row['service_id'],
                'name' => $row['name'],
                'description' => $row['description'],
                'price' => $row['price'],
                'duration' => $row['duration'],
                'type' => $row['type'],
                'status' => $actualStatus,
                'vetAssignedId' => $row['vet_assigned_id'] ? (int)$row['vet_assigned_id'] : null,
                'vetName' => $row['vet_name'],
                'vetStatus' => $row['vet_status'],
                'created_at' => $row['created_at'],
                'updated_at' => $row['updated_at']
            ];
        }
        
        $conn->close();
        
        sendResponse(true, "Services retrieved successfully", [
            "services" => $services,
            "count" => count($services)
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("GET request error", $e->getMessage());
        sendResponse(false, "Failed to retrieve services: " . $e->getMessage());
    }
}

// POST - Create new service
if ($method === 'POST') {
    $conn = null;
    try {
        $rawInput = file_get_contents('php://input');
        
        if (empty($rawInput)) {
            sendResponse(false, "No data received in request body");
        }
        
        $data = json_decode($rawInput, true);
        if (json_last_error() !== JSON_ERROR_NONE) {
            sendResponse(false, "Invalid JSON data: " . json_last_error_msg());
        }
        
        // Validate required fields
        $required = [
            'name' => 'Service name',
            'description' => 'Description',
            'price' => 'Price',
            'duration' => 'Duration',
            'type' => 'Service type',
            'status' => 'Status'
        ];
        
        $errors = [];
        foreach ($required as $field => $label) {
            if (!isset($data[$field]) || trim($data[$field]) === '') {
                $errors[] = "$label is required";
            }
        }
        
        if (!empty($errors)) {
            sendResponse(false, "Validation failed: " . implode(', ', $errors));
        }
        
        $conn = createConnection();
        
        // Check for duplicate service name
        $checkNameStmt = $conn->prepare("SELECT service_id FROM services WHERE name = ?");
        $checkNameStmt->bind_param("s", trim($data['name']));
        $checkNameStmt->execute();
        $nameResult = $checkNameStmt->get_result();
        
        if ($nameResult->num_rows > 0) {
            $checkNameStmt->close();
            $conn->close();
            sendResponse(false, "A service with this name already exists in the system");
        }
        $checkNameStmt->close();
        
        // Handle vet assignment
        $vetAssignedId = null;
        if (isset($data['vetAssignedId']) && !empty($data['vetAssignedId'])) {
            $vetAssignedId = intval($data['vetAssignedId']);
            
            // Check if vet exists and get their status
            $checkVetStmt = $conn->prepare("SELECT staff_id, employment_status FROM clinic_staff_info WHERE staff_id = ?");
            $checkVetStmt->bind_param("i", $vetAssignedId);
            $checkVetStmt->execute();
            $vetResult = $checkVetStmt->get_result();
            
            if ($vetResult->num_rows === 0) {
                $checkVetStmt->close();
                $conn->close();
                sendResponse(false, "Selected vet not found");
            }
            
            $vet = $vetResult->fetch_assoc();
            $checkVetStmt->close();
            
            // If vet is on leave, force service to be unavailable
            if ($vet['employment_status'] === 'On Leave') {
                $data['status'] = 'Unavailable';
                logError("Service set to unavailable because assigned vet is on leave", ["vetId" => $vetAssignedId]);
            }
        }
        
        // Insert new service
        $insertStmt = $conn->prepare("
            INSERT INTO services (name, description, price, duration, type, status, vet_assigned_id) 
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ");
        
        if (!$insertStmt) {
            throw new Exception("Failed to prepare insert statement: " . $conn->error);
        }
        
        $insertStmt->bind_param("ssssssi",
            trim($data['name']),
            trim($data['description']),
            trim($data['price']),
            trim($data['duration']),
            $data['type'],
            $data['status'],
            $vetAssignedId
        );
        
        if (!$insertStmt->execute()) {
            throw new Exception("Failed to insert service: " . $insertStmt->error);
        }
        
        $serviceId = $conn->insert_id;
        $insertStmt->close();
        $conn->close();
        
        logError("Service created successfully", ["serviceId" => $serviceId]);
        
        sendResponse(true, "Service created successfully", [
            "serviceId" => $serviceId
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("POST request error", $e->getMessage());
        sendResponse(false, "Failed to create service: " . $e->getMessage());
    }
}

// PUT - Update service
if ($method === 'PUT') {
    $conn = null;
    try {
        if (!isset($_GET['id'])) {
            sendResponse(false, "Service ID is required for update");
        }
        
        $serviceId = intval($_GET['id']);
        if ($serviceId <= 0) {
            sendResponse(false, "Invalid service ID");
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
        
        // Check if service exists
        $checkStmt = $conn->prepare("SELECT service_id FROM services WHERE service_id = ?");
        $checkStmt->bind_param("i", $serviceId);
        $checkStmt->execute();
        $result = $checkStmt->get_result();
        
        if ($result->num_rows === 0) {
            $checkStmt->close();
            $conn->close();
            sendResponse(false, "Service not found");
        }
        $checkStmt->close();
        
        // Validate required fields
        $required = [
            'name' => 'Service name',
            'description' => 'Description',
            'price' => 'Price',
            'duration' => 'Duration',
            'type' => 'Service type',
            'status' => 'Status'
        ];
        
        $errors = [];
        foreach ($required as $field => $label) {
            if (!isset($data[$field]) || trim($data[$field]) === '') {
                $errors[] = "$label is required";
            }
        }
        
        if (!empty($errors)) {
            sendResponse(false, "Validation failed: " . implode(', ', $errors));
        }
        
        // Check for duplicate name (excluding current service)
        $checkNameStmt = $conn->prepare("SELECT service_id FROM services WHERE name = ? AND service_id != ?");
        $checkNameStmt->bind_param("si", trim($data['name']), $serviceId);
        $checkNameStmt->execute();
        $nameResult = $checkNameStmt->get_result();
        
        if ($nameResult->num_rows > 0) {
            $checkNameStmt->close();
            $conn->close();
            sendResponse(false, "A service with this name already exists in the system");
        }
        $checkNameStmt->close();
        
        // Handle vet assignment
        $vetAssignedId = null;
        if (isset($data['vetAssignedId']) && !empty($data['vetAssignedId'])) {
            $vetAssignedId = intval($data['vetAssignedId']);
            
            // Check if vet exists and get their status
            $checkVetStmt = $conn->prepare("SELECT staff_id, employment_status FROM clinic_staff_info WHERE staff_id = ?");
            $checkVetStmt->bind_param("i", $vetAssignedId);
            $checkVetStmt->execute();
            $vetResult = $checkVetStmt->get_result();
            
            if ($vetResult->num_rows === 0) {
                $checkVetStmt->close();
                $conn->close();
                sendResponse(false, "Selected vet not found");
            }
            
            $vet = $vetResult->fetch_assoc();
            $checkVetStmt->close();
            
            // If vet is on leave, force service to be unavailable
            if ($vet['employment_status'] === 'On Leave') {
                $data['status'] = 'Unavailable';
                logError("Service set to unavailable because assigned vet is on leave", ["vetId" => $vetAssignedId]);
            }
        }
        
        // Update service
        $updateStmt = $conn->prepare("
            UPDATE services SET 
                name = ?, description = ?, price = ?, duration = ?, 
                type = ?, status = ?, vet_assigned_id = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE service_id = ?
        ");
        
        if (!$updateStmt) {
            throw new Exception("Failed to prepare update statement: " . $conn->error);
        }
        
        $updateStmt->bind_param("ssssssii",
            trim($data['name']),
            trim($data['description']),
            trim($data['price']),
            trim($data['duration']),
            $data['type'],
            $data['status'],
            $vetAssignedId,
            $serviceId
        );
        
        if (!$updateStmt->execute()) {
            throw new Exception("Failed to update service: " . $updateStmt->error);
        }
        
        $updateStmt->close();
        $conn->close();
        
        logError("Service updated successfully", ["serviceId" => $serviceId]);
        
        sendResponse(true, "Service updated successfully", [
            "serviceId" => $serviceId
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("PUT request error", $e->getMessage());
        sendResponse(false, "Failed to update service: " . $e->getMessage());
    }
}

// DELETE - Delete service
if ($method === 'DELETE') {
    $conn = null;
    try {
        if (!isset($_GET['id'])) {
            sendResponse(false, "Service ID is required for deletion");
        }
        
        $serviceId = intval($_GET['id']);
        if ($serviceId <= 0) {
            sendResponse(false, "Invalid service ID");
        }
        
        $conn = createConnection();
        
        // Check if service exists
        $checkStmt = $conn->prepare("SELECT service_id, name FROM services WHERE service_id = ?");
        $checkStmt->bind_param("i", $serviceId);
        $checkStmt->execute();
        $result = $checkStmt->get_result();
        
        if ($result->num_rows === 0) {
            $checkStmt->close();
            $conn->close();
            sendResponse(false, "Service not found");
        }
        
        $serviceInfo = $result->fetch_assoc();
        $checkStmt->close();
        
        // Delete service
        $deleteStmt = $conn->prepare("DELETE FROM services WHERE service_id = ?");
        $deleteStmt->bind_param("i", $serviceId);
        
        if (!$deleteStmt->execute()) {
            throw new Exception("Failed to delete service: " . $deleteStmt->error);
        }
        
        $deleteStmt->close();
        $conn->close();
        
        logError("Service deleted successfully", [
            "serviceId" => $serviceId,
            "name" => $serviceInfo['name']
        ]);
        
        sendResponse(true, "Service deleted successfully", [
            "serviceId" => $serviceId,
            "name" => $serviceInfo['name']
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("DELETE request error", $e->getMessage());
        sendResponse(false, "Failed to delete service: " . $e->getMessage());
    }
}

sendResponse(false, "Method not allowed: " . $method);
?>