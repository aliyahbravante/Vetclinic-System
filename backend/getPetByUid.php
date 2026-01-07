<?php
// vetclinic/backend/getPetByUid.php 
header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");

// Catch fatal PHP errors and return them as JSON
register_shutdown_function(function () {
    $err = error_get_last();
    if ($err !== null) {
        http_response_code(500);
        echo json_encode([
            "success" => false,
            "message" => "Fatal PHP error",
            "details" => $err['message'],
            "file"    => $err['file'],
            "line"    => $err['line']
        ]);
    }
});

ini_set("display_errors", 0);
error_reporting(E_ALL);

// Include db.php
$dbPath = __DIR__ . "/../db.php";
if (!file_exists($dbPath)) {
    echo json_encode([
        "success" => false,
        "message" => "db.php not found at $dbPath"
    ]);
    exit;
}
include $dbPath;

if (!isset($conn) || !($conn instanceof mysqli)) {
    echo json_encode([
        "success" => false,
        "message" => "Database connection not available"
    ]);
    exit;
}

// Require UID param
if (!isset($_GET["uid"])) {
    echo json_encode([
        "success" => false,
        "message" => "No UID provided"
    ]);
    exit;
}

$uid = $_GET["uid"];

// Helper function to process image for display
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

try {
    $sql = "
        SELECT 
            p.pet_id,
            p.pet_name,
            p.species,
            p.breed,
            p.gender,
            p.date_of_birth,
            p.color,
            p.weight,
            p.qr_id,
            p.profile_image,
            o.owner_id,
            o.first_name,
            o.middle_name,
            o.last_name,
            o.phone_number,
            o.email,
            r.uid AS rfid_uid,
            m.treatment_id,
            m.date_of_visit,
            m.weight as treatment_weight,
            m.temperature,
            m.diagnosis,
            m.clinical_finding,
            m.treatment,
            m.follow_up_date
        FROM pet_rfid r
        INNER JOIN pets p ON r.pet_id = p.pet_id
        INNER JOIN pet_owners o ON p.owner_id = o.owner_id
        LEFT JOIN medical_treatments m ON p.pet_id = m.pet_id
        WHERE r.uid = ?
        ORDER BY m.date_of_visit DESC
        LIMIT 100
    ";

    $stmt = $conn->prepare($sql);
    if ($stmt === false) {
        echo json_encode([
            "success" => false,
            "message" => "SQL prepare failed",
            "details" => $conn->error
        ]);
        exit;
    }

    $stmt->bind_param("s", $uid);
    $stmt->execute();
    $result = $stmt->get_result();

    $petData = [];
    $treatments = [];

    while ($row = $result->fetch_assoc()) {
        if (empty($petData)) {
            // Build owner name
            $ownerParts = array_filter([
                $row["first_name"],
                $row["middle_name"],
                $row["last_name"]
            ]);
            $fullName = implode(' ', $ownerParts);
            
            // Process profile image
            $profileImage = processImageForDisplay($row['profile_image']);
            
            $petData = [
                "id"         => (int)$row["pet_id"],
                "petId"      => (int)$row["pet_id"],
                "pet_id"     => (int)$row["pet_id"],
                "petName"    => $row["pet_name"],
                "species"    => $row["species"],
                "breed"      => $row["breed"],
                "gender"     => $row["gender"],
                "dateOfBirth" => $row["date_of_birth"],
                "color"      => $row["color"],
                "weight"     => $row["weight"],
                "qrId"       => $row["qr_id"],
                "qr_id"      => $row["qr_id"],
                "profileImage" => $profileImage,
                "ownerId"    => (int)$row["owner_id"],
                "ownerName"  => $fullName ?: 'Unknown Owner',
                "contact"    => $row["phone_number"],
                "email"      => $row["email"],
                "uid"        => $row["rfid_uid"],
                "medical_history" => []
            ];
        }

        // Add medical treatment if exists
        if (!empty($row["treatment_id"])) {
            $treatments[] = [
                "treatment_id" => (int)$row["treatment_id"],
                "date_of_visit" => $row["date_of_visit"],
                "weight" => $row["treatment_weight"],
                "temperature" => $row["temperature"],
                "diagnosis" => $row["diagnosis"] ?? '',
                "clinical_finding" => $row["clinical_finding"] ?? '',
                "treatment" => $row["treatment"] ?? '',
                "follow_up_date" => $row["follow_up_date"]
            ];
        }
    }

    if (!empty($petData)) {
        $petData["medical_history"] = $treatments;
        echo json_encode([
            "success" => true,
            "pet" => $petData
        ]);
    } else {
        echo json_encode([
            "success" => false,
            "message" => "No pet found for UID: $uid"
        ]);
    }

    $stmt->close();
    $conn->close();

} catch (Exception $e) {
    echo json_encode([
        "success" => false,
        "message" => "Exception occurred",
        "details" => $e->getMessage()
    ]);
}
?>