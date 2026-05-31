// AI-ML Academy v3 frontend
const pages = {
  overview: document.getElementById('overview'),
  playground: document.getElementById('playground'),
  quizzes: document.getElementById('quizzes'),
  leaderboard: document.getElementById('leaderboard'),
  courses: document.getElementById('courses'),
  profile: document.getElementById('profile')
};

const sidebar = {
  playerName: document.getElementById('player-name'),
  badges: document.getElementById('badges'),
  points: document.getElementById('total-points')
};

function showPage(id){
  Object.values(pages).forEach(p => p.classList.add('hidden'));
  pages[id].classList.remove('hidden');
}
document.getElementById('nav-play').onclick = ()=> showPage('playground');
document.getElementById('nav-quiz').onclick = ()=> showPage('quizzes');
document.getElementById('nav-leader').onclick = ()=> { loadScores(); showPage('leaderboard'); };
document.getElementById('nav-profile').onclick = ()=> showPage('profile');
document.getElementById('start-now').onclick = ()=> showPage('quizzes');
document.getElementById('back-to-menu').onclick = ()=> showPage('overview');
document.getElementById('back-to-menu-2').onclick = ()=> showPage('overview');
document.getElementById('back-to-menu-3').onclick = ()=> showPage('overview');
document.getElementById('back-to-menu-4').onclick = ()=> showPage('overview');
document.getElementById('link-play').onclick = ()=> showPage('playground');
document.getElementById('link-quiz').onclick = ()=> showPage('quizzes');

// ---------- State
let localState = JSON.parse(localStorage.getItem('ai_ml_v3') || '{}');
if(!localState.profile) localState.profile = {name:'Guest', points:0, badges:[]};
function saveLocal(){ localStorage.setItem('ai_ml_v3', JSON.stringify(localState)); updateSidebar(); }
function updateSidebar(){
  sidebar.playerName.textContent = localState.profile.name || 'Guest';
  sidebar.points.textContent = localState.profile.points || 0;
  sidebar.badges.textContent = (localState.profile.badges && localState.profile.badges.length) ? localState.profile.badges.join(', ') : 'None';
}
updateSidebar();

// ---------- QUIZ content: 24 questions across 4 levels
const levelsConfig = [
  {id:'lvl1', title:'Foundations', difficulty:1, questions:[
    {q:'What is supervised learning?', opts:['Unlabeled data','Labeled data','No data'], a:1},
    {q:'Which is a common loss for regression?', opts:['Cross-entropy','MSE','IoU'], a:1},
    {q:'What does "train/test split" do?', opts:['Removes outliers','Evaluate generalization','Increase dataset size'], a:1},
    {q:'Feature scaling helps training speed?', opts:['True','False'], a:0}
  ], points:60, badge:'Foundations'},
  {id:'lvl2', title:'Models & Training', difficulty:2, questions:[
    {q:'Which is a classifier?', opts:['Linear Regression','Logistic Regression','PCA'], a:1},
    {q:'Learning rate controls?', opts:['Model size','Step size during optimization','Batch size'], a:1},
    {q:'What is overfitting?', opts:['Model generalizes well','Fits training too closely','Has too few parameters'], a:1},
    {q:'Batch gradient descent uses entire dataset per update?', opts:['True','False'], a:0}
  ], points:90, badge:'Modeler'},
  {id:'lvl3', title:'Evaluation & Metrics', difficulty:3, questions:[
    {q:'Precision formula?', opts:['TP/(TP+FP)','TP/(TP+FN)','TN/(TN+FP)'], a:0},
    {q:'ROC AUC measures?', opts:['Regression','Classification ranking','Clustering quality'], a:1},
    {q:'Confusion matrix shows?', opts:['Predictions vs actual','Model parameters','Data distribution'], a:0},
    {q:'Cross-validation helps?', opts:['Estimate generalization','Speed up training','Reduce features'], a:0}
  ], points:110, badge:'Evaluator'},
  {id:'lvl4', title:'Advanced & Ethics', difficulty:4, questions:[
    {q:'Which is a privacy-preserving method?', opts:['Federated learning','Standard SGD','L2 regularization'], a:0},
    {q:'Model explainability tool?', opts:['LIME','Adam','ReLU'], a:0},
    {q:'Bias in data leads to?', opts:['Better accuracy','Unfair outcomes','Faster training'], a:1},
    {q:'Regularization reduces overfitting?', opts:['True','False'], a:0}
  ], points:140, badge:'Pro'}
];

// render levels
const levelsEl = document.getElementById('levels');
const quizArea = document.getElementById('quiz-area');
const qArea = document.getElementById('q-area');
const levelTitle = document.getElementById('level-title');
let currentLevel = null, qIndex=0, levelScore=0;

function renderLevels(){
  levelsEl.innerHTML = '';
  levelsConfig.forEach(l=>{
    const div = document.createElement('div');
    div.className = 'level-card';
    div.innerHTML = `<strong>${l.title}</strong><div class="small muted">Difficulty: ${l.difficulty}</div><div class="small muted">Points: ${l.points}</div>`;
    div.onclick = ()=> openLevel(l.id);
    levelsEl.appendChild(div);
  });
}
renderLevels();

function openLevel(id){
  currentLevel = levelsConfig.find(x=>x.id===id);
  qIndex=0; levelScore=0;
  levelTitle.textContent = currentLevel.title + ' — Questions';
  quizArea.classList.remove('hidden');
  renderQuestion();
}

function renderQuestion(){
  const q = currentLevel.questions[qIndex];
  qArea.innerHTML = `<div><strong>Q${qIndex+1}.</strong> ${q.q}</div>`;
  q.opts.forEach((opt, i)=>{
    const btn = document.createElement('button');
    btn.textContent = opt;
    btn.className = 'secondary';
    btn.onclick = ()=>{
      if(i===q.a){ levelScore += 10; alert('Correct!'); }
      else alert('Wrong');
      btn.disabled = true;
    };
    qArea.appendChild(btn);
  });
  document.getElementById('quiz-status').textContent = `Question ${qIndex+1} of ${currentLevel.questions.length}`;
}
document.getElementById('next-question').onclick = ()=>{
  qIndex++;
  if(qIndex < currentLevel.questions.length) renderQuestion();
  else alert('No more questions — press Finish Level.');
};
document.getElementById('finish-level').onclick = async ()=>{
  const pointsAwarded = currentLevel.points;
  // if logged in, persist to server profile
  if(localState.auth && localState.auth.token){
    try{
      const resp = await fetch('/auth/profile', {headers:{'Authorization':'Bearer '+localState.auth.token}});
      if(resp.ok){
        const profile = await resp.json();
        // send progress update
        await fetch('/auth/progress', {
          method:'POST', headers:{'Content-Type':'application/json','Authorization':'Bearer '+localState.auth.token},
          body: JSON.stringify({level: currentLevel.id, points: pointsAwarded, badge: currentLevel.badge})
        });
        alert(`Level complete! Progress saved to your account. You earned ${pointsAwarded} points and badge "${currentLevel.badge}"`);
      } else {
        // fallback to local
        localState.profile.points = (localState.profile.points || 0) + pointsAwarded;
        if(!localState.profile.badges.includes(currentLevel.badge)) localState.profile.badges.push(currentLevel.badge);
        saveLocal();
        alert(`Level complete! Saved locally. You earned ${pointsAwarded} points and badge "${currentLevel.badge}"`);
      }
    }catch(e){
      localState.profile.points = (localState.profile.points || 0) + pointsAwarded;
      if(!localState.profile.badges.includes(currentLevel.badge)) localState.profile.badges.push(currentLevel.badge);
      saveLocal();
      alert(`Level complete! Saved locally due to network issue. You earned ${pointsAwarded} points and badge "${currentLevel.badge}"`);
    }
  } else {
    localState.profile.points = (localState.profile.points || 0) + pointsAwarded;
    if(!localState.profile.badges.includes(currentLevel.badge)) localState.profile.badges.push(currentLevel.badge);
    saveLocal();
    alert(`Level complete! You earned ${pointsAwarded} points and badge "${currentLevel.badge}" (saved locally).`);
  }
  quizArea.classList.add('hidden');
  renderLevels();
};

// ---------- PLAYGROUND with decision boundary overlay
const canvas = document.getElementById('plot');
const overlay = document.getElementById('overlay');
const ctx = canvas.getContext('2d');
const octx = overlay.getContext('2d');
let dataset = null;
let model = null;

function genBinaryData(n=300, noise=0.25){
  const X=[]; const y=[];
  for(let i=0;i<n;i++){
    const angle = Math.random()*Math.PI*2;
    const r = Math.random()*1.5 + (Math.random()<0.5? -1.0: 1.0);
    const x1 = Math.cos(angle)*r + (Math.random()*2-1)*noise;
    const x2 = Math.sin(angle)*r + (Math.random()*2-1)*noise;
    X.push([x1,x2]);
    y.push(r>0?1:0);
  }
  return {X,y};
}

function plotData(X,y){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  const xs = X.map(p=>p[0]), ys = X.map(p=>p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  function sx(v){ return (v - minX) / (maxX - minX || 1) * (canvas.width-20) + 10; }
  function sy(v){ return (v - minY) / (maxY - minY || 1) * (canvas.height-20) + 10; }
  for(let i=0;i<X.length;i++){
    ctx.beginPath();
    ctx.arc(sx(X[i][0]), sy(X[i][1]), 4, 0, Math.PI*2);
    ctx.fillStyle = y[i] ? '#1f7a1f' : '#d23d3d';
    ctx.fill();
  }
  // clear overlay
  octx.clearRect(0,0,overlay.width, overlay.height);
}

document.getElementById('gen-data').onclick = ()=>{
  const n = Number(document.getElementById('p-samples').value) || 300;
  const noise = Number(document.getElementById('p-noise').value) || 0.25;
  dataset = genBinaryData(n, noise);
  plotData(dataset.X, dataset.y);
  document.getElementById('train-log').textContent = `Generated ${dataset.X.length} samples (noise=${noise})`;
  document.getElementById('model-info').textContent = 'Dataset ready — train a model.';
};

async function trainLocal(){
  if(!dataset){ alert('Generate data first'); return; }
  document.getElementById('train-log').textContent = 'Preparing tensors...';
  const xs = tf.tensor2d(dataset.X);
  const ys = tf.tensor2d(dataset.y, [dataset.y.length,1]);
  model = tf.sequential();
  model.add(tf.layers.dense({units:24, activation:'relu', inputShape:[2]}));
  model.add(tf.layers.dense({units:12, activation:'relu'}));
  model.add(tf.layers.dense({units:1, activation:'sigmoid'}));
  model.compile({optimizer:'adam', loss:'binaryCrossentropy', metrics:['accuracy']});
  await model.fit(xs, ys, {
    epochs: 30,
    batchSize: 32,
    callbacks: {
      onEpochEnd: (epoch, logs) => {
        document.getElementById('train-log').textContent = `Epoch ${epoch+1}: loss=${logs.loss.toFixed(3)} acc=${(logs.acc||logs.acc).toFixed(3)}`;
      }
    }
  });
  document.getElementById('model-info').textContent = 'Trained TF.js model (in-memory).';
  // draw decision boundary
  drawDecisionBoundary();
  // award local points if accuracy high
  const preds = model.predict(xs).round().arraySync().flat();
  let correct = 0;
  for(let i=0;i<preds.length;i++) if(Number(preds[i])===dataset.y[i]) correct++;
  const acc = correct/preds.length;
  document.getElementById('train-log').textContent = `Training complete — accuracy on training set: ${(acc*100).toFixed(1)}%`;
  if(acc > 0.78){
    localState.profile.points = (localState.profile.points || 0) + 40;
    if(!localState.profile.badges.includes('Boundary Master')) localState.profile.badges.push('Boundary Master');
    saveLocal();
    alert('Great! You earned 40 points and badge "Boundary Master".');
  }
}

document.getElementById('train-local').onclick = trainLocal;

function drawDecisionBoundary(){
  if(!model || !dataset) return;
  // compute dataset bounds
  const xs = dataset.X.map(p=>p[0]), ys = dataset.X.map(p=>p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const w = overlay.width, h = overlay.height;
  const img = octx.createImageData(w, h);
  // resolution control: sample every pixel but can be expensive; do step
  const step = 6;
  for(let px=0; px<w; px+=step){
    for(let py=0; py<h; py+=step){
      // map pixel to data space
      const fx = minX + (px / (w-1)) * (maxX - minX || 1);
      const fy = minY + (py / (h-1)) * (maxY - minY || 1);
      const pred = model.predict(tf.tensor2d([[fx, fy]])).dataSync()[0];
      const idx = (py*w + px)*4;
      // color by probability: green vs red
      const g = Math.round(pred*180);
      const r = Math.round((1-pred)*180);
      img.data[idx] = r;
      img.data[idx+1] = g;
      img.data[idx+2] = 80;
      img.data[idx+3] = 100; // alpha
    }
  }
  // put image scaled (we drew at step resolution so will appear blocky but fine)
  octx.putImageData(img, 0, 0);
}

// Save model to server (Pro) - requires auth and active subscription
document.getElementById('save-model').onclick = async ()=>{
  if(!localState.auth || !localState.auth.token){
    alert('Please login to save models to your profile (Pro feature).');
    return;
  }
  // check subscription status
  try{
    const r = await fetch('/auth/profile', {headers:{'Authorization':'Bearer '+localState.auth.token}});
    if(!r.ok) throw new Error('Profile fetch failed');
    const p = await r.json();
    if(!p.is_pro && !p.trial_active){
      alert('This is a Pro feature. Start a trial or subscribe to continue.');
      return;
    }
  }catch(e){
    alert('Cannot verify subscription: ' + e.message);
    return;
  }
  // serialize model to JSON and send (TF.js has save mechanism but for simplicity save weights as array)
  const artifacts = await model.save(tf.io.withSaveHandler(async (art) => art));
  // send to server
  try{
    const resp = await fetch('/auth/save_model', {
      method:'POST', headers:{'Content-Type':'application/json','Authorization':'Bearer '+localState.auth.token},
      body: JSON.stringify({model: artifacts.modelTopology, weightsManifest: artifacts.weightSpecs})
    });
    const data = await resp.json();
    alert(data.message || 'Model saved to your profile.');
  }catch(e){
    alert('Save failed: ' + e.message);
  }
};

// ---------- Leaderboard
async function loadScores(){
  const box = document.getElementById('scores');
  box.textContent = 'Loading...';
  try{
    const resp = await fetch('/scores?action=list');
    if(!resp.ok) throw new Error(resp.statusText);
    const data = await resp.json();
    if(data.scores && data.scores.length){
      box.innerHTML = '<ol>' + data.scores.map(s=>`<li>${s.name} — ${s.score} (<small>${s.ts}</small>)</li>`).join('') + '</ol>';
    } else box.textContent = 'No scores yet.';
  }catch(e){
    box.textContent = 'Error loading scores: ' + e.message;
  }
}
document.getElementById('score-form').onsubmit = async (e)=>{
  e.preventDefault();
  const name = document.getElementById('player').value || 'Anonymous';
  const scoreVal = Number(document.getElementById('score').value) || 0;
  try{
    const resp = await fetch('/scores?action=save', {
      method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({name:name, score:scoreVal})
    });
    const data = await resp.json();
    alert(data.message || 'Saved');
    loadScores();
  }catch(err){ alert('Error: ' + err.message); }
};

// ---------- Auth: register / login / profile / trial / progress
document.getElementById('btn-register').onclick = async ()=>{
  const name = document.getElementById('reg-name').value;
  const email = document.getElementById('reg-email').value;
  const pass = document.getElementById('reg-pass').value;
  if(!email || !pass){ alert('Email and password required'); return; }
  try{
    const resp = await fetch('/auth/register', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({name,email,pass})});
    const data = await resp.json();
    if(resp.ok){ alert('Registered — please login.'); } else alert(data.message || 'Register failed');
  }catch(e){ alert('Register error: ' + e.message); }
};

document.getElementById('btn-login').onclick = async ()=>{
  const email = document.getElementById('login-email').value;
  const pass = document.getElementById('login-pass').value;
  if(!email || !pass){ alert('Email and password required'); return; }
  try{
    const resp = await fetch('/auth/login', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({email,pass})});
    const data = await resp.json();
    if(resp.ok){
      localState.auth = {token: data.token};
      // fetch profile
      const p = await (await fetch('/auth/profile', {headers:{'Authorization':'Bearer '+data.token}})).json();
      localState.profile.name = p.name;
      localState.profile.points = p.points;
      localState.profile.badges = p.badges || [];
      saveLocal();
      updateProfileUI(p);
      alert('Logged in');
    } else {
      alert(data.message || 'Login failed');
    }
  }catch(e){ alert('Login error: ' + e.message); }
};

document.getElementById('btn-logout').onclick = ()=>{
  delete localState.auth;
  localState.profile.name = 'Guest';
  localState.profile.points = localState.profile.points || 0;
  saveLocal();
  updateProfileUI();
  alert('Logged out');
};

async function updateProfileUI(serverProfile){
  document.getElementById('profile-name').textContent = localState.profile.name || 'Guest';
  document.getElementById('profile-points').textContent = localState.profile.points || 0;
  document.getElementById('profile-badges').textContent = (localState.profile.badges && localState.profile.badges.length) ? localState.profile.badges.join(', ') : 'None';
  if(serverProfile){
    document.getElementById('profile-status').textContent = serverProfile.is_pro ? 'Pro subscriber' : (serverProfile.trial_active ? 'Trial active' : 'Free');
    document.getElementById('btn-logout').classList.remove('hidden');
  } else {
    document.getElementById('profile-status').textContent = 'Not logged in';
    document.getElementById('btn-logout').classList.add('hidden');
  }
}

// request trial / subscribe (simulate)
async function requestTrial(){
  if(!localState.auth || !localState.auth.token){ alert('Login first'); return; }
  try{
    const resp = await fetch('/auth/start_trial', {method:'POST', headers:{'Authorization':'Bearer '+localState.auth.token}});
    const data = await resp.json();
    alert(data.message || 'Trial started');
    const p = await (await fetch('/auth/profile', {headers:{'Authorization':'Bearer '+localState.auth.token}})).json();
    updateProfileUI(p);
  }catch(e){ alert('Trial error: ' + e.message); }
}

// progress endpoint handled earlier when finishing level

// Initialize
(function init(){
  // load local state
  if(localState.profile && localState.profile.name) document.getElementById('player-name').textContent = localState.profile.name;
  // prompt name if guest
  if(!localState.profile || !localState.profile.name || localState.profile.name==='Guest'){
    const n = prompt('Display name (optional):');
    if(n) { localState.profile.name = n; saveLocal(); }
  }
  renderLevels();
  showPage('overview');
})();
