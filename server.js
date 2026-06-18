const express = require("express");
const sqlite3 = require("sqlite3").verbose();
const cors = require("cors");
const bcrypt = require("bcryptjs");

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());
app.use(express.static("public"));

const db = new sqlite3.Database("database.db");

db.run(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL
  )
`);

db.run(`
  CREATE TABLE IF NOT EXISTS words (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    word TEXT NOT NULL,
    translation TEXT NOT NULL,
    example TEXT,
    association TEXT,
    category TEXT DEFAULT 'Без категории',
    status TEXT DEFAULT 'Новое',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

app.post("/api/register", (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: "Введите логин и пароль" });
  }

  const hashedPassword = bcrypt.hashSync(password, 10);

  db.run(
    "INSERT INTO users (username, password) VALUES (?, ?)",
    [username, hashedPassword],
    function (err) {
      if (err) {
        return res.status(400).json({ error: "Такой пользователь уже есть" });
      }

      res.json({
        message: "Регистрация успешна",
        userId: this.lastID,
        username
      });
    }
  );
});

app.post("/api/login", (req, res) => {
  const { username, password } = req.body;

  db.get(
    "SELECT * FROM users WHERE username = ?",
    [username],
    (err, user) => {
      if (err) return res.status(500).json({ error: err.message });

      if (!user) {
        return res.status(400).json({ error: "Пользователь не найден" });
      }

      const isPasswordCorrect = bcrypt.compareSync(password, user.password);

      if (!isPasswordCorrect) {
        return res.status(400).json({ error: "Неверный пароль" });
      }

      res.json({
        message: "Вход выполнен",
        userId: user.id,
        username: user.username
      });
    }
  );
});

app.get("/api/words/:userId", (req, res) => {
  db.all(
    "SELECT * FROM words WHERE user_id = ? ORDER BY id DESC",
    [req.params.userId],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    }
  );
});

app.post("/api/words", (req, res) => {
  const { userId, word, translation, example, association, category, status } = req.body;

  db.run(
    `INSERT INTO words 
    (user_id, word, translation, example, association, category, status) 
    VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      userId,
      word,
      translation,
      example,
      association,
      category || "Без категории",
      status || "Новое"
    ],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ message: "Слово добавлено", id: this.lastID });
    }
  );
});

app.put("/api/words/:id/status", (req, res) => {
  const { status } = req.body;

  db.run(
    "UPDATE words SET status = ? WHERE id = ?",
    [status, req.params.id],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ message: "Статус обновлён" });
    }
  );
});

app.delete("/api/words/:id", (req, res) => {
  db.run("DELETE FROM words WHERE id = ?", [req.params.id], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: "Слово удалено" });
  });
});

app.listen(PORT, () => {
  console.log(`Сервер запущен: http://localhost:${PORT}`);
});