<?php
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
$staffId = null;

// Extract staff ID if present in URL (e.g. /staff_api.php/123)
foreach ($uriParts as $part) {
    if (is_numeric($part)) {
        $staffId = $part;
        break;
    }
}

// Handle different request methods
switch ($method) {
    case 'GET':
        if ($staffId) {
            // Get specific staff member
            getStaffById($conn, $staffId);
        } else {
            // Get all staff members or filter by search/status
            $search = isset($_GET['search']) ? $_GET['search'] : '';
            $status = isset($_GET['status']) ? $_GET['status'] : '';
            getAllStaff($conn, $search, $status);
        }
        break;
        
    case 'POST':
        // Add new staff member
        addStaff($conn);
        break;
        
    case 'PUT':
        // Update staff member
        if ($staffId) {
            updateStaff($conn, $staffId);
        } else {
            echo json_encode(["success" => false, "message" => "Staff ID is required for updates"]);
        }
        break;
        
    case 'DELETE':
        // Delete staff member
        if ($staffId) {
            deleteStaff($conn, $staffId);
        } else {
            echo json_encode(["success" => false, "message" => "Staff ID is required for deletion"]);
        }
        break;
        
    default:
        echo json_encode(["success" => false, "message" => "Invalid request method"]);
        break;
}

// Close the connection
$conn->close();

/**
 * Get all staff members with optional filtering
 * 
 * @param mysqli $conn Database connection
 * @param string $search Search term for name or specialization
 * @param string $status Filter by status (Active, Inactive, On Leave)
 */
function getAllStaff($conn, $search = '', $status = '') {
    // Prepare base query
    $sql = "SELECT * FROM staff WHERE 1=1";
    $params = [];
    $types = "";
    
    // Add search condition if provided
    if (!empty($search)) {
        $sql .= " AND (first_name LIKE ? OR middle_name LIKE ? OR last_name LIKE ? OR specialization LIKE ?)";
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
    $sql .= " ORDER BY last_name, first_name";
    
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
    
    // Fetch all staff members
    $staff = [];
    while ($row = $result->fetch_assoc()) {
        $staff[] = $row;
    }
    
    echo json_encode(["success" => true, "staff" => $staff]);
    
    $stmt->close();
}

/**
 * Get a specific staff member by ID
 * 
 * @param mysqli $conn Database connection
 * @param int $staffId Staff ID
 */
function getStaffById($conn, $staffId) {
    // Prepare query
    $sql = "SELECT * FROM staff WHERE staffID = ?";
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    
    // Bind parameter and execute
    $stmt->bind_param("i", $staffId);
    $stmt->execute();
    $result = $stmt->get_result();
    
    if ($result->num_rows > 0) {
        $staff = $result->fetch_assoc();
        echo json_encode(["success" => true, "staff" => $staff]);
    } else {
        echo json_encode(["success" => false, "message" => "Staff member not found"]);
    }
    
    $stmt->close();
}

/**
 * Add a new staff member
 * 
 * @param mysqli $conn Database connection
 */
function addStaff($conn) {
    // Get JSON data from the request
    $jsonData = file_get_contents('php://input');
    $staffData = json_decode($jsonData, true);
    
    if (!$staffData) {
        echo json_encode(["success" => false, "message" => "Invalid JSON data"]);
        exit();
    }
    
    // Prepare SQL statement
    $sql = "INSERT INTO staff (
                first_name, 
                middle_name, 
                last_name, 
                sex, 
                age, 
                date_of_birth, 
                phone_number, 
                email_address, 
                home_address, 
                school_name, 
                degree, 
                specialization, 
                year_graduated, 
                license_number, 
                job_title, 
                date_joined, 
                shift_schedule, 
                status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
    
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    
    // Convert age to integer
    $age = intval($staffData['age']);
    
    // Bind parameters
    $stmt->bind_param(
        "ssssisssssssssssss",
        $staffData['firstName'],
        $staffData['middleName'],
        $staffData['lastName'],
        $staffData['sex'],
        $age,
        $staffData['dateOfBirth'],
        $staffData['phoneNumber'],
        $staffData['emailAddress'],
        $staffData['homeAddress'],
        $staffData['schoolName'],
        $staffData['degree'],
        $staffData['specialization'],
        $staffData['yearGraduated'],
        $staffData['licenseNumber'],
        $staffData['jobTitle'],
        $staffData['dateJoined'],
        $staffData['shiftSchedule'],
        $staffData['status']
    );
    
    // Execute the query
    if ($stmt->execute()) {
        $staffId = $conn->insert_id;
        echo json_encode([
            "success" => true, 
            "message" => "Staff member added successfully",
            "staffId" => $staffId
        ]);
    } else {
        echo json_encode([
            "success" => false, 
            "message" => "Failed to add staff member: " . $stmt->error
        ]);
    }
    
    $stmt->close();
}

/**
 * Update an existing staff member
 * 
 * @param mysqli $conn Database connection
 * @param int $staffId Staff ID to update
 */
function updateStaff($conn, $staffId) {
    // Get JSON data from the request
    $jsonData = file_get_contents('php://input');
    $staffData = json_decode($jsonData, true);
    
    if (!$staffData) {
        echo json_encode(["success" => false, "message" => "Invalid JSON data"]);
        exit();
    }
    
    // Prepare SQL statement
    $sql = "UPDATE staff SET
                first_name = ?, 
                middle_name = ?, 
                last_name = ?, 
                sex = ?, 
                age = ?, 
                date_of_birth = ?, 
                phone_number = ?, 
                email_address = ?, 
                home_address = ?, 
                school_name = ?, 
                degree = ?, 
                specialization = ?, 
                year_graduated = ?, 
                license_number = ?, 
                job_title = ?, 
                date_joined = ?, 
                shift_schedule = ?, 
                status = ?
            WHERE staffID = ?";
    
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    
    // Convert age to integer
    $age = intval($staffData['age']);
    
    // Bind parameters
    $stmt->bind_param(
        "ssssisssssssssssssi",
        $staffData['firstName'],
        $staffData['middleName'],
        $staffData['lastName'],
        $staffData['sex'],
        $age,
        $staffData['dateOfBirth'],
        $staffData['phoneNumber'],
        $staffData['emailAddress'],
        $staffData['homeAddress'],
        $staffData['schoolName'],
        $staffData['degree'],
        $staffData['specialization'],
        $staffData['yearGraduated'],
        $staffData['licenseNumber'],
        $staffData['jobTitle'],
        $staffData['dateJoined'],
        $staffData['shiftSchedule'],
        $staffData['status'],
        $staffId
    );
    
    // Execute the query
    if ($stmt->execute()) {
        echo json_encode([
            "success" => true, 
            "message" => "Staff member updated successfully"
        ]);
    } else {
        echo json_encode([
            "success" => false, 
            "message" => "Failed to update staff member: " . $stmt->error
        ]);
    }
    
    $stmt->close();
}

/**
 * Delete a staff member
 * 
 * @param mysqli $conn Database connection
 * @param int $staffId Staff ID to delete
 */
function deleteStaff($conn, $staffId) {
    // Prepare SQL statement
    $sql = "DELETE FROM staff WHERE staffID = ?";
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    
    // Bind parameter
    $stmt->bind_param("i", $staffId);
    
    // Execute the query
    if ($stmt->execute()) {
        echo json_encode([
            "success" => true, 
            "message" => "Staff member deleted successfully"
        ]);
    } else {
        echo json_encode([
            "success" => false, 
            "message" => "Failed to delete staff member: " . $stmt->error
        ]);
    }
    
    $stmt->close();
}
?>