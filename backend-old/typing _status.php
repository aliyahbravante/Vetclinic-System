<?php
// typing_status.php - Update typing status of user or admin

// Enable error reporting
error_reporting(E_ALL);
ini_set('display_errors', 1);

// CORS headers
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");

// Handle preflight requests
if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Check if request method is POST
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(["error" => "Method not allowed"]);
    exit();
}

// Database connection
$servername = "localhost";
$username = "root";
$password = "";
$dbname = "animalandia";

$conn = new mysqli($servername, $username, $password, $dbname);

// Check connection
if ($conn->connect_error) {
    http_response_code(500);
    echo json_encode(["error" => "Database connection failed: " . $conn->connect_error]);
    exit();
}

try {
    // Get data from POST request
    $user_id = isset($_POST['user_id']) ? $_POST['user_id'] : null;
    $receiver_id = isset($_POST['receiver_id']) ? $_POST['receiver_id'] : null;
    $is_typing = isset($_POST['is_typing']) ? (int)$_POST['is_typing'] : 0;
    
    // Validate input
    if (!$user_id || !$receiver_id) {
        throw new Exception("User ID and Receiver ID are required");
    }
    
    // Prepare SQL statement - INSERT or UPDATE if exists
    $sql = "INSERT INTO typing_status (user_id, receiver_id, is_typing) 
            VALUES (?, ?, ?)
            ON DUPLICATE KEY UPDATE is_typing = ?, updated_at = CURRENT_TIMESTAMP";
    
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        throw new Exception("Prepare failed: " . $conn->error);
    }
    
    $stmt->bind_param("ssii", $user_id, $receiver_id, $is_typing, $is_typing);
    
    if (!$stmt->execute()) {
        throw new Exception("Execute failed: " . $stmt->error);
    }
    
    echo json_encode([
        "success" => true,
        "message" => "Typing status updated"
    ]);
    
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["error" => $e->getMessage()]);
} finally {
    if (isset($stmt)) {
        $stmt->close();
    }
    $conn->close();
}
?>