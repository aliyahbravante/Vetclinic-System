<?php
// clinic_staff_api.php - Fixed version matching pet_api.php pattern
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
    $logMessage = date('[Y-m-d H:i:s] ') . $message;
    if ($context) {
        $logMessage .= ' - Context: ' . json_encode($context);
    }
    error_log($logMessage);
}

// Database connection function - exactly like pet_api.php
function createConnection() {
    global $host, $username, $password, $database;
    
    try {
        // Create connection with basic options
        $conn = new mysqli($host, $username, $password);
        
        if ($conn->connect_error) {
            throw new Exception("Connection failed: " . $conn->connect_error);
        }
        
        // Set charset
        if (!$conn->set_charset("utf8mb4")) {
            throw new Exception("Error setting charset: " . $conn->error);
        }
        
        // Only set safe session variables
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
        
        // Create database if not exists
        $sql = "CREATE DATABASE IF NOT EXISTS `$database` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci";
        if (!$conn->query($sql)) {
            throw new Exception("Error creating database: " . $conn->error);
        }
        
        // Select database
        if (!$conn->select_db($database)) {
            throw new Exception("Error selecting database: " . $conn->error);
        }
        
        // Ensure tables exist
        ensureTablesExist($conn);
        
        logError("Database connection successful");
        return $conn;
        
    } catch (Exception $e) {
        logError("Connection failed", ["error" => $e->getMessage()]);
        throw new Exception("Database connection failed: " . $e->getMessage());
    }
}

// Ensure tables exist
function ensureTablesExist($conn) {
    try {
        $result = $conn->query("SHOW TABLES LIKE 'clinic_staff'");
        if ($result && $result->num_rows == 0) {
            createStaffTable($conn);
        }
    } catch (Exception $e) {
        logError("Error checking tables", $e->getMessage());
        createStaffTable($conn);
    }
}

// Create clinic staff table - using the exact schema provided
function createStaffTable($conn) {
    $sql = "CREATE TABLE IF NOT EXISTS `clinic_staff` (
        `staff_id` int(11) NOT NULL AUTO_INCREMENT,
        `first_name` varchar(100) NOT NULL,
        `middle_name` varchar(100) DEFAULT NULL,
        `last_name` varchar(100) NOT NULL,
        `sex` enum('Male','Female') NOT NULL DEFAULT 'Female',
        `age` int(3) NOT NULL,
        `date_of_birth` date NOT NULL,
        `phone_number` varchar(20) NOT NULL,
        `email_address` varchar(255) NOT NULL,
        `street` varchar(200) NOT NULL,
        `barangay` varchar(100) NOT NULL,
        `municipality` varchar(100) NOT NULL,
        `province` varchar(100) NOT NULL,
        `region` varchar(100) NOT NULL,
        `school_name` varchar(200) NOT NULL,
        `degree` varchar(200) NOT NULL,
        `specialization` varchar(200) NOT NULL,
        `year_graduated` varchar(4) NOT NULL,
        `license_number` varchar(100) NOT NULL,
        `job_title` varchar(100) NOT NULL,
        `date_joined` date NOT NULL,
        `shift_schedule` varchar(100) NOT NULL,
        `status` enum('Active','Inactive','On Leave') NOT NULL DEFAULT 'Active',
        `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
        `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (`staff_id`),
        UNIQUE KEY `phone_number` (`phone_number`),
        UNIQUE KEY `email_address` (`email_address`),
        UNIQUE KEY `license_number` (`license_number`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
    
    if (!$conn->query($sql)) {
        logError("Error creating clinic_staff table", $conn->error);
        throw new Exception("Failed to create clinic_staff table: " . $conn->error);
    }
    
    logError("Clinic staff table created successfully");
}

// Test connection endpoint
if (isset($_GET['test'])) {
    try {
        $conn = createConnection();
        
        // Test basic query
        $result = $conn->query("SELECT DATABASE() as db_name");
        if (!$result) {
            throw new Exception("Test query failed: " . $conn->error);
        }
        $dbInfo = $result->fetch_assoc();
        
        // Count staff
        $staffCount = $conn->query("SELECT COUNT(*) as count FROM clinic_staff");
        $staffCountData = $staffCount ? $staffCount->fetch_assoc() : ['count' => 0];
        
        $conn->close();
        
        sendResponse(true, "Database test successful", [
            "database" => $dbInfo['db_name'],
            "staff_count" => $staffCountData['count'],
            "php_version" => phpversion(),
            "mysql_version" => "Connected successfully"
        ]);
    } catch (Exception $e) {
        sendResponse(false, "Database test failed: " . $e->getMessage());
    }
}

$method = $_SERVER['REQUEST_METHOD'];

// Handle GET requests - Retrieve staff members
if ($method === 'GET') {
    $conn = null;
    try {
        $conn = createConnection();
        
        // Handle specific staff member request
        if (isset($_GET['id'])) {
            $staffId = intval($_GET['id']);
            $stmt = $conn->prepare("SELECT * FROM clinic_staff WHERE staff_id = ?");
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
        $sql = "SELECT * FROM clinic_staff ORDER BY created_at DESC";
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
                'sex' => $row['sex'],
                'age' => (int)$row['age'],
                'date_of_birth' => $row['date_of_birth'],
                'phone_number' => $row['phone_number'],
                'email_address' => $row['email_address'],
                'street' => $row['street'],
                'barangay' => $row['barangay'],
                'municipality' => $row['municipality'],
                'province' => $row['province'],
                'region' => $row['region'],
                'school_name' => $row['school_name'],
                'degree' => $row['degree'],
                'specialization' => $row['specialization'],
                'year_graduated' => $row['year_graduated'],
                'license_number' => $row['license_number'],
                'job_title' => $row['job_title'],
                'date_joined' => $row['date_joined'],
                'shift_schedule' => $row['shift_schedule'],
                'status' => $row['status'],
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

// Handle POST requests - Create new staff member
if ($method === 'POST') {
    $conn = null;
    try {
        // Get and validate input
        $rawInput = file_get_contents('php://input');
        logError("Raw input received", ["length" => strlen($rawInput)]);
        
        if (empty($rawInput)) {
            sendResponse(false, "No data received in request body");
        }
        
        $data = json_decode($rawInput, true);
        if (json_last_error() !== JSON_ERROR_NONE) {
            sendResponse(false, "Invalid JSON data: " . json_last_error_msg());
        }
        
        logError("Received data", ["fields" => array_keys($data)]);
        
        // Validate required fields
        $required = [
            'firstName' => 'First name',
            'lastName' => 'Last name',
            'sex' => 'Sex',
            'age' => 'Age',
            'dateOfBirth' => 'Date of birth',
            'phoneNumber' => 'Phone number',
            'emailAddress' => 'Email address',
            'street' => 'Street',
            'barangay' => 'Barangay',
            'municipality' => 'Municipality',
            'province' => 'Province',
            'region' => 'Region',
            'schoolName' => 'School name',
            'degree' => 'Degree',
            'specialization' => 'Specialization',
            'yearGraduated' => 'Year graduated',
            'licenseNumber' => 'License number',
            'jobTitle' => 'Job title',
            'dateJoined' => 'Date joined',
            'shiftSchedule' => 'Shift schedule',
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
        
        // Validate email format
        if (!filter_var($data['emailAddress'], FILTER_VALIDATE_EMAIL)) {
            sendResponse(false, "Invalid email address format");
        }
        
        // Validate age
        $age = intval($data['age']);
        if ($age < 18 || $age > 100) {
            sendResponse(false, "Age must be between 18 and 100");
        }
        
        // Create connection
        $conn = createConnection();
        
        // Check for duplicate phone number
        $checkPhoneStmt = $conn->prepare("SELECT staff_id FROM clinic_staff WHERE phone_number = ?");
        $checkPhoneStmt->bind_param("s", trim($data['phoneNumber']));
        $checkPhoneStmt->execute();
        $phoneResult = $checkPhoneStmt->get_result();
        
        if ($phoneResult->num_rows > 0) {
            $checkPhoneStmt->close();
            $conn->close();
            sendResponse(false, "Phone number already exists in the system");
        }
        $checkPhoneStmt->close();
        
        // Check for duplicate email
        $checkEmailStmt = $conn->prepare("SELECT staff_id FROM clinic_staff WHERE email_address = ?");
        $checkEmailStmt->bind_param("s", trim($data['emailAddress']));
        $checkEmailStmt->execute();
        $emailResult = $checkEmailStmt->get_result();
        
        if ($emailResult->num_rows > 0) {
            $checkEmailStmt->close();
            $conn->close();
            sendResponse(false, "Email address already exists in the system");
        }
        $checkEmailStmt->close();
        
        // Check for duplicate license number
        $checkLicenseStmt = $conn->prepare("SELECT staff_id FROM clinic_staff WHERE license_number = ?");
        $checkLicenseStmt->bind_param("s", trim($data['licenseNumber']));
        $checkLicenseStmt->execute();
        $licenseResult = $checkLicenseStmt->get_result();
        
        if ($licenseResult->num_rows > 0) {
            $checkLicenseStmt->close();
            $conn->close();
            sendResponse(false, "License number already exists in the system");
        }
        $checkLicenseStmt->close();
        
        // Insert new staff member
        $insertStmt = $conn->prepare("
            INSERT INTO clinic_staff (
                first_name, middle_name, last_name, sex, age, date_of_birth,
                phone_number, email_address, street, barangay, municipality, 
                province, region, school_name, degree, specialization, 
                year_graduated, license_number, job_title, date_joined, 
                shift_schedule, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ");
        
        if (!$insertStmt) {
            throw new Exception("Failed to prepare insert statement: " . $conn->error);
        }
        
        $middleName = isset($data['middleName']) ? trim($data['middleName']) : null;
        if ($middleName === '') $middleName = null;
        
        $insertStmt->bind_param("ssssisssssssssssssssss",
            trim($data['firstName']),
            $middleName,
            trim($data['lastName']),
            $data['sex'],
            $age,
            $data['dateOfBirth'],
            trim($data['phoneNumber']),
            trim($data['emailAddress']),
            trim($data['street']),
            trim($data['barangay']),
            trim($data['municipality']),
            trim($data['province']),
            trim($data['region']),
            trim($data['schoolName']),
            trim($data['degree']),
            trim($data['specialization']),
            trim($data['yearGraduated']),
            trim($data['licenseNumber']),
            trim($data['jobTitle']),
            $data['dateJoined'],
            trim($data['shiftSchedule']),
            $data['status']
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

// Handle PUT requests - Update staff member
if ($method === 'PUT') {
    $conn = null;
    try {
        // Get staff ID from URL parameter
        if (!isset($_GET['id'])) {
            sendResponse(false, "Staff ID is required for update");
        }
        
        $staffId = intval($_GET['id']);
        if ($staffId <= 0) {
            sendResponse(false, "Invalid staff ID");
        }
        
        // Get and validate input
        $rawInput = file_get_contents('php://input');
        
        if (empty($rawInput)) {
            sendResponse(false, "No data received in request body");
        }
        
        $data = json_decode($rawInput, true);
        if (json_last_error() !== JSON_ERROR_NONE) {
            sendResponse(false, "Invalid JSON data: " . json_last_error_msg());
        }
        
        // Create connection
        $conn = createConnection();
        
        // Check if staff member exists
        $checkStmt = $conn->prepare("SELECT staff_id FROM clinic_staff WHERE staff_id = ?");
        $checkStmt->bind_param("i", $staffId);
        $checkStmt->execute();
        $result = $checkStmt->get_result();
        
        if ($result->num_rows === 0) {
            $checkStmt->close();
            $conn->close();
            sendResponse(false, "Staff member not found");
        }
        $checkStmt->close();
        
        // Validate required fields (same as POST)
        $required = [
            'firstName' => 'First name',
            'lastName' => 'Last name',
            'sex' => 'Sex',
            'age' => 'Age',
            'dateOfBirth' => 'Date of birth',
            'phoneNumber' => 'Phone number',
            'emailAddress' => 'Email address',
            'street' => 'Street',
            'barangay' => 'Barangay',
            'municipality' => 'Municipality',
            'province' => 'Province',
            'region' => 'Region',
            'schoolName' => 'School name',
            'degree' => 'Degree',
            'specialization' => 'Specialization',
            'yearGraduated' => 'Year graduated',
            'licenseNumber' => 'License number',
            'jobTitle' => 'Job title',
            'dateJoined' => 'Date joined',
            'shiftSchedule' => 'Shift schedule',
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
        
        // Validate email format
        if (!filter_var($data['emailAddress'], FILTER_VALIDATE_EMAIL)) {
            sendResponse(false, "Invalid email address format");
        }
        
        // Validate age
        $age = intval($data['age']);
        if ($age < 18 || $age > 100) {
            sendResponse(false, "Age must be between 18 and 100");
        }
        
        // Check for duplicate phone number (excluding current staff)
        $checkPhoneStmt = $conn->prepare("SELECT staff_id FROM clinic_staff WHERE phone_number = ? AND staff_id != ?");
        $checkPhoneStmt->bind_param("si", trim($data['phoneNumber']), $staffId);
        $checkPhoneStmt->execute();
        $phoneResult = $checkPhoneStmt->get_result();
        
        if ($phoneResult->num_rows > 0) {
            $checkPhoneStmt->close();
            $conn->close();
            sendResponse(false, "Phone number already exists in the system");
        }
        $checkPhoneStmt->close();
        
        // Check for duplicate email (excluding current staff)
        $checkEmailStmt = $conn->prepare("SELECT staff_id FROM clinic_staff WHERE email_address = ? AND staff_id != ?");
        $checkEmailStmt->bind_param("si", trim($data['emailAddress']), $staffId);
        $checkEmailStmt->execute();
        $emailResult = $checkEmailStmt->get_result();
        
        if ($emailResult->num_rows > 0) {
            $checkEmailStmt->close();
            $conn->close();
            sendResponse(false, "Email address already exists in the system");
        }
        $checkEmailStmt->close();
        
        // Check for duplicate license number (excluding current staff)
        $checkLicenseStmt = $conn->prepare("SELECT staff_id FROM clinic_staff WHERE license_number = ? AND staff_id != ?");
        $checkLicenseStmt->bind_param("si", trim($data['licenseNumber']), $staffId);
        $checkLicenseStmt->execute();
        $licenseResult = $checkLicenseStmt->get_result();
        
        if ($licenseResult->num_rows > 0) {
            $checkLicenseStmt->close();
            $conn->close();
            sendResponse(false, "License number already exists in the system");
        }
        $checkLicenseStmt->close();
        
        // Update staff member
        $updateStmt = $conn->prepare("
            UPDATE clinic_staff SET 
                first_name = ?, middle_name = ?, last_name = ?, sex = ?, age = ?, 
                date_of_birth = ?, phone_number = ?, email_address = ?, street = ?, 
                barangay = ?, municipality = ?, province = ?, region = ?, 
                school_name = ?, degree = ?, specialization = ?, year_graduated = ?, 
                license_number = ?, job_title = ?, date_joined = ?, shift_schedule = ?, 
                status = ?, updated_at = CURRENT_TIMESTAMP
            WHERE staff_id = ?
        ");
        
        if (!$updateStmt) {
            throw new Exception("Failed to prepare update statement: " . $conn->error);
        }
        
        $middleName = isset($data['middleName']) ? trim($data['middleName']) : null;
        if ($middleName === '') $middleName = null;
        
        $updateStmt->bind_param("ssssisssssssssssssssssi",
            trim($data['firstName']),
            $middleName,
            trim($data['lastName']),
            $data['sex'],
            $age,
            $data['dateOfBirth'],
            trim($data['phoneNumber']),
            trim($data['emailAddress']),
            trim($data['street']),
            trim($data['barangay']),
            trim($data['municipality']),
            trim($data['province']),
            trim($data['region']),
            trim($data['schoolName']),
            trim($data['degree']),
            trim($data['specialization']),
            trim($data['yearGraduated']),
            trim($data['licenseNumber']),
            trim($data['jobTitle']),
            $data['dateJoined'],
            trim($data['shiftSchedule']),
            $data['status'],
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

// Handle DELETE requests - Delete staff member
if ($method === 'DELETE') {
    $conn = null;
    try {
        // Get staff ID from URL parameter
        if (!isset($_GET['id'])) {
            sendResponse(false, "Staff ID is required for deletion");
        }
        
        $staffId = intval($_GET['id']);
        if ($staffId <= 0) {
            sendResponse(false, "Invalid staff ID");
        }
        
        // Create connection
        $conn = createConnection();
        
        // Check if staff member exists
        $checkStmt = $conn->prepare("SELECT staff_id, first_name, last_name FROM clinic_staff WHERE staff_id = ?");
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
        $deleteStmt = $conn->prepare("DELETE FROM clinic_staff WHERE staff_id = ?");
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

// Method not allowed
sendResponse(false, "Method not allowed: " . $method);
?>