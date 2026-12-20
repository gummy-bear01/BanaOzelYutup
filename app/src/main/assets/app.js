let presets = JSON.parse(localStorage.getItem("framePresets") || "[]");
let savedVideos = JSON.parse(localStorage.getItem("savedVideos") || "[]");
let currentIndex = -1;

function openPane(name) {
  ["Home", "Studio", "Apps", "Help"].forEach(function(p) {
    const paneEl = document.getElementById("pane" + p);
    const btnEl = document.getElementById("btn" + p);
    if (paneEl) paneEl.className = (p === name) ? "pane on" : "pane";
    if (btnEl) btnEl.className = (p === name) ? "cBtn act" : "cBtn";
  });
  if (name === "Studio") syncSliders();
}

function applyTheme(t) {
  document.body.className = (t === "dark") ? "dark" : "";
  if (t === "pink") {
    document.documentElement.style.setProperty("--nav", "#DB2777");
    document.documentElement.style.setProperty("--bar", "#F472B6");
    document.documentElement.style.setProperty("--barTxt", "#fff");
    document.documentElement.style.setProperty("--bdr", "#EC4899");
  } else if (t === "dark") {
    document.documentElement.style.setProperty("--nav", "#1E3A8A");
    document.documentElement.style.setProperty("--bar", "#3B82F6");
    document.documentElement.style.setProperty("--barTxt", "#fff");
    document.documentElement.style.setProperty("--bdr", "#60A5FA");
  } else {
    document.documentElement.style.setProperty("--nav", "#1D4ED8");
    document.documentElement.style.setProperty("--bar", "#FF9933");
    document.documentElement.style.setProperty("--barTxt", "#000");
    document.documentElement.style.setProperty("--bdr", "#60A5FA");
  }
  localStorage.setItem("shTheme", t);
}
applyTheme(localStorage.getItem("shTheme") || "classic");

const savedBg = localStorage.getItem("customBg");
if (savedBg) document.body.style.backgroundImage = "url(" + savedBg + ")";
const savedPf = localStorage.getItem("customPf");
if (savedPf) document.getElementById("pfImg").src = savedPf;
const savedPName = localStorage.getItem("profName");
if (savedPName) document.getElementById("profName").innerText = savedPName;

function editProfileName() {
  const n = prompt("Profil başlığını girin:", document.getElementById("profName").innerText);
  if (n) {
    document.getElementById("profName").innerText = n;
    localStorage.setItem("profName", n);
  }
}

document.getElementById("pfInput").addEventListener("change", function(e) {
  const f = e.target.files.item(0);
  if (!f) return;
  const r = new FileReader();
  r.onload = function() {
    localStorage.setItem("customPf", r.result);
    document.getElementById("pfImg").src = r.result;
  };
  r.readAsDataURL(f);
});

function updateClock() {
  const now = new Date();
  document.getElementById("liveClock").innerText = now.toLocaleTimeString("tr-TR");
  document.getElementById("liveDate").innerText = now.toLocaleDateString("tr-TR", {
    weekday: "short",
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}
setInterval(updateClock, 1000);
updateClock();

function requestWeather() {
  const city = document.getElementById("cityInput").value.trim() || localStorage.getItem("weatherCity") || "Manisa";
  localStorage.setItem("weatherCity", city);
  document.getElementById("weatherInfo").innerText = "⏳ " + city + "...";
  if (window.AndroidBridge && window.AndroidBridge.fetchWeather) {
    window.AndroidBridge.fetchWeather(city);
  }
}
window.onWeatherResult = function(res) {
  document.getElementById("weatherInfo").innerText = "🌤️ " + res;
};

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
  if (!t || !d) {
    document.getElementById("specialCountdown").innerText = "Henüz tarih seçilmedi";
    return;
  }
  const diff = Math.ceil((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);
  if (diff > 0) document.getElementById("specialCountdown").innerText = "⏳ " + t + " (" + diff + " gün kaldı)";
  else if (diff === 0) document.getElementById("specialCountdown").innerText = "🎉 Bugün: " + t + "!";
  else document.getElementById("specialCountdown").innerText = "📌 " + t + " (" + Math.abs(diff) + " gün geçti)";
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
  if (sel && window.AndroidBridge && window.AndroidBridge.getInstalledApps) {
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
  requestWeather();
  renderSpecialDay();
  refreshPreviewMedia();
  loadSliderState();
  renderPresets();
  renderVideos();
};

function saveApp() {
  const sel = document.getElementById("appSelect");
  if (sel) localStorage.setItem("targetAppPkg", sel.value);
}

function launchSelectedFloating() {
  const sel = document.getElementById("appSelect");
  const pkg = sel ? sel.value : "";
  if (!pkg) return alert("Önce Uygulamalar menüsünden bir uygulama seçin.");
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
  if (!el) return;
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
  r.onload = function() {
    localStorage.setItem("customBg", r.result);
    document.body.style.backgroundImage = "url(" + r.result + ")";
  };
  r.readAsDataURL(f);
});

document.getElementById("frameInput").addEventListener("change", function(e) {
  const f = e.target.files.item(0);
  if (!f) return;
  const r = new FileReader();
  r.onload = function() {
    localStorage.setItem("customFramePng", r.result);
    refreshPreviewMedia();
  };
  r.readAsDataURL(f);
});

document.getElementById("gifInput").addEventListener("change", function(e) {
  const f = e.target.files.item(0);
  if (!f) return;
  const r = new FileReader();
  r.onload = function() {
    localStorage.setItem("customGif", r.result);
    refreshPreviewMedia();
  };
  r.readAsDataURL(f);
});

function clearBg() { localStorage.removeItem("customBg"); document.body.style.backgroundImage = ""; }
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
    L: document.getElementById("pL").value,
    R: document.getElementById("pR").value,
    T: document.getElementById("pT").value,
    B: document.getElementById("pB").value,
    Rad: document.getElementById("pRad").value,
    GX: document.getElementById("gX").value,
    GY: document.getElementById("gY").value,
    GS: document.getElementById("gS").value,
    SS: document.getElementById("sSize").value,
    SA: document.getElementById("sBgAlpha").value,
    SC: document.getElementById("sColor").value,
    SBC: document.getElementById("sBgColor").value,
    SB: document.getElementById("sBold").value
  };
  document.getElementById("vL").innerText = s.L + "%";
  document.getElementById("vR").innerText = s.R + "%";
  document.getElementById("vT").innerText = s.T + "%";
  document.getElementById("vB").innerText = s.B + "%";
  document.getElementById("vRad").innerText = s.Rad + "%";
  document.getElementById("vGX").innerText = s.GX + "%";
  document.getElementById("vGY").innerText = s.GY + "%";
  document.getElementById("vGS").innerText = s.GS + "%";
  document.getElementById("vSS").innerText = s.SS;
  document.getElementById("vSA").innerText = "%" + s.SA;
  localStorage.setItem("sliderState", JSON.stringify(s));

  const pv = document.getElementById("prevVideo");
  const ps = document.getElementById("prevSub");
  const pg = document.getElementById("prevGif");
  const st = document.getElementById("previewStage");

  pv.style.left = s.L + "%";
  pv.style.right = s.R + "%";
  pv.style.top = s.T + "%";
  pv.style.bottom = s.B + "%";
  pv.style.borderRadius = (s.Rad / 2) + "%";

  ps.style.fontSize = s.SS + "px";
  ps.style.color = s.SC;
  ps.style.fontWeight = s.SB === "1" ? "bold" : "normal";
  ps.style.backgroundColor = hexToRgba(s.SBC, s.SA);

  const w = st.clientWidth || 320;
  const sz = Math.min(w, 200) * (s.GS / 100);
  pg.style.width = sz + "px";
  pg.style.height = sz + "px";
  pg.style.left = Math.max(0, (w - sz) * (s.GX / 100)) + "px";
  pg.style.top = Math.max(0, (200 - sz) * (s.GY / 100)) + "px";
}

function loadSliderState() {
  const s = JSON.parse(localStorage.getItem("sliderState") || '{"L":0,"R":0,"T":0,"B":0,"Rad":0,"GX":0,"GY":0,"GS":45,"SS":14,"SA":65,"SC":"#ffffff","SBC":"#000000","SB":"1"}');
  document.getElementById("pL").value = s.L || 0;
  document.getElementById("pR").value = s.R || 0;
  document.getElementById("pT").value = s.T || 0;
  document.getElementById("pB").value = s.B || 0;
  document.getElementById("pRad").value = s.Rad || 0;
  document.getElementById("gX").value = s.GX || 0;
  document.getElementById("gY").value = s.GY || 0;
  document.getElementById("gS").value = s.GS || 45;
  document.getElementById("sSize").value = s.SS || 14;
  document.getElementById("sBgAlpha").value = s.SA != null ? s.SA : 65;
  document.getElementById("sColor").value = s.SC || "#ffffff";
  document.getElementById("sBgColor").value = s.SBC || "#000000";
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
  if (p.png) localStorage.setItem("customFramePng", p.png);
  else localStorage.removeItem("customFramePng");
  if (p.gif) localStorage.setItem("customGif", p.gif);
  else localStorage.removeItem("customGif");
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
    return '<span class="pc" onclick="applyPreset(' + i + ')">✨ ' + p.name + ' <b onclick="deletePreset(' + i + ',event)" style="color:#DC2626">✕</b></span>';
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
 
