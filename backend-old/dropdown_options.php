<?php
// dropdown_options.php

// Enable error reporting
error_reporting(E_ALL);
ini_set('display_errors', 1);

// CORS headers
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: GET, OPTIONS");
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

// Get the type of dropdown options to return
$type = isset($_GET['type']) ? $_GET['type'] : '';
$owner_id = isset($_GET['owner_id']) ? $_GET['owner_id'] : '';

switch ($type) {
    case 'active_vets':
        getActiveVets($conn);
        break;
    case 'available_services':
        getAvailableServices($conn);
        break;
    case 'pet_owners':
        getPetOwners($conn);
        break;
    case 'owner_pets':
        if (!empty($owner_id)) {
            getOwnerPets($conn, $owner_id);
        } else {
            echo json_encode(["success" => false, "message" => "Owner ID is required"]);
        }
        break;
    default:
        echo json_encode(["success" => false, "message" => "Invalid dropdown type"]);
}

$conn->close();

/**
 * Get active vets from staff table
 */
function getActiveVets($conn) {
    $sql = "SELECT staffID, CONCAT(first_name, ' ', last_name) AS full_name 
            FROM staff 
            WHERE status = 'Active' 
            ORDER BY last_name, first_name";
    
    $result = $conn->query($sql);
    
    if ($result) {
        $vets = [];
        while ($row = $result->fetch_assoc()) {
            $vets[] = $row;
        }
        echo json_encode(["success" => true, "vets" => $vets]);
    } else {
        echo json_encode(["success" => false, "message" => "Failed to fetch vets: " . $conn->error]);
    }
}

/**
 * Get available services from services table
 */
function getAvailableServices($conn) {
    $sql = "SELECT serviceID, name 
            FROM services 
            WHERE status = 'Available' 
            ORDER BY name";
    
    $result = $conn->query($sql);
    
    if ($result) {
        $services = [];
        while ($row = $result->fetch_assoc()) {
            $services[] = $row;
        }
        echo json_encode(["success" => true, "services" => $services]);
    } else {
        echo json_encode(["success" => false, "message" => "Failed to fetch services: " . $conn->error]);
    }
}

/**
 * Get all pet owners from petlist table
 */
function getPetOwners($conn) {
    $sql = "SELECT DISTINCT CONCAT(owner_first_name, ' ', IFNULL(owner_middle_name, ''), ' ', owner_last_name) AS full_name,
            id AS owner_id
            FROM petlist 
            ORDER BY owner_last_name, owner_first_name";
    
    $result = $conn->query($sql);
    
    if ($result) {
        $owners = [];
        while ($row = $result->fetch_assoc()) {
            $owners[] = $row;
        }
        echo json_encode(["success" => true, "owners" => $owners]);
    } else {
        echo json_encode(["success" => false, "message" => "Failed to fetch pet owners: " . $conn->error]);
    }
}

/**
 * Get pets belonging to a specific owner
 */
function getOwnerPets($conn, $owner_id) {
    $sql = "SELECT id, pet_name 
            FROM petlist 
            WHERE id = ?
            ORDER BY pet_name";
    
    $stmt = $conn->prepare($sql);
    
    if (!$stmt) {
        echo json_encode(["success" => false, "message" => "Failed to prepare query: " . $conn->error]);
        exit();
    }
    
    $stmt->bind_param("i", $owner_id);
    $stmt->execute();
    $result = $stmt->get_result();
    
    if ($result) {
        $pets = [];
        while ($row = $result->fetch_assoc()) {
            $pets[] = $row;
        }
        echo json_encode(["success" => true, "pets" => $pets]);
    } else {
        echo json_encode(["success" => false, "message" => "Failed to fetch pets: " . $stmt->error]);
    }
    
    $stmt->close();
}
?>