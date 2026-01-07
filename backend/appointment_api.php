<?php
// appointment_api.php - HOSTED VERSION WITH DATABASE CREDENTIALS
error_reporting(E_ALL);
ini_set('display_errors', 1);
ini_set('log_errors', 1);
ini_set('memory_limit', '512M');
ini_set('max_execution_time', 300);

ob_start();

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// UPDATED DATABASE CREDENTIALS FOR HOSTED ENVIRONMENT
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
    $logMessage = date('[Y-m-d H:i:s] ') . $message;
    if ($context) {
        $logMessage .= ' - Context: ' . json_encode($context);
    }
    error_log($logMessage);
}

function createNotification($pdo, $ownerId, $type, $title, $message, $referenceId = null) {
    try {
        $pdo->exec("
            CREATE TABLE IF NOT EXISTS `notifications` (
                `notification_id` int(11) NOT NULL AUTO_INCREMENT,
                `owner_id` int(11) NOT NULL,
                `type` enum('chat','appointment') NOT NULL,
                `title` varchar(255) NOT NULL,
                `message` text NOT NULL,
                `reference_id` int(11) DEFAULT NULL,
                `is_read` enum('yes','no') DEFAULT 'no',
                `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (`notification_id`),
                KEY `idx_owner_id` (`owner_id`),
                KEY `idx_type` (`type`),
                KEY `idx_is_read` (`is_read`),
                KEY `idx_created_at` (`created_at`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        ");
        
        $stmt = $pdo->prepare("
            INSERT INTO notifications (owner_id, type, title, message, reference_id, created_at) 
            VALUES (?, ?, ?, ?, ?, NOW())
        ");
        $stmt->execute([$ownerId, $type, $title, $message, $referenceId]);
        
        error_log("Notification created: Type=$type, Owner=$ownerId, Title=$title");
        return $pdo->lastInsertId();
    } catch (Exception $e) {
        error_log("Error creating notification: " . $e->getMessage());
        return false;
    }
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
        
        // For hosted environment, database should already exist
        // But we'll still check and create if needed
        $sql = "CREATE DATABASE IF NOT EXISTS `$database` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci";
        if (!$conn->query($sql)) {
            logError("Warning: Error checking/creating database: " . $conn->error);
        }
        
        if (!$conn->select_db($database)) {
            throw new Exception("Error selecting database: " . $conn->error);
        }
        
        ensureTablesExist($conn);
        return $conn;
        
    } catch (Exception $e) {
        throw new Exception("Database connection failed: " . $e->getMessage());
    }
}

function getTableColumnInfo($conn, $tableName) {
    try {
        $result = $conn->query("DESCRIBE $tableName");
        $columns = [];
        
        if ($result) {
            while ($row = $result->fetch_assoc()) {
                $columns[] = [
                    'Field' => $row['Field'],
                    'Type' => $row['Type'],
                    'Null' => $row['Null'],
                    'Key' => $row['Key'],
                    'Default' => $row['Default'],
                    'Extra' => $row['Extra']
                ];
            }
        }
        
        return $columns;
    } catch (Exception $e) {
        logError("Error getting column info for $tableName", $e->getMessage());
        return [];
    }
}

function ensureTablesExist($conn) {
    try {
        $appointmentsSql = "CREATE TABLE IF NOT EXISTS `appointments` (
            `appointment_id` int(11) NOT NULL AUTO_INCREMENT,
            `pet_owner_id` int(11) NOT NULL,
            `pet_id` int(11) NOT NULL,
            `appointment_date` date NOT NULL,
            `appointment_time` varchar(50) NOT NULL,
            `total_price` decimal(10,2) NOT NULL DEFAULT 0.00,
            `total_duration` int(11) NOT NULL DEFAULT 0,
            `notes` text DEFAULT NULL,
            `status` enum('Pending','Approved','Cancelled','Completed') NOT NULL DEFAULT 'Pending',
            `created_at` datetime DEFAULT NULL,
            `updated_at` datetime DEFAULT NULL,
            PRIMARY KEY (`appointment_id`),
            KEY `idx_pet_owner` (`pet_owner_id`),
            KEY `idx_pet` (`pet_id`),
            KEY `idx_date_time` (`appointment_date`, `appointment_time`),
            KEY `idx_status` (`status`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
        
        if (!$conn->query($appointmentsSql)) {
            logError("Warning: Failed to create appointments table", $conn->error);
        }
        
        $petOwnersSql = "CREATE TABLE IF NOT EXISTS `pet_owners` (
            `owner_id` int(11) NOT NULL AUTO_INCREMENT,
            `first_name` varchar(100) NOT NULL,
            `last_name` varchar(100) NOT NULL,
            `email` varchar(255) DEFAULT NULL,
            `phone_number` varchar(20) DEFAULT NULL,
            `address` text DEFAULT NULL,
            `created_at` datetime DEFAULT NULL,
            `updated_at` datetime DEFAULT NULL,
            PRIMARY KEY (`owner_id`),
            UNIQUE KEY `email` (`email`),
            KEY `idx_name` (`first_name`, `last_name`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
        
        if (!$conn->query($petOwnersSql)) {
            logError("Warning: Failed to create pet_owners table", $conn->error);
        }
        
        $petsSql = "CREATE TABLE IF NOT EXISTS `pets` (
            `pet_id` int(11) NOT NULL AUTO_INCREMENT,
            `owner_id` int(11) NOT NULL,
            `pet_name` varchar(100) NOT NULL,
            `species` varchar(50) NOT NULL,
            `breed` varchar(100) DEFAULT NULL,
            `gender` enum('Male','Female') NOT NULL,
            `date_of_birth` date DEFAULT NULL,
            `created_at` datetime DEFAULT NULL,
            `updated_at` datetime DEFAULT NULL,
            PRIMARY KEY (`pet_id`),
            KEY `idx_owner` (`owner_id`),
            KEY `idx_name` (`pet_name`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
        
        if (!$conn->query($petsSql)) {
            logError("Warning: Failed to create pets table", $conn->error);
        }
        
        $servicesSql = "CREATE TABLE IF NOT EXISTS `services` (
            `service_id` int(11) NOT NULL AUTO_INCREMENT,
            `name` varchar(200) NOT NULL,
            `description` text DEFAULT NULL,
            `price` decimal(10,2) NOT NULL DEFAULT 0.00,
            `duration` int(11) NOT NULL DEFAULT 0,
            `type` enum('Services Offered','Laboratory Services') NOT NULL DEFAULT 'Services Offered',
            `status` enum('Available','Unavailable') NOT NULL DEFAULT 'Available',
            `vet_assigned_id` int(11) DEFAULT NULL,
            `created_at` timestamp DEFAULT CURRENT_TIMESTAMP,
            `updated_at` timestamp DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (`service_id`),
            KEY `idx_name` (`name`),
            KEY `idx_type` (`type`),
            KEY `idx_status` (`status`),
            KEY `idx_vet_assigned` (`vet_assigned_id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
        
        if (!$conn->query($servicesSql)) {
            logError("Warning: Failed to create services table", $conn->error);
        }
        
        $appointmentServicesSql = "CREATE TABLE IF NOT EXISTS `appointment_services` (
            `appointment_service_id` int(11) NOT NULL AUTO_INCREMENT,
            `appointment_id` int(11) NOT NULL,
            `service_id` int(11) DEFAULT NULL,
            `service_name` varchar(200) NOT NULL,
            `service_price` decimal(10,2) NOT NULL,
            `service_duration` int(11) NOT NULL,
            `created_at` datetime DEFAULT NULL,
            PRIMARY KEY (`appointment_service_id`),
            KEY `idx_appointment` (`appointment_id`),
            KEY `idx_service` (`service_id`),
            CONSTRAINT `appointment_services_ibfk_1` FOREIGN KEY (`appointment_id`) REFERENCES `appointments` (`appointment_id`) ON DELETE CASCADE,
            CONSTRAINT `appointment_services_ibfk_2` FOREIGN KEY (`service_id`) REFERENCES `services` (`service_id`) ON DELETE SET NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
        
        if (!$conn->query($appointmentServicesSql)) {
            logError("Warning: Failed to create appointment_services table", $conn->error);
        }
        
        insertSampleData($conn);
        
    } catch (Exception $e) {
        logError("Error ensuring tables exist", $e->getMessage());
    }
}

function insertSampleData($conn) {
    try {
        $result = $conn->query("SELECT COUNT(*) as count FROM pet_owners");
        if ($result && $result->fetch_assoc()['count'] == 0) {
            
            $currentTime = date('Y-m-d H:i:s');
            
            $owners = [
                ['John', 'Doe', 'john.doe@email.com', '+639123456789'],
                ['Jane', 'Smith', 'jane.smith@email.com', '+639987654321'],
                ['Test', 'User', 'test.user@email.com', '+639111111111']
            ];
            
            foreach ($owners as $owner) {
                $stmt = $conn->prepare("INSERT INTO pet_owners (first_name, last_name, email, phone_number, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)");
                $stmt->bind_param("ssssss", $owner[0], $owner[1], $owner[2], $owner[3], $currentTime, $currentTime);
                $stmt->execute();
                $ownerId = $conn->insert_id;
                
                $pets = [
                    ['Buddy', 'Dog', 'Golden Retriever', 'Male'],
                    ['Whiskers', 'Cat', 'Persian', 'Female']
                ];
                
                foreach ($pets as $pet) {
                    $petStmt = $conn->prepare("INSERT INTO pets (owner_id, pet_name, species, breed, gender, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)");
                    $petStmt->bind_param("issssss", $ownerId, $pet[0], $pet[1], $pet[2], $pet[3], $currentTime, $currentTime);
                    $petStmt->execute();
                }
            }
        }
        
        $result = $conn->query("SELECT COUNT(*) as count FROM services");
        if ($result && $result->fetch_assoc()['count'] == 0) {
            $services = [
                ['Grooming', 'Complete pet grooming service including bath, nail trimming, and fur styling', 500.00, 60, 'Services Offered'],
                ['Deworming', 'Comprehensive deworming treatment for internal parasites', 300.00, 30, 'Services Offered'],
                ['Vaccination', 'Essential vaccinations to protect your pet from diseases', 800.00, 45, 'Services Offered'],
                ['Treatment', 'Medical treatment for various health conditions', 1200.00, 90, 'Services Offered'],
                ['Check up', 'Routine health examination and wellness check', 400.00, 30, 'Services Offered'],
                ['Microchipping', 'Pet identification microchip implantation', 800.00, 20, 'Laboratory Services'],
                ['Euthanasia', 'Humane end-of-life care service', 2000.00, 45, 'Laboratory Services'],
                ['X-Ray', 'Diagnostic X-ray imaging service', 1500.00, 30, 'Laboratory Services'],
                ['Blood Work', 'Comprehensive blood analysis and testing', 1200.00, 15, 'Laboratory Services'],
                ['Ultrasound', 'Ultrasound diagnostic imaging', 2000.00, 45, 'Laboratory Services'],
                ['Surgery Consultation', 'Pre-surgical consultation and planning', 800.00, 60, 'Laboratory Services'],
                ['Behavioral Consultation', 'Pet behavior assessment and training recommendations', 600.00, 90, 'Laboratory Services'],
                ['Nutritional Counseling', 'Diet and nutrition planning for optimal pet health', 400.00, 45, 'Laboratory Services'],
                ['Dental Cleaning', 'Professional dental cleaning and oral health care', 900.00, 75, 'Services Offered'],
                ['Spay/Neuter Consultation', 'Consultation for spaying or neutering procedures', 500.00, 30, 'Services Offered'],
                ['Emergency Care', 'Urgent medical care for emergency situations', 2500.00, 120, 'Services Offered'],
                ['Skin Treatment', 'Treatment for skin conditions and allergies', 700.00, 45, 'Services Offered'],
                ['Eye Examination', 'Comprehensive eye and vision examination', 600.00, 30, 'Laboratory Services'],
                ['Ear Cleaning', 'Professional ear cleaning and infection treatment', 350.00, 20, 'Services Offered'],
                ['Parasite Control', 'Flea, tick, and external parasite treatment', 450.00, 30, 'Services Offered']
            ];
            
            foreach ($services as $service) {
                $stmt = $conn->prepare("INSERT INTO services (name, description, price, duration, type, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'Available', NOW(), NOW())");
                $stmt->bind_param("ssdis", $service[0], $service[1], $service[2], $service[3], $service[4]);
                if (!$stmt->execute()) {
                    logError("Failed to insert service: " . $service[0], $stmt->error);
                }
                $stmt->close();
            }
            
            logError("Sample services inserted successfully", ["count" => count($services)]);
        }
        
    } catch (Exception $e) {
        logError("Error inserting sample data", $e->getMessage());
    }
}

if (isset($_GET['test'])) {
    try {
        $conn = createConnection();
        
        $dbName = $conn->query("SELECT DATABASE() as db_name")->fetch_assoc()['db_name'];
        $version = $conn->query("SELECT VERSION() as version")->fetch_assoc()['version'];
        
        $tables = ['appointments', 'appointment_services', 'pet_owners', 'pets', 'services', 'notifications'];
        $tableCounts = [];
        $tableStructures = [];
        
        foreach ($tables as $table) {
            $countResult = $conn->query("SELECT COUNT(*) as count FROM $table");
            $tableCounts[$table] = $countResult ? $countResult->fetch_assoc()['count'] : 0;
            $tableStructures[$table] = getTableColumnInfo($conn, $table);
        }
        
        $conn->close();
        
        sendResponse(true, "Appointment API connection test successful", [
            "database_info" => [
                "database_name" => $dbName,
                "mysql_version" => $version,
                "server_time" => date('Y-m-d H:i:s'),
                "php_version" => phpversion()
            ],
            "table_counts" => $tableCounts,
            "table_structures" => $tableStructures
        ]);
        
    } catch (Exception $e) {
        sendResponse(false, "Appointment API connection test failed: " . $e->getMessage());
    }
}

$method = $_SERVER['REQUEST_METHOD'];

// GET - Retrieve appointments WITH VET INFORMATION
if ($method === 'GET' && !isset($_GET['pets']) && !isset($_GET['services']) && !isset($_GET['test']) && !isset($_GET['test_notification'])) {
    $conn = null;
    try {
        $conn = createConnection();
        
        $ownerFilter = "";
        $params = [];
        $types = "";
        
        if (isset($_GET['owner_id'])) {
            $ownerFilter = " WHERE a.pet_owner_id = ?";
            $params[] = (int)$_GET['owner_id'];
            $types = "i";
        }
        
        $sql = "
            SELECT 
                a.appointment_id,
                a.pet_id,
                a.appointment_date,
                a.appointment_time,
                a.total_price,
                a.total_duration,
                a.notes,
                a.status,
                a.created_at,
                a.updated_at,
                CONCAT(po.first_name, ' ', po.last_name) as pet_owner_name,
                p.pet_name,
                p.species,
                GROUP_CONCAT(DISTINCT aps.service_name SEPARATOR ', ') as services,
                GROUP_CONCAT(DISTINCT CONCAT(cs.first_name, ' ', cs.last_name) SEPARATOR ', ') as vet_names
            FROM appointments a
            JOIN pet_owners po ON a.pet_owner_id = po.owner_id
            JOIN pets p ON a.pet_id = p.pet_id
            LEFT JOIN appointment_services aps ON a.appointment_id = aps.appointment_id
            LEFT JOIN services s ON aps.service_id = s.service_id
            LEFT JOIN clinic_staff_info cs ON s.vet_assigned_id = cs.staff_id
            $ownerFilter
            GROUP BY a.appointment_id
            ORDER BY a.appointment_date DESC, a.appointment_time DESC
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
        
        $appointments = [];
        while ($row = $result->fetch_assoc()) {
            $appointments[] = [
                'appointment_id' => (int)$row['appointment_id'],
                'pet_id' => (int)$row['pet_id'],
                'pet_name' => $row['pet_name'],
                'pet_owner_name' => $row['pet_owner_name'],
                'species' => $row['species'],
                'service' => $row['services'] ?: 'No services',
                'vet_assigned' => $row['vet_names'] ?: 'Not Assigned',
                'appointment_date' => $row['appointment_date'],
                'appointment_time' => $row['appointment_time'],
                'notes' => $row['notes'],
                'status' => $row['status'],
                'total_price' => (float)$row['total_price'],
                'total_duration' => (int)$row['total_duration'],
                'created_at' => $row['created_at'],
                'updated_at' => $row['updated_at']
            ];
        }
        
        $conn->close();
        
        sendResponse(true, "Appointments retrieved successfully", [
            "appointments" => $appointments,
            "count" => count($appointments)
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("GET appointments error", $e->getMessage());
        sendResponse(false, "Failed to retrieve appointments: " . $e->getMessage());
    }
}

// POST - Create appointments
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
        
        $pdo = new PDO("mysql:host=$host;dbname=$database;charset=utf8mb4", $username, $password);
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        
        $conn->begin_transaction();
        
        $createdAppointments = [];
        $duplicateErrors = [];
        $failedAppointments = [];
        $currentTime = date('Y-m-d H:i:s');
        
        $appointmentsToProcess = [];
        
        if (isset($data['appointments']) && is_array($data['appointments'])) {
            $appointmentsToProcess = $data['appointments'];
        } else {
            $appointmentsToProcess[] = $data;
        }
        
        foreach ($appointmentsToProcess as $index => $appointmentData) {
            try {
                $required = ['petOwnerName', 'petName', 'appointmentDate', 'appointmentTime', 'services'];
                $errors = [];
                
                foreach ($required as $field) {
                    if (!isset($appointmentData[$field]) || 
                        (is_string($appointmentData[$field]) && trim($appointmentData[$field]) === '') ||
                        (is_array($appointmentData[$field]) && empty($appointmentData[$field]))) {
                        $errors[] = ucfirst(str_replace('_', ' ', $field)) . " is required";
                    }
                }
                
                if (!empty($errors)) {
                    throw new Exception("Appointment " . ($index + 1) . " validation failed: " . implode(', ', $errors));
                }
                
                $ownerName = trim($appointmentData['petOwnerName']);
                $petName = trim($appointmentData['petName']);
                
                $ownerNameParts = explode(' ', $ownerName, 2);
                $firstName = $ownerNameParts[0];
                $lastName = isset($ownerNameParts[1]) ? $ownerNameParts[1] : '';
                
                $ownerStmt = $conn->prepare("
                    SELECT owner_id FROM pet_owners 
                    WHERE first_name = ? AND last_name = ?
                ");
                $ownerStmt->bind_param("ss", $firstName, $lastName);
                $ownerStmt->execute();
                $ownerResult = $ownerStmt->get_result();
                
                if ($ownerResult->num_rows === 0) {
                    $createOwnerStmt = $conn->prepare("
                        INSERT INTO pet_owners (first_name, last_name, created_at, updated_at) 
                        VALUES (?, ?, ?, ?)
                    ");
                    $createOwnerStmt->bind_param("ssss", $firstName, $lastName, $currentTime, $currentTime);
                    
                    if (!$createOwnerStmt->execute()) {
                        throw new Exception("Failed to create pet owner: " . $createOwnerStmt->error);
                    }
                    
                    $ownerId = $conn->insert_id;
                    $createOwnerStmt->close();
                } else {
                    $ownerInfo = $ownerResult->fetch_assoc();
                    $ownerId = $ownerInfo['owner_id'];
                }
                $ownerStmt->close();
                
                $petStmt = $conn->prepare("
                    SELECT pet_id FROM pets 
                    WHERE owner_id = ? AND pet_name = ?
                ");
                $petStmt->bind_param("is", $ownerId, $petName);
                $petStmt->execute();
                $petResult = $petStmt->get_result();
                
                if ($petResult->num_rows === 0) {
                    $createPetStmt = $conn->prepare("
                        INSERT INTO pets (owner_id, pet_name, species, breed, gender, created_at, updated_at) 
                        VALUES (?, ?, 'Unknown', 'Unknown', 'Male', ?, ?)
                    ");
                    $createPetStmt->bind_param("isss", $ownerId, $petName, $currentTime, $currentTime);
                    
                    if (!$createPetStmt->execute()) {
                        throw new Exception("Failed to create pet: " . $createPetStmt->error);
                    }
                    
                    $petId = $conn->insert_id;
                    $createPetStmt->close();
                } else {
                    $petInfo = $petResult->fetch_assoc();
                    $petId = $petInfo['pet_id'];
                }
                $petStmt->close();
                
                $duplicateStmt = $conn->prepare("
                    SELECT appointment_id 
                    FROM appointments 
                    WHERE pet_id = ? AND appointment_date = ? AND appointment_time = ?
                ");
                $duplicateStmt->bind_param("iss", $petId, $appointmentData['appointmentDate'], $appointmentData['appointmentTime']);
                $duplicateStmt->execute();
                $duplicateResult = $duplicateStmt->get_result();
                
                if ($duplicateResult->num_rows > 0) {
                    $duplicateStmt->close();
                    $duplicateErrors[] = "Duplicate appointment found for " . $petName . " on " . $appointmentData['appointmentDate'] . " at " . $appointmentData['appointmentTime'];
                    continue;
                }
                $duplicateStmt->close();
                
                $totalPrice = 0;
                $totalDuration = 0;
                $serviceDetails = [];
                
                if (isset($appointmentData['totalPrice']) && isset($appointmentData['totalDuration'])) {
                    $totalPrice = floatval($appointmentData['totalPrice']);
                    $totalDuration = intval($appointmentData['totalDuration']);
                } else {
                    foreach ($appointmentData['services'] as $service) {
                        $price = floatval($service['price']);
                        $duration = intval($service['duration']);
                        
                        $totalPrice += $price;
                        $totalDuration += $duration;
                    }
                }
                
                foreach ($appointmentData['services'] as $service) {
                    $serviceDetails[] = $service['name'] . ' (₱' . floatval($service['price']) . ')';
                }
                
                $notes = isset($appointmentData['notes']) ? $appointmentData['notes'] : '';
                if (!empty($serviceDetails)) {
                    $serviceString = "Services: " . implode(', ', $serviceDetails) . " | Total: ₱" . $totalPrice . " | Duration: " . $totalDuration . " minutes";
                    $notes = empty($notes) ? $serviceString : $notes . " | " . $serviceString;
                }
                
                $appointmentStmt = $conn->prepare("
                    INSERT INTO appointments (pet_owner_id, pet_id, appointment_date, appointment_time, total_price, total_duration, notes, status, created_at, updated_at) 
                    VALUES (?, ?, ?, ?, ?, ?, ?, 'Pending', ?, ?)
                ");
                $appointmentStmt->bind_param("iissidsss", 
                    $ownerId, 
                    $petId, 
                    $appointmentData['appointmentDate'], 
                    $appointmentData['appointmentTime'], 
                    $totalPrice, 
                    $totalDuration, 
                    $notes,
                    $currentTime,
                    $currentTime
                );
                
                if (!$appointmentStmt->execute()) {
                    throw new Exception("Failed to insert appointment: " . $appointmentStmt->error);
                }
                
                $appointmentId = $conn->insert_id;
                $appointmentStmt->close();
                
                foreach ($appointmentData['services'] as $service) {
                    $serviceId = null;
                    
                    if (isset($service['service_id']) && !empty($service['service_id'])) {
                        $serviceStmt = $conn->prepare("SELECT service_id FROM services WHERE service_id = ?");
                        $serviceStmt->bind_param("i", $service['service_id']);
                        $serviceStmt->execute();
                        $serviceResult = $serviceStmt->get_result();
                        
                        if ($serviceResult->num_rows > 0) {
                            $serviceId = $service['service_id'];
                        }
                        $serviceStmt->close();
                    }
                    
                    if ($serviceId === null) {
                        $serviceStmt = $conn->prepare("SELECT service_id FROM services WHERE LOWER(name) = LOWER(?)");
                        $serviceStmt->bind_param("s", $service['name']);
                        $serviceStmt->execute();
                        $serviceResult = $serviceStmt->get_result();
                        
                        if ($serviceResult->num_rows > 0) {
                            $serviceInfo = $serviceResult->fetch_assoc();
                            $serviceId = $serviceInfo['service_id'];
                        }
                        $serviceStmt->close();
                    }
                    
                    if ($serviceId === null) {
                        $createServiceStmt = $conn->prepare("
                            INSERT INTO services (name, description, price, duration, type, status, created_at, updated_at) 
                            VALUES (?, 'Auto-created service', ?, ?, 'Services Offered', 'Available', ?, ?)
                        ");
                        $price = floatval($service['price']);
                        $duration = intval($service['duration']);
                        $createServiceStmt->bind_param("sdiss", $service['name'], $price, $duration, $currentTime, $currentTime);
                        
                        if ($createServiceStmt->execute()) {
                            $serviceId = $conn->insert_id;
                        }
                        $createServiceStmt->close();
                    }
                    
                    $price = floatval($service['price']);
                    $duration = intval($service['duration']);
                    
                    if ($serviceId !== null) {
                        $serviceInsertStmt = $conn->prepare("
                            INSERT INTO appointment_services (appointment_id, service_id, service_name, service_price, service_duration, created_at) 
                            VALUES (?, ?, ?, ?, ?, ?)
                        ");
                        $serviceInsertStmt->bind_param("iisdis", $appointmentId, $serviceId, $service['name'], $price, $duration, $currentTime);
                    } else {
                        $serviceInsertStmt = $conn->prepare("
                            INSERT INTO appointment_services (appointment_id, service_id, service_name, service_price, service_duration, created_at) 
                            VALUES (?, NULL, ?, ?, ?, ?)
                        ");
                        $serviceInsertStmt->bind_param("isdis", $appointmentId, $service['name'], $price, $duration, $currentTime);
                    }
                    
                    if (!$serviceInsertStmt->execute()) {
                        throw new Exception("Failed to insert appointment service: " . $serviceInsertStmt->error);
                    }
                    $serviceInsertStmt->close();
                }
                
                $notificationTitle = "Appointment Scheduled";
                $notificationMessage = "Your appointment for $petName has been scheduled for " . 
                                     date('F j, Y', strtotime($appointmentData['appointmentDate'])) . 
                                     " at " . $appointmentData['appointmentTime'] . ". Status: Pending approval.";
                
                createNotification($pdo, $ownerId, 'appointment', $notificationTitle, $notificationMessage, $appointmentId);
                
                $createdAppointments[] = $appointmentId;
                
            } catch (Exception $e) {
                $failedAppointments[] = [
                    'index' => $index + 1,
                    'error' => $e->getMessage(),
                    'data' => $appointmentData
                ];
                logError("Error creating appointment " . ($index + 1), $e->getMessage());
            }
        }
        
        if (!empty($duplicateErrors)) {
            $conn->rollback();
            $conn->close();
            sendResponse(false, "Duplicate appointments found", [
                "duplicate_errors" => $duplicateErrors,
                "error_type" => "duplicate_appointment"
            ]);
        }
        
        if (empty($createdAppointments)) {
            $conn->rollback();
            $conn->close();
            sendResponse(false, "No appointments were created", [
                "failed_appointments" => $failedAppointments
            ]);
        }
        
        $conn->commit();
        $conn->close();
        
        logError("Appointments created successfully", ["count" => count($createdAppointments)]);
        
        sendResponse(true, count($createdAppointments) . " appointment(s) created successfully", [
            "appointment_ids" => $createdAppointments,
            "successful_count" => count($createdAppointments),
            "failed_count" => count($failedAppointments)
        ]);
        
    } catch (Exception $e) {
        if ($conn) {
            $conn->rollback();
            $conn->close();
        }
        logError("POST request error", $e->getMessage());
        sendResponse(false, "Failed to create appointments: " . $e->getMessage());
    }
}

// PUT - Update appointment
if ($method === 'PUT') {
    $conn = null;
    try {
        if (!isset($_GET['id'])) {
            sendResponse(false, "Appointment ID is required for update");
        }
        
        $appointmentId = intval($_GET['id']);
        if ($appointmentId <= 0) {
            sendResponse(false, "Invalid appointment ID");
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
        
        $pdo = new PDO("mysql:host=$host;dbname=$database;charset=utf8mb4", $username, $password);
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        
        $conn->begin_transaction();
        
        $checkStmt = $conn->prepare("
            SELECT a.appointment_id, a.pet_owner_id, a.pet_id, a.status,
                   p.pet_name, a.appointment_date, a.appointment_time
            FROM appointments a
            JOIN pets p ON a.pet_id = p.pet_id
            WHERE a.appointment_id = ?
        ");
        $checkStmt->bind_param("i", $appointmentId);
        $checkStmt->execute();
        $result = $checkStmt->get_result();
        
        if ($result->num_rows === 0) {
            $checkStmt->close();
            $conn->rollback();
            $conn->close();
            sendResponse(false, "Appointment not found");
        }
        
        $appointmentInfo = $result->fetch_assoc();
        $oldStatus = $appointmentInfo['status'];
        $petOwnerId = $appointmentInfo['pet_owner_id'];
        $petName = $appointmentInfo['pet_name'];
        $appointmentDate = $appointmentInfo['appointment_date'];
        $appointmentTime = $appointmentInfo['appointment_time'];
        $checkStmt->close();
        
        $currentTime = date('Y-m-d H:i:s');
        
        if (isset($data['status']) && count($data) == 1) {
            $validStatuses = ['Pending', 'Approved', 'Cancelled', 'Completed'];
            if (!in_array($data['status'], $validStatuses)) {
                sendResponse(false, "Invalid status. Must be one of: " . implode(', ', $validStatuses));
            }
            
            $newStatus = $data['status'];
            
            $updateStmt = $conn->prepare("UPDATE appointments SET status = ?, updated_at = ? WHERE appointment_id = ?");
            $updateStmt->bind_param("ssi", $newStatus, $currentTime, $appointmentId);
            
            if (!$updateStmt->execute()) {
                throw new Exception("Failed to update appointment status: " . $updateStmt->error);
            }
            
            $updateStmt->close();
            
            $notificationCreated = false;
            
            if ($oldStatus !== 'Approved' && $newStatus === 'Approved') {
                $notificationTitle = "Appointment Approved";
                $notificationMessage = "Your appointment for $petName on " . 
                                     date('F j, Y', strtotime($appointmentDate)) . 
                                     " at $appointmentTime has been approved.";
                
                $notifResult = createNotification($pdo, $petOwnerId, 'appointment', $notificationTitle, $notificationMessage, $appointmentId);
                logError("Notification created for approved appointment", [
                    "appointmentId" => $appointmentId, 
                    "ownerId" => $petOwnerId,
                    "notificationId" => $notifResult,
                    "petName" => $petName
                ]);
                $notificationCreated = true;
            }
            elseif ($oldStatus !== 'Cancelled' && $newStatus === 'Cancelled') {
                $notificationTitle = "Appointment Cancelled";
                $notificationMessage = "Your appointment for $petName on " . 
                                     date('F j, Y', strtotime($appointmentDate)) . 
                                     " at $appointmentTime has been cancelled.";
                
                createNotification($pdo, $petOwnerId, 'appointment', $notificationTitle, $notificationMessage, $appointmentId);
                logError("Notification created for cancelled appointment", [
                    "appointmentId" => $appointmentId, 
                    "ownerId" => $petOwnerId
                ]);
                $notificationCreated = true;
            }
            elseif ($oldStatus !== 'Completed' && $newStatus === 'Completed') {
                $notificationTitle = "Appointment Completed";
                $notificationMessage = "Your appointment for $petName on " . 
                                     date('F j, Y', strtotime($appointmentDate)) . 
                                     " at $appointmentTime has been completed.";
                
                createNotification($pdo, $petOwnerId, 'appointment', $notificationTitle, $notificationMessage, $appointmentId);
                logError("Notification created for completed appointment", [
                    "appointmentId" => $appointmentId, 
                    "ownerId" => $petOwnerId
                ]);
                $notificationCreated = true;
            }
            
            $conn->commit();
            $conn->close();
            
            logError("Appointment status updated successfully", [
                "appointmentId" => $appointmentId, 
                "oldStatus" => $oldStatus,
                "newStatus" => $newStatus,
                "notificationCreated" => $notificationCreated
            ]);
            
            sendResponse(true, "Appointment status updated successfully", [
                "appointmentId" => $appointmentId,
                "notification_created" => $notificationCreated,
                "old_status" => $oldStatus,
                "new_status" => $newStatus
            ]);
        }
        
        // If not just status update, handle full update here
        $conn->commit();
        $conn->close();
        sendResponse(true, "Appointment updated successfully");
        
    } catch (Exception $e) {
        if ($conn) {
            $conn->rollback();
            $conn->close();
        }
        logError("PUT request error", $e->getMessage());
        sendResponse(false, "Failed to update appointment: " . $e->getMessage());
    }
}

// DELETE - Delete appointment
if ($method === 'DELETE') {
    $conn = null;
    try {
        if (!isset($_GET['id'])) {
            sendResponse(false, "Appointment ID is required for deletion");
        }
        
        $appointmentId = intval($_GET['id']);
        if ($appointmentId <= 0) {
            sendResponse(false, "Invalid appointment ID");
        }
        
        $conn = createConnection();
        $conn->begin_transaction();
        
        $checkStmt = $conn->prepare("SELECT appointment_id FROM appointments WHERE appointment_id = ?");
        $checkStmt->bind_param("i", $appointmentId);
        $checkStmt->execute();
        $result = $checkStmt->get_result();
        
        if ($result->num_rows === 0) {
            $checkStmt->close();
            $conn->close();
            sendResponse(false, "Appointment not found");
        }
        $checkStmt->close();
        
        $deleteServicesStmt = $conn->prepare("DELETE FROM appointment_services WHERE appointment_id = ?");
        $deleteServicesStmt->bind_param("i", $appointmentId);
        
        if (!$deleteServicesStmt->execute()) {
            throw new Exception("Failed to delete appointment services: " . $deleteServicesStmt->error);
        }
        $deleteServicesStmt->close();
        
        $deleteStmt = $conn->prepare("DELETE FROM appointments WHERE appointment_id = ?");
        $deleteStmt->bind_param("i", $appointmentId);
        
        if (!$deleteStmt->execute()) {
            throw new Exception("Failed to delete appointment: " . $deleteStmt->error);
        }
        $deleteStmt->close();
        
        $conn->commit();
        $conn->close();
        
        logError("Appointment deleted successfully", ["appointmentId" => $appointmentId]);
        
        sendResponse(true, "Appointment deleted successfully", [
            "appointmentId" => $appointmentId
        ]);
        
    } catch (Exception $e) {
        if ($conn) {
            $conn->rollback();
            $conn->close();
        }
        logError("DELETE request error", $e->getMessage());
        sendResponse(false, "Failed to delete appointment: " . $e->getMessage());
    }
}

if (!in_array($method, ['GET', 'POST', 'PUT', 'DELETE'])) {
    sendResponse(false, "Method '$method' not implemented");
}

sendResponse(false, "Invalid request");
?>