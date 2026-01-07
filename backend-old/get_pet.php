<?php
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

// Validate the request
if ($_SERVER['REQUEST_METHOD'] == 'GET') {
    // Check if ID parameter is provided
    if (!isset($_GET['id']) || empty($_GET['id'])) {
        echo json_encode(["success" => false, "message" => "Pet ID is required"]);
        exit();
    }
    
    $petId = $_GET['id'];
    
    // Sanitize input
    $petId = $conn->real_escape_string($petId);
    
    // Prepare SQL statement to get pet data
    $sql = "SELECT 
                id,
                profile_image,
                pet_name,
                species,
                breed,
                gender,
                date_of_birth,
                color,
                weight,
                microchip_number,
                date_registered,
                owner_first_name,
                owner_middle_name,
                owner_last_name,
                phone_number,
                email_address,
                qr_code
            FROM petlist
            WHERE id = ?";
    
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    
    // Bind parameters and execute
    $stmt->bind_param('s', $petId);
    $stmt->execute();
    $result = $stmt->get_result();
    
    if ($result->num_rows > 0) {
        $pet = $result->fetch_assoc();
        
        // Convert the profile image blob to base64 for frontend display
        if ($pet['profile_image']) {
            $pet['profile_image'] = base64_encode($pet['profile_image']);
        } else {
            $pet['profile_image'] = null;
        }
        
        // Optional: Get medical history for this pet
        $medicalHistory = [];
        
        // Check if medical_history table exists
        $tableCheckSql = "SHOW TABLES LIKE 'medical_history'";
        $tableResult = $conn->query($tableCheckSql);
        
        if ($tableResult && $tableResult->num_rows > 0) {
            $medicalSql = "SELECT * FROM medical_history WHERE pet_id = ? ORDER BY date_of_visit DESC";
            $medicalStmt = $conn->prepare($medicalSql);
            
            if ($medicalStmt) {
                $medicalStmt->bind_param('s', $petId);
                $medicalStmt->execute();
                $medicalResult = $medicalStmt->get_result();
                
                while ($row = $medicalResult->fetch_assoc()) {
                    $medicalHistory[] = $row;
                }
                
                $medicalStmt->close();
            }
        }
        
        echo json_encode([
            "success" => true, 
            "pet" => $pet,
            "medicalHistory" => $medicalHistory
        ]);
    } else {
        echo json_encode(["success" => false, "message" => "Pet not found"]);
    }
    
    $stmt->close();
} else {
    echo json_encode(["success" => false, "message" => "Invalid request method"]);
}

$conn->close();
?>