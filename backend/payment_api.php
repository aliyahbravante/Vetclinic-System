<?php
// payment_api.php - HOSTED VERSION with correct database credentials
error_reporting(E_ALL);
ini_set('display_errors', 1);
ini_set('log_errors', 1);
ini_set('memory_limit', '256M');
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

// HOSTED DATABASE CREDENTIALS - MATCHING appointment_api.php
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
        $response = array_merge($response, $data);
    }
    
    http_response_code($success ? 200 : 400);
    echo json_encode($response, JSON_UNESCAPED_UNICODE);
    exit();
}

function logError($message, $context = null) {
    $logMessage = date('[Y-m-d H:i:s] PAYMENT_API: ') . $message;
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
            throw new Exception("Connection failed: " . $conn->connect_error);
        }
        
        if (!$conn->set_charset("utf8mb4")) {
            throw new Exception("Error setting charset: " . $conn->error);
        }
        
        $safeQueries = [
            "SET SESSION wait_timeout = 3600",
            "SET SESSION interactive_timeout = 3600",
            "SET SESSION sql_mode = ''",
            "SET SESSION time_zone = '+00:00'"
        ];
        
        foreach ($safeQueries as $query) {
            $result = $conn->query($query);
            if (!$result) {
                logError("Warning: Failed to set session variable", $query . " - " . $conn->error);
            }
        }
        
        if (!$conn->select_db($database)) {
            throw new Exception("Error selecting database: " . $conn->error);
        }
        
        ensurePaymentTablesExist($conn);
        
        logError("Database connection successful");
        return $conn;
        
    } catch (Exception $e) {
        logError("Connection failed", ["error" => $e->getMessage()]);
        throw new Exception("Database connection failed: " . $e->getMessage());
    }
}

function ensurePaymentTablesExist($conn) {
    try {
        $result = $conn->query("SHOW TABLES LIKE 'payments'");
        if ($result && $result->num_rows == 0) {
            createPaymentTables($conn);
        } else {
            $columnsResult = $conn->query("SHOW COLUMNS FROM payments");
            $existingColumns = [];
            $columnDefinitions = [];
            while ($row = $columnsResult->fetch_assoc()) {
                $existingColumns[] = $row['Field'];
                $columnDefinitions[$row['Field']] = $row;
            }
            
            if (isset($columnDefinitions['appointment_id'])) {
                if ($columnDefinitions['appointment_id']['Null'] === 'NO') {
                    logError("Fixing appointment_id to allow NULL values");
                    $conn->query("ALTER TABLE payments MODIFY COLUMN `appointment_id` int(11) DEFAULT NULL");
                }
            }
            
            $requiredColumns = [
                'walk_in_id' => 'int(11) DEFAULT NULL',
                'service_type' => "enum('Appointment','Walk-in') NOT NULL DEFAULT 'Appointment'",
                'payment_method' => "varchar(50) DEFAULT 'Cash'"
            ];
            
            foreach ($requiredColumns as $column => $definition) {
                if (!in_array($column, $existingColumns)) {
                    $alterSql = "ALTER TABLE payments ADD COLUMN `$column` $definition";
                    if (!$conn->query($alterSql)) {
                        logError("Warning: Could not add column $column", $conn->error);
                    } else {
                        logError("Added missing column $column to payments table");
                    }
                }
            }
        }
        
        $result = $conn->query("SHOW TABLES LIKE 'payment_items'");
        if ($result && $result->num_rows == 0) {
            createPaymentItemsTable($conn);
        } else {
            $columnsResult = $conn->query("SHOW COLUMNS FROM payment_items");
            $existingColumns = [];
            while ($row = $columnsResult->fetch_assoc()) {
                $existingColumns[] = $row['Field'];
            }
            
            if (!in_array('walk_in_service_id', $existingColumns)) {
                $alterSql = "ALTER TABLE payment_items ADD COLUMN `walk_in_service_id` int(11) DEFAULT NULL";
                if (!$conn->query($alterSql)) {
                    logError("Warning: Could not add walk_in_service_id column", $conn->error);
                } else {
                    logError("Added missing walk_in_service_id column to payment_items table");
                }
            }
        }
        
    } catch (Exception $e) {
        logError("Error checking payment tables", $e->getMessage());
        createPaymentTables($conn);
    }
}

function createPaymentTables($conn) {
    $conn->query("DROP TABLE IF EXISTS payment_items");
    $conn->query("DROP TABLE IF EXISTS payments");
    
    $paymentsSql = "CREATE TABLE IF NOT EXISTS `payments` (
        `payment_id` int(11) NOT NULL AUTO_INCREMENT,
        `appointment_id` int(11) DEFAULT NULL,
        `walk_in_id` int(11) DEFAULT NULL,
        `pet_owner_id` int(11) NOT NULL,
        `pet_id` int(11) NOT NULL,
        `total_cost` decimal(10,2) NOT NULL DEFAULT 0.00,
        `amount_paid` decimal(10,2) NOT NULL DEFAULT 0.00,
        `change_amount` decimal(10,2) NOT NULL DEFAULT 0.00,
        `payment_date` date NOT NULL,
        `status` enum('Paid','Unpaid','Partial') NOT NULL DEFAULT 'Unpaid',
        `payment_method` varchar(50) DEFAULT 'Cash',
        `service_type` enum('Appointment','Walk-in') NOT NULL DEFAULT 'Appointment',
        `notes` text DEFAULT NULL,
        `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
        `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (`payment_id`),
        KEY `fk_payment_appointment` (`appointment_id`),
        KEY `fk_payment_walk_in` (`walk_in_id`),
        KEY `fk_payment_owner` (`pet_owner_id`),
        KEY `fk_payment_pet` (`pet_id`),
        CONSTRAINT `chk_payment_source` CHECK (
            (`appointment_id` IS NOT NULL AND `walk_in_id` IS NULL) OR 
            (`appointment_id` IS NULL AND `walk_in_id` IS NOT NULL)
        )
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
    
    if (!$conn->query($paymentsSql)) {
        throw new Exception("Failed to create payments table: " . $conn->error);
    }
    
    createPaymentItemsTable($conn);
    
    logError("Payment tables created successfully");
}

function createPaymentItemsTable($conn) {
    $paymentItemsSql = "CREATE TABLE IF NOT EXISTS `payment_items` (
        `payment_item_id` int(11) NOT NULL AUTO_INCREMENT,
        `payment_id` int(11) NOT NULL,
        `appointment_service_id` int(11) DEFAULT NULL,
        `walk_in_service_id` int(11) DEFAULT NULL,
        `service_name` varchar(200) NOT NULL,
        `service_price` decimal(10,2) NOT NULL,
        `service_duration` int(11) NOT NULL DEFAULT 0,
        `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (`payment_item_id`),
        KEY `fk_payment_item_payment` (`payment_id`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
    
    if (!$conn->query($paymentItemsSql)) {
        throw new Exception("Failed to create payment_items table: " . $conn->error);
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
        
        $structureInfo = [];
        $columnsResult = $conn->query("SHOW COLUMNS FROM payments WHERE Field = 'appointment_id'");
        if ($columnsResult && $columnsResult->num_rows > 0) {
            $col = $columnsResult->fetch_assoc();
            $structureInfo['appointment_id_nullable'] = ($col['Null'] === 'YES');
        }
        
        $paymentCount = $conn->query("SELECT COUNT(*) as count FROM payments");
        $paymentCountData = $paymentCount ? $paymentCount->fetch_assoc() : ['count' => 0];
        
        $appointmentCount = $conn->query("SELECT COUNT(*) as count FROM appointments");
        $appointmentCountData = $appointmentCount ? $appointmentCount->fetch_assoc() : ['count' => 0];
        
        $walkInCount = $conn->query("SELECT COUNT(*) as count FROM walk_ins");
        $walkInCountData = $walkInCount ? $walkInCount->fetch_assoc() : ['count' => 0];
        
        $conn->close();
        
        sendResponse(true, "Payment API test successful", [
            "database" => $dbInfo['db_name'],
            "payment_count" => $paymentCountData['count'],
            "appointment_count" => $appointmentCountData['count'],
            "walk_in_count" => $walkInCountData['count'],
            "table_structure" => $structureInfo,
            "php_version" => phpversion()
        ]);
    } catch (Exception $e) {
        sendResponse(false, "Payment API test failed: " . $e->getMessage());
    }
}

$method = $_SERVER['REQUEST_METHOD'];

// Handle GET requests
if ($method === 'GET') {
    $conn = null;
    try {
        $conn = createConnection();
        
        if (isset($_GET['appointments'])) {
            $appointmentSql = "
                SELECT 
                    a.appointment_id,
                    a.appointment_date as date_of_visit,
                    a.appointment_time,
                    a.total_price,
                    a.total_duration,
                    a.notes,
                    a.status as appointment_status,
                    CONCAT(po.first_name, ' ', po.last_name) as pet_owner_name,
                    p.pet_name,
                    p.pet_id,
                    po.owner_id as pet_owner_id,
                    GROUP_CONCAT(
                        DISTINCT CONCAT(aps.service_name, '(', aps.service_price, ')') 
                        ORDER BY aps.service_name 
                        SEPARATOR ', '
                    ) as service,
                    'Appointment' as record_type,
                    pay.payment_id,
                    pay.total_cost as payment_total_cost,
                    pay.amount_paid,
                    pay.change_amount,
                    pay.payment_date,
                    pay.status as payment_status,
                    pay.notes as payment_notes
                FROM appointments a
                JOIN pet_owners po ON a.pet_owner_id = po.owner_id
                JOIN pets p ON a.pet_id = p.pet_id
                LEFT JOIN appointment_services aps ON a.appointment_id = aps.appointment_id
                LEFT JOIN payments pay ON a.appointment_id = pay.appointment_id
                GROUP BY a.appointment_id
            ";
            
            $walkInSql = "
                SELECT 
                    wi.walk_in_id as appointment_id,
                    wi.visit_date as date_of_visit,
                    CONCAT(wi.visit_time, '') as appointment_time,
                    wi.total_price,
                    wi.total_duration,
                    wi.notes,
                    'Walk-in' as appointment_status,
                    CONCAT(po.first_name, ' ', po.last_name) as pet_owner_name,
                    p.pet_name,
                    p.pet_id,
                    po.owner_id as pet_owner_id,
                    GROUP_CONCAT(
                        DISTINCT CONCAT(wis.service_name, '(', wis.service_price, ')') 
                        ORDER BY wis.service_name 
                        SEPARATOR ', '
                    ) as service,
                    'Walk-in' as record_type,
                    pay.payment_id,
                    pay.total_cost as payment_total_cost,
                    pay.amount_paid,
                    pay.change_amount,
                    pay.payment_date,
                    pay.status as payment_status,
                    pay.notes as payment_notes
                FROM walk_ins wi
                JOIN pet_owners po ON wi.pet_owner_id = po.owner_id
                JOIN pets p ON wi.pet_id = p.pet_id
                LEFT JOIN walk_in_services wis ON wi.walk_in_id = wis.walk_in_id
                LEFT JOIN payments pay ON wi.walk_in_id = pay.walk_in_id
                WHERE wi.status = 'Walk-in'
                GROUP BY wi.walk_in_id
            ";
            
            $combinedSql = "(" . $appointmentSql . ") UNION ALL (" . $walkInSql . ") ORDER BY date_of_visit DESC, appointment_time DESC";
            
            $result = $conn->query($combinedSql);
            
            if (!$result) {
                throw new Exception("Query failed: " . $conn->error);
            }
            
            $appointments = [];
            while ($row = $result->fetch_assoc()) {
                $paymentStatus = 'Unpaid';
                $totalCost = (float)$row['total_price'];
                $amountPaid = (float)($row['amount_paid'] ?? 0);
                $changeAmount = (float)($row['change_amount'] ?? 0);
                $paymentDate = $row['payment_date'] ?? '';
                
                if ($row['payment_status']) {
                    $paymentStatus = $row['payment_status'];
                } else if ($amountPaid >= $totalCost && $totalCost > 0) {
                    $paymentStatus = 'Paid';
                }
                
                $appointments[] = [
                    'appointment_id' => $row['appointment_id'],
                    'pet_id' => $row['pet_id'],
                    'pet_name' => $row['pet_name'],
                    'pet_owner_name' => $row['pet_owner_name'],
                    'service' => $row['service'] ?: 'No services',
                    'date_of_visit' => $row['date_of_visit'],
                    'appointment_time' => $row['appointment_time'],
                    'follow_up_date' => '', 
                    'diagnosis' => $row['notes'] ?: 'No diagnosis available',
                    'notes' => $row['payment_notes'] ?: $row['notes'] ?: '',
                    'total_cost' => $totalCost,
                    'amount_paid' => $amountPaid,
                    'change_amount' => $changeAmount,
                    'payment_date' => $paymentDate,
                    'appointment_status' => $row['appointment_status'],
                    'status' => $paymentStatus,
                    'record_type' => $row['record_type']
                ];
            }
            
            $conn->close();
            
            logError("Retrieved appointments and walk-ins", ["count" => count($appointments)]);
            
            sendResponse(true, "Appointments and walk-ins retrieved successfully", [
                "appointments" => $appointments,
                "count" => count($appointments)
            ]);
        }
        
        sendResponse(false, "Invalid GET request");
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("GET request error", $e->getMessage());
        sendResponse(false, "Failed to retrieve data: " . $e->getMessage());
    }
}

// Handle POST requests - Create or update payment
if ($method === 'POST') {
    $conn = null;
    try {
        $rawInput = file_get_contents('php://input');
        logError("Raw payment input received", ["length" => strlen($rawInput), "data" => substr($rawInput, 0, 500)]);
        
        if (empty($rawInput)) {
            sendResponse(false, "No data received in request body");
        }
        
        $data = json_decode($rawInput, true);
        if (json_last_error() !== JSON_ERROR_NONE) {
            sendResponse(false, "Invalid JSON data: " . json_last_error_msg());
        }
        
        logError("Decoded payment data", $data);
        
        $recordType = $data['record_type'] ?? 'Appointment';
        $required = ['total_cost', 'amount_paid', 'payment_date'];
        $errors = [];
        
        if ($recordType === 'Walk-in') {
            if (!isset($data['walk_in_id']) || (is_string($data['walk_in_id']) && trim($data['walk_in_id']) === '')) {
                $errors[] = "Walk-in ID is required";
            }
        } else {
            if (!isset($data['appointment_id']) || (is_string($data['appointment_id']) && trim($data['appointment_id']) === '')) {
                $errors[] = "Appointment ID is required";
            }
        }
        
        foreach ($required as $field) {
            if (!isset($data[$field]) || 
                (is_string($data[$field]) && trim($data[$field]) === '')) {
                $errors[] = ucfirst(str_replace('_', ' ', $field)) . " is required";
            }
        }
        
        if (!empty($errors)) {
            sendResponse(false, "Validation failed: " . implode(', ', $errors));
        }
        
        $conn = createConnection();
        $conn->begin_transaction();
        
        try {
            $appointmentId = isset($data['appointment_id']) ? intval($data['appointment_id']) : null;
            $walkInId = isset($data['walk_in_id']) ? intval($data['walk_in_id']) : null;
            $totalCost = floatval($data['total_cost']);
            $amountPaid = floatval($data['amount_paid']);
            $changeAmount = $amountPaid - $totalCost;
            $paymentDate = $data['payment_date'];
            $notes = $data['notes'] ?? '';
            $recordType = $data['record_type'] ?? 'Appointment';
            
            if ($amountPaid >= $totalCost && $totalCost > 0) {
                $status = 'Paid';
            } elseif ($amountPaid > 0) {
                $status = 'Partial';
            } else {
                $status = 'Unpaid';
            }
            
            logError("Processing payment", [
                "appointmentId" => $appointmentId,
                "walkInId" => $walkInId,
                "recordType" => $recordType,
                "totalCost" => $totalCost,
                "amountPaid" => $amountPaid,
                "status" => $status
            ]);
            
            if ($recordType === 'Walk-in') {
                $recordStmt = $conn->prepare("
                    SELECT pet_owner_id, pet_id, total_price 
                    FROM walk_ins 
                    WHERE walk_in_id = ?
                ");
                $recordStmt->bind_param("i", $walkInId);
                $recordStmt->execute();
                $recordResult = $recordStmt->get_result();
                
                if ($recordResult->num_rows === 0) {
                    throw new Exception("Walk-in record not found");
                }
                
                $recordData = $recordResult->fetch_assoc();
                $recordStmt->close();
                
                $existingPaymentStmt = $conn->prepare("SELECT payment_id FROM payments WHERE walk_in_id = ?");
                $existingPaymentStmt->bind_param("i", $walkInId);
                $existingPaymentStmt->execute();
                $existingResult = $existingPaymentStmt->get_result();
                
                if ($existingResult->num_rows > 0) {
                    $existingPayment = $existingResult->fetch_assoc();
                    $paymentId = $existingPayment['payment_id'];
                    
                    $updateStmt = $conn->prepare("
                        UPDATE payments 
                        SET total_cost = ?, amount_paid = ?, change_amount = ?, 
                            payment_date = ?, status = ?, notes = ?, updated_at = CURRENT_TIMESTAMP 
                        WHERE payment_id = ?
                    ");
                    $updateStmt->bind_param("dddsssi", 
                        $totalCost, $amountPaid, $changeAmount, 
                        $paymentDate, $status, $notes, $paymentId
                    );
                    
                    if (!$updateStmt->execute()) {
                        throw new Exception("Failed to update payment: " . $updateStmt->error);
                    }
                    $updateStmt->close();
                    
                    logError("Payment updated for walk-in", ["paymentId" => $paymentId]);
                    
                } else {
                    $insertStmt = $conn->prepare("
                        INSERT INTO payments 
                        (walk_in_id, pet_owner_id, pet_id, total_cost, amount_paid, change_amount, 
                         payment_date, status, service_type, notes) 
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Walk-in', ?)
                    ");
                    $insertStmt->bind_param("iiidddsss", 
                        $walkInId, $recordData['pet_owner_id'], $recordData['pet_id'],
                        $totalCost, $amountPaid, $changeAmount, $paymentDate, $status, $notes
                    );
                    
                    if (!$insertStmt->execute()) {
                        throw new Exception("Failed to create payment: " . $insertStmt->error);
                    }
                    
                    $paymentId = $conn->insert_id;
                    $insertStmt->close();
                    
                    logError("Payment created for walk-in", ["paymentId" => $paymentId, "walkInId" => $walkInId]);
                    
                    $servicesStmt = $conn->prepare("
                        SELECT walk_in_service_id, service_name, service_price, service_duration 
                        FROM walk_in_services 
                        WHERE walk_in_id = ?
                    ");
                    $servicesStmt->bind_param("i", $walkInId);
                    $servicesStmt->execute();
                    $servicesResult = $servicesStmt->get_result();
                    
                    while ($service = $servicesResult->fetch_assoc()) {
                        $itemStmt = $conn->prepare("
                            INSERT INTO payment_items 
                            (payment_id, walk_in_service_id, service_name, service_price, service_duration) 
                            VALUES (?, ?, ?, ?, ?)
                        ");
                        $itemStmt->bind_param("iisdi", 
                            $paymentId, $service['walk_in_service_id'], 
                            $service['service_name'], $service['service_price'], $service['service_duration']
                        );
                        $itemStmt->execute();
                        $itemStmt->close();
                    }
                    $servicesStmt->close();
                    
                    logError("Payment items created for walk-in", ["paymentId" => $paymentId]);
                }
                $existingPaymentStmt->close();
                
            } else {
                $recordStmt = $conn->prepare("
                    SELECT pet_owner_id, pet_id, total_price 
                    FROM appointments 
                    WHERE appointment_id = ?
                ");
                $recordStmt->bind_param("i", $appointmentId);
                $recordStmt->execute();
                $recordResult = $recordStmt->get_result();
                
                if ($recordResult->num_rows === 0) {
                    throw new Exception("Appointment not found");
                }
                
                $recordData = $recordResult->fetch_assoc();
                $recordStmt->close();
                
                $existingPaymentStmt = $conn->prepare("SELECT payment_id FROM payments WHERE appointment_id = ?");
                $existingPaymentStmt->bind_param("i", $appointmentId);
                $existingPaymentStmt->execute();
                $existingResult = $existingPaymentStmt->get_result();
                
                if ($existingResult->num_rows > 0) {
                    $existingPayment = $existingResult->fetch_assoc();
                    $paymentId = $existingPayment['payment_id'];
                    
                    $updateStmt = $conn->prepare("
                        UPDATE payments 
                        SET total_cost = ?, amount_paid = ?, change_amount = ?, 
                            payment_date = ?, status = ?, notes = ?, updated_at = CURRENT_TIMESTAMP 
                        WHERE payment_id = ?
                    ");
                    $updateStmt->bind_param("dddsssi", 
                        $totalCost, $amountPaid, $changeAmount, 
                        $paymentDate, $status, $notes, $paymentId
                    );
                    
                    if (!$updateStmt->execute()) {
                        throw new Exception("Failed to update payment: " . $updateStmt->error);
                    }
                    $updateStmt->close();
                    
                } else {
                    $insertStmt = $conn->prepare("
                        INSERT INTO payments 
                        (appointment_id, pet_owner_id, pet_id, total_cost, amount_paid, change_amount, 
                         payment_date, status, service_type, notes) 
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Appointment', ?)
                    ");
                    $insertStmt->bind_param("iiidddsss", 
                        $appointmentId, $recordData['pet_owner_id'], $recordData['pet_id'],
                        $totalCost, $amountPaid, $changeAmount, $paymentDate, $status, $notes
                    );
                    
                    if (!$insertStmt->execute()) {
                        throw new Exception("Failed to create payment: " . $insertStmt->error);
                    }
                    
                    $paymentId = $conn->insert_id;
                    $insertStmt->close();
                    
                    $servicesStmt = $conn->prepare("
                        SELECT appointment_service_id, service_name, service_price, service_duration 
                        FROM appointment_services 
                        WHERE appointment_id = ?
                    ");
                    $servicesStmt->bind_param("i", $appointmentId);
                    $servicesStmt->execute();
                    $servicesResult = $servicesStmt->get_result();
                    
                    while ($service = $servicesResult->fetch_assoc()) {
                        $itemStmt = $conn->prepare("
                            INSERT INTO payment_items 
                            (payment_id, appointment_service_id, service_name, service_price, service_duration) 
                            VALUES (?, ?, ?, ?, ?)
                        ");
                        $itemStmt->bind_param("iisdi", 
                            $paymentId, $service['appointment_service_id'], 
                            $service['service_name'], $service['service_price'], $service['service_duration']
                        );
                        $itemStmt->execute();
                        $itemStmt->close();
                    }
                    $servicesStmt->close();
                }
                $existingPaymentStmt->close();
            }
            
            logError("Payment saved successfully", ["paymentId" => $paymentId, "recordType" => $recordType]);
            
            $conn->commit();
            $conn->close();
            
            sendResponse(true, "Payment saved successfully", [
                "payment_id" => $paymentId,
                "status" => $status,
                "change_amount" => $changeAmount,
                "service_type" => $recordType
            ]);
            
        } catch (Exception $e) {
            $conn->rollback();
            throw $e;
        }
        
    } catch (Exception $e) {
        if ($conn) {
            $conn->rollback();
            $conn->close();
        }
        logError("POST request error", $e->getMessage());
        sendResponse(false, "Failed to save payment: " . $e->getMessage());
    }
}

// Handle PUT requests - Update payment status
if ($method === 'PUT') {
    $conn = null;
    try {
        if (!isset($_GET['id'])) {
            sendResponse(false, "Payment ID is required for update");
        }
        
        $paymentId = intval($_GET['id']);
        if ($paymentId <= 0) {
            sendResponse(false, "Invalid payment ID");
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
        
        $checkStmt = $conn->prepare("SELECT payment_id FROM payments WHERE payment_id = ?");
        $checkStmt->bind_param("i", $paymentId);
        $checkStmt->execute();
        $result = $checkStmt->get_result();
        
        if ($result->num_rows === 0) {
            $checkStmt->close();
            $conn->close();
            sendResponse(false, "Payment not found");
        }
        $checkStmt->close();
        
        if (isset($data['status'])) {
            $validStatuses = ['Paid', 'Unpaid', 'Partial'];
            if (!in_array($data['status'], $validStatuses)) {
                sendResponse(false, "Invalid status. Must be one of: " . implode(', ', $validStatuses));
            }
            
            $updateStmt = $conn->prepare("UPDATE payments SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE payment_id = ?");
            $updateStmt->bind_param("si", $data['status'], $paymentId);
            
            if (!$updateStmt->execute()) {
                throw new Exception("Failed to update payment: " . $updateStmt->error);
            }
            
            $updateStmt->close();
        }
        
        $conn->close();
        
        logError("Payment updated successfully", ["paymentId" => $paymentId]);
        
        sendResponse(true, "Payment updated successfully", [
            "paymentId" => $paymentId
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("PUT request error", $e->getMessage());
        sendResponse(false, "Failed to update payment: " . $e->getMessage());
    }
}

sendResponse(false, "Method not allowed: " . $method);
?>