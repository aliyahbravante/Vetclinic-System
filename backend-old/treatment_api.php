<?php
// treatment_api.php - API for medical treatments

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
$treatmentId = null;

// Extract treatment ID if present in URL
foreach ($uriParts as $part) {
    if (is_numeric($part)) {
        $treatmentId = $part;
        break;
    }
}

// Check for pet_id parameter in GET request
$petId = isset($_GET['pet_id']) ? $_GET['pet_id'] : null;

// Handle different request methods
switch ($method) {
    case 'GET':
        if ($treatmentId) {
            // Get specific treatment by treatment ID
            getTreatmentById($conn, $treatmentId);
        } else if ($petId) {
            // Get treatments by pet ID
            getTreatmentsByPetId($conn, $petId);
        } else {
            // Get all treatments or filter by search
            $search = isset($_GET['search']) ? $_GET['search'] : '';
            getAllTreatments($conn, $search);
        }
        break;
        
    case 'POST':
        // Add new treatment
        addTreatment($conn);
        break;
        
    case 'PUT':
        // Update treatment
        if ($treatmentId) {
            updateTreatment($conn, $treatmentId);
        } else {
            echo json_encode(["success" => false, "message" => "Treatment ID is required for updates"]);
        }
        break;
        
    case 'DELETE':
        // Delete treatment
        if ($treatmentId) {
            deleteTreatment($conn, $treatmentId);
        } else {
            echo json_encode(["success" => false, "message" => "Treatment ID is required for deletion"]);
        }
        break;
        
    default:
        echo json_encode(["success" => false, "message" => "Invalid request method"]);
        break;
}

// Close the connection
$conn->close();

/**
 * Get all treatments with optional filtering
 */
function getAllTreatments($conn, $search = '') {
    // Prepare base query
    $sql = "SELECT t.*, p.species, p.breed, p.gender, p.date_of_birth, p.color, p.weight,
                p.microchip_number, p.date_registered, p.phone_number, p.email_address
            FROM medical_treatments t
            LEFT JOIN petlist p ON t.pet_id = p.id
            WHERE 1=1";
    $params = [];
    $types = "";
    
    // Add search condition if provided
    if (!empty($search)) {
        $sql .= " AND (t.pet_name LIKE ? OR t.pet_owner_name LIKE ? OR t.vet_assigned LIKE ? OR t.diagnosis LIKE ?)";
        $searchParam = "%$search%";
        $params[] = $searchParam;
        $params[] = $searchParam;
        $params[] = $searchParam;
        $params[] = $searchParam;
        $types .= "ssss";
    }
    
    // Add order by
    $sql .= " ORDER BY t.date_of_visit DESC";
    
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
    
    // Fetch all treatments
    $treatments = [];
    while ($row = $result->fetch_assoc()) {
        $treatments[] = $row;
    }
    
    echo json_encode(["success" => true, "treatments" => $treatments]);
    
    $stmt->close();
}

/**
 * Get treatments by pet ID
 */
function getTreatmentsByPetId($conn, $petId) {
    // Prepare query
    $sql = "SELECT * FROM medical_treatments WHERE pet_id = ? ORDER BY date_of_visit DESC";
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    
    // Bind parameter and execute
    $stmt->bind_param("i", $petId);
    $stmt->execute();
    $result = $stmt->get_result();
    
    // Fetch all treatments for this pet
    $treatments = [];
    while ($row = $result->fetch_assoc()) {
        $treatments[] = $row;
    }
    
    echo json_encode(["success" => true, "treatments" => $treatments]);
    
    $stmt->close();
}

/**
 * Get a specific treatment by ID
 */
function getTreatmentById($conn, $treatmentId) {
    // Prepare query
    $sql = "SELECT t.*, p.species, p.breed, p.gender, p.date_of_birth, p.color, p.weight,
                p.microchip_number, p.date_registered, p.phone_number, p.email_address
            FROM medical_treatments t
            LEFT JOIN petlist p ON t.pet_id = p.id
            WHERE t.treatmentID = ?";
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    
    // Bind parameter and execute
    $stmt->bind_param("i", $treatmentId);
    $stmt->execute();
    $result = $stmt->get_result();
    
    if ($result->num_rows > 0) {
        $treatment = $result->fetch_assoc();
        echo json_encode(["success" => true, "treatment" => $treatment]);
    } else {
        echo json_encode(["success" => false, "message" => "Treatment not found"]);
    }
    
    $stmt->close();
}

/**
 * Add a new treatment
 */
function addTreatment($conn) {
    // Get JSON data from the request
    $jsonData = file_get_contents('php://input');
    $treatmentData = json_decode($jsonData, true);
    
    if (!$treatmentData) {
        echo json_encode(["success" => false, "message" => "Invalid JSON data"]);
        exit();
    }
    
    // Validate and format the date
    $dateOfVisit = !empty($treatmentData['dateOfVisit']) ? $treatmentData['dateOfVisit'] : date('Y-m-d');
    
    // Validate date format
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $dateOfVisit)) {
        echo json_encode(["success" => false, "message" => "Invalid date format. Expected YYYY-MM-DD"]);
        exit();
    }
    
    // Prepare SQL statement
    $sql = "INSERT INTO medical_treatments (
                pet_id, 
                pet_name, 
                pet_owner_name, 
                date_of_visit, 
                vet_assigned, 
                symptoms, 
                diagnosis, 
                treatment_given, 
                medication_prescribed, 
                follow_up_date, 
                notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
    
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    
    // Set default values for nullable fields
    $followUpDate = !empty($treatmentData['followUpDate']) ? $treatmentData['followUpDate'] : null;
    $medicationPrescribed = !empty($treatmentData['medicationPrescribed']) ? $treatmentData['medicationPrescribed'] : '';
    $notes = !empty($treatmentData['notes']) ? $treatmentData['notes'] : '';
    
    // Bind parameters
    $stmt->bind_param(
        "issssssssss",
        $treatmentData['petId'],
        $treatmentData['petName'],
        $treatmentData['petOwnerName'],
        $dateOfVisit,
        $treatmentData['vetAssigned'],
        $treatmentData['symptoms'],
        $treatmentData['diagnosis'],
        $treatmentData['treatmentGiven'],
        $medicationPrescribed,
        $followUpDate,
        $notes
    );
    
    // Execute the query
    if ($stmt->execute()) {
        $treatmentId = $conn->insert_id;
        echo json_encode([
            "success" => true, 
            "message" => "Treatment added successfully",
            "treatmentId" => $treatmentId
        ]);
    } else {
        echo json_encode([
            "success" => false, 
            "message" => "Failed to add treatment: " . $stmt->error
        ]);
    }
    
    $stmt->close();
}

/**
 * Update an existing treatment
 */
function updateTreatment($conn, $treatmentId) {
    // Get JSON data from the request
    $jsonData = file_get_contents('php://input');
    $treatmentData = json_decode($jsonData, true);
    
    if (!$treatmentData) {
        echo json_encode(["success" => false, "message" => "Invalid JSON data"]);
        exit();
    }
    
    // Prepare SQL statement
    $sql = "UPDATE medical_treatments SET
                date_of_visit = ?, 
                vet_assigned = ?, 
                symptoms = ?, 
                diagnosis = ?, 
                treatment_given = ?, 
                medication_prescribed = ?, 
                follow_up_date = ?, 
                notes = ?
            WHERE treatmentID = ?";
    
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    
    // Set default values for nullable fields
    $followUpDate = !empty($treatmentData['followUpDate']) ? $treatmentData['followUpDate'] : null;
    $medicationPrescribed = !empty($treatmentData['medicationPrescribed']) ? $treatmentData['medicationPrescribed'] : '';
    $notes = !empty($treatmentData['notes']) ? $treatmentData['notes'] : '';
    
    // Bind parameters
    $stmt->bind_param(
        "sssssssi",
        $treatmentData['dateOfVisit'],
        $treatmentData['vetAssigned'],
        $treatmentData['symptoms'],
        $treatmentData['diagnosis'],
        $treatmentData['treatmentGiven'],
        $medicationPrescribed,
        $followUpDate,
        $notes,
        $treatmentId
    );
    
    // Execute the query
    if ($stmt->execute()) {
        echo json_encode([
            "success" => true, 
            "message" => "Treatment updated successfully"
        ]);
    } else {
        echo json_encode([
            "success" => false, 
            "message" => "Failed to update treatment: " . $stmt->error
        ]);
    }
    
    $stmt->close();
}

/**
 * Delete a treatment
 */
function deleteTreatment($conn, $treatmentId) {
    // Prepare SQL statement
    $sql = "DELETE FROM medical_treatments WHERE treatmentID = ?";
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    
    // Bind parameter
    $stmt->bind_param("i", $treatmentId);
    
    // Execute the query
    if ($stmt->execute()) {
        echo json_encode([
            "success" => true, 
            "message" => "Treatment deleted successfully"
        ]);
    } else {
        echo json_encode([
            "success" => false, 
            "message" => "Failed to delete treatment: " . $stmt->error
        ]);
    }
    
    $stmt->close();
}
?>