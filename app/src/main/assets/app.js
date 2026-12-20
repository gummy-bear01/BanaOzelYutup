let presets = JSON.parse(localStorage.getItem("framePresets") || "[]");
let savedVideos = JSON.parse(localStorage.getItem("savedVideos") || "[]");
let currentIndex = -1;

function openPane(name) {
  ["Home", "Studio", "Y2k", "Apps", "Backup", "Help"].forEach(function(p) {
    const pe = document.getElementById("pane" + p);
    const be = document.getElementById("btn" + p);
    if (pe) pe.className = (p === name) ? "pane on" : "pane";
    if (be) be.className = (p === name) ? "cBtn act" : "cBtn";
  });
  if (name === "Studio") syncSliders();
}

function applyTheme(t) {
  document.body.className = (t === "dark") ? "dark" : "";
  let nav = "#1D4ED8", bar = "#FF9933", bTxt = "#000", bdr = "#60A5FA";
  if (t === "pink") { nav = "#DB2777"; bar = "#F472B6"; bTxt = "#fff"; bdr = "#EC4899"; }
  else if (t === "cyber") { nav = "#6D28D9"; bar = "#10B981"; bTxt = "#000"; bdr = "#8B5CF6"; }
  else if (t === "dark") { nav = "#1E3A8A"; bar = "#3B82F6"; bTxt = "#fff"; bdr = "#60A5FA"; }
  document.documentElement.style.setProperty("--nav", nav);
  document.documentElement.style.setProperty("--bar", bar);
  document.documentElement.style.setProperty("--barTxt", bTxt);
  document.documentElement.style.setProperty("--bdr", bdr);
  document.getElementById("customNavCol").value = nav;
  document.getElementById("customBarCol").value = bar;
  localStorage.setItem("shTheme", t);
}

function updateBoxAlpha(v) {
  document.getElementById("vBoxAlpha").innerText = "%" + v;
  document.documentElement.style.setProperty("--alpha", (v / 100).toFixed(2));
  localStorage.setItem("boxAlpha", v);
}

function updateCustomColors() {
  const nav = document.getElementById("customNavCol").value;
  const bar = document.getElementById("customBarCol").value;
  const bSt = document.getElementById("bdrStyleSel").value;
  const fnt = document.getElementById("fontSel").value;
  document.documentElement.style.setProperty("--nav", nav);
  document.documentElement.style.setProperty("--bar", bar);
  document.documentElement.style.setProperty("--bdr", nav);
  document.documentElement.style.setProperty("--bStyle", bSt);
  document.documentElement.style.setProperty("--font", fnt);
  localStorage.setItem("y2kCustom", JSON.stringify({ nav: nav, bar: bar, bSt: bSt, fnt: fnt }));
}

function setPattern(type) {
  let css = "";
  if (type === "pinkgrid") css = "repeating-linear-gradient(0deg,#fbcfe8 0 1px,transparent 1px 20px),repeating-linear-gradient(90deg,#fbcfe8 0 1px,#fdf2f8 1px 20px)";
  else if (type === "stars") css = "radial-gradient(#fff 1px,transparent 1px),radial-gradient(#93c5fd 1px,#090d16 1px)";
  else if (type === "checker") css = "repeating-conic-gradient(#cbd5e1 0% 25%,#f8fafc 0% 50%)";
  document.body.style.backgroundImage = css;
  if (type === "stars") { document.body.style.backgroundSize = "32px 32px"; document.body.style.backgroundPosition = "0 0,16px 16px"; }
  else if (type === "checker") document.body.style.backgroundSize = "24px 24px";
  else document.body.style.backgroundSize = "auto";
  localStorage.setItem("bgPattern", type);
  localStorage.removeItem("customBg");
}

function editProfileName() {
  const n = prompt("Profil başlığını girin:", document.getElementById("profName").innerText);
  if (n) { document.getElementById("profName").innerText = n; localStorage.setItem("profName", n); }
}

function editMood() {
  const m = prompt("Durum / Ruh Hali yazın:", document.getElementById("profMood").innerText);
  if (m) { document.getElementById("profMood").innerText = m; localStorage.setItem("profMood", m); }
}

function saveBio() {
  localStorage.setItem("y2kBio", document.getElementById("bioText").value);
  alert("Kişisel notun kaydedildi!");
}

function saveMarquee() {
  const t = document.getElementById("marqueeInput").value.trim();
  if (!t) return;
  document.getElementById("marqueeTxt").innerText = t;
  localStorage.setItem("y2kMarquee", t);
}

document.getElementById("pfInput").addEventListener("change", function(e) {
  const f = e.target.files.item(0);
  if (!f) return;
  const r = new FileReader();
  r.onload = function() { localStorage.setItem("customPf", r.result); document.getElementById("pfImg").src = r.result; };
  r.readAsDataURL(f);
});

function updateClock() {
  const now = new Date();
  document.getElementById("liveClock").innerText = now.toLocaleTimeString("tr-TR");
  document.getElementById("liveDate").innerText = now.toLocaleDateString("tr-TR", { weekday: "short", day: "numeric", month: "long", year: "numeric" });
}
setInterval(updateClock, 1000);
updateClock();

function requestWeather() {
  const city = document.getElementById("cityInput").value.trim() || localStorage.getItem("weatherCity") || "Manisa";
  localStorage.setItem("weatherCity", city);
  document.getElementById("weatherInfo").innerText = "⏳ " + city + "...";
  if (window.AndroidBridge && window.AndroidBridge.fetchWeather) window.AndroidBridge.fetchWeather(city);
}
window.onWeatherResult = function(res) { document.getElementById("weatherInfo").innerText = "🌤️ " + res; };

function saveSpecialDay() {
  localStorage.setItem("spTitle", document.getElementById("specialTitle").value.trim());
  localStorage.setItem("spDate", document.getElementById("specialDate").value);
  renderSpecialDay();
}

function renderSpecialDay() {
  const t = localStorage.getItem("spTitle") || "";
  const d = localStorage.getItem("spDate") || "";
  document.getElementById("specialTitle").value = t;
  document.getElementById("specialDate").value = d;
  if (!t || !d) { document.getElementById("specialCountdown").innerText = "Henüz tarih seçilmedi"; return; }
  const diff = Math.ceil((new Date(d).setHours(0,0,0,0) - new Date().setHours(0,0,0,0)) / 86400000);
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
  applyTheme(localStorage.getItem("shTheme") || "classic");
  const ba = localStorage.getItem("boxAlpha") || "86";
  document.getElementById("boxAlphaSlider").value = ba;
  updateBoxAlpha(ba);

  const yc = JSON.parse(localStorage.getItem("y2kCustom") || "null");
  if (yc) {
    document.getElementById("customNavCol").value = yc.nav;
    document.getElementById("customBarCol").value = yc.bar;
    document.getElementById("bdrStyleSel").value = yc.bSt;
    document.getElementById("fontSel").value = yc.fnt;
    updateCustomColors();
  }

  const pat = localStorage.getItem("bgPattern");
  const savedBg = localStorage.getItem("customBg");
  if (savedBg) document.body.style.backgroundImage = "url(" + savedBg + ")";
  else if (pat) setPattern(pat);

  const savedPf = localStorage.getItem("customPf");
  if (savedPf) document.getElementById("pfImg").src = savedPf;
  const savedPName = localStorage.getItem("profName");
  if (savedPName) document.getElementById("profName").innerText = savedPName;
  const savedMood = localStorage.getItem("profMood");
  if (savedMood) document.getElementById("profMood").innerText = savedMood;
  document.getElementById("bioText").value = localStorage.getItem("y2kBio") || "";
  const mq = localStorage.getItem("y2kMarquee");
  if (mq) document.getElementById("marqueeTxt").innerText = mq;

  const sel = document.getElementById("appSelect");
  if (sel && window.AndroidBridge && window.AndroidBridge.getInstalledApps) {
    try {
      const apps = JSON.parse(window.AndroidBridge.getInstalledApps());
      apps.sort(function(a, b) { return a.name.localeCompare(b.name); });
      sel.innerHTML = '<option value="">-- Uygulama Seçin --</option>' +
        apps.map(function(a) { return '<option value="' + a.pkg + '">' + a.name + '</option>'; }).join("");
      const sp = localStorage.getItem("targetAppPkg");
      if (sp) sel.value = sp;
    } catch (e) { sel.innerHTML = '<option value="">Liste alınamadı</option>'; }
  }
  document.getElementById("cityInput").value = localStorage.getItem("weatherCity") || "Manisa";
  requestWeather();
  renderSpecialDay();
  refreshPreviewMedia();
  loadSliderState();
  renderPresets();
  renderVideos();
};

function saveApp() { localStorage.setItem("targetAppPkg", document.getElementById("appSelect").value); }
function launchSelectedFloating() {
  const pkg = document.getElementById("appSelect").value;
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
  if (idx === -1) { savedVideos.unshift({ url: url, title: title, thumb: thumb }); currentIndex = 0; }
  else { if (thumb) savedVideos.at(idx).thumb = thumb; currentIndex = idx; }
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
  if (n) { v.title = n; localStorage.setItem("savedVideos", JSON.stringify(savedVideos)); renderVideos(); }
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
  r.onload = function() { localStorage.setItem("customBg", r.result); localStorage.removeItem("bgPattern"); document.body.style.backgroundImage = "url(" + r.result + ")"; document.body.style.backgroundSize = "cover"; };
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

function clearBg() { localStorage.removeItem("customBg"); localStorage.removeItem("bgPattern"); document.body.style.backgroundImage = ""; }
function clearGif() { localStorage.removeItem("customGif"); refreshPreviewMedia(); }
function clearFrame() { localStorage.removeItem("customFramePng"); refreshPreviewMedia(); }

function hexToRgba(hex, a) {
  const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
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

  const pv = document.getElementById("prevVideo"), ps = document.getElementById("prevSub"), pg = document.getElementById("prevGif"), st = document.getElementById("previewStage");
  pv.style.left = s.L + "%"; pv.style.right = s.R + "%"; pv.style.top = s.T + "%"; pv.style.bottom = s.B + "%";
  pv.style.borderRadius = (s.Rad / 2) + "%";
  ps.style.fontSize = s.SS + "px"; ps.style.color = s.SC; ps.style.fontWeight = s.SB === "1" ? "bold" : "normal";
  ps.style.backgroundColor = hexToRgba(s.SBC, s.SA);
  const w = st.clientWidth || 320, sz = Math.min(w, 200) * (s.GS / 100);
  pg.style.width = sz + "px"; pg.style.height = sz + "px";
  pg.style.left = Math.max(0, (w - sz) * (s.GX / 100)) + "px"; pg.style.top = Math.max(0, (200 - sz) * (s.GY / 100)) + "px";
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
  if (!name) return alert("Tasarım profiline bir isim verin.");
  presets.push({ name: name, png: localStorage.getItem("customFramePng") || "", gif: localStorage.getItem("customGif") || "", s: JSON.parse(localStorage.getItem("sliderState") || "{}") });
  localStorage.setItem("framePresets", JSON.stringify(presets));
  document.getElementById("presetName").value = "";
  renderPresets();
}

function applyPreset(i) {
  const p = presets.at(i);
  if (p.png) localStorage.setItem("customFramePng", p.png); else localStorage.removeItem("customFramePng");
  if (p.gif) localStorage.setItem("customGif", p.gif); else localStorage.removeItem("customGif");
  localStorage.setItem("sliderState", JSON.stringify(p.s));
  refreshPreviewMedia(); loadSliderState();
}

function deletePreset(i, ev) { ev.stopPropagation(); presets.splice(i, 1); localStorage.setItem("framePresets", JSON.stringify(presets)); renderPresets(); }
function renderPresets() {
  document.getElementById("presetList").innerHTML = presets.map(function(p, i) {
    return '<span class="pc" onclick="applyPreset(' + i + ')">✨ ' + p.name + ' <b onclick="deletePreset(' + i + ',event)" style="color:#DC2626">✕</b></span>';
  }).join("");
}

function exportBackup() {
  const data = JSON.stringify(localStorage);
  document.getElementById("backupBox").value = data;
  if (navigator.clipboard) navigator.clipboard.writeText(data);
  alert("Tüm verilerin yedek kodu oluşturuldu ve panoya kopyalandı!");
}

function importBackup() {
  try {
    const obj = JSON.parse(document.getElementById("backupBox").value.trim());
    Object.keys(obj).forEach(function(k) { localStorage.setItem(k, obj.at ? obj[k] : Object.getOwnPropertyDescriptor(obj, k).value); });
    alert("Yedek başarıyla yüklendi! Sayfa yenileniyor.");
    location.reload();
  } catch (e) { alert("Geçersiz yedek metni."); }
}

function startFloating() {
  const url = document.getElementById("videoUrl").value.trim();
  if (!url) return alert("Önce bir video paylaşın veya link yapıştırın.");
  const s = JSON.parse(localStorage.getItem("sliderState") || '{"L":0,"R":0,"T":0,"B":0,"Rad":0,"GX":0,"GY":0,"GS":45,"SS":14,"SA":65,"SC":"#ffffff","SBC":"#000000","SB":"1"}');
  if (window.AndroidBridge) {
    window.AndroidBridge.openFloating(
      url, localStorage.getItem("customFramePng") || "", localStorage.getItem("customGif") || "",
      parseFloat(s.L || 0), parseFloat(s.T || 0), parseFloat(s.R || 0), parseFloat(s.B || 0), parseFloat(s.Rad || 0),
      parseFloat(s.GX || 0), parseFloat(s.GY || 0), parseFloat(s.GS || 45),
      parseFloat(s.SS || 14), s.SC || "#ffffff", s.SB === "1", s.SBC || "#000000", parseInt(s.SA != null ? s.SA : 65),
      document.getElementById("multiWinChk").checked
    );
  }
}
