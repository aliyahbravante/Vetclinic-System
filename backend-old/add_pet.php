<?php
// Enable error reporting
error_reporting(E_ALL);
ini_set('display_errors', 1);

// CORS headers
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: POST, GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");

// Handle preflight requests
if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Database connection setup
$servername = "localhost";
$username = "root";
$password = "";
$dbname = "animalandia";

$conn = new mysqli($servername, $username, $password, $dbname);

// Check the database connection
if ($conn->connect_error) {
    echo json_encode(["success" => false, "message" => "Database connection failed: " . $conn->connect_error]);
    exit();
}

// Function to generate a unique QR code value
function generateUniqueQRValue($petData, $microchipNumber) {
    // Create a unique identifier based on pet data and timestamp
    $timestamp = time();
    // Include all pet and owner details in the QR code
    $qrData = [
        'pet_name' => $petData['pet_name'],
        'microchip_number' => $microchipNumber,
        'species' => $petData['species'],
        'breed' => $petData['breed'],
        'gender' => $petData['gender'],
        'date_of_birth' => $petData['date_of_birth'],
        'color' => $petData['color'],
        'weight' => $petData['weight'],
        'date_registered' => $petData['date_registered'],
        'owner_first_name' => $petData['owner_first_name'],
        'owner_middle_name' => $petData['owner_middle_name'],
        'owner_last_name' => $petData['owner_last_name'],
        'phone_number' => $petData['phone_number'],
        'email_address' => $petData['email_address'],
        'timestamp' => $timestamp
    ];
    return json_encode($qrData);
}

// Function to generate a unique microchip number
function generateMicrochipNumber($conn) {
    $isUnique = false;
    $microchipNumber = '';
    while (!$isUnique) {
        $year = date('Y');
        $randomPart1 = str_pad(mt_rand(0, 9999), 4, '0', STR_PAD_LEFT);
        $randomPart2 = str_pad(mt_rand(0, 999), 3, '0', STR_PAD_LEFT);
        $microchipNumber = "$year-$randomPart1-$randomPart2";
        $checkQuery = "SELECT COUNT(*) as count FROM petlist WHERE microchip_number = ?";
        $stmt = $conn->prepare($checkQuery);
        $stmt->bind_param('s', $microchipNumber);
        $stmt->execute();
        $result = $stmt->get_result();
        $row = $result->fetch_assoc();
        if ($row['count'] == 0) {
            $isUnique = true;
        }
        $stmt->close();
    }
    return $microchipNumber;
}

// Handle different request methods
if ($_SERVER['REQUEST_METHOD'] == 'POST') {
    // Get JSON data from the request
    $jsonData = file_get_contents('php://input');
    $petData = json_decode($jsonData, true);
    
    if (!$petData) {
        echo json_encode(["success" => false, "message" => "Invalid JSON data"]);
        exit();
    }
    
    // Map frontend fields to match DB columns
    $petData['date_registered'] = date('Y-m-d');
    $petData['microchip_number'] = generateMicrochipNumber($conn);
    
    // Prepare QR code
    $qrValue = generateUniqueQRValue($petData, $petData['microchip_number']);
    
    // Prepare SQL statement to insert pet data
    $sql = "INSERT INTO petlist (
                profile_image, 
                pet_name, 
                species, 
                breed, 
                gender, 
                date_of_birth, 
                color, 
                weight, 
                microchip_number, 
                date_registered, 
                owner_first_name, 
                owner_middle_name, 
                owner_last_name, 
                phone_number, 
                email_address,
                qr_code
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
    
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    
    // Process the image data (remove the data:image/xyz;base64, prefix)
    $profileImage = null;
    if (!empty($petData['profile_image'])) {
        // Check if it's a base64 encoded image
        if (strpos($petData['profile_image'], 'data:image') !== false) {
            $imageData = explode(',', $petData['profile_image']);
            $profileImage = base64_decode($imageData[1]);
        }
    }
    
    // Bind parameters
    $stmt->bind_param(
        'ssssssssssssssss',
        $profileImage,
        $petData['pet_name'],
        $petData['species'],
        $petData['breed'],
        $petData['gender'],
        $petData['date_of_birth'],
        $petData['color'],
        $petData['weight'],
        $petData['microchip_number'],
        $petData['date_registered'],
        $petData['owner_first_name'],
        $petData['owner_middle_name'],
        $petData['owner_last_name'],
        $petData['phone_number'],
        $petData['email_address'],
        $qrValue
    );
    
    // Execute the query
    if ($stmt->execute()) {
        $petId = $conn->insert_id;
        echo json_encode([
            "success" => true, 
            "message" => "Pet information added successfully",
            "petId" => $petId,
            "microchip_number" => $petData['microchip_number'],
            "qr_code" => $qrValue
        ]);
    } else {
        echo json_encode([
            "success" => false, 
            "message" => "Failed to add pet information: " . $stmt->error
        ]);
    }
    
    $stmt->close();
} 
// GET request to fetch all pets
else if ($_SERVER['REQUEST_METHOD'] == 'GET') {
    // SQL query to fetch all pet data
    $sql = "SELECT 
                id,
                pet_name,
                species,
                breed,
                gender,
                date_of_birth,
                color,
                weight,
                microchip_number,
                date_registered,
                owner_first_name,
                owner_middle_name,
                owner_last_name,
                phone_number,
                email_address,
                qr_code,
                profile_image
            FROM petlist
            ORDER BY id DESC";
    
    $result = $conn->query($sql);
    
    if ($result) {
        $pets = [];
        while ($row = $result->fetch_assoc()) {
            // Convert blob to base64 for the image
            if ($row['profile_image']) {
                $row['profile_image'] = base64_encode($row['profile_image']);
            } else {
                $row['profile_image'] = null;
            }
            
            $pets[] = $row;
        }
        
        echo json_encode(["success" => true, "pets" => $pets]);
    } else {
        echo json_encode(["success" => false, "message" => "Failed to fetch pets: " . $conn->error]);
    }
}

// Close the connection
$conn->close();