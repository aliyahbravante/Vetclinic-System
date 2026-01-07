<?php
// get_profile_image.php - Fetch pet owner profile images
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, Accept");
header("Content-Type: application/json; charset=UTF-8");

// Handle preflight requests
if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Only allow GET requests
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    echo json_encode(["success" => false, "message" => "Only GET method allowed"]);
    exit();
}

// Database connection
$servername = "localhost";
$username = "root";
$password = "";
$dbname = "capstone_animalandia";

try {
    $conn = new mysqli($servername, $username, $password, $dbname);
    
    if ($conn->connect_error) {
        throw new Exception("Database connection failed");
    }
    
    $conn->set_charset("utf8");
    
} catch (Exception $e) {
    error_log("Database connection error: " . $e->getMessage());
    echo json_encode(["success" => false, "message" => "Database connection failed"]);
    exit();
}

// Get owner ID from request
$owner_id = isset($_GET['owner_id']) ? (int)$_GET['owner_id'] : null;

if (!$owner_id) {
    echo json_encode(["success" => false, "message" => "Owner ID is required"]);
    exit();
}

try {
    // Get profile image data
    $sql = "SELECT 
                owner_id,
                has_profile_image,
                profile_image_type,
                profile_image
            FROM pet_owners 
            WHERE owner_id = ?";
    
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        throw new Exception("Prepare failed: " . $conn->error);
    }
    
    $stmt->bind_param('i', $owner_id);
    
    if (!$stmt->execute()) {
        throw new Exception("Execute failed: " . $stmt->error);
    }
    
    $result = $stmt->get_result();
    
    if ($result->num_rows === 0) {
        echo json_encode([
            "success" => false,
            "message" => "Owner not found"
        ]);
        exit();
    }
    
    $ownerData = $result->fetch_assoc();
    $stmt->close();
    
    // Prepare response
    $responseData = [
        "owner_id" => (int)$ownerData['owner_id'],
        "has_profile_image" => (bool)$ownerData['has_profile_image'],
        "profile_image_type" => $ownerData['profile_image_type'],
        "profile_image" => null
    ];
    
    // Get profile image if exists
    if ($ownerData['has_profile_image'] && $ownerData['profile_image']) {
        $responseData['profile_image'] = base64_encode($ownerData['profile_image']);
    }
    
    echo json_encode([
        "success" => true,
        "message" => "Profile image retrieved successfully",
        "has_profile_image" => $responseData['has_profile_image'],
        "profile_image_type" => $responseData['profile_image_type'],
        "profile_image" => $responseData['profile_image']
    ]);

} catch (Exception $e) {
    error_log("Get profile image error: " . $e->getMessage());
    
    echo json_encode([
        "success" => false,
        "message" => "An error occurred while retrieving profile image"
    ]);
}

$conn->close();
?>