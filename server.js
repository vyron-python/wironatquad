const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const db = require('./database');

const app = express();
const PORT = 3000;
const ADMIN_KEY = 'werstenir';

app.use(cors());
app.use(express.json({ limit: '100mb' })); // Лимит на файлы
app.use(express.static('public')); // Раздаем фронтенд

// Хэш пароля
function hashPass(pass) {
  return crypto.createHash('sha256').update(pass).digest('hex');
}

// === API: Регистрация ===
app.post('/api/register', (req, res) => {
  const { username, password, adminKey } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Введи логин и пароль' });
  
  const hashed = hashPass(password);
  const isAdmin = adminKey === ADMIN_KEY ? 1 : 0;
  
  db.run(`INSERT INTO users (username, password, isAdmin) VALUES (?, ?, ?)`, [username, hashed, isAdmin], function(err) {
    if (err) return res.status(400).json({ error: 'Логин занят' });
    res.json({ id: this.lastID, username, isAdmin: !!isAdmin });
  });
});

// === API: Вход ===
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  const hashed = hashPass(password);
  
  db.get(`SELECT * FROM users WHERE username = ? AND password = ?`, [username, hashed], (err, user) => {
    if (err || !user) return res.status(401).json({ error: 'Неверный логин или пароль' });
    if (user.isBanned) return res.status(403).json({ error: 'Аккаунт забанен' });
    
    res.json({ id: user.id, username: user.username, isAdmin: !!user.isAdmin });
  });
});

// === API: Получить посты ===
app.get('/api/posts', (req, res) => {
  db.all(`SELECT * FROM posts ORDER BY id DESC`, [], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Ошибка БД' });
    res.json(rows);
  });
});

// === API: Создать пост ===
app.post('/api/posts', (req, res) => {
  const { author, text, fileData, fileName } = req.body;
  if (!text && !fileData) return res.status(400).json({ error: 'Пустой пост' });
  
  db.run(`INSERT INTO posts (author, text, fileData, fileName) VALUES (?, ?, ?, ?)`, 
    [author, text, fileData, fileName], 
    function(err) {
      if (err) return res.status(500).json({ error: 'Ошибка сохранения' });
      res.json({ success: true, id: this.lastID });
    }
  );
});

// === API: Админка - Список юзеров ===
app.get('/api/admin/users', (req, res) => {
  db.all(`SELECT id, username, isAdmin, isBanned, createdAt FROM users ORDER BY id DESC`, [], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Ошибка' });
    res.json(rows);
  });
});

// === API: Админка - Бан/Разбан ===
app.post('/api/admin/ban', (req, res) => {
  const { id, isBanned } = req.body;
  db.run(`UPDATE users SET isBanned = ? WHERE id = ?`, [isBanned ? 1 : 0, id], (err) => {
    if (err) return res.status(500).json({ error: 'Ошибка' });
    res.json({ success: true });
  });
});

// === API: Админка - Удалить юзера ===
app.delete('/api/admin/user/:id', (req, res) => {
  db.run(`DELETE FROM users WHERE id = ?`, [req.params.id], (err) => {
    if (err) return res.status(500).json({ error: 'Ошибка' });
    res.json({ success: true });
  });
});

// === API: Админка - Удалить пост ===
app.delete('/api/posts/:id', (req, res) => {
  db.run(`DELETE FROM posts WHERE id = ?`, [req.params.id], (err) => {
    if (err) return res.status(500).json({ error: 'Ошибка' });
    res.json({ success: true });
  });
});

app.listen(PORT, () => {
  console.log(`Сервер запущен на http://localhost:${PORT}`);
});