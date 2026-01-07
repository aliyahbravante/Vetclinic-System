<?php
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

// Handle GET request to fetch total number of pets
if ($_SERVER['REQUEST_METHOD'] == 'GET') {
    $sql = "SELECT COUNT(*) as total_pets FROM petlist";
    $result = $conn->query($sql);
    
    if ($result) {
        $row = $result->fetch_assoc();
        echo json_encode([
            "success" => true,
            "total_pets" => $row['total_pets']
        ]);
    } else {
        echo json_encode([
            "success" => false,
            "message" => "Failed to fetch total pets: " . $conn->error
        ]);
    }
}

// Close the connection
$conn->close(); 