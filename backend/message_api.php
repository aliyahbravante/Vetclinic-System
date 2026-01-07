<?php
// message_api.php - HOSTED VERSION
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// HOSTED DATABASE CREDENTIALS
$servername = "localhost";
$username = "u572625467_Animalandia_2";
$password = "AnimalandiaCapstone2";
$dbname = "u572625467_animalandia";

try {
    $pdo = new PDO("mysql:host=$servername;dbname=$dbname;charset=utf8mb4", $username, $password);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->exec("SET time_zone = '+08:00'");
    date_default_timezone_set('Asia/Manila');
} catch(PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'Database connection failed: ' . $e->getMessage()
    ]);
    exit();
}

function createTablesIfNeeded($pdo) {
    try {
        $pdo->exec("
            CREATE TABLE IF NOT EXISTS `conversations` (
                `conversation_id` varchar(50) NOT NULL,
                `owner_id` int(11) NOT NULL,
                `last_message` text,
                `last_message_time` timestamp NULL DEFAULT NULL,
                `last_sender_type` enum('owner','admin') DEFAULT NULL,
                `unread_count_admin` int(11) DEFAULT 0,
                `unread_count_owner` int(11) DEFAULT 0,
                `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
                `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
                PRIMARY KEY (`conversation_id`),
                KEY `idx_owner_id` (`owner_id`),
                KEY `idx_last_message_time` (`last_message_time`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        ");

        $pdo->exec("
            CREATE TABLE IF NOT EXISTS `messages` (
                `message_id` int(11) NOT NULL AUTO_INCREMENT,
                `conversation_id` varchar(50) NOT NULL,
                `owner_id` int(11) NOT NULL,
                `message` text NOT NULL,
                `sender_type` enum('owner','admin') NOT NULL,
                `is_read` enum('yes','no') DEFAULT 'no',
                `is_edited` enum('yes','no') DEFAULT 'no',
                `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
                `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
                PRIMARY KEY (`message_id`),
                KEY `idx_conversation_id` (`conversation_id`),
                KEY `idx_owner_id` (`owner_id`),
                KEY `idx_created_at` (`created_at`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        ");

        return true;
    } catch (Exception $e) {
        error_log("Error creating tables: " . $e->getMessage());
        return false;
    }
}

function generateConversationId($ownerId) {
    return "conv_" . $ownerId;
}

function getOwnerDetails($pdo, $ownerId) {
    $stmt = $pdo->prepare("
        SELECT owner_id, first_name, middle_name, last_name, email, phone_number 
        FROM pet_owners 
        WHERE owner_id = ?
    ");
    $stmt->execute([$ownerId]);
    return $stmt->fetch(PDO::FETCH_ASSOC);
}

function updateConversation($pdo, $conversationId, $ownerId, $lastMessage, $senderType) {
    try {
        $stmt = $pdo->prepare("SELECT conversation_id FROM conversations WHERE conversation_id = ?");
        $stmt->execute([$conversationId]);
        $exists = $stmt->fetch();

        if ($exists) {
            $unreadField = $senderType === 'owner' ? 'unread_count_admin' : 'unread_count_owner';
            $stmt = $pdo->prepare("
                UPDATE conversations 
                SET last_message = ?, 
                    last_message_time = NOW(), 
                    last_sender_type = ?,
                    $unreadField = $unreadField + 1,
                    updated_at = NOW()
                WHERE conversation_id = ?
            ");
            $stmt->execute([$lastMessage, $senderType, $conversationId]);
        } else {
            $unreadAdmin = $senderType === 'owner' ? 1 : 0;
            $unreadOwner = $senderType === 'admin' ? 1 : 0;
            
            $stmt = $pdo->prepare("
                INSERT INTO conversations 
                (conversation_id, owner_id, last_message, last_message_time, last_sender_type, unread_count_admin, unread_count_owner) 
                VALUES (?, ?, ?, NOW(), ?, ?, ?)
            ");
            $stmt->execute([$conversationId, $ownerId, $lastMessage, $senderType, $unreadAdmin, $unreadOwner]);
        }
        
        return true;
    } catch (Exception $e) {
        error_log("Error updating conversation: " . $e->getMessage());
        return false;
    }
}

function testConnection($pdo) {
    try {
        $stmt = $pdo->query("SELECT 1 as status, NOW() as server_time");
        $result = $stmt->fetch(PDO::FETCH_ASSOC);
        
        return [
            'success' => true,
            'message' => 'Web Chat API is working (Hosted)',
            'timestamp' => date('Y-m-d H:i:s'),
            'server_time' => $result['server_time'] ?? null,
            'timezone' => 'Asia/Manila (UTC+8)',
            'platform' => 'web',
            'environment' => 'hosted'
        ];
    } catch (Exception $e) {
        return [
            'success' => false,
            'message' => 'Database test failed: ' . $e->getMessage()
        ];
    }
}

function getConversations($pdo, $lastUpdateTime = null) {
    if ($lastUpdateTime) {
        $stmt = $pdo->prepare("
            SELECT 
                c.conversation_id,
                c.owner_id,
                CONCAT(p.first_name, ' ', p.last_name) as name,
                c.last_message,
                DATE_FORMAT(c.last_message_time, '%Y-%m-%d %H:%i:%s') as last_message_time,
                c.last_sender_type,
                c.unread_count_admin as unread_count,
                p.email,
                p.phone_number,
                DATE_FORMAT(c.updated_at, '%Y-%m-%d %H:%i:%s') as updated_at
            FROM conversations c
            JOIN pet_owners p ON c.owner_id = p.owner_id
            WHERE c.updated_at > ?
            ORDER BY c.last_message_time DESC
        ");
        $stmt->execute([$lastUpdateTime]);
    } else {
        $stmt = $pdo->prepare("
            SELECT 
                c.conversation_id,
                c.owner_id,
                CONCAT(p.first_name, ' ', p.last_name) as name,
                c.last_message,
                DATE_FORMAT(c.last_message_time, '%Y-%m-%d %H:%i:%s') as last_message_time,
                c.last_sender_type,
                c.unread_count_admin as unread_count,
                p.email,
                p.phone_number,
                DATE_FORMAT(c.updated_at, '%Y-%m-%d %H:%i:%s') as updated_at
            FROM conversations c
            JOIN pet_owners p ON c.owner_id = p.owner_id
            ORDER BY c.last_message_time DESC
        ");
        $stmt->execute();
    }
    
    return $stmt->fetchAll(PDO::FETCH_ASSOC);
}

function getMessages($pdo, $ownerId, $lastMessageId = null) {
    $conversationId = generateConversationId($ownerId);
    
    if ($lastMessageId) {
        $stmt = $pdo->prepare("
            SELECT 
                m.message_id,
                m.message,
                m.sender_type,
                m.is_read,
                m.is_edited,
                DATE_FORMAT(m.created_at, '%Y-%m-%d %H:%i:%s') as created_at
            FROM messages m
            WHERE m.conversation_id = ? AND m.message_id > ?
            ORDER BY m.created_at ASC
        ");
        $stmt->execute([$conversationId, $lastMessageId]);
    } else {
        $stmt = $pdo->prepare("
            SELECT 
                m.message_id,
                m.message,
                m.sender_type,
                m.is_read,
                m.is_edited,
                DATE_FORMAT(m.created_at, '%Y-%m-%d %H:%i:%s') as created_at
            FROM messages m
            WHERE m.conversation_id = ?
            ORDER BY m.created_at ASC
        ");
        $stmt->execute([$conversationId]);
    }
    
    return $stmt->fetchAll(PDO::FETCH_ASSOC);
}

createTablesIfNeeded($pdo);

$method = $_SERVER['REQUEST_METHOD'];
$request = $_REQUEST;

try {
    switch ($method) {
        case 'GET':
            if (isset($request['test'])) {
                echo json_encode(testConnection($pdo));
                
            } elseif (isset($request['conversations'])) {
                $lastUpdateTime = isset($request['last_update']) ? $request['last_update'] : null;
                
                $conversations = getConversations($pdo, $lastUpdateTime);

                $transformedConversations = [];
                foreach ($conversations as $conv) {
                    $transformedConversations[] = [
                        'id' => (int)$conv['owner_id'],
                        'name' => $conv['name'],
                        'email' => $conv['email'],
                        'phone' => $conv['phone_number'],
                        'last_message' => $conv['last_message'] ?: 'No message',
                        'last_message_time' => $conv['last_message_time'],
                        'last_sender' => $conv['last_sender_type'] === 'admin' ? 'admin' : 'pet_owner',
                        'unread_count' => (int)$conv['unread_count'],
                        'updated_at' => $conv['updated_at']
                    ];
                }

                $stmt = $pdo->query("SELECT DATE_FORMAT(NOW(), '%Y-%m-%d %H:%i:%s') as server_time");
                $serverTime = $stmt->fetch(PDO::FETCH_ASSOC)['server_time'];

                echo json_encode([
                    'success' => true,
                    'conversations' => $transformedConversations,
                    'has_updates' => !empty($transformedConversations) && $lastUpdateTime !== null,
                    'server_time' => $serverTime,
                    'total_conversations' => count($transformedConversations)
                ]);

            } elseif (isset($request['messages']) && isset($request['owner_id'])) {
                $ownerId = $request['owner_id'];
                $lastMessageId = isset($request['last_message_id']) ? (int)$request['last_message_id'] : null;

                $owner = getOwnerDetails($pdo, $ownerId);
                if (!$owner) {
                    throw new Exception('Owner not found');
                }

                $messages = getMessages($pdo, $ownerId, $lastMessageId);

                $transformedMessages = [];
                foreach ($messages as $msg) {
                    $transformedMessages[] = [
                        'message_id' => (int)$msg['message_id'],
                        'message' => $msg['message'],
                        'created_at' => $msg['created_at'],
                        'is_admin' => $msg['sender_type'] === 'admin' ? 'yes' : 'no',
                        'is_edited' => $msg['is_edited'],
                        'is_read' => $msg['is_read']
                    ];
                }

                $currentLastMessageId = $lastMessageId;
                if (!empty($transformedMessages)) {
                    $currentLastMessageId = $transformedMessages[count($transformedMessages) - 1]['message_id'];
                }

                echo json_encode([
                    'success' => true,
                    'messages' => $transformedMessages,
                    'owner' => [
                        'name' => $owner['first_name'] . ' ' . $owner['last_name'],
                        'email' => $owner['email'],
                        'phone' => $owner['phone_number']
                    ],
                    'count' => count($transformedMessages),
                    'last_message_id' => $currentLastMessageId,
                    'has_new_messages' => !empty($transformedMessages) && $lastMessageId !== null
                ]);

            } else {
                echo json_encode([
                    'success' => false,
                    'message' => 'Invalid GET request'
                ]);
            }
            break;

        case 'POST':
            $input = json_decode(file_get_contents('php://input'), true);
            
            if (!isset($input['owner_id']) || !isset($input['message'])) {
                throw new Exception('Missing required fields: owner_id, message');
            }

            $ownerId = $input['owner_id'];
            $message = trim($input['message']);
            $senderType = 'admin';
            $conversationId = generateConversationId($ownerId);

            $owner = getOwnerDetails($pdo, $ownerId);
            if (!$owner) {
                throw new Exception('Owner not found');
            }

            if (empty($message)) {
                throw new Exception('Message cannot be empty');
            }

            if (strlen($message) > 1000) {
                throw new Exception('Message too long');
            }

            $pdo->beginTransaction();
            
            try {
                $stmt = $pdo->prepare("
                    INSERT INTO messages (conversation_id, owner_id, message, sender_type) 
                    VALUES (?, ?, ?, ?)
                ");
                $stmt->execute([$conversationId, $ownerId, $message, $senderType]);
                $messageId = $pdo->lastInsertId();

                updateConversation($pdo, $conversationId, $ownerId, $message, $senderType);
                
                $pdo->commit();
                
            } catch (Exception $e) {
                $pdo->rollBack();
                throw $e;
            }

            $stmt = $pdo->prepare("
                SELECT 
                    message_id,
                    message,
                    DATE_FORMAT(created_at, '%Y-%m-%d %H:%i:%s') as created_at,
                    is_edited
                FROM messages
                WHERE message_id = ?
            ");
            $stmt->execute([$messageId]);
            $newMessage = $stmt->fetch(PDO::FETCH_ASSOC);

            echo json_encode([
                'success' => true,
                'message' => 'Message sent successfully',
                'data' => [
                    'message_id' => (int)$newMessage['message_id'],
                    'message' => $newMessage['message'],
                    'created_at' => $newMessage['created_at'],
                    'is_admin' => 'yes',
                    'is_edited' => $newMessage['is_edited']
                ]
            ]);
            break;

        case 'PUT':
            $input = json_decode(file_get_contents('php://input'), true);

            if (isset($input['mark_read']) && isset($input['owner_id'])) {
                $ownerId = $input['owner_id'];
                $conversationId = generateConversationId($ownerId);

                $stmt = $pdo->prepare("
                    UPDATE messages 
                    SET is_read = 'yes' 
                    WHERE conversation_id = ? AND sender_type = 'owner' AND is_read = 'no'
                ");
                $stmt->execute([$conversationId]);

                $stmt = $pdo->prepare("
                    UPDATE conversations 
                    SET unread_count_admin = 0 
                    WHERE conversation_id = ?
                ");
                $stmt->execute([$conversationId]);

                echo json_encode([
                    'success' => true,
                    'message' => 'Messages marked as read'
                ]);

            } elseif (isset($input['message_id']) && isset($input['message'])) {
                $messageId = (int)$input['message_id'];
                $newMessage = trim($input['message']);

                if (empty($newMessage)) {
                    throw new Exception('Message cannot be empty');
                }

                if (strlen($newMessage) > 1000) {
                    throw new Exception('Message too long');
                }

                $stmt = $pdo->prepare("
                    SELECT sender_type, created_at 
                    FROM messages 
                    WHERE message_id = ?
                ");
                $stmt->execute([$messageId]);
                $messageData = $stmt->fetch(PDO::FETCH_ASSOC);

                if (!$messageData) {
                    throw new Exception('Message not found');
                }

                if ($messageData['sender_type'] === 'admin') {
                    $messageTime = strtotime($messageData['created_at']);
                    $currentTime = time();
                    $diffMinutes = ($currentTime - $messageTime) / 60;

                    if ($diffMinutes > 10) {
                        throw new Exception('Admin messages can only be edited within 10 minutes');
                    }
                } else {
                    throw new Exception('Cannot edit owner messages from admin panel');
                }

                $stmt = $pdo->prepare("
                    UPDATE messages 
                    SET message = ?, is_edited = 'yes' 
                    WHERE message_id = ?
                ");
                $stmt->execute([$newMessage, $messageId]);

                echo json_encode([
                    'success' => true,
                    'message' => 'Message updated successfully'
                ]);

            } else {
                throw new Exception('Invalid PUT request');
            }
            break;

        case 'DELETE':
            if (isset($request['message_id'])) {
                $messageId = (int)$request['message_id'];

                $stmt = $pdo->prepare("
                    SELECT sender_type 
                    FROM messages 
                    WHERE message_id = ?
                ");
                $stmt->execute([$messageId]);
                $messageData = $stmt->fetch(PDO::FETCH_ASSOC);

                if (!$messageData) {
                    throw new Exception('Message not found');
                }

                $stmt = $pdo->prepare("DELETE FROM messages WHERE message_id = ?");
                $stmt->execute([$messageId]);

                echo json_encode([
                    'success' => true,
                    'message' => 'Message deleted successfully'
                ]);

            } else {
                throw new Exception('Message ID required');
            }
            break;

        default:
            throw new Exception('Method not allowed');
    }

} catch (Exception $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'message' => $e->getMessage(),
        'platform' => 'web',
        'environment' => 'hosted'
    ]);
}
?>