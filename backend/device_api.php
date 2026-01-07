<?php
// device_api.php - Updated for localhost:8000 without email references
error_reporting(E_ALL);
ini_set('display_errors', 1);

// CORS headers - MUST be first thing in the file
header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Access-Control-Allow-Credentials: true");
header("Content-Type: application/json; charset=UTF-8");

// Handle preflight OPTIONS request immediately
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit(0);
}

// Database connection
$servername = "localhost";
$username = "root";
$password = "";
$dbname = "capstone_animalandia";

try {
    $conn = new mysqli($servername, $username, $password, $dbname);
    
    if ($conn->connect_error) {
        throw new Exception("Database connection failed: " . $conn->connect_error);
    }
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["success" => false, "message" => $e->getMessage()]);
    exit();
}

// Get action from query parameter
$action = isset($_GET['action']) ? $_GET['action'] : '';
$method = $_SERVER['REQUEST_METHOD'];

// Route based on action parameter
switch ($action) {
    case 'generate-device':
        if ($method === 'GET' || $method === 'POST') {
            generateDeviceInfo($conn);
        } else {
            http_response_code(405);
            echo json_encode(["success" => false, "message" => "Method not allowed"]);
        }
        break;
        
    case 'generate-qr':
        if ($method === 'POST') {
            generateQRCode($conn);
        } else {
            http_response_code(405);
            echo json_encode(["success" => false, "message" => "Method not allowed"]);
        }
        break;
        
    default:
        http_response_code(400);
        echo json_encode(["success" => false, "message" => "Invalid action parameter. Use: generate-device or generate-qr"]);
        break;
}

$conn->close();

/**
 * Generate unique Product ID and Microchip Number
 */
function generateDeviceInfo($conn) {
    try {
        // Generate unique Product ID
        $productId = null;
        $attempts = 0;
        do {
            $productId = 'PRD-' . sprintf('%06d', mt_rand(100000, 999999));
            $checkProduct = $conn->prepare("SELECT pet_id FROM pets WHERE product_id = ?");
            if (!$checkProduct) {
                throw new Exception("Database prepare failed: " . $conn->error);
            }
            $checkProduct->bind_param("s", $productId);
            $checkProduct->execute();
            $productExists = $checkProduct->get_result()->num_rows > 0;
            $checkProduct->close();
            $attempts++;
        } while ($productExists && $attempts < 10);
        
        if ($attempts >= 10) {
            throw new Exception("Unable to generate unique Product ID");
        }
        
        // Generate unique Microchip Number
        $microchipNumber = null;
        $attempts = 0;
        do {
            $microchipNumber = 'MC' . sprintf('%09d', mt_rand(100000000, 999999999));
            $checkMicrochip = $conn->prepare("SELECT pet_id FROM pets WHERE microchip_number = ?");
            if (!$checkMicrochip) {
                throw new Exception("Database prepare failed: " . $conn->error);
            }
            $checkMicrochip->bind_param("s", $microchipNumber);
            $checkMicrochip->execute();
            $microchipExists = $checkMicrochip->get_result()->num_rows > 0;
            $checkMicrochip->close();
            $attempts++;
        } while ($microchipExists && $attempts < 10);
        
        if ($attempts >= 10) {
            throw new Exception("Unable to generate unique Microchip Number");
        }
        
        $response = [
            "success" => true,
            "productId" => $productId,
            "microchipNumber" => $microchipNumber,
            "dateRegistered" => date('Y-m-d'),
            "message" => "Device information generated successfully"
        ];
        
        echo json_encode($response);
        
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode([
            "success" => false,
            "message" => "Failed to generate device info: " . $e->getMessage()
        ]);
    }
}

/**
 * Generate QR Code data for a pet - removed email references
 */
function generateQRCode($conn) {
    try {
        $jsonData = file_get_contents('php://input');
        $petData = json_decode($jsonData, true);
        
        if (!$petData) {
            http_response_code(400);
            echo json_encode(["success" => false, "message" => "Invalid or missing JSON data"]);
            return;
        }
        
        // Validate required fields - removed emailAddress validation
        if (empty($petData['name']) || empty($petData['ownerFirstName']) || empty($petData['ownerLastName'])) {
            http_response_code(400);
            echo json_encode(["success" => false, "message" => "Missing required fields: name, ownerFirstName, ownerLastName"]);
            return;
        }
        
        // Create QR code data - removed email reference
        $ownerName = trim(($petData['ownerFirstName'] ?? '') . ' ' . 
                         ($petData['ownerMiddleName'] ? $petData['ownerMiddleName'] . ' ' : '') . 
                         ($petData['ownerLastName'] ?? ''));
        
        $qrText = "PET REGISTRATION CARD\n";
        $qrText .= "Name: " . ($petData['name'] ?? 'Unknown') . "\n";
        $qrText .= "Species: " . ($petData['species'] ?? 'Unknown') . "\n";
        $qrText .= "Breed: " . ($petData['breed'] ?? 'Unknown') . "\n";
        $qrText .= "Owner: " . ($ownerName ?: 'Unknown') . "\n";
        $qrText .= "Phone: " . ($petData['phoneNumber'] ?? 'Not provided') . "\n";
        $qrText .= "Product ID: " . ($petData['productId'] ?? 'Not assigned') . "\n";
        $qrText .= "Registered: " . ($petData['dateRegistered'] ?? date('Y-m-d')) . "\n\n";
        $qrText .= "If found, please contact owner using the information above\n\n";
        $qrText .= "Animalandia Pet Registry";
        
        // Create QR code URL using QR Server API
        $qrCodeUrl = "https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=" . urlencode($qrText);
        
        echo json_encode([
            "success" => true,
            "qrCodeData" => $qrText,
            "qrCodeUrl" => $qrCodeUrl,
            "message" => "QR code generated successfully"
        ]);
        
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode([
            "success" => false,
            "message" => "Failed to generate QR code: " . $e->getMessage()
        ]);
    }
}
?>