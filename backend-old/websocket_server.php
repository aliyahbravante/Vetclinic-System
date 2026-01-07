<?php
require __DIR__ . '/vendor/autoload.php';

use Ratchet\Server\IoServer;
use Ratchet\Http\HttpServer;
use Ratchet\WebSocket\WsServer;
use Ratchet\MessageComponentInterface;
use Ratchet\ConnectionInterface;

class MessageServer implements MessageComponentInterface {
    protected $clients;
    protected $userConnections;

    public function __construct() {
        $this->clients = new \SplObjectStorage;
        $this->userConnections = [];
    }

    public function onOpen(ConnectionInterface $conn) {
        $this->clients->attach($conn);
        echo "New connection! ({$conn->resourceId})\n";
    }

    public function onMessage(ConnectionInterface $from, $msg) {
        $data = json_decode($msg, true);
        
        if (!$data) {
            return;
        }

        // Handle different message types
        switch ($data['type']) {
            case 'register':
                // Register user connection
                $this->userConnections[$data['userId']] = $from;
                break;

            case 'message':
                // Broadcast message to recipient
                if (isset($this->userConnections[$data['receiverId']])) {
                    $this->userConnections[$data['receiverId']]->send(json_encode([
                        'type' => 'message',
                        'data' => $data['message']
                    ]));
                }
                break;

            case 'typing':
                // Broadcast typing status
                if (isset($this->userConnections[$data['receiverId']])) {
                    $this->userConnections[$data['receiverId']]->send(json_encode([
                        'type' => 'typing',
                        'userId' => $data['userId'],
                        'isTyping' => $data['isTyping']
                    ]));
                }
                break;
        }
    }

    public function onClose(ConnectionInterface $conn) {
        $this->clients->detach($conn);
        
        // Remove user connection
        foreach ($this->userConnections as $userId => $connection) {
            if ($connection === $conn) {
                unset($this->userConnections[$userId]);
                break;
            }
        }
        
        echo "Connection {$conn->resourceId} has disconnected\n";
    }

    public function onError(ConnectionInterface $conn, \Exception $e) {
        echo "An error has occurred: {$e->getMessage()}\n";
        $conn->close();
    }
}

// Create WebSocket server
$server = IoServer::factory(
    new HttpServer(
        new WsServer(
            new MessageServer()
        )
    ),
    8080
);

echo "WebSocket server started on port 8080\n";
$server->run(); 