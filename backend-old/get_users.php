<?php
// get_users.php - Get all users who have sent messages (for admin inbox)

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
    // Get all users who have sent or received messages
    $sql = "SELECT DISTINCT 
                u.user_id as id,
                CONCAT(u.firstname, ' ', u.lastname) as name,
                (SELECT m.message FROM messages m 
                 WHERE (m.sender_id = u.user_id AND m.receiver_id = 'admin') 
                    OR (m.sender_id = 'admin' AND m.receiver_id = u.user_id)
                 ORDER BY m.created_at DESC 
                 LIMIT 1) as last_message,
                (SELECT DATE_FORMAT(m.created_at, '%h:%i %p') 
                 FROM messages m 
                 WHERE (m.sender_id = u.user_id AND m.receiver_id = 'admin') 
                    OR (m.sender_id = 'admin' AND m.receiver_id = u.user_id)
                 ORDER BY m.created_at DESC 
                 LIMIT 1) as last_message_time,
                (SELECT COUNT(*) FROM messages 
                 WHERE sender_id = u.user_id AND receiver_id = 'admin' AND is_read = 0) as unread_count
            FROM users u
            INNER JOIN messages m 
            ON u.user_id = m.sender_id OR u.user_id = m.receiver_id
            WHERE m.sender_id = 'admin' OR m.receiver_id = 'admin'
            GROUP BY u.user_id
            ORDER BY last_message_time DESC";
    
    $result = $conn->query($sql);
    
    if (!$result) {
        throw new Exception("Query error: " . $conn->error);
    }
    
    $users = [];
    
    while ($row = $result->fetch_assoc()) {
        $users[] = $row;
    }
    
    echo json_encode($users);
    
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["error" => $e->getMessage()]);
} finally {
    $conn->close();
}
?>