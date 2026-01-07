<?php
// pet_api.php - UPDATED: Removed microchip_number, renamed product_id to qr_id, added uid
error_reporting(E_ALL);
ini_set('display_errors', 0);
ini_set('log_errors', 1);
ini_set('memory_limit', '256M');
ini_set('max_execution_time', 300);

while (ob_get_level()) {
    ob_end_clean();
}
ob_start();

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Change these lines:
$host = "localhost";
$username = "u572625467_Animalandia_2";
$password = "AnimalandiaCapstone2";
$database = "u572625467_animalandia";

function sendResponse($success, $message, $data = null) {
    while (ob_get_level()) {
        ob_end_clean();
    }
    
    $response = [
        "success" => $success,
        "message" => $message,
        "timestamp" => date('Y-m-d H:i:s')
    ];
    
    if ($data !== null) {
        $response = array_merge($response, $data);
    }
    
    http_response_code($success ? 200 : 400);
    echo json_encode($response, JSON_UNESCAPED_UNICODE);
    exit();
}

function logError($message, $context = null) {
    $logMessage = date('[Y-m-d H:i:s] PET_API: ') . $message;
    if ($context) {
        $logMessage .= ' - Context: ' . json_encode($context);
    }
    error_log($logMessage);
}

function processImageForStorage($imageData) {
    if (empty($imageData)) {
        return null;
    }
    
    if (strpos($imageData, 'data:image/') === 0) {
        $dataParts = explode(',', $imageData, 2);
        if (count($dataParts) === 2) {
            $base64Data = $dataParts[1];
            $binaryData = base64_decode($base64Data);
            
            if ($binaryData !== false && strlen($binaryData) > 0) {
                return $binaryData;
            }
        }
    }
    
    return null;
}

function processImageForDisplay($binaryData) {
    if (empty($binaryData)) {
        return '/pet.png';
    }
    
    if (is_resource($binaryData)) {
        $binaryData = stream_get_contents($binaryData);
    }
    
    if (empty($binaryData)) {
        return '/pet.png';
    }
    
    if (strpos($binaryData, 'data:image/') === 0) {
        return $binaryData;
    }
    
    $imageType = 'jpeg';
    $header = substr($binaryData, 0, 20);
    
    if (strpos($header, "\xFF\xD8\xFF") === 0) {
        $imageType = 'jpeg';
    } elseif (strpos($header, "\x89PNG\r\n\x1A\n") === 0) {
        $imageType = 'png';
    } elseif (strpos($header, "GIF87a") === 0 || strpos($header, "GIF89a") === 0) {
        $imageType = 'gif';
    } elseif (strpos($header, "RIFF") === 0 && strpos($header, "WEBP") !== false) {
        $imageType = 'webp';
    }
    
    $base64 = base64_encode($binaryData);
    $dataUrl = "data:image/{$imageType};base64,{$base64}";
    
    return $dataUrl;
}

function createConnection() {
    global $host, $username, $password, $database;
    
    try {
        $conn = new mysqli($host, $username, $password);
        
        if ($conn->connect_error) {
            throw new Exception("Connection failed: " . $conn->connect_error);
        }
        
        if (!$conn->set_charset("utf8mb4")) {
            throw new Exception("Error setting charset: " . $conn->error);
        }
        
        $sql = "CREATE DATABASE IF NOT EXISTS `$database` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci";
        if (!$conn->query($sql)) {
            throw new Exception("Error creating database: " . $conn->error);
        }
        
        if (!$conn->select_db($database)) {
            throw new Exception("Error selecting database: " . $conn->error);
        }
        
        ensureTablesExist($conn);
        
        return $conn;
        
    } catch (Exception $e) {
        logError("Connection failed", ["error" => $e->getMessage()]);
        throw new Exception("Database connection failed: " . $e->getMessage());
    }
}

function ensureTablesExist($conn) {
    try {
        $result = $conn->query("SHOW TABLES LIKE 'pet_owners'");
        if ($result && $result->num_rows == 0) {
            createTables($conn);
        }
        
        $result = $conn->query("SHOW TABLES LIKE 'users'");
        if ($result && $result->num_rows == 0) {
            createUserTable($conn);
        }
        
        $result = $conn->query("SHOW TABLES LIKE 'medical_treatments'");
        if ($result && $result->num_rows == 0) {
            createMedicalTable($conn);
        }

        $result = $conn->query("SHOW TABLES LIKE 'pet_rfid'");
        if ($result && $result->num_rows == 0) {
            createPetRFIDTable($conn);
        }
    } catch (Exception $e) {
        logError("Error checking tables", $e->getMessage());
        createTables($conn);
        createUserTable($conn);
        createMedicalTable($conn);
        createPetRFIDTable($conn);
    }
}

function createTables($conn) {
    $queries = [
        "CREATE TABLE IF NOT EXISTS `pet_owners` (
            `owner_id` int(11) NOT NULL AUTO_INCREMENT,
            `first_name` varchar(100) NOT NULL,
            `middle_name` varchar(100) DEFAULT NULL,
            `last_name` varchar(100) NOT NULL,
            `phone_number` varchar(20) NOT NULL,
            `gender` enum('male','female','other','prefer_not_to_say') DEFAULT NULL,
            `email` varchar(255) DEFAULT NULL,
            `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
            `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (`owner_id`),
            UNIQUE KEY `phone_number` (`phone_number`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
        
        "CREATE TABLE IF NOT EXISTS `pets` (
            `pet_id` int(11) NOT NULL AUTO_INCREMENT,
            `owner_id` int(11) NOT NULL,
            `pet_name` varchar(100) NOT NULL,
            `species` varchar(50) NOT NULL,
            `breed` varchar(100) DEFAULT NULL,
            `gender` enum('Male','Female','male','female') NOT NULL DEFAULT 'Female',
            `date_of_birth` date DEFAULT NULL,
            `color` varchar(50) DEFAULT NULL,
            `weight` varchar(20) DEFAULT NULL,
            `date_registered` date NOT NULL,
            `qr_id` varchar(50) DEFAULT NULL,
            `qr_code_data` text DEFAULT NULL,
            `profile_image` longblob DEFAULT NULL,
            `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
            `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (`pet_id`),
            KEY `owner_id` (`owner_id`),
            FOREIGN KEY (`owner_id`) REFERENCES `pet_owners` (`owner_id`) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    ];
    
    foreach ($queries as $sql) {
        if (!$conn->query($sql)) {
            logError("Error creating table", $conn->error);
        }
    }
}

function createUserTable($conn) {
    $sql = "CREATE TABLE IF NOT EXISTS `users` (
        `user_id` int(11) NOT NULL AUTO_INCREMENT,
        `owner_id` int(11) NOT NULL,
        `username` varchar(50) NOT NULL,
        `password_hash` varchar(255) NOT NULL,
        `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
        `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (`user_id`),
        UNIQUE KEY `username` (`username`),
        UNIQUE KEY `owner_id` (`owner_id`),
        FOREIGN KEY (`owner_id`) REFERENCES `pet_owners` (`owner_id`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
    
    if (!$conn->query($sql)) {
        logError("Error creating users table", $conn->error);
        throw new Exception("Failed to create users table: " . $conn->error);
    }
}

function createMedicalTable($conn) {
    $sql = "CREATE TABLE IF NOT EXISTS `medical_treatments` (
        `treatment_id` int(11) NOT NULL AUTO_INCREMENT,
        `pet_id` int(11) NOT NULL,
        `date_of_visit` date NOT NULL,
        `weight` decimal(5,2) DEFAULT NULL,
        `temperature` decimal(4,1) DEFAULT NULL,
        `diagnosis` text NOT NULL,
        `clinical_finding` text NOT NULL,
        `treatment` text NOT NULL,
        `follow_up_date` date DEFAULT NULL,
        `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
        `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (`treatment_id`),
        KEY `pet_id` (`pet_id`),
        UNIQUE KEY `unique_treatment` (`pet_id`, `date_of_visit`, `diagnosis`(100)),
        FOREIGN KEY (`pet_id`) REFERENCES `pets` (`pet_id`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
    
    if (!$conn->query($sql)) {
        logError("Error creating medical treatments table", $conn->error);
    }
}

function createPetRFIDTable($conn) {
    $sql = "CREATE TABLE IF NOT EXISTS `pet_rfid` (
        `rfid_data` int(11) NOT NULL AUTO_INCREMENT,
        `pet_id` int(11) NOT NULL,
        `uid` varchar(15) NOT NULL,
        PRIMARY KEY (`rfid_data`),
        UNIQUE KEY `uid` (`uid`),
        UNIQUE KEY `pet_id` (`pet_id`),
        FOREIGN KEY (`pet_id`) REFERENCES `pets` (`pet_id`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci";
    
    if (!$conn->query($sql)) {
        logError("Error creating pet_rfid table", $conn->error);
        throw new Exception("Failed to create pet_rfid table: " . $conn->error);
    }
}

// Test connection endpoint
if (isset($_GET['test'])) {
    try {
        $conn = createConnection();
        
        $result = $conn->query("SELECT DATABASE() as db_name");
        if (!$result) {
            throw new Exception("Test query failed: " . $conn->error);
        }
        $dbInfo = $result->fetch_assoc();
        
        $petCount = $conn->query("SELECT COUNT(*) as count FROM pets");
        $petCountData = $petCount ? $petCount->fetch_assoc() : ['count' => 0];
        
        $ownerCount = $conn->query("SELECT COUNT(*) as count FROM pet_owners");
        $ownerCountData = $ownerCount ? $ownerCount->fetch_assoc() : ['count' => 0];
        
        $conn->close();
        
        sendResponse(true, "Database test successful", [
            "database" => $dbInfo['db_name'],
            "pet_count" => $petCountData['count'],
            "owner_count" => $ownerCountData['count'],
            "php_version" => phpversion(),
            "mysql_version" => "Connected successfully"
        ]);
    } catch (Exception $e) {
        sendResponse(false, "Database test failed: " . $e->getMessage());
    }
}

// Add owner existence check endpoint
if (isset($_GET['check_owner']) && isset($_GET['phone'])) {
    $conn = null;
    try {
        $conn = createConnection();
        $phoneNumber = trim($_GET['phone']);
        
        if (empty($phoneNumber)) {
            sendResponse(false, "Phone number is required");
        }
        
        $stmt = $conn->prepare("SELECT owner_id, first_name, middle_name, last_name FROM pet_owners WHERE phone_number = ? LIMIT 1");
        $stmt->bind_param("s", $phoneNumber);
        $stmt->execute();
        $result = $stmt->get_result();
        
        if ($result && $result->num_rows > 0) {
            $ownerData = $result->fetch_assoc();
            $stmt->close();
            $conn->close();
            
            sendResponse(true, "Owner found", [
                "owner_exists" => true,
                "owner_data" => $ownerData
            ]);
        } else {
            $stmt->close();
            $conn->close();
            
            sendResponse(true, "Owner not found", [
                "owner_exists" => false
            ]);
        }
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("Owner check error", $e->getMessage());
        sendResponse(false, "Failed to check owner: " . $e->getMessage());
    }
}

$method = $_SERVER['REQUEST_METHOD'];

// GET - Retrieve pets
if ($method === 'GET') {
    $conn = null;
    try {
        $conn = createConnection();
        
        $ownerId = isset($_GET['owner_id']) ? (int)$_GET['owner_id'] : null;
        $petId = isset($_GET['pet_id']) ? (int)$_GET['pet_id'] : null;
        
        if ($petId) {
            $sql = "SELECT 
                        p.*,
                        po.first_name,
                        po.middle_name,
                        po.last_name,
                        po.phone_number,
                        po.email,
                        po.gender as owner_gender,
                        pr.uid
                    FROM pets p 
                    LEFT JOIN pet_owners po ON p.owner_id = po.owner_id 
                    LEFT JOIN pet_rfid pr ON p.pet_id = pr.pet_id
                    WHERE p.pet_id = ?";
            
            $stmt = $conn->prepare($sql);
            $stmt->bind_param("i", $petId);
        } elseif ($ownerId) {
            $sql = "SELECT 
                        p.*,
                        po.first_name,
                        po.middle_name,
                        po.last_name,
                        po.phone_number,
                        po.email,
                        po.gender as owner_gender,
                        pr.uid
                    FROM pets p 
                    LEFT JOIN pet_owners po ON p.owner_id = po.owner_id 
                    LEFT JOIN pet_rfid pr ON p.pet_id = pr.pet_id
                    WHERE p.owner_id = ?
                    ORDER BY p.created_at DESC";
            
            $stmt = $conn->prepare($sql);
            $stmt->bind_param("i", $ownerId);
        } else {
            $sql = "SELECT 
                        p.*,
                        po.first_name,
                        po.middle_name,
                        po.last_name,
                        po.phone_number,
                        po.email,
                        po.gender as owner_gender,
                        pr.uid
                    FROM pets p 
                    LEFT JOIN pet_owners po ON p.owner_id = po.owner_id 
                    LEFT JOIN pet_rfid pr ON p.pet_id = pr.pet_id
                    ORDER BY p.created_at DESC";
        
            $stmt = $conn->prepare($sql);
        }
        
        $stmt->execute();
        $result = $stmt->get_result();
        
        $pets = [];
        while ($row = $result->fetch_assoc()) {
            $ownerParts = array_filter([
                $row['first_name'],
                $row['middle_name'],
                $row['last_name']
            ]);
            $fullName = implode(' ', $ownerParts);
            
            $profileImage = processImageForDisplay($row['profile_image']);
            
            $gender = strtolower($row['gender']);
            if ($gender === 'male') {
                $gender = 'Male';
            } elseif ($gender === 'female') {
                $gender = 'Female';
            } else {
                $gender = $row['gender'];
            }
            
            $petData = [
                'id' => (int)$row['pet_id'],
                'petId' => (int)$row['pet_id'],
                'pet_id' => (int)$row['pet_id'],
                'petName' => $row['pet_name'],
                'name' => $row['pet_name'],
                'species' => $row['species'],
                'breed' => $row['breed'],
                'gender' => $gender,
                'dateOfBirth' => $row['date_of_birth'],
                'color' => $row['color'],
                'weight' => $row['weight'],
                'dateRegistered' => $row['date_registered'],
                'dateOfRegistration' => $row['date_registered'],
                'qrId' => $row['qr_id'],
                'qr_id' => $row['qr_id'],
                'uid' => $row['uid'],
                'qrCodeData' => $row['qr_code_data'],
                'profileImage' => $profileImage,
                'petOwnerName' => $fullName ?: 'Unknown Owner',
                'ownerName' => $fullName ?: 'Unknown Owner',
                'ownerFirstName' => $row['first_name'],
                'ownerMiddleName' => $row['middle_name'],
                'ownerLastName' => $row['last_name'],
                'phoneNumber' => $row['phone_number'],
                'email' => $row['email'],
                'ownerGender' => $row['owner_gender']
            ];
            
            $pets[] = $petData;
        }
        
        $stmt->close();
        $conn->close();
        
        if ($petId && count($pets) == 1) {
            sendResponse(true, "Pet retrieved successfully", [
                "pet" => $pets[0]
            ]);
        } else {
            sendResponse(true, "Pets retrieved successfully", [
                "pets" => $pets,
                "count" => count($pets)
            ]);
        }
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("GET request error", $e->getMessage());
        sendResponse(false, "Failed to retrieve pets: " . $e->getMessage());
    }
}

// POST - Create pet
if ($method === 'POST') {
    $conn = null;
    try {
        $rawInput = file_get_contents('php://input');
        logError("Raw input received", ["length" => strlen($rawInput)]);
        
        if (empty($rawInput)) {
            sendResponse(false, "No data received in request body");
        }
        
        $data = json_decode($rawInput, true);
        if (json_last_error() !== JSON_ERROR_NONE) {
            sendResponse(false, "Invalid JSON data: " . json_last_error_msg());
        }
        
        $conn = createConnection();
        $conn->autocommit(false);
        
        try {
            if (isset($data['ownerInfo']) && isset($data['pets']) && is_array($data['pets'])) {
                $result = handleMultiplePetsRegistration($conn, $data);
            } else {
                $result = handleSinglePetRegistration($conn, $data);
            }
            
            if (!$conn->commit()) {
                throw new Exception("Failed to commit transaction: " . $conn->error);
            }
            
            $conn->autocommit(true);
            $conn->close();
            
            sendResponse(true, $result['message'], $result['data']);
            
        } catch (Exception $e) {
            $conn->rollback();
            $conn->autocommit(true);
            throw $e;
        }
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("POST request error", $e->getMessage());
        sendResponse(false, "Failed to process request: " . $e->getMessage());
    }
}

function handleMultiplePetsRegistration($conn, $data) {
    $ownerInfo = $data['ownerInfo'];
    $pets = $data['pets'];
    
    $requiredOwnerFields = ['ownerFirstName', 'ownerLastName', 'phoneNumber'];
    foreach ($requiredOwnerFields as $field) {
        if (!isset($ownerInfo[$field]) || trim($ownerInfo[$field]) === '') {
            throw new Exception("Owner {$field} is required");
        }
    }
    
    foreach ($pets as $index => $pet) {
        $requiredPetFields = ['petName', 'species', 'gender'];
        foreach ($requiredPetFields as $field) {
            if (!isset($pet[$field]) || trim($pet[$field]) === '') {
                throw new Exception("Pet #" . ($index + 1) . ": {$field} is required");
            }
        }
    }
    
    $ownerId = createOrUpdateOwner($conn, $ownerInfo);
    
    $registeredPets = [];
    $failedPets = [];
    
    foreach ($pets as $index => $petData) {
        try {
            $petId = insertPet($conn, $petData, $ownerId);
            
            // Insert RFID data if uid is provided
            if (!empty($petData['uid'])) {
                insertPetRFID($conn, $petId, $petData['uid']);
            }
            
            $registeredPets[] = array_merge($petData, ['pet_id' => $petId]);
        } catch (Exception $e) {
            $failedPets[] = [
                'index' => $index,
                'pet_name' => $petData['petName'] ?? 'Unknown',
                'error' => $e->getMessage()
            ];
        }
    }
    
    $message = count($registeredPets) . " pet(s) registered successfully";
    if (!empty($failedPets)) {
        $message .= ", " . count($failedPets) . " pet(s) failed";
    }
    
    return [
        'message' => $message,
        'data' => [
            'owner_id' => $ownerId,
            'registered_pets' => $registeredPets,
            'failed_pets' => $failedPets,
            'summary' => [
                'total_submitted' => count($pets),
                'successful' => count($registeredPets),
                'failed' => count($failedPets)
            ]
        ]
    ];
}

function handleSinglePetRegistration($conn, $data) {
    $required = [
        'name' => 'Pet name',
        'species' => 'Species', 
        'breed' => 'Breed',
        'gender' => 'Gender',
        'dateOfBirth' => 'Date of birth',
        'color' => 'Color',
        'weight' => 'Weight',
        'uid' => 'UID',
        'dateRegistered' => 'Registration date',
        'ownerFirstName' => 'Owner first name',
        'ownerLastName' => 'Owner last name',
        'phoneNumber' => 'Phone number'
    ];
    
    $errors = [];
    foreach ($required as $field => $label) {
        if (!isset($data[$field]) || trim($data[$field]) === '') {
            $errors[] = "$label is required";
        }
    }
    
    if (!empty($errors)) {
        throw new Exception("Validation failed: " . implode(', ', $errors));
    }
    
    $ownerInfo = [
        'ownerFirstName' => $data['ownerFirstName'],
        'ownerMiddleName' => $data['ownerMiddleName'] ?? '',
        'ownerLastName' => $data['ownerLastName'],
        'phoneNumber' => $data['phoneNumber']
    ];
    
    // Check if owner already exists
    $phoneCheck = trim($ownerInfo['phoneNumber']);
    $checkOwnerStmt = $conn->prepare("SELECT owner_id FROM pet_owners WHERE phone_number = ? LIMIT 1");
    $checkOwnerStmt->bind_param("s", $phoneCheck);
    $checkOwnerStmt->execute();
    $ownerResult = $checkOwnerStmt->get_result();
    $ownerExists = $ownerResult && $ownerResult->num_rows > 0;
    $checkOwnerStmt->close();
    
    $ownerId = createOrUpdateOwner($conn, $ownerInfo);
    $userId = null;
    
    // Only create user account if owner doesn't exist and credentials are provided
    if (!$ownerExists) {
        if (!isset($data['username']) || trim($data['username']) === '') {
            throw new Exception("Username is required for new pet owners");
        }
        
        if (!isset($data['password']) || trim($data['password']) === '') {
            throw new Exception("Password is required for new pet owners");
        }
        
        if (strlen(trim($data['username'])) < 3) {
            throw new Exception("Username must be at least 3 characters long");
        }
        
        if (strlen(trim($data['password'])) < 6) {
            throw new Exception("Password must be at least 6 characters long");
        }
        
        $usernameCheck = trim(strtolower($data['username']));
        $checkUsernameStmt = $conn->prepare("SELECT user_id FROM users WHERE username = ? LIMIT 1");
        $checkUsernameStmt->bind_param("s", $usernameCheck);
        $checkUsernameStmt->execute();
        $usernameResult = $checkUsernameStmt->get_result();
        if ($usernameResult && $usernameResult->num_rows > 0) {
            $checkUsernameStmt->close();
            throw new Exception("Username already exists. Please choose a different username.");
        }
        $checkUsernameStmt->close();
        
        $passwordHash = password_hash(trim($data['password']), PASSWORD_DEFAULT);
        $insertUserStmt = $conn->prepare("INSERT INTO users (owner_id, username, password_hash) VALUES (?, ?, ?)");
        $insertUserStmt->bind_param("iss", $ownerId, $usernameCheck, $passwordHash);
        if (!$insertUserStmt->execute()) {
            throw new Exception("Failed to create user account: " . $insertUserStmt->error);
        }
        $userId = $conn->insert_id;
        $insertUserStmt->close();
    } else {
        // For existing owners, check if they already have a user account
        $checkUserStmt = $conn->prepare("SELECT user_id FROM users WHERE owner_id = ? LIMIT 1");
        $checkUserStmt->bind_param("i", $ownerId);
        $checkUserStmt->execute();
        $userResult = $checkUserStmt->get_result();
        if ($userResult && $userResult->num_rows > 0) {
            $userRow = $userResult->fetch_assoc();
            $userId = $userRow['user_id'];
        }
        $checkUserStmt->close();
    }
    
    // Generate QR code data
    $qrCodeData = generateQRData($data, $ownerInfo);
    
    $petData = [
        'petName' => $data['name'],
        'species' => $data['species'],
        'breed' => $data['breed'],
        'gender' => $data['gender'],
        'dateOfBirth' => $data['dateOfBirth'],
        'color' => $data['color'],
        'weight' => $data['weight'],
        'dateOfRegistration' => $data['dateRegistered'],
        'profileImage' => $data['profileImage'] ?? null,
        'qrId' => $data['qrId'] ?? null,
        'qrCodeData' => $qrCodeData
    ];
    
    $petId = insertPet($conn, $petData, $ownerId);
    
    // Insert RFID data
    insertPetRFID($conn, $petId, $data['uid']);
    
    $responseData = [
        'petId' => $petId,
        'ownerId' => $ownerId
    ];
    
    if ($userId) {
        $responseData['userId'] = $userId;
        if (isset($data['username'])) {
            $responseData['username'] = trim(strtolower($data['username']));
        }
    }
    
    $message = $ownerExists ? 
        'Pet added to existing owner successfully' : 
        'Pet and user account created successfully';
    
    return [
        'message' => $message,
        'data' => $responseData
    ];
}

function insertPetRFID($conn, $petId, $uid) {
    // Check if UID already exists
    $checkStmt = $conn->prepare("SELECT pet_id FROM pet_rfid WHERE uid = ? LIMIT 1");
    $checkStmt->bind_param("s", $uid);
    $checkStmt->execute();
    $result = $checkStmt->get_result();
    
    if ($result && $result->num_rows > 0) {
        $existingPet = $result->fetch_assoc();
        $checkStmt->close();
        
        if ($existingPet['pet_id'] != $petId) {
            throw new Exception("This UID is already registered to another pet");
        }
        return; // UID already linked to this pet
    }
    $checkStmt->close();
    
    // Insert new RFID record
    $insertStmt = $conn->prepare("INSERT INTO pet_rfid (pet_id, uid) VALUES (?, ?)");
    $insertStmt->bind_param("is", $petId, $uid);
    
    if (!$insertStmt->execute()) {
        throw new Exception("Failed to insert RFID data: " . $insertStmt->error);
    }
    
    $insertStmt->close();
}

function generateQRData($petData, $ownerInfo) {
    $ownerName = trim($ownerInfo['ownerFirstName']);
    if (!empty($ownerInfo['ownerMiddleName'])) {
        $ownerName .= ' ' . trim($ownerInfo['ownerMiddleName']);
    }
    $ownerName .= ' ' . trim($ownerInfo['ownerLastName']);
    
    $qrData = "PET REGISTRATION CARD\n" .
             "Name: " . trim($petData['name'] ?? $petData['petName']) . "\n" .
             "Species: " . $petData['species'] . "\n" .
             "Breed: " . trim($petData['breed']) . "\n" .
             "Color: " . trim($petData['color']) . "\n" .
             "Owner: " . $ownerName . "\n" .
             "Phone: " . $ownerInfo['phoneNumber'] . "\n" .
             "UID: " . ($petData['uid'] ?? 'Not assigned') . "\n" .
             "QR ID: " . ($petData['qrId'] ?? 'Not assigned') . "\n" .
             "Registered: " . ($petData['dateRegistered'] ?? $petData['dateOfRegistration']) . "\n\n" .
             "If found, please contact owner\n\n" .
             "Animalandia Pet Registry";
    
    return $qrData;
}

function createOrUpdateOwner($conn, $ownerInfo) {
    $phoneCheck = trim($ownerInfo['phoneNumber']);
    $checkOwnerStmt = $conn->prepare("SELECT owner_id FROM pet_owners WHERE phone_number = ? LIMIT 1");
    $checkOwnerStmt->bind_param("s", $phoneCheck);
    $checkOwnerStmt->execute();
    $ownerResult = $checkOwnerStmt->get_result();
    
    if ($ownerResult && $ownerResult->num_rows > 0) {
        $ownerRow = $ownerResult->fetch_assoc();
        $ownerId = $ownerRow['owner_id'];
        $checkOwnerStmt->close();
        
        $updateOwnerStmt = $conn->prepare("UPDATE pet_owners SET first_name=?, middle_name=?, last_name=? WHERE owner_id=?");
        
        $middleName = isset($ownerInfo['ownerMiddleName']) ? trim($ownerInfo['ownerMiddleName']) : null;
        if ($middleName === '') $middleName = null;
        
        $updateOwnerStmt->bind_param("sssi",
            trim($ownerInfo['ownerFirstName']),
            $middleName,
            trim($ownerInfo['ownerLastName']),
            $ownerId
        );
        
        if (!$updateOwnerStmt->execute()) {
            throw new Exception("Failed to update owner: " . $updateOwnerStmt->error);
        }
        $updateOwnerStmt->close();
        
    } else {
        $checkOwnerStmt->close();
        
        $insertOwnerStmt = $conn->prepare("INSERT INTO pet_owners (first_name, middle_name, last_name, phone_number) VALUES (?, ?, ?, ?)");
        
        $middleName = isset($ownerInfo['ownerMiddleName']) ? trim($ownerInfo['ownerMiddleName']) : null;
        if ($middleName === '') $middleName = null;
        
        $insertOwnerStmt->bind_param("ssss",
            trim($ownerInfo['ownerFirstName']),
            $middleName,
            trim($ownerInfo['ownerLastName']),
            $phoneCheck
        );
        
        if (!$insertOwnerStmt->execute()) {
            throw new Exception("Failed to insert owner: " . $insertOwnerStmt->error);
        }
        
        $ownerId = $conn->insert_id;
        $insertOwnerStmt->close();
    }
    
    return $ownerId;
}

function insertPet($conn, $petData, $ownerId) {
    $sql = "INSERT INTO pets (owner_id, pet_name, species, breed, gender, date_of_birth, color, weight, date_registered, qr_id, qr_code_data, profile_image) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
    
    $insertPetStmt = $conn->prepare($sql);
    if (!$insertPetStmt) {
        throw new Exception("Failed to prepare pet insert: " . $conn->error);
    }
    
    $petName = $petData['petName'] ?? $petData['name'];
    $dateOfBirth = !empty($petData['dateOfBirth']) ? $petData['dateOfBirth'] : null;
    $dateRegistered = $petData['dateOfRegistration'] ?? $petData['dateRegistered'] ?? date('Y-m-d');
    $breed = $petData['breed'] ?: null;
    $color = $petData['color'] ?: null;
    $weight = $petData['weight'] ?: null;
    $qrId = $petData['qrId'] ?? null;
    $qrCodeData = $petData['qrCodeData'] ?? null;
    
    $profileImageBinary = processImageForStorage($petData['profileImage'] ?? null);
    
    $insertPetStmt->bind_param("isssssssssss",
        $ownerId,
        $petName,
        $petData['species'],
        $breed,
        $petData['gender'],
        $dateOfBirth,
        $color,
        $weight,
        $dateRegistered,
        $qrId,
        $qrCodeData,
        $profileImageBinary
    );
    
    if (!$insertPetStmt->execute()) {
        throw new Exception("Failed to insert pet: " . $insertPetStmt->error);
    }
    
    $petId = $conn->insert_id;
    $insertPetStmt->close();
    
    return $petId;
}

// PUT - Update existing pet
if ($method === 'PUT') {
    $conn = null;
    try {
        $rawInput = file_get_contents('php://input');
        $data = json_decode($rawInput, true);
        
        if (!$data || !isset($data['petId'])) {
            sendResponse(false, "Pet ID is required for update");
        }
        
        $conn = createConnection();
        
        $allowedFields = [
            'pet_name' => 'petName',
            'species' => 'species',
            'breed' => 'breed', 
            'gender' => 'gender',
            'date_of_birth' => 'dateOfBirth',
            'color' => 'color',
            'weight' => 'weight',
            'qr_id' => 'qrId',
            'qr_code_data' => 'qrCodeData',
            'profile_image' => 'profileImage'
        ];
        
        $updateFields = [];
        $values = [];
        $types = '';
        
        foreach ($allowedFields as $dbField => $dataField) {
            if (isset($data[$dataField])) {
                $updateFields[] = "$dbField = ?";
                
                if ($dbField === 'profile_image') {
                    $processedImage = processImageForStorage($data[$dataField]);
                    $values[] = $processedImage;
                    $types .= 's';
                } else {
                    $values[] = $data[$dataField];
                    $types .= 's';
                }
            }
        }
        
        // Update or Insert UID in pet_rfid table if provided
        if (isset($data['uid']) && !empty($data['uid'])) {
            // Check if UID is already assigned to another pet
            $checkUIDStmt = $conn->prepare("SELECT pet_id FROM pet_rfid WHERE uid = ? AND pet_id != ? LIMIT 1");
            $checkUIDStmt->bind_param("si", $data['uid'], $data['petId']);
            $checkUIDStmt->execute();
            $uidResult = $checkUIDStmt->get_result();
            
            if ($uidResult && $uidResult->num_rows > 0) {
                $checkUIDStmt->close();
                throw new Exception("UID already assigned to another pet");
            }
            $checkUIDStmt->close();
            
            // Check if a record exists for this pet_id
            $checkRFIDStmt = $conn->prepare("SELECT rfid_data FROM pet_rfid WHERE pet_id = ?");
            $checkRFIDStmt->bind_param("i", $data['petId']);
            $checkRFIDStmt->execute();
            $rfidResult = $checkRFIDStmt->get_result();
            
            if ($rfidResult && $rfidResult->num_rows > 0) {
                // Record exists, update it
                $updateRFIDStmt = $conn->prepare("UPDATE pet_rfid SET uid = ? WHERE pet_id = ?");
                $updateRFIDStmt->bind_param("si", $data['uid'], $data['petId']);
                if (!$updateRFIDStmt->execute()) {
                    $checkRFIDStmt->close();
                    throw new Exception("Failed to update RFID data: " . $updateRFIDStmt->error);
                }
                $updateRFIDStmt->close();
            } else {
                // Record doesn't exist, insert it
                $insertRFIDStmt = $conn->prepare("INSERT INTO pet_rfid (pet_id, uid) VALUES (?, ?)");
                $insertRFIDStmt->bind_param("is", $data['petId'], $data['uid']);
                if (!$insertRFIDStmt->execute()) {
                    $checkRFIDStmt->close();
                    throw new Exception("Failed to insert RFID data: " . $insertRFIDStmt->error);
                }
                $insertRFIDStmt->close();
            }
            $checkRFIDStmt->close();
        }
        
        // Generate new QR code data if device info is updated
        if (isset($data['qrId']) || isset($data['uid'])) {
            $getPetStmt = $conn->prepare("SELECT p.*, po.first_name, po.middle_name, po.last_name, po.phone_number, pr.uid FROM pets p LEFT JOIN pet_owners po ON p.owner_id = po.owner_id LEFT JOIN pet_rfid pr ON p.pet_id = pr.pet_id WHERE p.pet_id = ?");
            $getPetStmt->bind_param("i", $data['petId']);
            $getPetStmt->execute();
            $petResult = $getPetStmt->get_result();
            
            if ($petResult && $petResult->num_rows > 0) {
                $currentPet = $petResult->fetch_assoc();
                
                $updatedPetData = [
                    'name' => $data['petName'] ?? $currentPet['pet_name'],
                    'species' => $data['species'] ?? $currentPet['species'],
                    'breed' => $data['breed'] ?? $currentPet['breed'],
                    'color' => $data['color'] ?? $currentPet['color'],
                    'qrId' => $data['qrId'] ?? $currentPet['qr_id'],
                    'uid' => $data['uid'] ?? $currentPet['uid'],
                    'dateRegistered' => $currentPet['date_registered']
                ];
                
                $ownerInfo = [
                    'ownerFirstName' => $currentPet['first_name'],
                    'ownerMiddleName' => $currentPet['middle_name'],
                    'ownerLastName' => $currentPet['last_name'],
                    'phoneNumber' => $currentPet['phone_number']
                ];
                
                $newQrData = generateQRData($updatedPetData, $ownerInfo);
                
                $updateFields[] = "qr_code_data = ?";
                $values[] = $newQrData;
                $types .= 's';
            }
            $getPetStmt->close();
        }
        
        if (empty($updateFields)) {
            sendResponse(false, "No valid fields provided for update");
        }
        
        $sql = "UPDATE pets SET " . implode(", ", $updateFields) . " WHERE pet_id = ?";
        $values[] = $data['petId'];
        $types .= 'i';
        
        $stmt = $conn->prepare($sql);
        $stmt->bind_param($types, ...$values);
        
        if (!$stmt->execute()) {
            throw new Exception("Failed to update pet: " . $stmt->error);
        }
        
        $affectedRows = $stmt->affected_rows;
        $stmt->close();
        $conn->close();
        
        if ($affectedRows > 0) {
            sendResponse(true, "Pet updated successfully", ["pet_id" => $data['petId']]);
        } else {
            sendResponse(false, "Pet not found or no changes made");
        }
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("PUT request error", $e->getMessage());
        sendResponse(false, "Failed to update pet: " . $e->getMessage());
    }
}

// DELETE - Remove pet
if ($method === 'DELETE') {
    $conn = null;
    try {
        $petId = isset($_GET['pet_id']) ? (int)$_GET['pet_id'] : null;
        
        if (!$petId) {
            sendResponse(false, "Pet ID is required for deletion");
        }
        
        $conn = createConnection();
        
        $stmt = $conn->prepare("DELETE FROM pets WHERE pet_id = ?");
        $stmt->bind_param("i", $petId);
        
        if (!$stmt->execute()) {
            throw new Exception("Failed to delete pet: " . $stmt->error);
        }
        
        $affectedRows = $stmt->affected_rows;
        $stmt->close();
        $conn->close();
        
        if ($affectedRows > 0) {
            sendResponse(true, "Pet deleted successfully");
        } else {
            sendResponse(false, "Pet not found");
        }
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("DELETE request error", $e->getMessage());
        sendResponse(false, "Failed to delete pet: " . $e->getMessage());
    }
}

sendResponse(false, "Method not allowed: " . $method);
?>  