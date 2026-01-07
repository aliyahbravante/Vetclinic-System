<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");

if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    http_response_code(200);
    exit();
}

$servername = "localhost";
$username = "root";
$password = "";
$dbname = "animalandia";

$conn = new mysqli($servername, $username, $password, $dbname);

if ($conn->connect_error) {
    echo json_encode(["success" => false, "message" => "Database connection failed: " . $conn->connect_error]);
    exit();
}

if ($_SERVER['REQUEST_METHOD'] == 'POST') {
    $jsonData = file_get_contents('php://input');
    $data = json_decode($jsonData, true);

    if (!$data || !isset($data['schedule_date']) || !isset($data['schedule_time']) || !isset($data['duration'])) {
        echo json_encode(["success" => false, "message" => "Missing required fields"]);
        exit();
    }

    $schedule_date = $data['schedule_date'];
    $schedule_time = $data['schedule_time'];
    $duration = $data['duration'];

    $stmt = $conn->prepare("INSERT INTO schedule (schedule_date, schedule_time, duration) VALUES (?, ?, ?)");
    $stmt->bind_param("sss", $schedule_date, $schedule_time, $duration);

    if ($stmt->execute()) {
        echo json_encode(["success" => true, "message" => "Schedule saved successfully"]);
    } else {
        echo json_encode(["success" => false, "message" => "Failed to save schedule: " . $stmt->error]);
    }

    $stmt->close();
}

if ($_SERVER['REQUEST_METHOD'] == 'GET' && isset($_GET['date'])) {
    $date = $_GET['date'];
    $stmt = $conn->prepare("SELECT schedule_time, duration FROM schedule WHERE schedule_date = ?");
    $stmt->bind_param("s", $date);
    $stmt->execute();
    $result = $stmt->get_result();
    $slots = [];
    while ($row = $result->fetch_assoc()) {
        $slots[] = [
            'schedule_time' => $row['schedule_time'],
            'duration' => $row['duration']
        ];
    }
    echo json_encode(["success" => true, "slots" => $slots]);
    $stmt->close();
    $conn->close();
    exit();
}

$conn->close();
?>