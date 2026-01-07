<?php
// notification_api.php - HOSTED VERSION - Admin notification system with AUTO-DETECTION
error_reporting(E_ALL);
ini_set('display_errors', 1);
ini_set('log_errors', 1);
ini_set('memory_limit', '512M');

ob_start();

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// HOSTED DATABASE CREDENTIALS
$host = "localhost";
$username = "u572625467_Animalandia_2";
$password = "AnimalandiaCapstone2";
$database = "u572625467_animalandia";

function sendResponse($success, $message, $data = null) {
    if (ob_get_level()) {
        ob_clean();
    }
    
    $response = [
        "success" => $success,
        "message" => $message,
        "timestamp" => date('Y-m-d H:i:s')
    ];
    
    if ($data !== null) {
        if (is_array($data)) {
            $response = array_merge($response, $data);
        } else {
            $response["data"] = $data;
        }
    }
    
    http_response_code($success ? 200 : 400);
    echo json_encode($response, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    exit();
}

function logError($message, $context = null) {
    $logMessage = date('[Y-m-d H:i:s] NOTIFICATION_API: ') . $message;
    if ($context) {
        $logMessage .= ' - Context: ' . json_encode($context);
    }
    error_log($logMessage);
}

function createConnection() {
    global $host, $username, $password, $database;
    
    try {
        $conn = new mysqli($host, $username, $password);
        
        if ($conn->connect_error) {
            throw new Exception("MySQL connection failed: " . $conn->connect_error);
        }
        
        if (!$conn->set_charset("utf8mb4")) {
            logError("Warning: Error setting charset: " . $conn->error);
        }
        
        // Database should already exist in hosted environment
        if (!$conn->select_db($database)) {
            throw new Exception("Error selecting database: " . $conn->error);
        }
        
        ensureTablesExist($conn);
        return $conn;
        
    } catch (Exception $e) {
        throw new Exception("Database connection failed: " . $e->getMessage());
    }
}

function ensureTablesExist($conn) {
    try {
        // Create admin_notifications table
        $notificationsSql = "CREATE TABLE IF NOT EXISTS `admin_notifications` (
            `notification_id` int(11) NOT NULL AUTO_INCREMENT,
            `type` enum('appointment','chat','system') NOT NULL DEFAULT 'appointment',
            `title` varchar(255) NOT NULL,
            `message` text NOT NULL,
            `appointment_id` int(11) DEFAULT NULL,
            `pet_id` int(11) DEFAULT NULL,
            `pet_name` varchar(100) DEFAULT NULL,
            `pet_owner_name` varchar(200) DEFAULT NULL,
            `appointment_date` date DEFAULT NULL,
            `appointment_time` varchar(50) DEFAULT NULL,
            `appointment_status` enum('Pending','Approved','Cancelled','Completed') DEFAULT 'Pending',
            `is_read` enum('yes','no') DEFAULT 'no',
            `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
            `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (`notification_id`),
            KEY `idx_appointment_id` (`appointment_id`),
            KEY `idx_type` (`type`),
            KEY `idx_is_read` (`is_read`),
            KEY `idx_created_at` (`created_at`),
            KEY `idx_appointment_status` (`appointment_status`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
        
        if (!$conn->query($notificationsSql)) {
            logError("Warning: Failed to create admin_notifications table", $conn->error);
        }
        
    } catch (Exception $e) {
        logError("Error ensuring tables exist", $e->getMessage());
    }
}

// AUTO-DETECT and sync pending appointments with notifications
function syncPendingAppointments($conn) {
    try {
        // Find all pending appointments that don't have notifications yet
        $sql = "
            SELECT 
                a.appointment_id,
                a.pet_id,
                a.appointment_date,
                a.appointment_time,
                a.status,
                p.pet_name,
                CONCAT(po.first_name, ' ', po.last_name) as pet_owner_name,
                GROUP_CONCAT(DISTINCT aps.service_name SEPARATOR ', ') as services
            FROM appointments a
            JOIN pets p ON a.pet_id = p.pet_id
            JOIN pet_owners po ON a.pet_owner_id = po.owner_id
            LEFT JOIN appointment_services aps ON a.appointment_id = aps.appointment_id
            WHERE a.status = 'Pending'
            AND NOT EXISTS (
                SELECT 1 FROM admin_notifications an 
                WHERE an.appointment_id = a.appointment_id 
                AND an.is_read = 'no'
            )
            GROUP BY a.appointment_id
        ";
        
        $result = $conn->query($sql);
        
        if ($result && $result->num_rows > 0) {
            $currentTime = date('Y-m-d H:i:s');
            $createdCount = 0;
            
            while ($row = $result->fetch_assoc()) {
                $title = "New Appointment Request";
                $message = "New appointment for " . $row['pet_name'] . 
                          " scheduled on " . date('F j, Y', strtotime($row['appointment_date'])) . 
                          " at " . $row['appointment_time'];
                
                $stmt = $conn->prepare("
                    INSERT INTO admin_notifications (
                        type, title, message, appointment_id, pet_id, pet_name, 
                        pet_owner_name, appointment_date, appointment_time, 
                        appointment_status, is_read, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'no', ?, ?)
                ");
                
                $type = 'appointment';
                $status = 'Pending';
                
                $stmt->bind_param("sssiisssssss", 
                    $type, $title, $message, 
                    $row['appointment_id'], $row['pet_id'], $row['pet_name'],
                    $row['pet_owner_name'], $row['appointment_date'], $row['appointment_time'], 
                    $status, $currentTime, $currentTime
                );
                
                if ($stmt->execute()) {
                    $createdCount++;
                    logError("Auto-created notification for pending appointment", [
                        "appointment_id" => $row['appointment_id'],
                        "pet_name" => $row['pet_name']
                    ]);
                }
                $stmt->close();
            }
            
            if ($createdCount > 0) {
                logError("Synced pending appointments", ["created" => $createdCount]);
            }
        }
        
    } catch (Exception $e) {
        logError("Error syncing pending appointments", $e->getMessage());
    }
}

$method = $_SERVER['REQUEST_METHOD'];

// GET - Retrieve admin notifications with AUTO-SYNC
if ($method === 'GET' && !isset($_GET['id'])) {
    $conn = null;
    try {
        $conn = createConnection();
        
        // FIRST: Auto-detect and create notifications for any pending appointments
        syncPendingAppointments($conn);
        
        $filter = "";
        $params = [];
        $types = "";
        
        // Filter by type
        if (isset($_GET['type'])) {
            $filter .= ($filter ? " AND " : " WHERE ") . "an.type = ?";
            $params[] = $_GET['type'];
            $types .= "s";
        }
        
        // Filter by read status
        if (isset($_GET['is_read'])) {
            $filter .= ($filter ? " AND " : " WHERE ") . "an.is_read = ?";
            $params[] = $_GET['is_read'];
            $types .= "s";
        }
        
        // Filter by appointment status
        if (isset($_GET['appointment_status'])) {
            $filter .= ($filter ? " AND " : " WHERE ") . "an.appointment_status = ?";
            $params[] = $_GET['appointment_status'];
            $types .= "s";
        }
        
        // Get notifications with full appointment details
        $sql = "
            SELECT 
                an.*,
                a.status as current_appointment_status,
                a.total_price,
                a.total_duration,
                a.notes
            FROM admin_notifications an
            LEFT JOIN appointments a ON an.appointment_id = a.appointment_id
            $filter
            ORDER BY an.created_at DESC
            LIMIT 100
        ";
        
        if (!empty($params)) {
            $stmt = $conn->prepare($sql);
            $stmt->bind_param($types, ...$params);
            $stmt->execute();
            $result = $stmt->get_result();
        } else {
            $result = $conn->query($sql);
        }
        
        if (!$result) {
            throw new Exception("Query failed: " . $conn->error);
        }
        
        $notifications = [];
        while ($row = $result->fetch_assoc()) {
            // Update appointment status if it has changed
            if ($row['appointment_id'] && 
                $row['current_appointment_status'] && 
                $row['appointment_status'] !== $row['current_appointment_status']) {
                
                $updateStmt = $conn->prepare("
                    UPDATE admin_notifications 
                    SET appointment_status = ? 
                    WHERE notification_id = ?
                ");
                $updateStmt->bind_param("si", 
                    $row['current_appointment_status'], 
                    $row['notification_id']
                );
                $updateStmt->execute();
                $updateStmt->close();
                
                $row['appointment_status'] = $row['current_appointment_status'];
            }
            
            $notifications[] = [
                'notification_id' => (int)$row['notification_id'],
                'type' => $row['type'],
                'title' => $row['title'],
                'message' => $row['message'],
                'appointment_id' => $row['appointment_id'] ? (int)$row['appointment_id'] : null,
                'pet_id' => $row['pet_id'] ? (int)$row['pet_id'] : null,
                'pet_name' => $row['pet_name'],
                'pet_owner_name' => $row['pet_owner_name'],
                'appointment_date' => $row['appointment_date'],
                'appointment_time' => $row['appointment_time'],
                'appointment_status' => $row['appointment_status'],
                'total_price' => $row['total_price'] ? (float)$row['total_price'] : null,
                'total_duration' => $row['total_duration'] ? (int)$row['total_duration'] : null,
                'notes' => $row['notes'],
                'is_read' => $row['is_read'],
                'created_at' => $row['created_at'],
                'updated_at' => $row['updated_at']
            ];
        }
        
        $conn->close();
        
        sendResponse(true, "Notifications retrieved successfully", [
            "notifications" => $notifications,
            "count" => count($notifications)
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("GET notifications error", $e->getMessage());
        sendResponse(false, "Failed to retrieve notifications: " . $e->getMessage());
    }
}

// GET - Retrieve single notification
if ($method === 'GET' && isset($_GET['id'])) {
    $conn = null;
    try {
        $notificationId = intval($_GET['id']);
        if ($notificationId <= 0) {
            sendResponse(false, "Invalid notification ID");
        }
        
        $conn = createConnection();
        
        $sql = "
            SELECT 
                an.*,
                a.status as current_appointment_status,
                a.total_price,
                a.total_duration,
                a.notes
            FROM admin_notifications an
            LEFT JOIN appointments a ON an.appointment_id = a.appointment_id
            WHERE an.notification_id = ?
        ";
        
        $stmt = $conn->prepare($sql);
        $stmt->bind_param("i", $notificationId);
        $stmt->execute();
        $result = $stmt->get_result();
        
        if ($result->num_rows === 0) {
            $stmt->close();
            $conn->close();
            sendResponse(false, "Notification not found");
        }
        
        $row = $result->fetch_assoc();
        $stmt->close();
        $conn->close();
        
        $notification = [
            'notification_id' => (int)$row['notification_id'],
            'type' => $row['type'],
            'title' => $row['title'],
            'message' => $row['message'],
            'appointment_id' => $row['appointment_id'] ? (int)$row['appointment_id'] : null,
            'pet_id' => $row['pet_id'] ? (int)$row['pet_id'] : null,
            'pet_name' => $row['pet_name'],
            'pet_owner_name' => $row['pet_owner_name'],
            'appointment_date' => $row['appointment_date'],
            'appointment_time' => $row['appointment_time'],
            'appointment_status' => $row['appointment_status'],
            'total_price' => $row['total_price'] ? (float)$row['total_price'] : null,
            'total_duration' => $row['total_duration'] ? (int)$row['total_duration'] : null,
            'notes' => $row['notes'],
            'is_read' => $row['is_read'],
            'created_at' => $row['created_at'],
            'updated_at' => $row['updated_at']
        ];
        
        sendResponse(true, "Notification retrieved successfully", [
            "notification" => $notification
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("GET notification error", $e->getMessage());
        sendResponse(false, "Failed to retrieve notification: " . $e->getMessage());
    }
}

// POST - Create admin notification
if ($method === 'POST') {
    $conn = null;
    try {
        $rawInput = file_get_contents('php://input');
        
        if (empty($rawInput)) {
            sendResponse(false, "No data received in request body");
        }
        
        $data = json_decode($rawInput, true);
        if (json_last_error() !== JSON_ERROR_NONE) {
            sendResponse(false, "Invalid JSON data: " . json_last_error_msg());
        }
        
        // Validate required fields
        if (!isset($data['title']) || !isset($data['message'])) {
            sendResponse(false, "Title and message are required");
        }
        
        $conn = createConnection();
        $currentTime = date('Y-m-d H:i:s');
        
        $type = isset($data['type']) ? $data['type'] : 'appointment';
        $title = $data['title'];
        $message = $data['message'];
        $appointmentId = isset($data['appointment_id']) ? intval($data['appointment_id']) : null;
        $petId = isset($data['pet_id']) ? intval($data['pet_id']) : null;
        $petName = isset($data['pet_name']) ? $data['pet_name'] : null;
        $petOwnerName = isset($data['pet_owner_name']) ? $data['pet_owner_name'] : null;
        $appointmentDate = isset($data['appointment_date']) ? $data['appointment_date'] : null;
        $appointmentTime = isset($data['appointment_time']) ? $data['appointment_time'] : null;
        $appointmentStatus = isset($data['appointment_status']) ? $data['appointment_status'] : 'Pending';
        
        $stmt = $conn->prepare("
            INSERT INTO admin_notifications (
                type, title, message, appointment_id, pet_id, pet_name, 
                pet_owner_name, appointment_date, appointment_time, 
                appointment_status, is_read, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'no', ?, ?)
        ");
        
        $stmt->bind_param("sssiisssssss", 
            $type, $title, $message, $appointmentId, $petId, $petName,
            $petOwnerName, $appointmentDate, $appointmentTime, 
            $appointmentStatus, $currentTime, $currentTime
        );
        
        if (!$stmt->execute()) {
            throw new Exception("Failed to create notification: " . $stmt->error);
        }
        
        $notificationId = $conn->insert_id;
        $stmt->close();
        $conn->close();
        
        logError("Admin notification created", ["id" => $notificationId]);
        
        sendResponse(true, "Notification created successfully", [
            "notification_id" => $notificationId
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("POST notification error", $e->getMessage());
        sendResponse(false, "Failed to create notification: " . $e->getMessage());
    }
}

// PUT - Update notification (mark as read or update status)
if ($method === 'PUT') {
    $conn = null;
    try {
        if (!isset($_GET['id'])) {
            sendResponse(false, "Notification ID is required for update");
        }
        
        $notificationId = intval($_GET['id']);
        if ($notificationId <= 0) {
            sendResponse(false, "Invalid notification ID");
        }
        
        $rawInput = file_get_contents('php://input');
        
        if (empty($rawInput)) {
            sendResponse(false, "No data received in request body");
        }
        
        $data = json_decode($rawInput, true);
        if (json_last_error() !== JSON_ERROR_NONE) {
            sendResponse(false, "Invalid JSON data: " . json_last_error_msg());
        }
        
        $conn = createConnection();
        
        // Check if notification exists
        $checkStmt = $conn->prepare("
            SELECT notification_id FROM admin_notifications WHERE notification_id = ?
        ");
        $checkStmt->bind_param("i", $notificationId);
        $checkStmt->execute();
        $result = $checkStmt->get_result();
        
        if ($result->num_rows === 0) {
            $checkStmt->close();
            $conn->close();
            sendResponse(false, "Notification not found");
        }
        $checkStmt->close();
        
        $currentTime = date('Y-m-d H:i:s');
        
        // Update is_read status
        if (isset($data['is_read'])) {
            $isRead = $data['is_read'];
            
            $stmt = $conn->prepare("
                UPDATE admin_notifications 
                SET is_read = ?, updated_at = ? 
                WHERE notification_id = ?
            ");
            $stmt->bind_param("ssi", $isRead, $currentTime, $notificationId);
            
            if (!$stmt->execute()) {
                throw new Exception("Failed to update notification: " . $stmt->error);
            }
            
            $stmt->close();
            $conn->close();
            
            logError("Notification updated", ["id" => $notificationId, "is_read" => $isRead]);
            
            sendResponse(true, "Notification marked as " . ($isRead === 'yes' ? 'read' : 'unread'), [
                "notification_id" => $notificationId,
                "is_read" => $isRead
            ]);
        }
        
        // Update appointment status
        if (isset($data['appointment_status'])) {
            $appointmentStatus = $data['appointment_status'];
            
            $stmt = $conn->prepare("
                UPDATE admin_notifications 
                SET appointment_status = ?, updated_at = ? 
                WHERE notification_id = ?
            ");
            $stmt->bind_param("ssi", $appointmentStatus, $currentTime, $notificationId);
            
            if (!$stmt->execute()) {
                throw new Exception("Failed to update notification: " . $stmt->error);
            }
            
            $stmt->close();
            $conn->close();
            
            sendResponse(true, "Notification appointment status updated", [
                "notification_id" => $notificationId,
                "appointment_status" => $appointmentStatus
            ]);
        }
        
        $conn->close();
        sendResponse(false, "No valid update fields provided");
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("PUT notification error", $e->getMessage());
        sendResponse(false, "Failed to update notification: " . $e->getMessage());
    }
}

// DELETE - Delete notification
if ($method === 'DELETE') {
    $conn = null;
    try {
        if (!isset($_GET['id'])) {
            sendResponse(false, "Notification ID is required for deletion");
        }
        
        $notificationId = intval($_GET['id']);
        if ($notificationId <= 0) {
            sendResponse(false, "Invalid notification ID");
        }
        
        $conn = createConnection();
        
        // Check if notification exists
        $checkStmt = $conn->prepare("
            SELECT notification_id FROM admin_notifications WHERE notification_id = ?
        ");
        $checkStmt->bind_param("i", $notificationId);
        $checkStmt->execute();
        $result = $checkStmt->get_result();
        
        if ($result->num_rows === 0) {
            $checkStmt->close();
            $conn->close();
            sendResponse(false, "Notification not found");
        }
        $checkStmt->close();
        
        // Delete notification
        $stmt = $conn->prepare("DELETE FROM admin_notifications WHERE notification_id = ?");
        $stmt->bind_param("i", $notificationId);
        
        if (!$stmt->execute()) {
            throw new Exception("Failed to delete notification: " . $stmt->error);
        }
        
        $stmt->close();
        $conn->close();
        
        logError("Notification deleted", ["id" => $notificationId]);
        
        sendResponse(true, "Notification deleted successfully", [
            "notification_id" => $notificationId
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("DELETE notification error", $e->getMessage());
        sendResponse(false, "Failed to delete notification: " . $e->getMessage());
    }
}

if (!in_array($method, ['GET', 'POST', 'PUT', 'DELETE'])) {
    sendResponse(false, "Method '$method' not implemented");
}

sendResponse(false, "Invalid request");
?>