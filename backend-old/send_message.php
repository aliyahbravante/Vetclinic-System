<?php
// send_message.php - Send a message from user to admin or admin to user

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
    // Get message data from POST request
    $sender_id = isset($_POST['sender_id']) ? $_POST['sender_id'] : null;
    $receiver_id = isset($_POST['receiver_id']) ? $_POST['receiver_id'] : null;
    $message = isset($_POST['message']) ? $_POST['message'] : null;
    $is_admin = isset($_POST['is_admin']) ? (int)$_POST['is_admin'] : 0;
    
    // Validate input
    if (!$sender_id || !$receiver_id || !$message) {
        throw new Exception("All fields are required");
    }
    
    // Prepare SQL statement
    $sql = "INSERT INTO messages (sender_id, receiver_id, message, is_admin) VALUES (?, ?, ?, ?)";
    
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        throw new Exception("Prepare failed: " . $conn->error);
    }
    
    $stmt->bind_param("sssi", $sender_id, $receiver_id, $message, $is_admin);
    
    if (!$stmt->execute()) {
        throw new Exception("Execute failed: " . $stmt->error);
    }
    
    $message_id = $stmt->insert_id;
    
    // Get the inserted message with formatted time
    $fetchSql = "SELECT 
                    message_id as id, 
                    sender_id, 
                    receiver_id, 
                    message, 
                    DATE_FORMAT(created_at, '%h:%i %p') as created_at,
                    is_admin
                 FROM messages 
                 WHERE message_id = ?";
    
    $fetchStmt = $conn->prepare($fetchSql);
    if (!$fetchStmt) {
        throw new Exception("Fetch prepare failed: " . $conn->error);
    }
    
    $fetchStmt->bind_param("i", $message_id);
    
    if (!$fetchStmt->execute()) {
        throw new Exception("Fetch execute failed: " . $fetchStmt->error);
    }
    
    $result = $fetchStmt->get_result();
    $message = $result->fetch_assoc();
    
    echo json_encode([
        "success" => true,
        "message" => "Message sent successfully",
        "data" => $message
    ]);
    
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["error" => $e->getMessage()]);
} finally {
    if (isset($stmt)) {
        $stmt->close();
    }
    if (isset($fetchStmt)) {
        $fetchStmt->close();
    }
    $conn->close();
}
?>