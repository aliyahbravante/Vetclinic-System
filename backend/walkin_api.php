<?php
// walkin_api.php - HOSTED VERSION with Walk-in service management API with VET ASSIGNMENT support
error_reporting(E_ALL);
ini_set('display_errors', 1);
ini_set('log_errors', 1);
ini_set('memory_limit', '256M');
ini_set('max_execution_time', 300);

ob_start();

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// UPDATED DATABASE CREDENTIALS FOR HOSTED ENVIRONMENT
$host = "localhost";
$username = "u572625467_Animalandia_2";
$password = "AnimalandiaCapstone2";
$database = "u572625467_animalandia";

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

function logError($message, $context = null) {
    $logMessage = date('[Y-m-d H:i:s] WALKIN_API: ') . $message;
    if ($context) {
        $logMessage .= ' - Context: ' . json_encode($context);
    }
    error_log($logMessage);
}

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
        
        $safeQueries = [
            "SET SESSION wait_timeout = 3600",
            "SET SESSION interactive_timeout = 3600",
            "SET SESSION sql_mode = ''",
            "SET SESSION time_zone = '+00:00'"
        ];
        
        foreach ($safeQueries as $query) {
            $result = $conn->query($query);
            if (!$result) {
                logError("Warning: Failed to set session variable", $query . " - " . $conn->error);
            }
        }
        
        // For hosted environment, database should already exist
        $sql = "CREATE DATABASE IF NOT EXISTS `$database` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci";
        if (!$conn->query($sql)) {
            logError("Warning: Error checking/creating database: " . $conn->error);
        }
        
        if (!$conn->select_db($database)) {
            throw new Exception("Error selecting database: " . $conn->error);
        }
        
        ensureWalkInTablesExist($conn);
        
        logError("Database connection successful");
        return $conn;
        
    } catch (Exception $e) {
        logError("Connection failed", ["error" => $e->getMessage()]);
        throw new Exception("Database connection failed: " . $e->getMessage());
    }
}

function ensureWalkInTablesExist($conn) {
    try {
        $result = $conn->query("SHOW TABLES LIKE 'walk_ins'");
        if ($result && $result->num_rows == 0) {
            createWalkInTables($conn);
        }
        
        $result = $conn->query("SHOW TABLES LIKE 'walk_in_services'");
        if ($result && $result->num_rows == 0) {
            createWalkInTables($conn);
        } else {
            // Check if vet_assigned column exists in walk_in_services
            $checkColumn = $conn->query("SHOW COLUMNS FROM walk_in_services LIKE 'vet_assigned'");
            if ($checkColumn && $checkColumn->num_rows == 0) {
                $conn->query("ALTER TABLE walk_in_services ADD COLUMN vet_assigned VARCHAR(200) DEFAULT NULL AFTER service_duration");
                logError("Added vet_assigned column to walk_in_services table");
            }
        }
        
        $result = $conn->query("SHOW TABLES LIKE 'services'");
        if ($result && $result->num_rows == 0) {
            createServicesTable($conn);
        }
        
    } catch (Exception $e) {
        logError("Error checking walk-in tables", $e->getMessage());
        createWalkInTables($conn);
        createServicesTable($conn);
    }
}

function createServicesTable($conn) {
    $servicesSql = "CREATE TABLE IF NOT EXISTS `services` (
        `service_id` int(11) NOT NULL AUTO_INCREMENT,
        `name` varchar(200) NOT NULL,
        `description` text DEFAULT NULL,
        `price` decimal(10,2) NOT NULL DEFAULT 0.00,
        `duration` int(11) NOT NULL DEFAULT 0,
        `type` enum('Services Offered','Laboratory Services') NOT NULL DEFAULT 'Services Offered',
        `status` enum('Available','Unavailable') NOT NULL DEFAULT 'Available',
        `vet_assigned_id` int(11) DEFAULT NULL,
        `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
        `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (`service_id`),
        KEY `idx_name` (`name`),
        KEY `idx_type` (`type`),
        KEY `idx_status` (`status`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
    
    if (!$conn->query($servicesSql)) {
        throw new Exception("Failed to create services table: " . $conn->error);
    }
    
    logError("Services table created successfully");
}

function createWalkInTables($conn) {
    $walkInsSql = "CREATE TABLE IF NOT EXISTS `walk_ins` (
        `walk_in_id` int(11) NOT NULL AUTO_INCREMENT,
        `pet_id` int(11) NOT NULL,
        `pet_owner_id` int(11) NOT NULL,
        `visit_date` date NOT NULL,
        `visit_time` time NOT NULL,
        `total_price` decimal(10,2) NOT NULL DEFAULT 0.00,
        `total_duration` int(11) NOT NULL DEFAULT 0,
        `notes` text DEFAULT NULL,
        `status` enum('Walk-in','Completed','Cancelled') NOT NULL DEFAULT 'Walk-in',
        `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
        `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (`walk_in_id`),
        KEY `fk_walk_in_pet` (`pet_id`),
        KEY `fk_walk_in_owner` (`pet_owner_id`),
        UNIQUE KEY `unique_walk_in` (`pet_id`, `visit_date`, `visit_time`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
    
    if (!$conn->query($walkInsSql)) {
        throw new Exception("Failed to create walk_ins table: " . $conn->error);
    }
    
    $walkInServicesSql = "CREATE TABLE IF NOT EXISTS `walk_in_services` (
        `walk_in_service_id` int(11) NOT NULL AUTO_INCREMENT,
        `walk_in_id` int(11) NOT NULL,
        `service_id` int(11) NOT NULL DEFAULT 0,
        `service_name` varchar(200) NOT NULL,
        `service_price` decimal(10,2) NOT NULL,
        `service_duration` int(11) NOT NULL,
        `vet_assigned` varchar(200) DEFAULT NULL,
        `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (`walk_in_service_id`),
        KEY `fk_walk_in_service_walk_in` (`walk_in_id`),
        KEY `fk_walk_in_service_service` (`service_id`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
    
    if (!$conn->query($walkInServicesSql)) {
        throw new Exception("Failed to create walk_in_services table: " . $conn->error);
    }
    
    logError("Walk-in tables created successfully");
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
        
        $walkInCount = $conn->query("SELECT COUNT(*) as count FROM walk_ins");
        $walkInCountData = $walkInCount ? $walkInCount->fetch_assoc() : ['count' => 0];
        
        $serviceCount = $conn->query("SELECT COUNT(*) as count FROM services");
        $serviceCountData = $serviceCount ? $serviceCount->fetch_assoc() : ['count' => 0];
        
        $conn->close();
        
        sendResponse(true, "Walk-in API test successful", [
            "database" => $dbInfo['db_name'],
            "walk_in_count" => $walkInCountData['count'],
            "service_count" => $serviceCountData['count'],
            "php_version" => phpversion()
        ]);
    } catch (Exception $e) {
        sendResponse(false, "Walk-in API test failed: " . $e->getMessage());
    }
}

// Get services endpoint WITH VET INFORMATION
if (isset($_GET['services'])) {
    $conn = null;
    try {
        $conn = createConnection();
        
        $sql = "SELECT 
                    s.service_id, 
                    s.name, 
                    s.description,
                    s.price, 
                    s.duration,
                    s.type,
                    s.status,
                    s.vet_assigned_id,
                    CONCAT(c.first_name, ' ', c.last_name) as vet_name,
                    c.employment_status as vet_status
                FROM services s
                LEFT JOIN clinic_staff_info c ON s.vet_assigned_id = c.staff_id
                WHERE s.status = 'Available'
                ORDER BY 
                    CASE 
                        WHEN s.type = 'Services Offered' THEN 1 
                        WHEN s.type = 'Laboratory Services' THEN 2 
                        ELSE 3 
                    END,
                    s.name";
        
        $result = $conn->query($sql);
        
        if (!$result) {
            throw new Exception("Query failed: " . $conn->error);
        }
        
        $services = [];
        while ($row = $result->fetch_assoc()) {
            $services[] = [
                'service_id' => (int)$row['service_id'],
                'name' => $row['name'],
                'description' => $row['description'] ?? '',
                'price' => (float)$row['price'],
                'duration' => (int)$row['duration'],
                'type' => $row['type'],
                'status' => $row['status'],
                'vetAssignedId' => $row['vet_assigned_id'] ? (int)$row['vet_assigned_id'] : null,
                'vetName' => $row['vet_name'],
                'vetStatus' => $row['vet_status']
            ];
        }
        
        $conn->close();
        
        logError("Services retrieved successfully", ["count" => count($services)]);
        
        sendResponse(true, "Services retrieved successfully", [
            "services" => $services,
            "count" => count($services)
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("GET services error", $e->getMessage());
        sendResponse(false, "Failed to retrieve services: " . $e->getMessage());
    }
}

$method = $_SERVER['REQUEST_METHOD'];

// Handle GET requests - Retrieve walk-in records WITH VET INFORMATION
if ($method === 'GET' && !isset($_GET['test']) && !isset($_GET['services'])) {
    $conn = null;
    try {
        $conn = createConnection();
        
        if (isset($_GET['id'])) {
            $walkInId = intval($_GET['id']);
            $stmt = $conn->prepare("
                SELECT 
                    wi.*,
                    CONCAT(po.first_name, ' ', po.last_name) as pet_owner_name,
                    p.pet_name,
                    GROUP_CONCAT(DISTINCT wis.service_name SEPARATOR ', ') as services,
                    GROUP_CONCAT(DISTINCT CONCAT(wis.service_name, ' (₱', wis.service_price, ')') SEPARATOR ', ') as service_details,
                    GROUP_CONCAT(DISTINCT wis.vet_assigned SEPARATOR ', ') as vet_assigned
                FROM walk_ins wi
                JOIN pet_owners po ON wi.pet_owner_id = po.owner_id
                JOIN pets p ON wi.pet_id = p.pet_id
                LEFT JOIN walk_in_services wis ON wi.walk_in_id = wis.walk_in_id
                WHERE wi.walk_in_id = ?
                GROUP BY wi.walk_in_id
            ");
            $stmt->bind_param("i", $walkInId);
            $stmt->execute();
            $result = $stmt->get_result();
            
            if ($result->num_rows === 0) {
                sendResponse(false, "Walk-in record not found");
            }
            
            $walkIn = $result->fetch_assoc();
            $stmt->close();
            $conn->close();
            
            sendResponse(true, "Walk-in record retrieved successfully", [
                "walk_in" => $walkIn
            ]);
        }
        
        $sql = "
            SELECT 
                wi.walk_in_id,
                wi.visit_date as date_of_visit,
                wi.visit_time,
                wi.total_price,
                wi.total_duration,
                wi.notes,
                wi.status,
                wi.created_at,
                CONCAT(po.first_name, ' ', po.last_name) as pet_owner_name,
                p.pet_name,
                p.pet_id,
                po.owner_id as pet_owner_id,
                GROUP_CONCAT(
                    DISTINCT CONCAT(wis.service_name, ' (₱', wis.service_price, ')') 
                    ORDER BY wis.service_name 
                    SEPARATOR ', '
                ) as service,
                GROUP_CONCAT(
                    DISTINCT wis.vet_assigned
                    ORDER BY wis.service_name
                    SEPARATOR ', '
                ) as vet_assigned
            FROM walk_ins wi
            JOIN pet_owners po ON wi.pet_owner_id = po.owner_id
            JOIN pets p ON wi.pet_id = p.pet_id
            LEFT JOIN walk_in_services wis ON wi.walk_in_id = wis.walk_in_id
            GROUP BY wi.walk_in_id
            ORDER BY wi.created_at DESC
        ";
        
        $result = $conn->query($sql);
        
        if (!$result) {
            throw new Exception("Query failed: " . $conn->error);
        }
        
        $walkIns = [];
        while ($row = $result->fetch_assoc()) {
            $walkIns[] = [
                'appointment_id' => (int)$row['walk_in_id'],
                'walk_in_id' => (int)$row['walk_in_id'],
                'pet_id' => (int)$row['pet_id'],
                'pet_name' => $row['pet_name'],
                'pet_owner_name' => $row['pet_owner_name'],
                'pet_owner_id' => (int)$row['pet_owner_id'],
                'service' => $row['service'] ?: 'No services',
                'vet_assigned' => $row['vet_assigned'] ?: 'Not Assigned',
                'date_of_visit' => $row['date_of_visit'],
                'appointment_date' => $row['date_of_visit'],
                'appointment_time' => $row['visit_time'],
                'notes' => $row['notes'],
                'status' => 'Walk-in',
                'total_price' => (float)$row['total_price'],
                'total_duration' => (int)$row['total_duration'],
                'created_at' => $row['created_at']
            ];
        }
        
        $conn->close();
        
        sendResponse(true, "Walk-in records retrieved successfully", [
            "walk_ins" => $walkIns,
            "count" => count($walkIns)
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("GET request error", $e->getMessage());
        sendResponse(false, "Failed to retrieve walk-in records: " . $e->getMessage());
    }
}

// Handle POST requests - Create walk-in record with MULTIPLE SERVICES AND VET ASSIGNMENT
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
        
        // Validate required fields
        $required = ['petId', 'visitDate', 'visitTime', 'services'];
        $errors = [];
        
        foreach ($required as $field) {
            if (!isset($data[$field]) || 
                (is_string($data[$field]) && trim($data[$field]) === '') ||
                (is_array($data[$field]) && empty($data[$field]))) {
                $errors[] = ucfirst(str_replace('_', ' ', $field)) . " is required";
            }
        }
        
        if (!empty($errors)) {
            sendResponse(false, "Validation failed: " . implode(', ', $errors));
        }
        
        // Validate services array
        if (!is_array($data['services']) || empty($data['services'])) {
            sendResponse(false, "At least one service is required");
        }
        
        $conn = createConnection();
        $conn->begin_transaction();
        
        try {
            $petId = intval($data['petId']);
            $visitDate = $data['visitDate'];
            $visitTime = $data['visitTime'];
            $totalPrice = floatval($data['totalPrice'] ?? 0);
            $totalDuration = intval($data['totalDuration'] ?? 0);
            $notes = $data['notes'] ?? '';
            
            // Get pet owner information
            $petStmt = $conn->prepare("SELECT owner_id FROM pets WHERE pet_id = ?");
            $petStmt->bind_param("i", $petId);
            $petStmt->execute();
            $petResult = $petStmt->get_result();
            
            if ($petResult->num_rows === 0) {
                throw new Exception("Pet not found with ID: " . $petId);
            }
            
            $petInfo = $petResult->fetch_assoc();
            $petOwnerId = $petInfo['owner_id'];
            $petStmt->close();
            
            // Check for duplicate walk-in
            $duplicateStmt = $conn->prepare("
                SELECT walk_in_id 
                FROM walk_ins 
                WHERE pet_id = ? AND visit_date = ? AND visit_time = ?
            ");
            $duplicateStmt->bind_param("iss", $petId, $visitDate, $visitTime);
            $duplicateStmt->execute();
            $duplicateResult = $duplicateStmt->get_result();
            
            if ($duplicateResult->num_rows > 0) {
                throw new Exception("A walk-in record already exists for this pet on " . $visitDate . " at " . $visitTime);
            }
            $duplicateStmt->close();
            
            // Insert walk-in record
            $walkInStmt = $conn->prepare("
                INSERT INTO walk_ins (pet_id, pet_owner_id, visit_date, visit_time, total_price, total_duration, notes, status) 
                VALUES (?, ?, ?, ?, ?, ?, ?, 'Walk-in')
            ");
            $walkInStmt->bind_param("iissids", 
                $petId, 
                $petOwnerId, 
                $visitDate, 
                $visitTime, 
                $totalPrice, 
                $totalDuration, 
                $notes
            );
            
            if (!$walkInStmt->execute()) {
                throw new Exception("Failed to insert walk-in record: " . $walkInStmt->error);
            }
            
            $walkInId = $conn->insert_id;
            $walkInStmt->close();
            
            // Insert MULTIPLE walk-in services WITH VET ASSIGNMENT
            $servicesInserted = 0;
            foreach ($data['services'] as $service) {
                $serviceId = intval($service['service_id'] ?? 0);
                $serviceName = $service['service_name'];
                $servicePrice = floatval($service['service_price']);
                $serviceDuration = intval($service['service_duration']);
                $vetAssigned = isset($service['vet_assigned']) ? $service['vet_assigned'] : null;
                
                logError("Inserting service", [
                    "serviceName" => $serviceName,
                    "vetAssigned" => $vetAssigned
                ]);
                
                $serviceInsertStmt = $conn->prepare("
                    INSERT INTO walk_in_services (walk_in_id, service_id, service_name, service_price, service_duration, vet_assigned) 
                    VALUES (?, ?, ?, ?, ?, ?)
                ");
                $serviceInsertStmt->bind_param("iisdis", $walkInId, $serviceId, $serviceName, $servicePrice, $serviceDuration, $vetAssigned);
                
                if (!$serviceInsertStmt->execute()) {
                    throw new Exception("Failed to insert walk-in service: " . $serviceInsertStmt->error);
                }
                $serviceInsertStmt->close();
                $servicesInserted++;
            }
            
            $conn->commit();
            $conn->close();
            
            logError("Walk-in record created successfully", [
                "walkInId" => $walkInId, 
                "servicesCount" => $servicesInserted
            ]);
            
            sendResponse(true, "Walk-in record created successfully with " . $servicesInserted . " service(s)", [
                "walk_in_id" => $walkInId,
                "services_count" => $servicesInserted,
                "total_price" => $totalPrice,
                "total_duration" => $totalDuration
            ]);
            
        } catch (Exception $e) {
            $conn->rollback();
            throw $e;
        }
        
    } catch (Exception $e) {
        if ($conn) {
            $conn->rollback();
            $conn->close();
        }
        logError("POST request error", $e->getMessage());
        sendResponse(false, "Failed to create walk-in record: " . $e->getMessage());
    }
}

// Handle PUT requests - Update walk-in status
if ($method === 'PUT') {
    $conn = null;
    try {
        if (!isset($_GET['id'])) {
            sendResponse(false, "Walk-in ID is required for update");
        }
        
        $walkInId = intval($_GET['id']);
        if ($walkInId <= 0) {
            sendResponse(false, "Invalid walk-in ID");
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
        
        $checkStmt = $conn->prepare("SELECT walk_in_id FROM walk_ins WHERE walk_in_id = ?");
        $checkStmt->bind_param("i", $walkInId);
        $checkStmt->execute();
        $result = $checkStmt->get_result();
        
        if ($result->num_rows === 0) {
            $checkStmt->close();
            $conn->close();
            sendResponse(false, "Walk-in record not found");
        }
        $checkStmt->close();
        
        if (isset($data['status'])) {
            $validStatuses = ['Walk-in', 'Completed', 'Cancelled'];
            if (!in_array($data['status'], $validStatuses)) {
                sendResponse(false, "Invalid status. Must be one of: " . implode(', ', $validStatuses));
            }
            
            $updateStmt = $conn->prepare("UPDATE walk_ins SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE walk_in_id = ?");
            $updateStmt->bind_param("si", $data['status'], $walkInId);
            
            if (!$updateStmt->execute()) {
                throw new Exception("Failed to update walk-in record: " . $updateStmt->error);
            }
            
            $updateStmt->close();
        }
        
        $conn->close();
        
        logError("Walk-in record updated successfully", ["walkInId" => $walkInId]);
        
        sendResponse(true, "Walk-in record updated successfully", [
            "walkInId" => $walkInId
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("PUT request error", $e->getMessage());
        sendResponse(false, "Failed to update walk-in record: " . $e->getMessage());
    }
}

// Handle DELETE requests - Remove walk-in record
if ($method === 'DELETE') {
    $conn = null;
    try {
        if (!isset($_GET['id'])) {
            sendResponse(false, "Walk-in ID is required for deletion");
        }
        
        $walkInId = intval($_GET['id']);
        if ($walkInId <= 0) {
            sendResponse(false, "Invalid walk-in ID");
        }
        
        $conn = createConnection();
        $conn->begin_transaction();
        
        try {
            // Delete walk-in services first
            $deleteServicesStmt = $conn->prepare("DELETE FROM walk_in_services WHERE walk_in_id = ?");
            $deleteServicesStmt->bind_param("i", $walkInId);
            $deleteServicesStmt->execute();
            $deleteServicesStmt->close();
            
            // Delete walk-in record
            $deleteWalkInStmt = $conn->prepare("DELETE FROM walk_ins WHERE walk_in_id = ?");
            $deleteWalkInStmt->bind_param("i", $walkInId);
            
            if (!$deleteWalkInStmt->execute()) {
                throw new Exception("Failed to delete walk-in record: " . $deleteWalkInStmt->error);
            }
            
            $affectedRows = $deleteWalkInStmt->affected_rows;
            $deleteWalkInStmt->close();
            
            if ($affectedRows === 0) {
                throw new Exception("Walk-in record not found");
            }
            
            $conn->commit();
            $conn->close();
            
            logError("Walk-in record deleted successfully", ["walkInId" => $walkInId]);
            
            sendResponse(true, "Walk-in record deleted successfully");
            
        } catch (Exception $e) {
            $conn->rollback();
            throw $e;
        }
        
    } catch (Exception $e) {
        if ($conn) {
            $conn->rollback();
            $conn->close();
        }
        logError("DELETE request error", $e->getMessage());
        sendResponse(false, "Failed to delete walk-in record: " . $e->getMessage());
    }
}

sendResponse(false, "Method not allowed: " . $method);
?>