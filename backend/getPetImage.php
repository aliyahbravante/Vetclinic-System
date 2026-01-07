<?php
include "../db.php";

if (!isset($_GET['pet_id'])) exit;

$pet_id = intval($_GET['pet_id']);
$sql = "SELECT profile_image FROM pets WHERE pet_id = ?";
$stmt = $conn->prepare($sql);
$stmt->bind_param("i", $pet_id);
$stmt->execute();
$stmt->bind_result($imageData);
$stmt->fetch();

if ($imageData) {
    header("Content-Type: image/jpeg"); // or image/png depending on type
    echo $imageData;
} else {
    http_response_code(404);
}
$stmt->close();
$conn->close();
