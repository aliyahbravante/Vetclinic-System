<?php
// get_typing_status.php - Check if someone is typing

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
    // Get data from GET request
    $sender_id = isset($_GET['sender_id']) ? $_GET['sender_id'] : null;
    $receiver_id = isset($_GET['receiver_id']) ? $_GET['receiver_id'] : null;
    
    // Validate input
    if (!$sender_id || !$receiver_id) {
        throw new Exception("Sender ID and Receiver ID are required");
    }
    
    // Check if typing status is recent (within last 3 seconds)
    $sql = "SELECT 
                is_typing,
                TIMESTAMPDIFF(SECOND, updated_at, NOW()) as seconds_ago
            FROM typing_status 
            WHERE user_id = ? AND receiver_id = ?";
    
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        throw new Exception("Prepare failed: " . $conn->error);
    }
    
    $stmt->bind_param("ss", $sender_id, $receiver_id);
    
    if (!$stmt->execute()) {
        throw new Exception("Execute failed: " . $stmt->error);
    }
    
    $result = $stmt->get_result();
    
    if ($result->num_rows > 0) {
        $row = $result->fetch_assoc();
        // Only consider someone typing if updated within last 3 seconds
        $is_typing = ($row['is_typing'] == 1 && $row['seconds_ago'] < 3) ? 1 : 0;
    } else {
        $is_typing = 0;
    }
    
    echo json_encode([
        "is_typing" => $is_typing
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