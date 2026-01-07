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
$serviceId = null;

// Extract service ID if present in URL (e.g. /service_api.php/123)
foreach ($uriParts as $part) {
    if (is_numeric($part)) {
        $serviceId = $part;
        break;
    }
}

// Handle different request methods
switch ($method) {
    case 'GET':
        if ($serviceId) {
            // Get specific service
            getServiceById($conn, $serviceId);
        } else {
            // Get all services or filter by search/status
            $search = isset($_GET['search']) ? $_GET['search'] : '';
            $status = isset($_GET['status']) ? $_GET['status'] : '';
            getAllServices($conn, $search, $status);
        }
        break;
        
    case 'POST':
        // Add new service
        addService($conn);
        break;
        
    case 'PUT':
        // Update service
        if ($serviceId) {
            updateService($conn, $serviceId);
        } else {
            echo json_encode(["success" => false, "message" => "Service ID is required for updates"]);
        }
        break;
        
    case 'DELETE':
        // Delete service
        if ($serviceId) {
            deleteService($conn, $serviceId);
        } else {
            echo json_encode(["success" => false, "message" => "Service ID is required for deletion"]);
        }
        break;
        
    default:
        echo json_encode(["success" => false, "message" => "Invalid request method"]);
        break;
}

// Close the connection
$conn->close();

/**
 * Get service counts from approved appointments
 * 
 * @param mysqli $conn Database connection
 * @return array Associative array of service counts
 */
function getServiceCounts($conn) {
    $sql = "SELECT service, COUNT(*) as count 
            FROM appointments 
            WHERE status = 'Approved' 
            GROUP BY service";
    
    $result = $conn->query($sql);
    $counts = [];
    
    if ($result) {
        while ($row = $result->fetch_assoc()) {
            $counts[$row['service']] = $row['count'];
        }
    }
    
    return $counts;
}

/**
 * Get all services with optional filtering
 * 
 * @param mysqli $conn Database connection
 * @param string $search Search term for name or description
 * @param string $status Filter by status (Available, Unavailable)
 */
function getAllServices($conn, $search = '', $status = '') {
    // Prepare base query
    $sql = "SELECT * FROM services WHERE 1=1";
    $params = [];
    $types = "";
    
    // Add search condition if provided
    if (!empty($search)) {
        $sql .= " AND (name LIKE ? OR description LIKE ?)";
        $searchParam = "%$search%";
        $params[] = $searchParam;
        $params[] = $searchParam;
        $types .= "ss";
    }
    
    // Add status filter if provided
    if (!empty($status)) {
        $sql .= " AND status = ?";
        $params[] = $status;
        $types .= "s";
    }
    
    // Add order by
    $sql .= " ORDER BY serviceID";
    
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
    
    // Fetch all services
    $services = [];
    while ($row = $result->fetch_assoc()) {
        $services[] = $row;
    }
    
    // Get service counts from approved appointments
    $serviceCounts = getServiceCounts($conn);
    
    // Add count to each service
    foreach ($services as &$service) {
        $service['count'] = isset($serviceCounts[$service['name']]) ? $serviceCounts[$service['name']] : 0;
    }
    
    echo json_encode(["success" => true, "services" => $services]);
    
    $stmt->close();
}

/**
 * Get a specific service by ID
 * 
 * @param mysqli $conn Database connection
 * @param int $serviceId Service ID
 */
function getServiceById($conn, $serviceId) {
    // Prepare query
    $sql = "SELECT * FROM services WHERE serviceID = ?";
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    
    // Bind parameter and execute
    $stmt->bind_param("i", $serviceId);
    $stmt->execute();
    $result = $stmt->get_result();
    
    if ($result->num_rows > 0) {
        $service = $result->fetch_assoc();
        echo json_encode(["success" => true, "service" => $service]);
    } else {
        echo json_encode(["success" => false, "message" => "Service not found"]);
    }
    
    $stmt->close();
}

/**
 * Add a new service
 * 
 * @param mysqli $conn Database connection
 */
function addService($conn) {
    // Get JSON data from the request
    $jsonData = file_get_contents('php://input');
    $serviceData = json_decode($jsonData, true);
    
    if (!$serviceData) {
        echo json_encode(["success" => false, "message" => "Invalid JSON data"]);
        exit();
    }
    
    // Prepare SQL statement
    $sql = "INSERT INTO services (
                name, 
                description, 
                price, 
                duration, 
                type, 
                status
            ) VALUES (?, ?, ?, ?, ?, ?)";
    
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    
    // Bind parameters
    $stmt->bind_param(
        "ssssss",
        $serviceData['name'],
        $serviceData['description'],
        $serviceData['price'],
        $serviceData['duration'],
        $serviceData['type'],
        $serviceData['status']
    );
    
    // Execute the query
    if ($stmt->execute()) {
        $serviceId = $conn->insert_id;
        echo json_encode([
            "success" => true, 
            "message" => "Service added successfully",
            "serviceId" => $serviceId
        ]);
    } else {
        echo json_encode([
            "success" => false, 
            "message" => "Failed to add service: " . $stmt->error
        ]);
    }
    
    $stmt->close();
}

/**
 * Update an existing service
 * 
 * @param mysqli $conn Database connection
 * @param int $serviceId Service ID to update
 */
function updateService($conn, $serviceId) {
    // Get JSON data from the request
    $jsonData = file_get_contents('php://input');
    $serviceData = json_decode($jsonData, true);
    
    if (!$serviceData) {
        echo json_encode(["success" => false, "message" => "Invalid JSON data"]);
        exit();
    }
    
    // Prepare SQL statement
    $sql = "UPDATE services SET
                name = ?, 
                description = ?, 
                price = ?, 
                duration = ?, 
                type = ?, 
                status = ?
            WHERE serviceID = ?";
    
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    
    // Bind parameters
    $stmt->bind_param(
        "ssssssi",
        $serviceData['name'],
        $serviceData['description'],
        $serviceData['price'],
        $serviceData['duration'],
        $serviceData['type'],
        $serviceData['status'],
        $serviceId
    );
    
    // Execute the query
    if ($stmt->execute()) {
        echo json_encode([
            "success" => true, 
            "message" => "Service updated successfully"
        ]);
    } else {
        echo json_encode([
            "success" => false, 
            "message" => "Failed to update service: " . $stmt->error
        ]);
    }
    
    $stmt->close();
}

/**
 * Delete a service
 * 
 * @param mysqli $conn Database connection
 * @param int $serviceId Service ID to delete
 */
function deleteService($conn, $serviceId) {
    // Prepare SQL statement
    $sql = "DELETE FROM services WHERE serviceID = ?";
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    
    // Bind parameter
    $stmt->bind_param("i", $serviceId);
    
    // Execute the query
    if ($stmt->execute()) {
        echo json_encode([
            "success" => true, 
            "message" => "Service deleted successfully"
        ]);
    } else {
        echo json_encode([
            "success" => false, 
            "message" => "Failed to delete service: " . $stmt->error
        ]);
    }
    
    $stmt->close();
}
?>