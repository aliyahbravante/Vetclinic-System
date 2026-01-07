<?php
// get_messages.php - Get messages between admin and a specific user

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
    // Get user_id from request
    $user_id = isset($_GET['user_id']) ? $_GET['user_id'] : null;
    
    if (!$user_id) {
        throw new Exception("User ID is required");
    }
    
    // Prepare SQL statement
    $sql = "SELECT 
                m.message_id as id,
                m.sender_id,
                m.receiver_id,
                m.message,
                DATE_FORMAT(m.created_at, '%h:%i %p') as created_at,
                m.is_admin
            FROM messages m
            WHERE (m.sender_id = ? AND m.receiver_id = 'admin')
               OR (m.sender_id = 'admin' AND m.receiver_id = ?)
            ORDER BY m.created_at ASC";
    
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        throw new Exception("Prepare failed: " . $conn->error);
    }
    
    $stmt->bind_param("ss", $user_id, $user_id);
    
    if (!$stmt->execute()) {
        throw new Exception("Execute failed: " . $stmt->error);
    }
    
    $result = $stmt->get_result();
    
    if (!$result) {
        throw new Exception("Result error: " . $stmt->error);
    }
    
    $messages = [];
    
    while ($row = $result->fetch_assoc()) {
        $messages[] = $row;
    }
    
    // Mark messages as read if user is admin
    if (isset($_GET['is_admin']) && $_GET['is_admin'] == 1) {
        $updateSql = "UPDATE messages 
                     SET is_read = 1 
                     WHERE sender_id = ? AND receiver_id = 'admin' AND is_read = 0";
        
        $updateStmt = $conn->prepare($updateSql);
        if ($updateStmt) {
            $updateStmt->bind_param("s", $user_id);
            $updateStmt->execute();
            $updateStmt->close();
        }
    } else {
        // Mark messages as read if user is not admin
        $updateSql = "UPDATE messages 
                     SET is_read = 1 
                     WHERE sender_id = 'admin' AND receiver_id = ? AND is_read = 0";
        
        $updateStmt = $conn->prepare($updateSql);
        if ($updateStmt) {
            $updateStmt->bind_param("s", $user_id);
            $updateStmt->execute();
            $updateStmt->close();
        }
    }
    
    echo json_encode($messages);
    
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