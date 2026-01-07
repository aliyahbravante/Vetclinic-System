<?php
// get_medical_history.php - API endpoint to get medical history for a specific pet and owner

// Enable error reporting
error_reporting(E_ALL);
ini_set('display_errors', 1);

// CORS headers
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: GET, OPTIONS");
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

// Get parameters from request
$petId = isset($_GET['pet_id']) ? $_GET['pet_id'] : null;

if (!$petId) {
    echo json_encode(["success" => false, "message" => "Pet ID is required"]);
    exit();
}

// First get the pet details to know the pet name and owner name
$petSql = "SELECT pet_name, 
           CONCAT(owner_first_name, ' ', 
               IF(owner_middle_name IS NULL OR owner_middle_name = '', '', CONCAT(owner_middle_name, ' ')), 
               owner_last_name) AS pet_owner_name 
           FROM petlist 
           WHERE id = ?";

$petStmt = $conn->prepare($petSql);

if (!$petStmt) {
    echo json_encode(["success" => false, "message" => "Failed to prepare pet query: " . $conn->error]);
    exit();
}

// Bind parameter and execute
$petStmt->bind_param("i", $petId);
$petStmt->execute();
$petResult = $petStmt->get_result();

if ($petResult->num_rows === 0) {
    echo json_encode(["success" => false, "message" => "Pet not found"]);
    $petStmt->close();
    $conn->close();
    exit();
}

$petData = $petResult->fetch_assoc();
$petName = $petData['pet_name'];
$petOwnerName = $petData['pet_owner_name'];
$petStmt->close();

// Now get all medical history records for this pet and owner
$medicalSql = "SELECT * FROM medical_treatments 
               WHERE pet_name = ? AND pet_owner_name = ? 
               ORDER BY date_of_visit DESC";

$medicalStmt = $conn->prepare($medicalSql);

if (!$medicalStmt) {
    echo json_encode(["success" => false, "message" => "Failed to prepare medical history query: " . $conn->error]);
    $conn->close();
    exit();
}

// Bind parameters and execute
$medicalStmt->bind_param("ss", $petName, $petOwnerName);
$medicalStmt->execute();
$medicalResult = $medicalStmt->get_result();

if ($medicalResult->num_rows === 0) {
    echo json_encode([
        "success" => true,
        "pet_id" => $petId,
        "pet_name" => $petName,
        "pet_owner_name" => $petOwnerName,
        "medical_history" => [],
        "message" => "No medical history found for this pet"
    ]);
    $medicalStmt->close();
    $conn->close();
    exit();
}

// Fetch all medical records
$medicalHistory = [];
while ($row = $medicalResult->fetch_assoc()) {
    $medicalHistory[] = $row;
}

echo json_encode([
    "success" => true,
    "pet_id" => $petId,
    "pet_name" => $petName,
    "pet_owner_name" => $petOwnerName,
    "medical_history" => $medicalHistory
]);

$medicalStmt->close();
$conn->close();
?>