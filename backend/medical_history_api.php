<?php
// medical_history_api.php - Medical History management API - HOSTED VERSION
error_reporting(E_ALL);
ini_set('display_errors', 1);
ini_set('log_errors', 1);
ini_set('memory_limit', '256M');
ini_set('max_execution_time', 300);

ob_start();

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// HOSTED DATABASE CREDENTIALS - Same as appointment_api.php
$host = "localhost";
$username = "u572625467_Animalandia_2";
$password = "AnimalandiaCapstone2";
$database = "u572625467_animalandia";

// Response function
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

// Error logging function
function logError($message, $context = null) {
    $logMessage = date('[Y-m-d H:i:s] ') . $message;
    if ($context) {
        $logMessage .= ' - Context: ' . json_encode($context);
    }
    error_log($logMessage);
}

// Database connection function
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
        
        ensureTablesExist($conn);
        
        logError("Medical History API connection successful");
        return $conn;
        
    } catch (Exception $e) {
        logError("Connection failed", ["error" => $e->getMessage()]);
        throw new Exception("Database connection failed: " . $e->getMessage());
    }
}

// Ensure medical history tables exist with extended fields
function ensureTablesExist($conn) {
    try {
        $result = $conn->query("SHOW TABLES LIKE 'medical_treatments'");
        if ($result && $result->num_rows == 0) {
            createMedicalTreatmentTable($conn);
        } else {
            $result = $conn->query("DESCRIBE medical_treatments");
            if ($result) {
                $columns = [];
                while ($row = $result->fetch_assoc()) {
                    $columns[] = $row['Field'];
                }
                
                $requiredColumns = [
                    'treatment_id', 'pet_id', 'date_of_visit', 'weight', 'temperature', 
                    'diagnosis', 'clinical_finding', 'treatment', 'follow_up_date',
                    'vet_assigned', 'symptoms', 'services_availed', 'medical_prescription', 'notes'
                ];
                
                $missingColumns = array_diff($requiredColumns, $columns);
                
                if (!empty($missingColumns)) {
                    logError("Adding missing columns to medical_treatments table", $missingColumns);
                    addMissingColumns($conn, $missingColumns);
                }
            }
        }
    } catch (Exception $e) {
        logError("Error checking tables", $e->getMessage());
        createMedicalTreatmentTable($conn);
    }
}

// Add missing columns to existing table
function addMissingColumns($conn, $missingColumns) {
    $columnDefinitions = [
        'vet_assigned' => 'TEXT DEFAULT NULL',
        'symptoms' => 'TEXT DEFAULT NULL',
        'services_availed' => 'TEXT DEFAULT NULL',
        'medical_prescription' => 'TEXT DEFAULT NULL',
        'notes' => 'TEXT DEFAULT NULL'
    ];
    
    foreach ($missingColumns as $column) {
        if (isset($columnDefinitions[$column])) {
            $sql = "ALTER TABLE medical_treatments ADD COLUMN `$column` " . $columnDefinitions[$column];
            if (!$conn->query($sql)) {
                logError("Failed to add column $column", $conn->error);
            } else {
                logError("Added column $column successfully");
            }
        }
    }
}

// Create medical treatments table with extended fields
function createMedicalTreatmentTable($conn) {
    $treatmentsSql = "CREATE TABLE IF NOT EXISTS `medical_treatments` (
        `treatment_id` int(11) NOT NULL AUTO_INCREMENT,
        `pet_id` int(11) NOT NULL,
        `date_of_visit` date NOT NULL,
        `weight` decimal(5,2) NOT NULL,
        `temperature` decimal(4,1) NOT NULL,
        `diagnosis` text NOT NULL,
        `clinical_finding` text NOT NULL,
        `treatment` text NOT NULL,
        `follow_up_date` date DEFAULT NULL,
        `vet_assigned` text DEFAULT NULL,
        `symptoms` text DEFAULT NULL,
        `services_availed` text DEFAULT NULL,
        `medical_prescription` text DEFAULT NULL,
        `notes` text DEFAULT NULL,
        `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
        `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (`treatment_id`),
        KEY `fk_treatment_pet` (`pet_id`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
    
    if (!$conn->query($treatmentsSql)) {
        throw new Exception("Failed to create medical_treatments table: " . $conn->error);
    }
    
    logError("Medical treatments table created successfully with extended fields");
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
        
        $treatmentCount = $conn->query("SELECT COUNT(*) as count FROM medical_treatments");
        $treatmentCountData = $treatmentCount ? $treatmentCount->fetch_assoc() : ['count' => 0];
        
        $columnsResult = $conn->query("SHOW COLUMNS FROM medical_treatments");
        $columns = [];
        while ($row = $columnsResult->fetch_assoc()) {
            $columns[] = $row['Field'];
        }
        
        $conn->close();
        
        sendResponse(true, "Medical History API test successful", [
            "database" => $dbInfo['db_name'],
            "treatment_count" => $treatmentCountData['count'],
            "php_version" => phpversion(),
            "columns" => $columns
        ]);
    } catch (Exception $e) {
        sendResponse(false, "Medical History API test failed: " . $e->getMessage());
    }
}

$method = $_SERVER['REQUEST_METHOD'];

// Handle GET requests only (Read-only API)
if ($method === 'GET' && !isset($_GET['test'])) {
    $conn = null;
    try {
        $conn = createConnection();
        
        // Get specific medical history record by ID
        if (isset($_GET['id'])) {
            $treatmentId = intval($_GET['id']);
            $stmt = $conn->prepare("
                SELECT 
                    mt.*,
                    CONCAT(po.first_name, ' ', po.last_name) as pet_owner_name,
                    p.pet_name
                FROM medical_treatments mt
                JOIN pets p ON mt.pet_id = p.pet_id
                JOIN pet_owners po ON p.owner_id = po.owner_id
                WHERE mt.treatment_id = ?
            ");
            $stmt->bind_param("i", $treatmentId);
            $stmt->execute();
            $result = $stmt->get_result();
            
            if ($result->num_rows === 0) {
                sendResponse(false, "Medical history record not found");
            }
            
            $history = $result->fetch_assoc();
            $stmt->close();
            $conn->close();
            
            sendResponse(true, "Medical history record retrieved successfully", [
                "history" => $history
            ]);
        }
        
        // Get medical history for specific pet
        if (isset($_GET['pet_id'])) {
            $petId = intval($_GET['pet_id']);
            $stmt = $conn->prepare("
                SELECT 
                    mt.treatment_id,
                    mt.pet_id,
                    mt.date_of_visit,
                    mt.vet_assigned,
                    mt.symptoms,
                    mt.diagnosis,
                    mt.treatment,
                    mt.services_availed,
                    mt.medical_prescription,
                    mt.follow_up_date,
                    mt.notes,
                    mt.weight,
                    mt.temperature,
                    mt.clinical_finding,
                    mt.created_at,
                    CONCAT(po.first_name, ' ', po.last_name) as pet_owner_name,
                    p.pet_name
                FROM medical_treatments mt
                JOIN pets p ON mt.pet_id = p.pet_id
                JOIN pet_owners po ON p.owner_id = po.owner_id
                WHERE mt.pet_id = ?
                ORDER BY mt.date_of_visit DESC
            ");
            $stmt->bind_param("i", $petId);
            $stmt->execute();
            $result = $stmt->get_result();
            
            $histories = [];
            while ($row = $result->fetch_assoc()) {
                $histories[] = [
                    'treatmentID' => (int)$row['treatment_id'],
                    'pet_id' => (int)$row['pet_id'],
                    'pet_name' => $row['pet_name'],
                    'pet_owner_name' => $row['pet_owner_name'],
                    'date_of_visit' => $row['date_of_visit'],
                    'vet_assigned' => $row['vet_assigned'],
                    'symptoms' => $row['symptoms'],
                    'diagnosis' => $row['diagnosis'],
                    'treatment_given' => $row['treatment'],
                    'services_availed' => $row['services_availed'],
                    'medication_prescribed' => $row['medical_prescription'],
                    'follow_up_date' => $row['follow_up_date'],
                    'notes' => $row['notes'],
                    'weight' => $row['weight'],
                    'temperature' => $row['temperature'],
                    'clinical_finding' => $row['clinical_finding'],
                    'created_at' => $row['created_at']
                ];
            }
            
            $stmt->close();
            $conn->close();
            
            sendResponse(true, "Medical histories for pet retrieved successfully", [
                "histories" => $histories,
                "count" => count($histories)
            ]);
        }
        
        // Get all medical histories (default)
        $sql = "
            SELECT 
                mt.treatment_id,
                mt.pet_id,
                mt.date_of_visit,
                COALESCE(mt.vet_assigned, 'Not specified') as vet_assigned,
                COALESCE(mt.symptoms, 'Not specified') as symptoms,
                mt.diagnosis,
                mt.treatment,
                COALESCE(mt.services_availed, 'None') as services_availed,
                COALESCE(mt.medical_prescription, 'Not specified') as medication_prescribed,
                mt.follow_up_date,
                COALESCE(mt.notes, '') as notes,
                mt.weight,
                mt.temperature,
                mt.clinical_finding,
                mt.created_at,
                CONCAT(po.first_name, ' ', po.last_name) as pet_owner_name,
                p.pet_name
            FROM medical_treatments mt
            JOIN pets p ON mt.pet_id = p.pet_id
            JOIN pet_owners po ON p.owner_id = po.owner_id
            ORDER BY mt.created_at DESC
        ";
        
        $result = $conn->query($sql);
        
        if (!$result) {
            throw new Exception("Query failed: " . $conn->error);
        }
        
        $histories = [];
        while ($row = $result->fetch_assoc()) {
            $histories[] = [
                'treatmentID' => (int)$row['treatment_id'],
                'pet_id' => (int)$row['pet_id'],
                'pet_name' => $row['pet_name'],
                'pet_owner_name' => $row['pet_owner_name'],
                'date_of_visit' => $row['date_of_visit'],
                'vet_assigned' => $row['vet_assigned'],
                'symptoms' => $row['symptoms'],
                'diagnosis' => $row['diagnosis'],
                'treatment_given' => $row['treatment'],
                'services_availed' => $row['services_availed'],
                'medication_prescribed' => $row['medication_prescribed'],
                'follow_up_date' => $row['follow_up_date'],
                'notes' => $row['notes'],
                'weight' => $row['weight'],
                'temperature' => $row['temperature'],
                'clinical_finding' => $row['clinical_finding'],
                'created_at' => $row['created_at']
            ];
        }
        
        $conn->close();
        
        logError("Medical histories retrieved successfully", ["count" => count($histories)]);
        if (count($histories) > 0) {
            logError("First record data", [
                "services_availed" => $histories[0]['services_availed'],
                "medication_prescribed" => $histories[0]['medication_prescribed'],
                "vet_assigned" => $histories[0]['vet_assigned']
            ]);
        }
        
        sendResponse(true, "Medical histories retrieved successfully", [
            "histories" => $histories,
            "count" => count($histories)
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("GET request error", $e->getMessage());
        sendResponse(false, "Failed to retrieve medical histories: " . $e->getMessage());
    }
}

// Handle non-GET requests
if ($method !== 'GET') {
    sendResponse(false, "Medical History API is read-only. Method not allowed: " . $method);
}

// Default response
sendResponse(false, "Invalid request");
?>