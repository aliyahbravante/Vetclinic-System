// nfc-reader.cjs
const { NFC } = require("nfc-pcsc");
const express = require("express");
const cors = require("cors");

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());

let clients = []; // Store SSE connections

// SSE endpoint for React
app.get("/events", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  res.flushHeaders();

  clients.push(res);

  req.on("close", () => {
    clients = clients.filter((client) => client !== res);
  });
});

// Broadcast UID to all connected clients
function broadcastUID(uid) {
  clients.forEach((res) => {
    res.write(`data: ${JSON.stringify({ uid })}\n\n`);
  });
}

// Start NFC reader
const nfc = new NFC(); // Initialize ACR122U

nfc.on("reader", (reader) => {
  console.log(`Reader connected: ${reader.reader.name}`);

  reader.on("card", (card) => {
    console.log("Card detected:", card.uid);
    broadcastUID(card.uid); // Send UID to React
  });

  reader.on("card.off", (card) => {
    console.log("Card removed:", card.uid);
  });

  reader.on("error", (err) => {
    console.error("Reader error:", err);
  });

  reader.on("end", () => {
    console.log(`Reader disconnected: ${reader.reader.name}`);
  });
});

nfc.on("error", (err) => {
  console.error("NFC error:", err);
});

app.listen(PORT, () => {
  console.log(`NFC auto-service running on http://localhost:${PORT}`);
});
