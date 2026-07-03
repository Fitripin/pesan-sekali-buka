const express = require("express");
const fs = require("fs");
const crypto = require("crypto");
const path = require("path");

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const DB_FILE = path.join(__dirname, "data.json");

// ---- Penyimpanan sederhana pakai file JSON ----
// Untuk trafik besar / produksi serius, ganti dengan database
// sungguhan (SQLite, Postgres, Redis, dll), tapi logikanya sama.
function loadDB() {
  if (!fs.existsSync(DB_FILE)) return {};
  return JSON.parse(fs.readFileSync(DB_FILE, "utf-8"));
}
function saveDB(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

// ---- Halaman untuk membuat pesan baru ----
app.get("/", (req, res) => {
  res.send(`
    <html>
    <head><meta charset="utf-8"><title>Buat Pesan Sekali Buka</title></head>
    <body style="font-family:sans-serif;max-width:500px;margin:60px auto;">
      <h2>Buat Pesan Sekali Buka</h2>
      <form method="POST" action="/create">
        <textarea name="content" rows="6" style="width:100%;" placeholder="Tulis pesannya di sini..." required></textarea><br><br>
        <button type="submit">Buat Link</button>
      </form>
    </body>
    </html>
  `);
});

// ---- Membuat pesan baru, hasilkan link unik ----
app.post("/create", (req, res) => {
  const content = (req.body.content || "").trim();
  if (!content) return res.status(400).send("Isi pesan tidak boleh kosong.");

  const id = crypto.randomBytes(8).toString("hex"); // id unik & sulit ditebak
  const db = loadDB();
  db[id] = { content, opened: false };
  saveDB(db);

  const link = `${req.protocol}://${req.get("host")}/p/${id}`;
  res.send(`
    <html><body style="font-family:sans-serif;max-width:500px;margin:60px auto;">
      <h3>Link berhasil dibuat:</h3>
      <p><a href="${link}">${link}</a></p>
      <p style="color:#888;">Link ini hanya bisa dibuka satu kali. Setelah itu isinya akan hilang.</p>
    </body></html>
  `);
});

// ---- Membuka pesan (sekali pakai) ----
app.get("/p/:id", (req, res) => {
  const db = loadDB();
  const entry = db[req.params.id];

  if (!entry) {
    return res.status(404).send(renderPage("Link tidak ditemukan atau sudah kedaluwarsa."));
  }

  if (entry.opened) {
    return res.send(renderPage("Pesan ini sudah pernah dibuka sebelumnya dan tidak tersedia lagi."));
  }

  // Tandai sudah dibuka SEBELUM mengirim respons,
  // supaya request kedua yang datang hampir bersamaan tetap ditolak.
  entry.opened = true;
  saveDB(db);

  res.send(renderPage(entry.content, true));
});

function renderPage(text, isContent = false) {
  return `
    <html>
    <head><meta charset="utf-8"><title>Pesan</title></head>
    <body style="font-family:Georgia,serif;max-width:560px;margin:80px auto;text-align:center;line-height:1.7;font-size:1.2rem;${isContent ? "" : "color:#888;"}">
      <div style="white-space:pre-wrap;">${escapeHtml(text)}</div>
    </body>
    </html>
  `;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server jalan di http://localhost:${PORT}`));
