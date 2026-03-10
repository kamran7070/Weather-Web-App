/* ─────────────────────────────────────────────────────
   Skye Weather App
   API: OpenWeatherMap (free tier)
   Get your free key → https://openweathermap.org/api
   ───────────────────────────────────────────────────── */

const API_KEY = '7ad79faa28e86425defc05d062d1f9a3'; // ← paste your key here

/* ── State ─────────────────────────────────────────── */
let currentUnit = 'metric';
let lastCity    = '';
let clockTimer  = null;
let particles   = [];

/* ── Weather condition → emoji map ─────────────────── */
const ICONS = {
  Clear:        '☀️',
  Clouds:       '☁️',
  Rain:         '🌧️',
  Drizzle:      '🌦️',
  Thunderstorm: '⛈️',
  Snow:         '❄️',
  Mist:         '🌫️',
  Fog:          '🌫️',
  Haze:         '🌫️',
  Smoke:        '💨',
  Dust:         '🌪️',
  Sand:         '🌪️',
  Ash:          '🌋',
  Squall:       '💨',
  Tornado:      '🌪️',
};

/* Background gradients per condition */
const BG_THEMES = {
  Clear:        'radial-gradient(ellipse 90% 55% at 10% -5%, rgba(255,200,50,.18) 0%, transparent 60%), radial-gradient(ellipse 70% 50% at 90% 105%, rgba(255,140,30,.14) 0%, transparent 55%)',
  Clouds:       'radial-gradient(ellipse 90% 55% at 10% -5%, rgba(120,140,180,.15) 0%, transparent 60%), radial-gradient(ellipse 70% 50% at 90% 105%, rgba(80,100,140,.12) 0%, transparent 55%)',
  Rain:         'radial-gradient(ellipse 90% 55% at 10% -5%, rgba(60,100,180,.18) 0%, transparent 60%), radial-gradient(ellipse 70% 50% at 90% 105%, rgba(40,80,160,.14) 0%, transparent 55%)',
  Drizzle:      'radial-gradient(ellipse 90% 55% at 10% -5%, rgba(80,130,200,.16) 0%, transparent 60%), radial-gradient(ellipse 70% 50% at 90% 105%, rgba(60,100,180,.12) 0%, transparent 55%)',
  Thunderstorm: 'radial-gradient(ellipse 90% 55% at 10% -5%, rgba(80,50,130,.20) 0%, transparent 60%), radial-gradient(ellipse 70% 50% at 90% 105%, rgba(50,30,100,.16) 0%, transparent 55%)',
  Snow:         'radial-gradient(ellipse 90% 55% at 10% -5%, rgba(180,210,255,.18) 0%, transparent 60%), radial-gradient(ellipse 70% 50% at 90% 105%, rgba(160,190,240,.14) 0%, transparent 55%)',
};

/* ── Init ─────────────────────────────────────────── */
window.addEventListener('DOMContentLoaded', () => {
  initParticles();
  document.getElementById('cityInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') fetchWeather();
  });
});

/* ── Fetch weather ─────────────────────────────────── */
async function fetchWeather() {
  const city = document.getElementById('cityInput').value.trim();
  if (!city) return;

  if (API_KEY === 'YOUR_API_KEY_HERE') {
    showError('Add your free OpenWeatherMap API key in app.js to get live weather.');
    return;
  }

  lastCity = city;
  setLoading(true);
  hideError();
  hideWeather();

  try {
    const url =
      `https://api.openweathermap.org/data/2.5/weather` +
      `?q=${encodeURIComponent(city)}&units=${currentUnit}&appid=${API_KEY}`;

    const res  = await fetch(url);

    if (!res.ok) {
      if (res.status === 404) throw new Error(`"${city}" not found — try a different spelling.`);
      if (res.status === 401) throw new Error('Invalid API key. Check your key at openweathermap.org');
      throw new Error(`Request failed (${res.status})`);
    }

    const data = await res.json();
    render(data);

  } catch (err) {
    showError(err.message);
  } finally {
    setLoading(false);
  }
}

/* ── Render ─────────────────────────────────────────── */
function render(d) {
  const sym     = currentUnit === 'metric' ? '°' : '°';
  const windU   = currentUnit === 'metric' ? 'm/s' : 'mph';
  const main    = d.weather[0].main;
  const icon    = ICONS[main] ?? '🌡️';

  /* header location tag */
  const locTag = document.getElementById('locationTag');
  locTag.style.display = 'flex';
  document.getElementById('headerLocation').textContent = `${d.name}, ${d.sys.country}`;

  /* hero */
  document.getElementById('city').textContent         = d.name;
  document.getElementById('region').textContent       = `${d.sys.country}  ·  ${d.coord.lat.toFixed(2)}, ${d.coord.lon.toFixed(2)}`;
  document.getElementById('conditionEmoji').textContent = icon;
  document.getElementById('tempValue').textContent    = Math.round(d.main.temp);
  document.getElementById('conditionLabel').textContent = d.weather[0].description;
  document.getElementById('tempLow').textContent      = Math.round(d.main.temp_min) + sym;
  document.getElementById('tempHigh').textContent     = Math.round(d.main.temp_max) + sym;

  /* stats */
  document.getElementById('feelsLike').textContent    = Math.round(d.main.feels_like) + sym;
  document.getElementById('humidity').textContent     = d.main.humidity + '%';
  document.getElementById('wind').textContent         = d.wind.speed + ' ' + windU;
  document.getElementById('visibility').textContent   = d.visibility ? (d.visibility / 1000).toFixed(1) + ' km' : 'N/A';

  /* pressure bar (900–1050 hPa range) */
  document.getElementById('pressure').textContent     = d.main.pressure + ' hPa';
  const pPct = Math.min(100, Math.max(0, ((d.main.pressure - 900) / 150) * 100));
  setTimeout(() => {
    document.getElementById('pressureBar').style.width = pPct + '%';
  }, 120);

  /* sunrise / sunset */
  const tz       = d.timezone;
  document.getElementById('sunrise').textContent = fmtTime(d.sys.sunrise, tz);
  document.getElementById('sunset').textContent  = fmtTime(d.sys.sunset,  tz);
  animateSunArc(d.sys.sunrise, d.sys.sunset, tz);

  /* live clock */
  startClock(tz);

  /* dynamic bg */
  applyBgTheme(main);

  /* show */
  showWeather();
}

/* ── Utilities ─────────────────────────────────────── */
function fmtTime(unixSec, tzOffsetSec) {
  const ms   = (unixSec + tzOffsetSec) * 1000;
  const d    = new Date(ms);
  const h    = String(d.getUTCHours()).padStart(2, '0');
  const m    = String(d.getUTCMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

function fmtLocalTime(tzOffsetSec) {
  const utcNow = Date.now() / 1000 + new Date().getTimezoneOffset() * 60;
  const local  = new Date((utcNow + tzOffsetSec) * 1000);
  const h      = String(local.getUTCHours()).padStart(2, '0');
  const m      = String(local.getUTCMinutes()).padStart(2, '0');
  const s      = String(local.getUTCSeconds()).padStart(2, '0');
  const days   = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return {
    time: `${h}:${m}:${s}`,
    date: `${days[local.getUTCDay()]}  ${months[local.getUTCMonth()]} ${local.getUTCDate()}`,
  };
}

function startClock(tzOffsetSec) {
  if (clockTimer) clearInterval(clockTimer);
  const tick = () => {
    const { time, date } = fmtLocalTime(tzOffsetSec);
    document.getElementById('currentTime').textContent = time;
    document.getElementById('currentDate').textContent = date;
  };
  tick();
  clockTimer = setInterval(tick, 1000);
}

function animateSunArc(sunriseUnix, sunsetUnix, tz) {
  const nowUtc     = Date.now() / 1000;
  const tzNow      = nowUtc + new Date().getTimezoneOffset() * 60 + tz;
  const localSR    = sunriseUnix + tz - new Date().getTimezoneOffset() * 60 * 0;
  const localSS    = sunsetUnix  + tz - new Date().getTimezoneOffset() * 60 * 0;

  // Progress 0–1 through the day
  let progress = (nowUtc - sunriseUnix) / (sunsetUnix - sunriseUnix);
  progress = Math.max(0, Math.min(1, progress));

  const arcLength = 120;
  const offset    = arcLength * (1 - progress);

  const path = document.getElementById('sunArcPath');
  const dot  = document.getElementById('sunDot');

  path.style.strokeDashoffset = arcLength; // reset
  setTimeout(() => {
    path.style.strokeDashoffset = offset;
  }, 200);

  // Move dot along SVG arc path  (M4,40 Q40,0 76,40)
  const t  = progress;
  const x  = bezierX(4, 40, 76, t);
  const y  = bezierY(40, 0, 40, t);
  dot.setAttribute('cx', x.toFixed(2));
  dot.setAttribute('cy', y.toFixed(2));
}

/* Quadratic bezier helpers */
function bezierX(x0, cx, x1, t) {
  return (1-t)*(1-t)*x0 + 2*(1-t)*t*cx + t*t*x1;
}
function bezierY(y0, cy, y1, t) {
  return (1-t)*(1-t)*y0 + 2*(1-t)*t*cy + t*t*y1;
}

function applyBgTheme(condition) {
  const bg = document.getElementById('bgGradient');
  const g  = BG_THEMES[condition] ?? BG_THEMES['Clouds'];
  bg.style.background = g;
}

/* ── Unit switch ─────────────────────────────────────── */
async function switchUnit(unit) {
  if (unit === currentUnit) return;
  currentUnit = unit;
  document.getElementById('btnC').classList.toggle('active', unit === 'metric');
  document.getElementById('btnF').classList.toggle('active', unit === 'imperial');
  if (lastCity) {
    document.getElementById('cityInput').value = lastCity;
    await fetchWeather();
  }
}

/* ── UI state helpers ───────────────────────────────── */
function setLoading(v) {
  const el = document.getElementById('loadingState');
  el.classList.toggle('show', v);
  document.getElementById('emptyState').style.display = v ? 'none' : '';
}

function showError(msg) {
  const el = document.getElementById('errorBanner');
  document.getElementById('errorText').textContent = msg;
  el.classList.add('show');
  document.getElementById('emptyState').style.display = 'none';
}
function hideError() {
  document.getElementById('errorBanner').classList.remove('show');
}

function showWeather() {
  document.getElementById('weatherContent').style.display = 'flex';
  document.getElementById('emptyState').style.display     = 'none';
}
function hideWeather() {
  document.getElementById('weatherContent').style.display = 'none';
}

/* ── Particle canvas ────────────────────────────────── */
function initParticles() {
  const canvas = document.getElementById('particleCanvas');
  const ctx    = canvas.getContext('2d');

  function resize() {
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  const COUNT = 55;
  particles = Array.from({ length: COUNT }, () => ({
    x:     Math.random() * window.innerWidth,
    y:     Math.random() * window.innerHeight,
    r:     Math.random() * 1.4 + 0.3,
    dx:    (Math.random() - 0.5) * 0.25,
    dy:    (Math.random() - 0.5) * 0.25,
    alpha: Math.random() * 0.5 + 0.1,
  }));

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(99,226,198,${p.alpha})`;
      ctx.fill();

      p.x += p.dx;
      p.y += p.dy;

      if (p.x < 0) p.x = canvas.width;
      if (p.x > canvas.width) p.x = 0;
      if (p.y < 0) p.y = canvas.height;
      if (p.y > canvas.height) p.y = 0;
    });
    requestAnimationFrame(draw);
  }
  draw();
}
