/*
Node.js Express server with SQLite for users, progress, leaderboard, and subscription/trial handling.
Install:
  npm install
Run:
  node server.js
Endpoints:
  POST /auth/register {name,email,pass}
  POST /auth/login {email,pass} => {token}
  GET  /auth/profile  (Authorization: Bearer <token>)
  POST /auth/start_trial (Authorization)
  POST /auth/progress {level, points, badge} (Authorization)
  POST /auth/save_model {model,...} (Authorization)  -- stub
  GET  /scores?action=list
  POST /scores?action=save
*/
const express = require('express');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const path = require('path');

const SECRET = process.env.JWT_SECRET || 'dev_secret_change_me';
const app = express();
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname)));

const db = new sqlite3.Database(path.join(__dirname,'pro_leaderboard.db'));
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT, email TEXT UNIQUE, pass_hash TEXT,
    is_pro INTEGER DEFAULT 0,
    trial_start TEXT,
    points INTEGER DEFAULT 0,
    badges TEXT DEFAULT '[]'
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS scores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT, score INTEGER, ts TEXT
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS models (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER, info TEXT, ts TEXT
  )`);
});

function generateToken(user){
  return jwt.sign({id:user.id, email:user.email}, SECRET, {expiresIn:'7d'});
}
function authMiddleware(req,res,next){
  const h = req.headers.authorization;
  if(!h) return res.status(401).json({message:'Missing auth'});
  const parts = h.split(' ');
  if(parts.length!==2) return res.status(401).json({message:'Invalid auth header'});
  const token = parts[1];
  try{
    const data = jwt.verify(token, SECRET);
    req.user = data;
    next();
  }catch(e){ return res.status(401).json({message:'Invalid token'}); }
}

// Register
app.post('/auth/register', async (req,res)=>{
  const {name,email,pass} = req.body || {};
  if(!email || !pass) return res.status(400).json({message:'email+pass required'});
  const hash = await bcrypt.hash(pass, 10);
  db.run('INSERT INTO users(name,email,pass_hash) VALUES(?,?,?)', [name||'', email, hash], function(err){
    if(err) return res.status(500).json({message: err.message});
    res.json({message:'Registered'});
  });
});

// Login
app.post('/auth/login', (req,res)=>{
  const {email,pass} = req.body || {};
  if(!email || !pass) return res.status(400).json({message:'email+pass required'});
  db.get('SELECT * FROM users WHERE email=?',[email], async (err,row)=>{
    if(err) return res.status(500).json({message:err.message});
    if(!row) return res.status(400).json({message:'User not found'});
    const ok = await bcrypt.compare(pass, row.pass_hash);
    if(!ok) return res.status(400).json({message:'Invalid credentials'});
    const token = generateToken(row);
    res.json({token});
  });
});

// Profile
app.get('/auth/profile', authMiddleware, (req,res)=>{
  db.get('SELECT id,name,email,is_pro,trial_start,points,badges FROM users WHERE id=?',[req.user.id], (err,row)=>{
    if(err) return res.status(500).json({message:err.message});
    if(!row) return res.status(404).json({message:'Not found'});
    // compute trial status
    let trial_active = false;
    if(row.trial_start){
      const start = new Date(row.trial_start);
      const now = new Date();
      const diff = (now - start)/(1000*60*60*24);
      trial_active = diff < 7;
    }
    res.json({
      id: row.id, name: row.name, email: row.email,
      is_pro: !!row.is_pro,
      trial_active,
      points: row.points || 0,
      badges: JSON.parse(row.badges || '[]')
    });
  });
});

// Start trial
app.post('/auth/start_trial', authMiddleware, (req,res)=>{
  db.get('SELECT trial_start FROM users WHERE id=?',[req.user.id], (err,row)=>{
    if(err) return res.status(500).json({message:err.message});
    if(row && row.trial_start){
      return res.json({message:'Trial already started'});
    }
    const ts = new Date().toISOString();
    db.run('UPDATE users SET trial_start=? WHERE id=?',[ts, req.user.id], function(err2){
      if(err2) return res.status(500).json({message:err2.message});
      res.json({message:'Trial started', trial_start: ts});
    });
  });
});

// Save progress (award points and badges)
app.post('/auth/progress', authMiddleware, (req,res)=>{
  const {level, points, badge} = req.body || {};
  db.get('SELECT points,badges FROM users WHERE id=?',[req.user.id], (err,row)=>{
    if(err) return res.status(500).json({message:err.message});
    let currentPoints = row.points || 0;
    let badges = JSON.parse(row.badges || '[]');
    currentPoints += Number(points || 0);
    if(badge && !badges.includes(badge)) badges.push(badge);
    db.run('UPDATE users SET points=?, badges=? WHERE id=?',[currentPoints, JSON.stringify(badges), req.user.id], function(err2){
      if(err2) return res.status(500).json({message:err2.message});
      res.json({message:'Progress saved', points: currentPoints, badges});
    });
  });
});

// Save model (stub) - store minimal info
app.post('/auth/save_model', authMiddleware, (req,res)=>{
  const info = JSON.stringify(req.body || {});
  const ts = new Date().toISOString();
  db.run('INSERT INTO models(user_id, info, ts) VALUES(?,?,?)',[req.user.id, info, ts], function(err){
    if(err) return res.status(500).json({message:err.message});
    res.json({message:'Model saved', id: this.lastID});
  });
});

// Leaderboard endpoints
app.get('/scores', (req,res)=>{
  const action = req.query.action;
  if(action==='list'){
    db.all('SELECT name, score, ts FROM scores ORDER BY score DESC LIMIT 50', [], (err,rows)=>{
      if(err) return res.status(500).json({message:err.message});
      res.json({scores: rows});
    });
  } else res.json({message:'Use ?action=list'});
});
app.post('/scores', (req,res)=>{
  const action = req.query.action;
  if(action==='save'){
    const {name, score} = req.body || {};
    const ts = new Date().toISOString().slice(0,19).replace('T',' ');
    db.run('INSERT INTO scores(name,score,ts) VALUES(?,?,?)',[name, score||0, ts], function(err){
      if(err) return res.status(500).json({message:err.message});
      res.json({message:'Score saved'});
    });
  } else res.json({message:'Use ?action=save'});
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, ()=> console.log('Server started on http://127.0.0.1:' + PORT));
