<?php
// medical_treatment_api.php - HOSTED VERSION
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
        $response = array_merge($response, $data);
    }
    
    http_response_code($success ? 200 : 400);
    echo json_encode($response, JSON_UNESCAPED_UNICODE);
    exit();
}

function logError($message, $context = null) {
    $logMessage = date('[Y-m-d H:i:s] MEDICAL_TREATMENT_API: ') . $message;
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
        
        // Database should already exist in hosted environment
        if (!$conn->select_db($database)) {
            throw new Exception("Error selecting database: " . $conn->error);
        }
        
        ensureMedicalTreatmentTablesExist($conn);
        
        logError("Database connection successful");
        return $conn;
        
    } catch (Exception $e) {
        logError("Connection failed", ["error" => $e->getMessage()]);
        throw new Exception("Database connection failed: " . $e->getMessage());
    }
}

function ensureMedicalTreatmentTablesExist($conn) {
    try {
        $result = $conn->query("SHOW TABLES LIKE 'medical_treatments'");
        if ($result && $result->num_rows == 0) {
            createMedicalTreatmentTables($conn);
        } else {
            // Check if we need to add new columns
            $checkColumns = $conn->query("SHOW COLUMNS FROM medical_treatments LIKE 'services_availed'");
            if ($checkColumns && $checkColumns->num_rows == 0) {
                $conn->query("ALTER TABLE medical_treatments ADD COLUMN services_availed TEXT DEFAULT NULL AFTER treatment");
                $conn->query("ALTER TABLE medical_treatments ADD COLUMN vet_assigned TEXT DEFAULT NULL AFTER services_availed");
                $conn->query("ALTER TABLE medical_treatments ADD COLUMN medical_prescription TEXT DEFAULT NULL AFTER vet_assigned");
                logError("Added services_availed, vet_assigned, and medical_prescription columns to medical_treatments table");
            } else {
                // Check if vet_assigned exists
                $checkVetColumn = $conn->query("SHOW COLUMNS FROM medical_treatments LIKE 'vet_assigned'");
                if ($checkVetColumn && $checkVetColumn->num_rows == 0) {
                    $conn->query("ALTER TABLE medical_treatments ADD COLUMN vet_assigned TEXT DEFAULT NULL AFTER services_availed");
                    logError("Added vet_assigned column to medical_treatments table");
                }
            }
        }
        
    } catch (Exception $e) {
        logError("Error checking medical treatment tables", $e->getMessage());
    }
}

function createMedicalTreatmentTables($conn) {
    $medicalTreatmentsSql = "CREATE TABLE IF NOT EXISTS `medical_treatments` (
        `treatment_id` int(11) NOT NULL AUTO_INCREMENT,
        `pet_id` int(11) NOT NULL,
        `date_of_visit` date NOT NULL,
        `weight` decimal(5,2) DEFAULT NULL,
        `temperature` decimal(4,1) DEFAULT NULL,
        `diagnosis` text NOT NULL,
        `clinical_finding` text NOT NULL,
        `treatment` text NOT NULL,
        `services_availed` text DEFAULT NULL,
        `vet_assigned` text DEFAULT NULL,
        `medical_prescription` text DEFAULT NULL,
        `follow_up_date` date DEFAULT NULL,
        `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
        `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (`treatment_id`),
        KEY `fk_medical_treatment_pet` (`pet_id`),
        UNIQUE KEY `unique_treatment` (`pet_id`, `date_of_visit`, `diagnosis`(100)),
        CONSTRAINT `fk_medical_treatment_pet` FOREIGN KEY (`pet_id`) REFERENCES `pets` (`pet_id`) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
    
    if (!$conn->query($medicalTreatmentsSql)) {
        throw new Exception("Failed to create medical_treatments table: " . $conn->error);
    }
    
    logError("Medical treatment tables created successfully");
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
        
        $conn->close();
        
        sendResponse(true, "Medical Treatment API test successful", [
            "database" => $dbInfo['db_name'],
            "treatment_count" => $treatmentCountData['count'],
            "php_version" => phpversion()
        ]);
    } catch (Exception $e) {
        sendResponse(false, "Medical Treatment API test failed: " . $e->getMessage());
    }
}

// GET pet owners endpoint
if (isset($_GET['petowners'])) {
    $conn = null;
    try {
        $conn = createConnection();
        
        $sql = "SELECT owner_id, first_name, last_name, CONCAT(first_name, ' ', last_name) as full_name FROM pet_owners ORDER BY first_name, last_name";
        $result = $conn->query($sql);
        
        if (!$result) {
            throw new Exception("Query failed: " . $conn->error);
        }
        
        $petOwners = [];
        while ($row = $result->fetch_assoc()) {
            $petOwners[] = [
                'owner_id' => (int)$row['owner_id'],
                'full_name' => $row['full_name']
            ];
        }
        
        $conn->close();
        
        sendResponse(true, "Pet owners retrieved successfully", [
            "petOwners" => $petOwners
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("GET pet owners error", $e->getMessage());
        sendResponse(false, "Failed to retrieve pet owners: " . $e->getMessage());
    }
}

// GET pets by owner endpoint
if (isset($_GET['petsByOwner'])) {
    $conn = null;
    try {
        $ownerId = intval($_GET['petsByOwner']);
        $conn = createConnection();
        
        $stmt = $conn->prepare("SELECT pet_id as id, pet_name FROM pets WHERE owner_id = ? ORDER BY pet_name");
        $stmt->bind_param("i", $ownerId);
        $stmt->execute();
        $result = $stmt->get_result();
        
        $pets = [];
        while ($row = $result->fetch_assoc()) {
            $pets[] = [
                'id' => (int)$row['id'],
                'pet_name' => $row['pet_name']
            ];
        }
        
        $stmt->close();
        $conn->close();
        
        sendResponse(true, "Pets retrieved successfully", [
            "pets" => $pets
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("GET pets by owner error", $e->getMessage());
        sendResponse(false, "Failed to retrieve pets: " . $e->getMessage());
    }
}

$method = $_SERVER['REQUEST_METHOD'];

// Handle GET requests - Retrieve medical treatments
if ($method === 'GET' && !isset($_GET['test']) && !isset($_GET['petowners']) && !isset($_GET['petsByOwner'])) {
    $conn = null;
    try {
        $conn = createConnection();
        
        if (isset($_GET['treatment_id'])) {
            $treatmentId = intval($_GET['treatment_id']);
            $stmt = $conn->prepare("
                SELECT 
                    mt.*,
                    p.pet_name,
                    CONCAT(po.first_name, ' ', po.last_name) as pet_owner_name
                FROM medical_treatments mt
                JOIN pets p ON mt.pet_id = p.pet_id
                JOIN pet_owners po ON p.owner_id = po.owner_id
                WHERE mt.treatment_id = ?
            ");
            $stmt->bind_param("i", $treatmentId);
            $stmt->execute();
            $result = $stmt->get_result();
            
            if ($result->num_rows === 0) {
                sendResponse(false, "Medical treatment record not found");
            }
            
            $treatment = $result->fetch_assoc();
            $stmt->close();
            $conn->close();
            
            sendResponse(true, "Medical treatment record retrieved successfully", [
                "treatment" => $treatment
            ]);
        }
        
        if (isset($_GET['pet_id'])) {
            $petId = intval($_GET['pet_id']);
            $stmt = $conn->prepare("
                SELECT 
                    mt.*,
                    p.pet_name,
                    CONCAT(po.first_name, ' ', po.last_name) as pet_owner_name
                FROM medical_treatments mt
                JOIN pets p ON mt.pet_id = p.pet_id
                JOIN pet_owners po ON p.owner_id = po.owner_id
                WHERE mt.pet_id = ?
                ORDER BY mt.date_of_visit DESC
            ");
            $stmt->bind_param("i", $petId);
            $stmt->execute();
            $result = $stmt->get_result();
            
            $treatments = [];
            while ($row = $result->fetch_assoc()) {
                $treatments[] = [
                    'treatmentID' => (int)$row['treatment_id'],
                    'pet_id' => (int)$row['pet_id'],
                    'pet_name' => $row['pet_name'],
                    'pet_owner_name' => $row['pet_owner_name'],
                    'date_of_visit' => $row['date_of_visit'],
                    'weight' => $row['weight'],
                    'visit_weight' => $row['weight'],
                    'temperature' => $row['temperature'],
                    'diagnosis' => $row['diagnosis'],
                    'clinical_finding' => $row['clinical_finding'],
                    'treatment' => $row['treatment'],
                    'services_availed' => $row['services_availed'] ?? null,
                    'vet_assigned' => $row['vet_assigned'] ?? null,
                    'medical_prescription' => $row['medical_prescription'] ?? null,
                    'follow_up_date' => $row['follow_up_date'],
                    'created_at' => $row['created_at'],
                    'updated_at' => $row['updated_at']
                ];
            }
            
            $stmt->close();
            $conn->close();
            
            logError("Medical treatments retrieved", ["count" => count($treatments), "petId" => $petId]);
            
            sendResponse(true, "Medical treatments retrieved successfully", [
                "treatments" => $treatments,
                "count" => count($treatments)
            ]);
        }
        
        // Get all medical treatments
        $sql = "
            SELECT 
                mt.treatment_id,
                mt.pet_id,
                mt.date_of_visit,
                mt.weight,
                mt.temperature,
                mt.diagnosis,
                mt.clinical_finding,
                mt.treatment,
                mt.services_availed,
                mt.vet_assigned,
                mt.medical_prescription,
                mt.follow_up_date,
                mt.created_at,
                mt.updated_at,
                p.pet_name,
                CONCAT(po.first_name, ' ', po.last_name) as pet_owner_name
            FROM medical_treatments mt
            JOIN pets p ON mt.pet_id = p.pet_id
            JOIN pet_owners po ON p.owner_id = po.owner_id
            ORDER BY mt.created_at DESC
        ";
        
        $result = $conn->query($sql);
        
        if (!$result) {
            throw new Exception("Query failed: " . $conn->error);
        }
        
        $treatments = [];
        while ($row = $result->fetch_assoc()) {
            $treatments[] = [
                'treatmentID' => (int)$row['treatment_id'],
                'treatment_id' => (int)$row['treatment_id'],
                'pet_id' => (int)$row['pet_id'],
                'pet_name' => $row['pet_name'],
                'pet_owner_name' => $row['pet_owner_name'],
                'date_of_visit' => $row['date_of_visit'],
                'weight' => (float)$row['weight'],
                'visit_weight' => (float)$row['weight'],
                'temperature' => (float)$row['temperature'],
                'diagnosis' => $row['diagnosis'],
                'clinical_finding' => $row['clinical_finding'],
                'treatment' => $row['treatment'],
                'services_availed' => $row['services_availed'] ?? null,
                'vet_assigned' => $row['vet_assigned'] ?? null,
                'medical_prescription' => $row['medical_prescription'] ?? null,
                'follow_up_date' => $row['follow_up_date'],
                'created_at' => $row['created_at'],
                'updated_at' => $row['updated_at']
            ];
        }
        
        $conn->close();
        
        sendResponse(true, "Medical treatments retrieved successfully", [
            "treatments" => $treatments,
            "count" => count($treatments)
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("GET request error", $e->getMessage());
        sendResponse(false, "Failed to retrieve medical treatments: " . $e->getMessage());
    }
}

// Handle POST requests - Create medical treatment record
if ($method === 'POST') {
    $conn = null;
    try {
        $rawInput = file_get_contents('php://input');
        logError("Raw input received", ["length" => strlen($rawInput), "content" => substr($rawInput, 0, 500)]);
        
        if (empty($rawInput)) {
            sendResponse(false, "No data received in request body");
        }
        
        $data = json_decode($rawInput, true);
        if (json_last_error() !== JSON_ERROR_NONE) {
            sendResponse(false, "Invalid JSON data: " . json_last_error_msg());
        }
        
        logError("Parsed POST data", $data);
        
        // Validate required fields
        $required = ['petId', 'dateOfVisit', 'weight', 'temperature', 'diagnosis', 'clinicalFinding', 'treatment'];
        $errors = [];
        
        foreach ($required as $field) {
            if (!isset($data[$field]) || 
                (is_string($data[$field]) && trim($data[$field]) === '') ||
                (is_numeric($data[$field]) && $data[$field] === '')) {
                $errors[] = ucfirst(str_replace(['Id', 'Of'], ['ID', ' of '], $field)) . " is required";
            }
        }
        
        if (!empty($errors)) {
            sendResponse(false, "Validation failed: " . implode(', ', $errors));
        }
        
        $conn = createConnection();
        $conn->begin_transaction();
        
        try {
            $petId = intval($data['petId']);
            $dateOfVisit = $data['dateOfVisit'];
            $weight = floatval($data['weight']);
            $temperature = floatval($data['temperature']);
            $diagnosis = trim($data['diagnosis']);
            $clinicalFinding = trim($data['clinicalFinding']);
            $treatment = trim($data['treatment']);
            
            // Handle optional fields
            $servicesAvailed = null;
            if (isset($data['servicesAvailed']) && trim($data['servicesAvailed']) !== '') {
                $servicesAvailed = trim($data['servicesAvailed']);
            }
            
            $vetAssigned = null;
            if (isset($data['vetAssigned']) && trim($data['vetAssigned']) !== '') {
                $vetAssigned = trim($data['vetAssigned']);
            }
            
            $medicalPrescription = null;
            if (isset($data['medicalPrescription']) && trim($data['medicalPrescription']) !== '') {
                $medicalPrescription = trim($data['medicalPrescription']);
            }
            
            $followUpDate = null;
            if (!empty($data['followUpDate']) && trim($data['followUpDate']) !== '') {
                $followUpDate = $data['followUpDate'];
            }
            
            logError("Processing treatment data", [
                "petId" => $petId,
                "servicesAvailed" => $servicesAvailed,
                "vetAssigned" => $vetAssigned,
                "medicalPrescription" => $medicalPrescription
            ]);
            
            // Verify pet exists
            $petStmt = $conn->prepare("SELECT pet_id FROM pets WHERE pet_id = ?");
            $petStmt->bind_param("i", $petId);
            $petStmt->execute();
            $petResult = $petStmt->get_result();
            
            if ($petResult->num_rows === 0) {
                throw new Exception("Pet not found with ID: " . $petId);
            }
            $petStmt->close();
            
            // Check for duplicate treatment
            $duplicateStmt = $conn->prepare("
                SELECT treatment_id 
                FROM medical_treatments 
                WHERE pet_id = ? AND date_of_visit = ? AND diagnosis = ?
            ");
            $duplicateStmt->bind_param("iss", $petId, $dateOfVisit, $diagnosis);
            $duplicateStmt->execute();
            $duplicateResult = $duplicateStmt->get_result();
            
            if ($duplicateResult->num_rows > 0) {
                throw new Exception("Duplicate treatment record: A treatment with the same diagnosis already exists for this pet on " . $dateOfVisit);
            }
            $duplicateStmt->close();
            
            // Insert medical treatment record
            $treatmentStmt = $conn->prepare("
                INSERT INTO medical_treatments 
                (pet_id, date_of_visit, weight, temperature, diagnosis, clinical_finding, treatment, services_availed, vet_assigned, medical_prescription, follow_up_date) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ");
            
            $treatmentStmt->bind_param("isddsssssss", 
                $petId, 
                $dateOfVisit, 
                $weight, 
                $temperature, 
                $diagnosis,
                $clinicalFinding,
                $treatment,
                $servicesAvailed,
                $vetAssigned,
                $medicalPrescription,
                $followUpDate
            );
            
            if (!$treatmentStmt->execute()) {
                throw new Exception("Failed to insert medical treatment record: " . $treatmentStmt->error);
            }
            
            $treatmentId = $conn->insert_id;
            $treatmentStmt->close();
            
            // Verify the data was saved correctly
            $verifyStmt = $conn->prepare("
                SELECT services_availed, vet_assigned, medical_prescription 
                FROM medical_treatments 
                WHERE treatment_id = ?
            ");
            $verifyStmt->bind_param("i", $treatmentId);
            $verifyStmt->execute();
            $verifyResult = $verifyStmt->get_result();
            $savedData = $verifyResult->fetch_assoc();
            $verifyStmt->close();
            
            logError("Treatment saved successfully", [
                "treatmentId" => $treatmentId,
                "saved_services_availed" => $savedData['services_availed'],
                "saved_vet_assigned" => $savedData['vet_assigned'],
                "saved_medical_prescription" => $savedData['medical_prescription']
            ]);
            
            $conn->commit();
            $conn->close();
            
            sendResponse(true, "Medical treatment record created successfully", [
                "treatment_id" => $treatmentId,
                "pet_id" => $petId,
                "date_of_visit" => $dateOfVisit,
                "services_availed" => $savedData['services_availed'],
                "vet_assigned" => $savedData['vet_assigned'],
                "medical_prescription" => $savedData['medical_prescription']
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
        sendResponse(false, "Failed to create medical treatment record: " . $e->getMessage());
    }
}

// Handle PUT requests - Update medical treatment record
if ($method === 'PUT') {
    $conn = null;
    try {
        if (!isset($_GET['id'])) {
            sendResponse(false, "Treatment ID is required for update");
        }
        
        $treatmentId = intval($_GET['id']);
        if ($treatmentId <= 0) {
            sendResponse(false, "Invalid treatment ID");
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
        
        // Check if treatment exists
        $checkStmt = $conn->prepare("SELECT treatment_id FROM medical_treatments WHERE treatment_id = ?");
        $checkStmt->bind_param("i", $treatmentId);
        $checkStmt->execute();
        $result = $checkStmt->get_result();
        
        if ($result->num_rows === 0) {
            $checkStmt->close();
            $conn->close();
            sendResponse(false, "Medical treatment record not found");
        }
        $checkStmt->close();
        
        // Build update query dynamically
        $updateFields = [];
        $values = [];
        $types = '';
        
        $allowedFields = [
            'date_of_visit' => 'dateOfVisit',
            'weight' => 'weight',
            'temperature' => 'temperature',
            'diagnosis' => 'diagnosis',
            'clinical_finding' => 'clinicalFinding',
            'treatment' => 'treatment',
            'services_availed' => 'servicesAvailed',
            'vet_assigned' => 'vetAssigned',
            'medical_prescription' => 'medicalPrescription',
            'follow_up_date' => 'followUpDate'
        ];
        
        foreach ($allowedFields as $dbField => $dataField) {
            if (isset($data[$dataField])) {
                $updateFields[] = "$dbField = ?";
                $values[] = $data[$dataField];
                
                if (in_array($dbField, ['weight', 'temperature'])) {
                    $types .= 'd';
                } else {
                    $types .= 's';
                }
            }
        }
        
        if (empty($updateFields)) {
            sendResponse(false, "No valid fields provided for update");
        }
        
        $updateFields[] = "updated_at = CURRENT_TIMESTAMP";
        
        $sql = "UPDATE medical_treatments SET " . implode(", ", $updateFields) . " WHERE treatment_id = ?";
        $values[] = $treatmentId;
        $types .= 'i';
        
        $updateStmt = $conn->prepare($sql);
        $updateStmt->bind_param($types, ...$values);
        
        if (!$updateStmt->execute()) {
            throw new Exception("Failed to update medical treatment record: " . $updateStmt->error);
        }
        
        $updateStmt->close();
        $conn->close();
        
        logError("Medical treatment record updated successfully", ["treatmentId" => $treatmentId]);
        
        sendResponse(true, "Medical treatment record updated successfully", [
            "treatmentId" => $treatmentId
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("PUT request error", $e->getMessage());
        sendResponse(false, "Failed to update medical treatment record: " . $e->getMessage());
    }
}

// Handle DELETE requests
if ($method === 'DELETE') {
    $conn = null;
    try {
        if (!isset($_GET['id'])) {
            sendResponse(false, "Treatment ID is required for deletion");
        }
        
        $treatmentId = intval($_GET['id']);
        if ($treatmentId <= 0) {
            sendResponse(false, "Invalid treatment ID");
        }
        
        $conn = createConnection();
        
        $deleteStmt = $conn->prepare("DELETE FROM medical_treatments WHERE treatment_id = ?");
        $deleteStmt->bind_param("i", $treatmentId);
        
        if (!$deleteStmt->execute()) {
            throw new Exception("Failed to delete medical treatment record: " . $deleteStmt->error);
        }
        
        $affectedRows = $deleteStmt->affected_rows;
        $deleteStmt->close();
        $conn->close();
        
        if ($affectedRows === 0) {
            sendResponse(false, "Medical treatment record not found");
        }
        
        logError("Medical treatment record deleted successfully", ["treatmentId" => $treatmentId]);
        
        sendResponse(true, "Medical treatment record deleted successfully");
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        logError("DELETE request error", $e->getMessage());
        sendResponse(false, "Failed to delete medical treatment record: " . $e->getMessage());
    }
}

sendResponse(false, "Method not allowed: " . $method);
?>