<?php
// clinic_staff_api.php - HOSTED VERSION WITH DATABASE CREDENTIALS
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

// UPDATED DATABASE CREDENTIALS FOR HOSTED ENVIRONMENT
$host = "localhost";
$username = "u572625467_Animalandia_2";
$password = "AnimalandiaCapstone2";
$database = "u572625467_animalandia";

// Response function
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

// Error logging function
function logError($message, $context = null) {
    $logMessage = date('[Y-m-d H:i:s] STAFF_API: ') . $message;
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
        
        // For hosted environment, database should already exist
        // But we'll still check and create if needed
        $sql = "CREATE DATABASE IF NOT EXISTS `$database` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci";
        if (!$conn->query($sql)) {
            logError("Warning: Error checking/creating database: " . $conn->error);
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

// Ensure tables exist
function ensureTablesExist($conn) {
    try {
        $result = $conn->query("SHOW TABLES LIKE 'clinic_staff_info'");
        if ($result && $result->num_rows == 0) {
            createStaffTable($conn);
        }
    } catch (Exception $e) {
        logError("Error checking tables", $e->getMessage());
        createStaffTable($conn);
    }
}

// Create clinic_staff_info table
function createStaffTable($conn) {
    $sql = "CREATE TABLE IF NOT EXISTS `clinic_staff_info` (
        `staff_id` int(11) NOT NULL AUTO_INCREMENT,
        `first_name` varchar(100) NOT NULL,
        `middle_name` varchar(100) DEFAULT NULL,
        `last_name` varchar(100) NOT NULL,
        `gender` enum('Male','Female') NOT NULL DEFAULT 'Female',
        `contact_number` varchar(20) NOT NULL,
        `position` varchar(100) NOT NULL,
        `department` varchar(100) NOT NULL,
        `employment_status` enum('Active','Inactive','On Leave') NOT NULL DEFAULT 'Active',
        `date_hired` date NOT NULL,
        `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
        `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (`staff_id`),
        UNIQUE KEY `contact_number` (`contact_number`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
    
    if (!$conn->query($sql)) {
        logError("Error creating clinic_staff_info table", $conn->error);
        throw new Exception("Failed to create clinic_staff_info table: " . $conn->error);
    }
    
    logError("Clinic staff info table created successfully");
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
        
        $staffCount = $conn->query("SELECT COUNT(*) as count FROM clinic_staff_info");
        $staffCountData = $staffCount ? $staffCount->fetch_assoc() : ['count' => 0];
        
        $conn->close();
        
        sendResponse(true, "Database test successful", [
            "database" => $dbInfo['db_name'],
            "staff_count" => $staffCountData['count'],
            "php_version" => phpversion()
        ]);
    } catch (Exception $e) {
        sendResponse(false, "Database test failed: " . $e->getMessage());
    }
}

$method = $_SERVER['REQUEST_METHOD'];

// GET - Retrieve staff members
if ($method === 'GET') {
    $conn = null;
    try {
        $conn = createConnection();
        
        // Handle specific staff member request
        if (isset($_GET['id'])) {
            $staffId = intval($_GET['id']);
            $stmt = $conn->prepare("SELECT * FROM clinic_staff_info WHERE staff_id = ?");
            $stmt->bind_param("i", $staffId);
            $stmt->execute();
            $result = $stmt->get_result();
            
            if ($result->num_rows === 0) {
                sendResponse(false, "Staff member not found");
            }
            
            $staff = $result->fetch_assoc();
            $stmt->close();
            $conn->close();
            
            sendResponse(true, "Staff member retrieved successfully", [
                "staff" => $staff
            ]);
        }
        
        // Get all staff members
        $sql = "SELECT * FROM clinic_staff_info ORDER BY created_at DESC";
        $result = $conn->query($sql);
        
        if (!$result) {
            throw new Exception("Query failed: " . $conn->error);
        }
        
        $staff = [];
        while ($row = $result->fetch_assoc()) {
            $staff[] = [
                'staff_id' => (int)$row['staff_id'],
                'first_name' => $row['first_name'],
                'middle_name' => $row['middle_name'],
                'last_name' => $row['last_name'],
                'gender' => $row['gender'],
                'contact_number' => $row['contact_number'],
                'position' => $row['position'],
                'department' => $row['department'],
                'employment_status' => $row['employment_status'],
                'date_hired' => $row['date_hired'],
                'created_at' => $row['created_at'],
                'updated_at' => $row['updated_at']
            ];
        }
        
        $conn->close();
        
        sendResponse(true, "Staff retrieved successfully", [
            "staff" => $staff,
            "count" => count($staff)
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("GET request error", $e->getMessage());
        sendResponse(false, "Failed to retrieve staff: " . $e->getMessage());
    }
}

// POST - Create new staff member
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
        $required = [
            'firstName' => 'First name',
            'lastName' => 'Last name',
            'gender' => 'Gender',
            'contactNumber' => 'Contact number',
            'position' => 'Position',
            'department' => 'Department',
            'employmentStatus' => 'Employment status',
            'dateHired' => 'Date hired'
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
        
        // Check for duplicate contact number
        $checkStmt = $conn->prepare("SELECT staff_id FROM clinic_staff_info WHERE contact_number = ?");
        $checkStmt->bind_param("s", trim($data['contactNumber']));
        $checkStmt->execute();
        $result = $checkStmt->get_result();
        
        if ($result->num_rows > 0) {
            $checkStmt->close();
            $conn->close();
            sendResponse(false, "Contact number already exists in the system");
        }
        $checkStmt->close();
        
        // Insert new staff member
        $insertStmt = $conn->prepare("
            INSERT INTO clinic_staff_info (
                first_name, middle_name, last_name, gender, contact_number,
                position, department, employment_status, date_hired
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ");
        
        if (!$insertStmt) {
            throw new Exception("Failed to prepare insert statement: " . $conn->error);
        }
        
        $middleName = isset($data['middleName']) ? trim($data['middleName']) : null;
        if ($middleName === '') $middleName = null;
        
        $insertStmt->bind_param("sssssssss",
            trim($data['firstName']),
            $middleName,
            trim($data['lastName']),
            $data['gender'],
            trim($data['contactNumber']),
            trim($data['position']),
            trim($data['department']),
            $data['employmentStatus'],
            $data['dateHired']
        );
        
        if (!$insertStmt->execute()) {
            throw new Exception("Failed to insert staff member: " . $insertStmt->error);
        }
        
        $staffId = $conn->insert_id;
        $insertStmt->close();
        $conn->close();
        
        logError("Staff member created successfully", ["staffId" => $staffId]);
        
        sendResponse(true, "Staff member created successfully", [
            "staffId" => $staffId
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("POST request error", $e->getMessage());
        sendResponse(false, "Failed to create staff member: " . $e->getMessage());
    }
}

// PUT - Update staff member
if ($method === 'PUT') {
    $conn = null;
    try {
        if (!isset($_GET['id'])) {
            sendResponse(false, "Staff ID is required for update");
        }
        
        $staffId = intval($_GET['id']);
        if ($staffId <= 0) {
            sendResponse(false, "Invalid staff ID");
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
        
        // Check if staff member exists
        $checkStmt = $conn->prepare("SELECT staff_id FROM clinic_staff_info WHERE staff_id = ?");
        $checkStmt->bind_param("i", $staffId);
        $checkStmt->execute();
        $result = $checkStmt->get_result();
        
        if ($result->num_rows === 0) {
            $checkStmt->close();
            $conn->close();
            sendResponse(false, "Staff member not found");
        }
        $checkStmt->close();
        
        // Validate required fields
        $required = [
            'firstName' => 'First name',
            'lastName' => 'Last name',
            'gender' => 'Gender',
            'contactNumber' => 'Contact number',
            'position' => 'Position',
            'department' => 'Department',
            'employmentStatus' => 'Employment status',
            'dateHired' => 'Date hired'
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
        
        // Check for duplicate contact number (excluding current staff)
        $checkContactStmt = $conn->prepare("SELECT staff_id FROM clinic_staff_info WHERE contact_number = ? AND staff_id != ?");
        $checkContactStmt->bind_param("si", trim($data['contactNumber']), $staffId);
        $checkContactStmt->execute();
        $contactResult = $checkContactStmt->get_result();
        
        if ($contactResult->num_rows > 0) {
            $checkContactStmt->close();
            $conn->close();
            sendResponse(false, "Contact number already exists in the system");
        }
        $checkContactStmt->close();
        
        // Update staff member
        $updateStmt = $conn->prepare("
            UPDATE clinic_staff_info SET 
                first_name = ?, middle_name = ?, last_name = ?, gender = ?,
                contact_number = ?, position = ?, department = ?,
                employment_status = ?, date_hired = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE staff_id = ?
        ");
        
        if (!$updateStmt) {
            throw new Exception("Failed to prepare update statement: " . $conn->error);
        }
        
        $middleName = isset($data['middleName']) ? trim($data['middleName']) : null;
        if ($middleName === '') $middleName = null;
        
        $updateStmt->bind_param("sssssssssi",
            trim($data['firstName']),
            $middleName,
            trim($data['lastName']),
            $data['gender'],
            trim($data['contactNumber']),
            trim($data['position']),
            trim($data['department']),
            $data['employmentStatus'],
            $data['dateHired'],
            $staffId
        );
        
        if (!$updateStmt->execute()) {
            throw new Exception("Failed to update staff member: " . $updateStmt->error);
        }
        
        $updateStmt->close();
        $conn->close();
        
        logError("Staff member updated successfully", ["staffId" => $staffId]);
        
        sendResponse(true, "Staff member updated successfully", [
            "staffId" => $staffId
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("PUT request error", $e->getMessage());
        sendResponse(false, "Failed to update staff member: " . $e->getMessage());
    }
}

// DELETE - Delete staff member
if ($method === 'DELETE') {
    $conn = null;
    try {
        if (!isset($_GET['id'])) {
            sendResponse(false, "Staff ID is required for deletion");
        }
        
        $staffId = intval($_GET['id']);
        if ($staffId <= 0) {
            sendResponse(false, "Invalid staff ID");
        }
        
        $conn = createConnection();
        
        // Check if staff member exists
        $checkStmt = $conn->prepare("SELECT staff_id, first_name, last_name FROM clinic_staff_info WHERE staff_id = ?");
        $checkStmt->bind_param("i", $staffId);
        $checkStmt->execute();
        $result = $checkStmt->get_result();
        
        if ($result->num_rows === 0) {
            $checkStmt->close();
            $conn->close();
            sendResponse(false, "Staff member not found");
        }
        
        $staffInfo = $result->fetch_assoc();
        $checkStmt->close();
        
        // Delete staff member
        $deleteStmt = $conn->prepare("DELETE FROM clinic_staff_info WHERE staff_id = ?");
        $deleteStmt->bind_param("i", $staffId);
        
        if (!$deleteStmt->execute()) {
            throw new Exception("Failed to delete staff member: " . $deleteStmt->error);
        }
        
        $deleteStmt->close();
        $conn->close();
        
        logError("Staff member deleted successfully", [
            "staffId" => $staffId,
            "name" => $staffInfo['first_name'] . ' ' . $staffInfo['last_name']
        ]);
        
        sendResponse(true, "Staff member deleted successfully", [
            "staffId" => $staffId,
            "name" => $staffInfo['first_name'] . ' ' . $staffInfo['last_name']
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("DELETE request error", $e->getMessage());
        sendResponse(false, "Failed to delete staff member: " . $e->getMessage());
    }
}

sendResponse(false, "Method not allowed: " . $method);
?>