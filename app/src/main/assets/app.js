let channels = JSON.parse(localStorage.getItem("myChannels") || "[]");
let presets = JSON.parse(localStorage.getItem("framePresets") || "[]");
let savedVideos = JSON.parse(localStorage.getItem("savedVideos") || "[]");
let currentIndex = -1;

function showTab(name) {
  ["Home", "Studio", "Apps", "Help"].forEach(function(t) {
    document.getElementById("sec" + t).className = (t === name) ? "sec on" : "sec";
    document.getElementById("tabBtn" + t).className = (t === name) ? "nb on" : "nb";
  });
  if (name === "Studio") syncSliders();
}

function setTheme(color, label) {
  document.documentElement.style.setProperty("--hdr", color);
  document.getElementById("themeBadge").innerText = label;
  localStorage.setItem("themeColor", color);
  localStorage.setItem("themeLabel", label);
}

const savedTheme = localStorage.getItem("themeColor");
if (savedTheme) setTheme(savedTheme, localStorage.getItem("themeLabel") || "Mavi");

const savedBg = localStorage.getItem("customBg");
if (savedBg) document.body.style.backgroundImage = "url(" + savedBg + ")";

const savedAlpha = localStorage.getItem("cardAlpha") || "65";
document.getElementById("alphaSlider").value = savedAlpha;
updateAlpha(savedAlpha);

function updateAlpha(v) {
  document.getElementById("alphaVal").innerText = "%" + v;
  document.documentElement.style.setProperty("--a", (v / 100).toFixed(2));
  localStorage.setItem("cardAlpha", v);
}

function updateClock() {
  const now = new Date();
  document.getElementById("liveClock").innerText = now.toLocaleTimeString("tr-TR");
  document.getElementById("liveDate").innerText = now.toLocaleDateString("tr-TR", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
}
setInterval(updateClock, 1000);
updateClock();

function fetchWeather() {
  const city = (document.getElementById("cityInput").value.trim() || localStorage.getItem("weatherCity") || "Manisa");
  localStorage.setItem("weatherCity", city);
  document.getElementById("weatherInfo").innerText = "⏳ " + city + "...";
  fetch("https://open-meteo.com" + encodeURIComponent(city) + "&count=1&language=tr")
    .then(function(r) { return r.json(); })
    .then(function(g) {
      if (!g.results || g.results.length === 0) throw new Error("Yok");
      const loc = g.results.at(0);
      return fetch("https://open-meteo.com" + loc.latitude + "&longitude=" + loc.longitude + "&current_weather=true")
        .then(function(r2) { return r2.json(); })
        .then(function(w) {
          document.getElementById("weatherInfo").innerText = "🌤️ " + loc.name + ": " + Math.round(w.current_weather.temperature) + "°C";
        });
    })
    .catch(function() {
      document.getElementById("weatherInfo").innerText = "🌤️ " + city + ": Çevrimdışı";
    });
}

function saveSpecialDay() {
  const t = document.getElementById("specialTitle").value.trim();
  const d = document.getElementById("specialDate").value;
  localStorage.setItem("spTitle", t);
  localStorage.setItem("spDate", d);
  renderSpecialDay();
}

function renderSpecialDay() {
  const t = localStorage.getItem("spTitle") || "";
  const d = localStorage.getItem("spDate") || "";
  document.getElementById("specialTitle").value = t;
  document.getElementById("specialDate").value = d;
  if (!t || !d) { document.getElementById("specialCountdown").innerText = ""; return; }
  const diff = Math.ceil((new Date(d).setHours(0,0,0,0) - new Date().setHours(0,0,0,0)) / 86400000);
  if (diff > 0) document.getElementById("specialCountdown").innerText = t + " (" + diff + " gün kaldı)";
  else if (diff === 0) document.getElementById("specialCountdown").innerText = "🎉 Bugün: " + t + "!";
  else document.getElementById("specialCountdown").innerText = t + " (" + Math.abs(diff) + " gün geçti)";
}

function refreshPreviewMedia() {
  const png = localStorage.getItem("customFramePng") || "";
  const gif = localStorage.getItem("customGif") || "";
  const pf = document.getElementById("prevFrame");
  const pg = document.getElementById("prevGif");
  if (png) { pf.src = png; pf.style.display = "block"; } else { pf.style.display = "none"; }
  if (gif) { pg.src = gif; pg.style.display = "block"; } else { pg.style.display = "none"; }
}

window.onload = function() {
  const sel = document.getElementById("appSelect");
  if (window.AndroidBridge && window.AndroidBridge.getInstalledApps) {
    try {
      const apps = JSON.parse(window.AndroidBridge.getInstalledApps());
      apps.sort(function(a, b) { return a.name.localeCompare(b.name); });
      sel.innerHTML = '<option value="">-- Uygulama Seçin --</option>' +
        apps.map(function(a) { return '<option value="' + a.pkg + '">' + a.name + '</option>'; }).join("");
      const sp = localStorage.getItem("targetAppPkg");
      if (sp) sel.value = sp;
    } catch (e) {
      sel.innerHTML = '<option value="">Liste alınamadı</option>';
    }
  }
  document.getElementById("cityInput").value = localStorage.getItem("weatherCity") || "Manisa";
  fetchWeather();
  renderSpecialDay();
  refreshPreviewMedia();
  loadSliderState();
  renderPresets();
  renderChannels();
  renderVideos();
};

function saveApp() { localStorage.setItem("targetAppPkg", document.getElementById("appSelect").value); }

function launchSelectedFloating() {
  const pkg = document.getElementById("appSelect").value;
  if (!pkg) return alert("Önce listeden bir uygulama seçin.");
  if (window.AndroidBridge && window.AndroidBridge.openAppFloating) window.AndroidBridge.openAppFloating(pkg);
}

window.onSharedVideo = function(txt) {
  const m = txt.match(/https?:\/\/[^\s]+/);
  document.getElementById("videoUrl").value = m ? m.at(0) : txt;
  startFloating();
};

window.saveVideoHistory = function(url, title, thumb) {
  const idx = savedVideos.findIndex(function(v) { return v.url === url; });
  if (idx === -1) {
    savedVideos.unshift({ url: url, title: title, thumb: thumb });
    currentIndex = 0;
  } else {
    if (thumb) savedVideos.at(idx).thumb = thumb;
    currentIndex = idx;
  }
  localStorage.setItem("savedVideos", JSON.stringify(savedVideos));
  renderVideos();
};

function playIndex(i) {
  if (savedVideos.length === 0) return alert("Henüz kaydedilmiş video yok.");
  if (i < 0) i = savedVideos.length - 1;
  if (i >= savedVideos.length) i = 0;
  currentIndex = i;
  document.getElementById("videoUrl").value = savedVideos.at(i).url;
  renderVideos();
  startFloating();
}

window.playNextVideo = function() { if (savedVideos.length > 0) playIndex(currentIndex + 1); };
window.playPrevVideo = function() { if (savedVideos.length > 0) playIndex(currentIndex - 1); };

function moveVideo(i, dir) {
  const t = i + dir;
  if (t < 0 || t >= savedVideos.length) return;
  const item = savedVideos.splice(i, 1).at(0);
  savedVideos.splice(t, 0, item);
  if (currentIndex === i) currentIndex = t;
  localStorage.setItem("savedVideos", JSON.stringify(savedVideos));
  renderVideos();
}

function editVideo(i) {
  const v = savedVideos.at(i);
  const n = prompt("Video başlığını düzenle:", v.title);
  if (n) {
    v.title = n;
    localStorage.setItem("savedVideos", JSON.stringify(savedVideos));
    renderVideos();
  }
}

function deleteVideo(i) {
  savedVideos.splice(i, 1);
  if (currentIndex >= savedVideos.length) currentIndex = savedVideos.length - 1;
  localStorage.setItem("savedVideos", JSON.stringify(savedVideos));
  renderVideos();
}

function renderVideos() {
  const el = document.getElementById("videoHistoryList");
  if (savedVideos.length === 0) {
    el.innerHTML = '<small style="grid-column:1/-1;opacity:.75">Açtığınız videolar 4\'lü vitrin halinde otomatik buraya kaydedilir.</small>';
    return;
  }
  el.innerHTML = savedVideos.map(function(v, i) {
    return '<div class="vcard ' + (i === currentIndex ? 'act' : '') + '">' +
      '<img class="vth" src="' + (v.thumb || '') + '" onclick="playIndex(' + i + ')">' +
      '<div class="vt" onclick="playIndex(' + i + ')">' + v.title + '</div>' +
      '<div class="vact">' +
      '<button onclick="moveVideo(' + i + ',-1)">◀</button>' +
      '<button onclick="moveVideo(' + i + ',1)">▶</button>' +
      '<button onclick="editVideo(' + i + ')">✏️</button>' +
      '<button onclick="deleteVideo(' + i + ')">🗑️</button>' +
      '</div></div>';
  }).join("");
}

document.getElementById("bgInput").addEventListener("change", function(e) {
  const f = e.target.files.item(0);
  if (!f) return;
  const r = new FileReader();
  r.onload = function() { localStorage.setItem("customBg", r.result); document.body.style.backgroundImage = "url(" + r.result + ")"; };
  r.readAsDataURL(f);
});

document.getElementById("frameInput").addEventListener("change", function(e) {
  const f = e.target.files.item(0);
  if (!f) return;
  const r = new FileReader();
  r.onload = function() { localStorage.setItem("customFramePng", r.result); refreshPreviewMedia(); };
  r.readAsDataURL(f);
});

document.getElementById("gifInput").addEventListener("change", function(e) {
  const f = e.target.files.item(0);
  if (!f) return;
  const r = new FileReader();
  r.onload = function() { localStorage.setItem("customGif", r.result); refreshPreviewMedia(); };
  r.readAsDataURL(f);
});

function clearGif() { localStorage.removeItem("customGif"); refreshPreviewMedia(); }
function clearFrame() { localStorage.removeItem("customFramePng"); refreshPreviewMedia(); }

function hexToRgba(hex, a) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return "rgba(" + r + "," + g + "," + b + "," + (a / 100) + ")";
}

function syncSliders() {
  const s = {
    L: document.getElementById("pL").value, R: document.getElementById("pR").value,
    T: document.getElementById("pT").value, B: document.getElementById("pB").value,
    Rad: document.getElementById("pRad").value, GX: document.getElementById("gX").value,
    GY: document.getElementById("gY").value, GS: document.getElementById("gS").value,
    SS: document.getElementById("sSize").value, SA: document.getElementById("sBgAlpha").value,
    SC: document.getElementById("sColor").value, SBC: document.getElementById("sBgColor").value,
    SB: document.getElementById("sBold").value
  };
  document.getElementById("vL").innerText = s.L + "%"; document.getElementById("vR").innerText = s.R + "%";
  document.getElementById("vT").innerText = s.T + "%"; document.getElementById("vB").innerText = s.B + "%";
  document.getElementById("vRad").innerText = s.Rad + "%"; document.getElementById("vGX").innerText = s.GX + "%";
  document.getElementById("vGY").innerText = s.GY + "%"; document.getElementById("vGS").innerText = s.GS + "%";
  document.getElementById("vSS").innerText = s.SS; document.getElementById("vSA").innerText = "%" + s.SA;
  localStorage.setItem("sliderState", JSON.stringify(s));

  const pv = document.getElementById("prevVideo");
  const ps = document.getElementById("prevSub");
  const pg = document.getElementById("prevGif");
  const st = document.getElementById("previewStage");

  pv.style.left = s.L + "%"; pv.style.right = s.R + "%";
  pv.style.top = s.T + "%"; pv.style.bottom = s.B + "%";
  pv.style.borderRadius = (s.Rad / 2) + "%";

  ps.style.fontSize = s.SS + "px"; ps.style.color = s.SC;
  ps.style.fontWeight = s.SB === "1" ? "bold" : "normal";
  ps.style.backgroundColor = hexToRgba(s.SBC, s.SA);

  const w = st.clientWidth || 320;
  const sz = Math.min(w, 210) * (s.GS / 100);
  pg.style.width = sz + "px"; pg.style.height = sz + "px";
  pg.style.left = Math.max(0, (w - sz) * (s.GX / 100)) + "px";
  pg.style.top = Math.max(0, (210 - sz) * (s.GY / 100)) + "px";
}

function loadSliderState() {
  const s = JSON.parse(localStorage.getItem("sliderState") || '{"L":0,"R":0,"T":0,"B":0,"Rad":0,"GX":0,"GY":0,"GS":45,"SS":14,"SA":65,"SC":"#ffffff","SBC":"#000000","SB":"1"}');
  document.getElementById("pL").value = s.L || 0; document.getElementById("pR").value = s.R || 0;
  document.getElementById("pT").value = s.T || 0; document.getElementById("pB").value = s.B || 0;
  document.getElementById("pRad").value = s.Rad || 0; document.getElementById("gX").value = s.GX || 0;
  document.getElementById("gY").value = s.GY || 0; document.getElementById("gS").value = s.GS || 45;
  document.getElementById("sSize").value = s.SS || 14; document.getElementById("sBgAlpha").value = s.SA != null ? s.SA : 65;
  document.getElementById("sColor").value = s.SC || "#ffffff"; document.getElementById("sBgColor").value = s.SBC || "#000000";
  document.getElementById("sBold").value = s.SB != null ? s.SB : "1";
  syncSliders();
}

function savePreset() {
  const name = document.getElementById("presetName").value.trim();
  const png = localStorage.getItem("customFramePng") || "";
  const gif = localStorage.getItem("customGif") || "";
  if (!name) return alert("Tasarım profiline bir isim verin.");
  const s = JSON.parse(localStorage.getItem("sliderState") || "{}");
  presets.push({ name: name, png: png, gif: gif, s: s });
  localStorage.setItem("framePresets", JSON.stringify(presets));
  document.getElementById("presetName").value = "";
  renderPresets();
}

function applyPreset(i) {
  const p = presets.at(i);
  if (p.png) localStorage.setItem("customFramePng", p.png); else localStorage.removeItem("customFramePng");
  if (p.gif) localStorage.setItem("customGif", p.gif); else localStorage.removeItem("customGif");
  localStorage.setItem("sliderState", JSON.stringify(p.s));
  refreshPreviewMedia();
  loadSliderState();
}

function deletePreset(i, ev) {
  ev.stopPropagation();
  presets.splice(i, 1);
  localStorage.setItem("framePresets", JSON.stringify(presets));
  renderPresets();
}

function renderPresets() {
  document.getElementById("presetList").innerHTML = presets.map(function(p, i) {
    return '<span class="pc" onclick="applyPreset(' + i + ')">✨ ' + p.name + ' <b onclick="deletePreset(' + i + ',event)" style="color:#FDE047">✕</b></span>';
  }).join("");
}

function startFloating() {
  const url = document.getElementById("videoUrl").value.trim();
  if (!url) return alert("Önce bir video paylaşın veya link yapıştırın.");
  const png = localStorage.getItem("customFramePng") || "";
  const gif = localStorage.getItem("customGif") || "";
  const multi = document.getElementById("multiWinChk").checked;
  const s = JSON.parse(localStorage.getItem("sliderState") || '{"L":0,"R":0,"T":0,"B":0,"Rad":0,"GX":0,"GY":0,"GS":45,"SS":14,"SA":65,"SC":"#ffffff","SBC":"#000000","SB":"1"}');
  if (window.AndroidBridge) {
    window.AndroidBridge.openFloating(
      url, png, gif,
      parseFloat(s.L || 0), parseFloat(s.T || 0), parseFloat(s.R || 0), parseFloat(s.B || 0), parseFloat(s.Rad || 0),
      parseFloat(s.GX || 0), parseFloat(s.GY || 0), parseFloat(s.GS || 45),
      parseFloat(s.SS || 14), s.SC || "#ffffff", s.SB === "1", s.SBC || "#000000", parseInt(s.SA != null ? s.SA : 65),
      multi
    );
  }
}

function addChannel() {
  const name = document.getElementById("chName").value.trim();
  const cat = document.getElementById("chCat").value.trim() || "Genel";
  const url = document.getElementById("chUrl").value.trim();
  if (!name || !url) return alert("Kanal adı ve linki gerekli.");
  channels.push({ name: name, cat: cat, url: url });
  localStorage.setItem("myChannels", JSON.stringify(channels));
  document.getElementById("chName").value = "";
  document.getElementById("chUrl").value = "";
  renderChannels();
}

function openChannel(url) {
  const pkg = localStorage.getItem("targetAppPkg") || "";
  if (window.AndroidBridge && window.AndroidBridge.openUrlInApp) window.AndroidBridge.openUrlInApp(url, pkg);
  else window.open(url, "_blank");
}

function editChannel(i) {
  const c = channels.at(i);
  const n = prompt("Yeni kanal adı:", c.name);
  if (n) { c.name = n; localStorage.setItem("myChannels", JSON.stringify(channels)); renderChannels(); }
}

function deleteChannel(i) {
  channels.splice(i, 1);
  localStorage.setItem("myChannels", JSON.stringify(channels));
  renderChannels();
}

function renderChannels() {
  document.getElementById("channelList").innerHTML = channels.map(function(c, i) {
    return '<div class="ic">' +
      '<div onclick="openChannel(\'' + c.url.replace(/'/g, "\\'") + '\')" style="cursor:pointer;flex:1;padding:3px 0">' +
      '<b>' + c.name + '</b> <span style="font-size:10px;background:var(--hdr);padding:2px 6px;border-radius:3px">' + c.cat + '</span></div>' +
      '<div class="r" style="width:auto">' +
      '<button class="s mb" onclick="editChannel(' + i + ')">✏️</button>' +
      '<button class="mb" onclick="deleteChannel(' + i + ')">🗑️</button>' +
      '</div></div>';
  }).join("");
}
