<?php
// message.php - Unified endpoint for chatbot message fetch/send

// Enable error reporting
error_reporting(E_ALL);
ini_set('display_errors', 1);

// CORS headers
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: POST, GET, OPTIONS, PUT, DELETE");
header("Access-Control-Allow-Headers: Content-Type, Authorization, Accept, X-Requested-With");
header("Access-Control-Max-Age: 3600");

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
if ($conn->connect_error) {
    http_response_code(500);
    echo json_encode(["success" => false, "error" => "Database connection failed: " . $conn->connect_error]);
    exit();
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    // Get conversations for admin
    if (isset($_GET['get_conversations'])) {
        $sql = "SELECT 
            m.sender_id AS id,
            m.sender_id AS name,
            (SELECT message FROM messages 
                WHERE (sender_id = m.sender_id AND receiver_id = 'admin') 
                   OR (sender_id = 'admin' AND receiver_id = m.sender_id)
                ORDER BY created_at DESC LIMIT 1) AS last_message,
            (SELECT created_at FROM messages 
                WHERE (sender_id = m.sender_id AND receiver_id = 'admin') 
                   OR (sender_id = 'admin' AND receiver_id = m.sender_id)
                ORDER BY created_at DESC LIMIT 1) AS last_message_time,
            (SELECT COUNT(*) FROM messages 
                WHERE sender_id = m.sender_id AND receiver_id = 'admin' AND is_read = 'no') AS unread_count
        FROM messages m
        WHERE m.sender_id != 'admin'
        GROUP BY m.sender_id
        ORDER BY last_message_time DESC";

        $result = $conn->query($sql);
        if (!$result) {
            echo json_encode(["success" => false, "error" => "SQL Error: " . $conn->error]);
            exit();
        }
        $conversations = [];
        while ($row = $result->fetch_assoc()) {
            $conversations[] = $row;
        }
        echo json_encode(["success" => true, "conversations" => $conversations]);
        exit();
    }

    // Fetch all messages between client and admin
    $sender_id = isset($_GET['sender_id']) ? $_GET['sender_id'] : null;
    $receiver_id = isset($_GET['receiver_id']) ? $_GET['receiver_id'] : null;

    if (!$sender_id || !$receiver_id) {
        echo json_encode(["success" => false, "error" => "sender_id and receiver_id are required"]);
        exit();
    }

    // Start transaction
    $conn->begin_transaction();

    try {
        // Mark all messages from the pet owner as read
        $update_sql = "UPDATE messages SET is_read = 'yes' WHERE sender_id = ? AND receiver_id = 'admin' AND is_read = 'no'";
        $update_stmt = $conn->prepare($update_sql);
        $update_stmt->bind_param("s", $receiver_id);
        $update_stmt->execute();
        $update_stmt->close();

        // Fetch all messages
        $sql = "SELECT message_id, sender_id, receiver_id, message, is_read, is_admin, is_edited, DATE_FORMAT(created_at, '%Y-%m-%dT%H:%i:%s') as created_at FROM messages WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?) ORDER BY created_at ASC";
        $stmt = $conn->prepare($sql);
        $stmt->bind_param("ssss", $sender_id, $receiver_id, $receiver_id, $sender_id);
        $stmt->execute();
        $result = $stmt->get_result();
        $messages = [];
        while ($row = $result->fetch_assoc()) {
            $messages[] = $row;
        }
        $stmt->close();

        // Commit transaction
        $conn->commit();

        echo json_encode(["success" => true, "messages" => $messages]);
    } catch (Exception $e) {
        // Rollback transaction on error
        $conn->rollback();
        echo json_encode(["success" => false, "error" => $e->getMessage()]);
    }
    exit();
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    // Send a message
    $contentType = isset($_SERVER["CONTENT_TYPE"]) ? trim($_SERVER["CONTENT_TYPE"]) : '';
    if (strpos($contentType, 'application/json') !== false) {
        $inputJSON = file_get_contents('php://input');
        $input = json_decode($inputJSON, true);
    } else {
        $input = $_POST;
    }

    // Handle message editing
    if (isset($input['edit_message']) && $input['edit_message']) {
        $message_id = $input['message_id'];
        $new_message = $input['message'];
        
        // Check if message is within 10 minutes
        $check_sql = "SELECT created_at, is_admin FROM messages WHERE message_id = ?";
        $check_stmt = $conn->prepare($check_sql);
        $check_stmt->bind_param("i", $message_id);
        $check_stmt->execute();
        $result = $check_stmt->get_result();
        $message = $result->fetch_assoc();
        
        if ($message) {
            // Parse the datetime string
            $message_time = DateTime::createFromFormat('Y-m-d H:i:s', $message['created_at']);
            $current_time = new DateTime();
            
            // Calculate the difference in minutes using timestamps
            $diff = $current_time->getTimestamp() - $message_time->getTimestamp();
            $minutes = floor($diff / 60);
            
            // Debug log
            error_log("Message time: " . $message_time->format('Y-m-d H:i:s'));
            error_log("Current time: " . $current_time->format('Y-m-d H:i:s'));
            error_log("Minutes difference: " . $minutes);
            
            // Only allow editing if within 10 minutes and is an admin message
            if ($minutes <= 10 && $message['is_admin'] === 'yes') {
                $sql = "UPDATE messages SET message = ?, is_edited = 'yes' WHERE message_id = ?";
                $stmt = $conn->prepare($sql);
                $stmt->bind_param("si", $new_message, $message_id);
                
                if ($stmt->execute()) {
                    echo json_encode(["success" => true, "message" => "Message updated successfully"]);
                } else {
                    echo json_encode(["success" => false, "error" => $stmt->error]);
                }
                $stmt->close();
            } else {
                echo json_encode(["success" => false, "error" => "Message can only be edited within 10 minutes and must be an admin message"]);
            }
        } else {
            echo json_encode(["success" => false, "error" => "Message not found"]);
        }
        exit();
    }

    // Handle message deletion
    if (isset($input['delete_message']) && $input['delete_message']) {
        $message_id = $input['message_id'];
        
        // First check if the message exists and is an admin message
        $check_sql = "SELECT is_admin FROM messages WHERE message_id = ?";
        $check_stmt = $conn->prepare($check_sql);
        $check_stmt->bind_param("i", $message_id);
        $check_stmt->execute();
        $result = $check_stmt->get_result();
        $message = $result->fetch_assoc();
        
        if ($message && $message['is_admin'] === 'yes') {
            $sql = "DELETE FROM messages WHERE message_id = ?";
            $stmt = $conn->prepare($sql);
            $stmt->bind_param("i", $message_id);
            
            if ($stmt->execute()) {
                echo json_encode(["success" => true, "message" => "Message deleted successfully"]);
            } else {
                echo json_encode(["success" => false, "error" => $stmt->error]);
            }
            $stmt->close();
        } else {
            echo json_encode(["success" => false, "error" => "Message not found or not authorized to delete"]);
        }
        exit();
    }

    // Handle marking messages as read
    if (isset($input['mark_read']) && $input['mark_read']) {
        $sender_id = $input['sender_id'];
        $receiver_id = $input['receiver_id'];
        
        $sql = "UPDATE messages SET is_read = 'yes' WHERE sender_id = ? AND receiver_id = ? AND is_read = 'no'";
        $stmt = $conn->prepare($sql);
        $stmt->bind_param("ss", $sender_id, $receiver_id);
        
        if ($stmt->execute()) {
            echo json_encode(["success" => true, "message" => "Messages marked as read"]);
        } else {
            echo json_encode(["success" => false, "error" => $stmt->error]);
        }
        $stmt->close();
        exit();
    }

    $sender_id = isset($input['sender_id']) ? $input['sender_id'] : null;
    $receiver_id = isset($input['receiver_id']) ? $input['receiver_id'] : null;
    $message = isset($input['message']) ? $input['message'] : null;
    $is_admin = isset($input['is_admin']) ? $input['is_admin'] : 'no';

    if (!$sender_id || !$receiver_id || !$message) {
        echo json_encode(["success" => false, "error" => "sender_id, receiver_id, and message are required"]);
        exit();
    }

    // Start transaction
    $conn->begin_transaction();

    try {
        // If this is an admin message, mark all previous messages from the pet owner as read
        if ($is_admin === 'yes') {
            $update_sql = "UPDATE messages SET is_read = 'yes' WHERE sender_id = ? AND receiver_id = 'admin' AND is_read = 'no'";
            $update_stmt = $conn->prepare($update_sql);
            $update_stmt->bind_param("s", $receiver_id);
            $update_stmt->execute();
            $update_stmt->close();
        }

        // Insert the new message
        $is_read = 'no';
        $sql = "INSERT INTO messages (sender_id, receiver_id, message, is_read, is_admin, created_at) VALUES (?, ?, ?, ?, ?, NOW())";
        $stmt = $conn->prepare($sql);
        $stmt->bind_param("sssss", $sender_id, $receiver_id, $message, $is_read, $is_admin);
        $stmt->execute();
        $message_id = $stmt->insert_id;
        $stmt->close();

        // Commit transaction
        $conn->commit();

        // Return the newly created message
        echo json_encode([
            "success" => true,
            "message" => "Message sent successfully",
            "data" => [
                'message_id' => $message_id,
                'sender_id' => $sender_id,
                'receiver_id' => $receiver_id,
                'message' => $message,
                'is_read' => $is_read,
                'is_admin' => $is_admin,
                'created_at' => date('Y-m-d H:i:s')
            ]
        ]);
    } catch (Exception $e) {
        // Rollback transaction on error
        $conn->rollback();
        echo json_encode(["success" => false, "error" => $e->getMessage()]);
    }
    exit();
}

if ($_SERVER['REQUEST_METHOD'] === 'PUT') {
    // Handle message editing
    $inputJSON = file_get_contents('php://input');
    $input = json_decode($inputJSON, true);
    
    if (!isset($input['message_id']) || !isset($input['message'])) {
        echo json_encode(["success" => false, "error" => "message_id and message are required"]);
        exit();
    }

    $message_id = $input['message_id'];
    $new_message = $input['message'];
    
    // Check if message is within 10 minutes
    $check_sql = "SELECT created_at, is_admin FROM messages WHERE message_id = ?";
    $check_stmt = $conn->prepare($check_sql);
    $check_stmt->bind_param("i", $message_id);
    $check_stmt->execute();
    $result = $check_stmt->get_result();
    $message = $result->fetch_assoc();
    
    if ($message) {
        // Parse the datetime string
        $message_time = DateTime::createFromFormat('Y-m-d H:i:s', $message['created_at']);
        $current_time = new DateTime();
        
        // Calculate the difference in minutes using timestamps
        $diff = $current_time->getTimestamp() - $message_time->getTimestamp();
        $minutes = floor($diff / 60);
        
        // Debug log
        error_log("Message time: " . $message_time->format('Y-m-d H:i:s'));
        error_log("Current time: " . $current_time->format('Y-m-d H:i:s'));
        error_log("Minutes difference: " . $minutes);
        
        // Only allow editing if within 10 minutes and is an admin message
        if ($minutes <= 10 && $message['is_admin'] === 'yes') {
            $sql = "UPDATE messages SET message = ?, is_edited = 'yes' WHERE message_id = ?";
            $stmt = $conn->prepare($sql);
            $stmt->bind_param("si", $new_message, $message_id);
            
            if ($stmt->execute()) {
                echo json_encode(["success" => true, "message" => "Message updated successfully"]);
            } else {
                echo json_encode(["success" => false, "error" => $stmt->error]);
            }
            $stmt->close();
        } else {
            echo json_encode([
                "success" => false, 
                "error" => "Message can only be edited within 10 minutes and must be an admin message",
                "debug" => [
                    "minutes" => $minutes,
                    "is_admin" => $message['is_admin'],
                    "message_time" => $message_time->format('Y-m-d H:i:s'),
                    "current_time" => $current_time->format('Y-m-d H:i:s')
                ]
            ]);
        }
    } else {
        echo json_encode(["success" => false, "error" => "Message not found"]);
    }
    exit();
}

if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
    // Handle message deletion
    $inputJSON = file_get_contents('php://input');
    error_log("DELETE request received. Raw input: " . $inputJSON);
    
    $input = json_decode($inputJSON, true);
    error_log("Decoded input: " . print_r($input, true));
    
    if (!isset($input['message_id'])) {
        error_log("Error: message_id not provided in DELETE request");
        echo json_encode(["success" => false, "error" => "message_id is required"]);
        exit();
    }

    $message_id = intval($input['message_id']); // Ensure message_id is an integer
    error_log("Attempting to delete message with ID: " . $message_id);
    
    // Check if the message exists
    $check_sql = "SELECT * FROM messages WHERE message_id = ?";
    $check_stmt = $conn->prepare($check_sql);
    $check_stmt->bind_param("i", $message_id);
    $check_stmt->execute();
    $result = $check_stmt->get_result();
    $message = $result->fetch_assoc();
    
    error_log("Message check result: " . print_r($message, true));
    
    if ($message) {
        // Delete the message
        $delete_sql = "DELETE FROM messages WHERE message_id = ?";
        $delete_stmt = $conn->prepare($delete_sql);
        $delete_stmt->bind_param("i", $message_id);
        
        if ($delete_stmt->execute()) {
            error_log("Message successfully deleted");
            echo json_encode([
                "success" => true, 
                "message" => "Message deleted successfully",
                "deleted_id" => $message_id
            ]);
        } else {
            error_log("Error deleting message: " . $delete_stmt->error);
            echo json_encode([
                "success" => false, 
                "error" => "Database error: " . $delete_stmt->error
            ]);
        }
        $delete_stmt->close();
    } else {
        error_log("Message not found with ID: " . $message_id);
        echo json_encode([
            "success" => false, 
            "error" => "Message not found with ID: " . $message_id
        ]);
    }
    exit();
}

// If not GET or POST
http_response_code(405);
echo json_encode(["success" => false, "error" => "Method not allowed"]);
$conn->close();
exit();
?>