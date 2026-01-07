<?php
// pet_profile_api.php - UPDATED FOR HOSTED ENVIRONMENT
error_reporting(E_ALL);
ini_set('display_errors', 0);
ini_set('log_errors', 1);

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

function createConnection() {
    global $host, $username, $password, $database;
    
    try {
        $conn = new mysqli($host, $username, $password, $database);
        
        if ($conn->connect_error) {
            throw new Exception("Connection failed: " . $conn->connect_error);
        }
        
        if (!$conn->set_charset("utf8mb4")) {
            throw new Exception("Error setting charset: " . $conn->error);
        }
        
        return $conn;
        
    } catch (Exception $e) {
        throw new Exception("Database connection failed: " . $e->getMessage());
    }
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

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $conn = null;
    try {
        $petId = isset($_GET['pet_id']) ? (int)$_GET['pet_id'] : null;
        
        if (!$petId) {
            sendResponse(false, "Pet ID is required");
        }
        
        $conn = createConnection();
        
        // Get pet data with owner information and UID from pet_rfid table
        $petSql = "SELECT 
                    p.*,
                    po.first_name,
                    po.middle_name,
                    po.last_name,
                    po.phone_number,
                    po.email,
                    pr.uid
                FROM pets p 
                LEFT JOIN pet_owners po ON p.owner_id = po.owner_id 
                LEFT JOIN pet_rfid pr ON p.pet_id = pr.pet_id
                WHERE p.pet_id = ?";
        
        $petStmt = $conn->prepare($petSql);
        $petStmt->bind_param("i", $petId);
        $petStmt->execute();
        $petResult = $petStmt->get_result();
        
        if (!$petResult || $petResult->num_rows === 0) {
            $petStmt->close();
            $conn->close();
            sendResponse(false, "Pet not found");
        }
        
        $petRow = $petResult->fetch_assoc();
        $petStmt->close();
        
        // Get medical history with vet_assigned field
        $medicalSql = "SELECT * FROM medical_treatments WHERE pet_id = ? ORDER BY date_of_visit DESC";
        $medicalStmt = $conn->prepare($medicalSql);
        $medicalStmt->bind_param("i", $petId);
        $medicalStmt->execute();
        $medicalResult = $medicalStmt->get_result();
        
        $medicalHistory = [];
        while ($medicalRow = $medicalResult->fetch_assoc()) {
            $medicalHistory[] = [
                'treatmentID' => $medicalRow['treatment_id'],
                'date_of_visit' => $medicalRow['date_of_visit'],
                'weight' => $medicalRow['weight'],
                'visit_weight' => $medicalRow['weight'],
                'temperature' => $medicalRow['temperature'],
                'diagnosis' => $medicalRow['diagnosis'],
                'clinical_finding' => $medicalRow['clinical_finding'],
                'treatment' => $medicalRow['treatment'],
                'treatment_given' => $medicalRow['treatment'],
                'services_availed' => $medicalRow['services_availed'],
                'vet_assigned' => $medicalRow['vet_assigned'],
                'medical_prescription' => $medicalRow['medical_prescription'],
                'follow_up_date' => $medicalRow['follow_up_date']
            ];
        }
        $medicalStmt->close();
        
        // Format pet data
        $ownerParts = array_filter([
            $petRow['first_name'],
            $petRow['middle_name'],
            $petRow['last_name']
        ]);
        $fullName = implode(' ', $ownerParts);
        
        $profileImage = processImageForDisplay($petRow['profile_image']);
        
        $gender = strtolower($petRow['gender']);
        if ($gender === 'male') {
            $gender = 'Male';
        } elseif ($gender === 'female') {
            $gender = 'Female';
        } else {
            $gender = $petRow['gender'];
        }
        
        $petData = [
            'id' => (int)$petRow['pet_id'],
            'petId' => (int)$petRow['pet_id'],
            'pet_id' => (int)$petRow['pet_id'],
            'petName' => $petRow['pet_name'],
            'name' => $petRow['pet_name'],
            'species' => $petRow['species'],
            'breed' => $petRow['breed'],
            'gender' => $gender,
            'dateOfBirth' => $petRow['date_of_birth'],
            'color' => $petRow['color'],
            'weight' => $petRow['weight'],
            'dateRegistered' => $petRow['date_registered'],
            'qrId' => $petRow['qr_id'],
            'qr_id' => $petRow['qr_id'],
            'uid' => $petRow['uid'],
            'qrCodeData' => $petRow['qr_code_data'],
            'profileImage' => $profileImage,
            'ownerName' => $fullName ?: 'Unknown Owner',
            'ownerFirstName' => $petRow['first_name'],
            'ownerMiddleName' => $petRow['middle_name'],
            'ownerLastName' => $petRow['last_name'],
            'phoneNumber' => $petRow['phone_number'],
            'email' => $petRow['email']
        ];
        
        $conn->close();
        
        error_log("Pet profile API - Medical history count: " . count($medicalHistory));
        if (count($medicalHistory) > 0) {
            error_log("First medical record services_availed: " . ($medicalHistory[0]['services_availed'] ?? 'NULL'));
            error_log("First medical record vet_assigned: " . ($medicalHistory[0]['vet_assigned'] ?? 'NULL'));
            error_log("First medical record medical_prescription: " . ($medicalHistory[0]['medical_prescription'] ?? 'NULL'));
        }
        
        sendResponse(true, "Pet profile retrieved successfully", [
            "petData" => $petData,
            "medicalHistory" => $medicalHistory
        ]);
        
    } catch (Exception $e) {
        if ($conn) $conn->close();
        sendResponse(false, "Failed to retrieve pet profile: " . $e->getMessage());
    }
}

sendResponse(false, "Method not allowed: " . $method);
?>