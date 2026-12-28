const $ = (s) => document.querySelector(s),
  main = $("main"),
  nav = $("nav");
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const icon = (n) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  icons[n] +
  "</svg>";
const btn = (act, title, i = "", style = "") =>
  '<button data-act="' +
  act +
  '" class="' +
  style +
  '">' +
  (i ? icon(i) : "") +
  title +
  "</button>";
const head = (title, back = "home", extra = "") =>
  '<header><div class="row">' +
  btn(back, "", "arrow-left", "circle") +
  "<h1>" +
  title +
  "</h1></div>" +
  extra +
  "</header>";
const sample = {
  id: "demo",
  subject: "化学",
  topic: "空间构型",
  q: "下列微粒中，空间结构为正四面体形的是（　）\n\nA. $\\ce{NH3}$　　 B. $\\ce{SO2}$\nC. $\\ce{SO4^{2-}}$　 D. $\\ce{H2O}$",
  answer: "C．硫酸根离子",
  steps:
    "① 硫酸根离子中，硫原子周围有四个成键电子域，没有孤电子对。\n② 四个氧原子位于正四面体的四个顶点。\n③ 氨分子呈三角锥形，二氧化硫和水分子均呈 V 形。",
};
let rows = [],
  db,
  page = "home",
  photo = "",
  draft,
  current,
  queue = [],
  pos = 0,
  source = "home",
  filter = "",
  keyword = "",
  timer,
  writing = false;
const now = () => Date.now(),
  due = () => rows.filter((r) => r.due <= now()).sort((a, b) => a.due - b.due);
function toast(s) {
  clearTimeout(timer);
  $("#toast").textContent = s;
  timer = setTimeout(() => ($("#toast").textContent = ""), 3500);
}
function math(s) {
  return s
    .split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g)
    .map((v, i) => {
      if (i % 2 === 0 || !window.katex) return esc(v);
      let d = v.startsWith("$$"),
        k = d ? 2 : 1;
      try {
        return katex.renderToString(v.slice(k, -k), {
          displayMode: d,
          trust: false,
          maxExpand: 500,
          maxSize: 8,
        });
      } catch {
        return esc(v);
      }
    })
    .join("");
}
function store(fn) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("items", "readwrite"),
      s = tx.objectStore("items");
    tx.onabort = () => reject(tx.error);
    try {
      fn(s);
      const req = s.getAll();
      tx.oncomplete = () => {
        rows = req.result.sort((a, b) => b.created - a.created);
        resolve();
      };
    } catch (e) {
      tx.abort();
      reject(e);
    }
  });
}
const prefs = localStorage;
function theme() {
  document.documentElement.className =
    prefs.shitiTheme ||
    (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
}
theme();
function show(p, html, bar = true) {
  if (p !== "liveCamera") stopCamera();
  page = p;
  main.innerHTML = html;
  nav.innerHTML = bar
    ? ["home", "list", "add", "review", "settings"]
        .map((a, i) =>
          btn(
            a,
            ["首页", "错题库", "", "复习", "设置"][i],
            ["house", "library", "camera", "rotate-ccw", "settings"][i],
            a === "add" ? "capture" : p === a ? "on" : "",
          ),
        )
        .join("")
    : "";
  document.querySelectorAll("button").forEach((b) => {
    if (!b.textContent)
      b.ariaLabel =
        { add: "拍照录题", settings: "设置", delete: "删除", edit: "编辑" }[
          b.dataset.act
        ] || "返回";
  });
  window.scrollTo(0, 0);
}
function item(r) {
  return (
    '<button class="item" data-act="open-' +
    rows.indexOf(r) +
    '"><div class="tile">' +
    icon(
      r.subject === "化学"
        ? "atom"
        : r.subject === "数学"
          ? "square-function"
          : "book-open",
    ) +
    '</div><div><div class="cut">' +
    esc(r.topic || r.q) +
    "</div><small>" +
    esc(r.subject) +
    " · " +
    (r.due <= now()
      ? "待复习"
      : new Date(r.due).toLocaleDateString("zh-CN") + " 复习") +
    "</small></div>" +
    icon("chevron-right") +
    "</button>"
  );
}
function home() {
  const n = due().length;
  show(
    "home",
    '<header><div class="row"><div class="logo">' +
      icon("book-open") +
      "</div><h1>拾题</h1></div><small>" +
      new Date().toLocaleDateString("zh-CN", {
        month: "long",
        day: "numeric",
        weekday: "short",
      }) +
      "</small></header>" +
      '<section class="hero"><img src="book.svg" alt=""><p>今日待复习</p><strong>' +
      n +
      "</strong> 道<br>" +
      btn(
        n ? "start" : rows.length ? "all" : "demo",
        n ? "开始复习  →" : rows.length ? "自由练习  →" : "试做示例题  →",
      ) +
      "</section>" +
      '<section class="stats">' +
      [
        rows.length,
        rows.reduce((s, r) => s + r.times, 0),
        rows.filter((r) => r.grade === 30).length,
      ]
        .map(
          (v, i) =>
            "<div><b>" +
            v +
            "</b><small>" +
            ["累计收录", "复习次数", "已掌握"][i] +
            "</small></div>",
        )
        .join("") +
      "</section>" +
      '<div class="grid">' +
      btn("camera", "拍照录题", "camera", "primary") +
      btn("album", "相册导入", "image", "secondary") +
      "</div>" +
      '<div class="between"><h2>最近收录</h2>' +
      btn("list", "全部 →", "", "link") +
      "</div>" +
      (rows.length
        ? rows.slice(0, 4).map(item).join("")
        : '<div class="card center"><div class="tile">' +
          icon("notebook-pen") +
          "</div><h3>收录第一道错题</h3><p>拍下题目，让豆包整理题干和解析。</p>" +
          btn("importAI", "导入豆包回复", "sparkles", "secondary") +
          "</div>"),
  );
}
function filtered() {
  return rows.filter(
    (r) =>
      (!filter || r.subject === filter) &&
      [r.q, r.topic, r.subject]
        .join(" ")
        .toLowerCase()
        .includes(keyword.toLowerCase()),
  );
}
function list() {
  const subjects = [...new Set(rows.map((r) => r.subject))];
  if (!subjects.includes(filter)) filter = "";
  show(
    "list",
    head("错题库", "home", btn("add", "录题", "plus", "link")) +
      '<input id="search" type="search" placeholder="搜索题干、学科或知识点" value="' +
      esc(keyword) +
      '"><div class="grid"><select id="subject"><option value="">所有学科</option>' +
      subjects
        .map(
          (s) =>
            "<option " +
            (s === filter ? "selected" : "") +
            ">" +
            esc(s) +
            "</option>",
        )
        .join("") +
      "</select>" +
      btn("filtered", "练习筛选结果", "", "secondary") +
      '</div><section id="results"></section>',
  );
  function update() {
    let a = filtered();
    $("#results").innerHTML =
      "<small>共 " +
      a.length +
      " 道</small>" +
      (a.map(item).join("") || '<p class="center">没有找到题目</p>');
  }
  $("#search").oninput = (e) => {
    keyword = e.target.value;
    update();
  };
  $("#subject").onchange = (e) => {
    filter = e.target.value;
    update();
  };
  update();
}
function review() {
  show(
    "review",
    head("复习") +
      '<div class="card center"><h3>今天还有 ' +
      due().length +
      " 道题待复习</h3><p>先独立作答，再查看解析并安排下次复习。</p>" +
      btn(
        due().length ? "start" : rows.length ? "all" : "demo",
        due().length ? "开始复习" : rows.length ? "练习全部" : "试做示例题",
        "rotate-ccw",
        "primary",
      ) +
      "</div>" +
      (rows.length
        ? btn("shuffle", "随机练习全部", "sparkles", "secondary")
        : "") +
      due().map(item).join(""),
  );
}
function begin(a) {
  if (!a.length) return toast("当前没有题目");
  source = page;
  queue = a;
  pos = 0;
  practice(true);
}
function turnCard(card, answer = false) {
  if (!card?.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const keyframes = answer
    ? [
        { opacity: 0.3, transform: "perspective(1000px) translateY(8px) rotateX(-5deg)", transformOrigin: "50% 0%" },
        { opacity: 1, transform: "perspective(1000px) translateY(0) rotateX(0deg)", transformOrigin: "50% 0%" },
      ]
    : [
        { opacity: 0.65, transform: "perspective(1000px) translateX(12px) rotateY(-9deg)", transformOrigin: "0% 50%" },
        { opacity: 1, transform: "perspective(1000px) translateX(0) rotateY(0deg)", transformOrigin: "0% 50%" },
      ];
  try {
    card.animate(keyframes, {
      duration: answer ? 180 : 220,
      easing: "cubic-bezier(0.2, 0.75, 0.25, 1)",
    });
  } catch {
    // Animation is optional; the card is already visible and interactive.
  }
}
function practice(turn = false) {
  current = queue[pos];
  const r = current;
  if (!r)
    return show(
      "done",
      head("完成练习", source) +
        '<div class="card center"><div class="tile">' +
        icon("check") +
        "</div><h3>本轮完成 " +
        pos +
        " 道</h3><p>已根据你的反馈安排复习。</p>" +
        btn(source, "返回", "", "primary") +
        "</div>",
    );
  show(
    "practice",
    head(
      r === sample ? "示例题" : pos + 1 + " / " + queue.length,
      source,
      r === sample ? "" : btn("edit", "编辑", "pencil", "link"),
    ) +
      '<article class="card" id="practice-card"><span class="tag">' +
      esc(r.subject) +
      '</span><div class="question">' +
      math(r.q) +
      "</div>" +
      (r.photo
        ? '<details><summary>查看原图（可能含答案）</summary><img class="photo" src="' +
          r.photo +
          '"></details>'
        : "") +
      '</article><textarea rows="3" placeholder="写下你的答案，或在纸上完成（草稿不保存）"></textarea><section id="reveal" class="spaced">' +
      btn("reveal", "写完了，查看答案", "eye", "primary") +
      "</section>",
    false,
  );
  if (turn) turnCard($("#practice-card"));
}
function reveal() {
  const r = current,
    el = $("#reveal");
  el.innerHTML =
    '<article class="card answer"><small>参考答案</small><div class="question">' +
    math(r.answer) +
    '</div><h3>解题过程</h3><div class="question">' +
    math(r.steps) +
    "</div><small>" +
    esc(r.topic) +
    " · 请核对解析</small></article>" +
    (r === sample
      ? btn(source, "结束示例", "", "primary")
      : '<h2>下次什么时候复习？</h2><div class="grid">' +
        [1, 3, 7, 30]
          .map((v, i) =>
            btn(
              "grade-" + v,
              ["不会", "模糊", "会做", "已掌握"][i] + " · " + v + " 天",
              "",
              "secondary",
            ),
          )
          .join("") +
        "</div>");
  el.scrollIntoView({ block: "nearest" });
  turnCard(el.querySelector(".answer"), true);
}
function add() {
  show(
    "add",
    head("拍照录题") +
      '<div class="card center"><div class="tile">' +
      icon("scan-line") +
      "</div><h3>一次只拍一道题</h3><p>保留完整选项和配图，遮住姓名与学号。</p>" +
      btn("camera", "打开相机", "camera", "primary") +
      "<br><br>" +
      btn("album", "从相册选择", "image", "secondary") +
      btn("pastePhoto", "粘贴照片", "image", "link") +
      "</div>" +
      (photo ? btn("preview", "继续上次的照片", "image", "secondary") : "") +
      btn("importAI", "导入豆包回复", "sparkles", "secondary") +
      btn("manual", "手动录题", "pencil", "link"),
  );
}
const photoDraftKey = "shitiPhotoDraft:" + location.pathname.replace(/index\.html$/, "");
function setPhoto(value) {
  photo = value;
  try {
    if (value) prefs.setItem(photoDraftKey, value);
    else prefs.removeItem(photoDraftKey);
  } catch {}
}
function imageFromURL(url) {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => im.naturalWidth && im.naturalHeight ? resolve(im) : reject(Error());
    im.onerror = () => reject(Error());
    im.src = url;
  });
}
function readPhotoData(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reader.onabort = () => reject(Error());
    reader.readAsDataURL(file);
  });
}
async function compressPhoto(file) {
  let url = "";
  try {
    let im;
    try {
      url = URL.createObjectURL(file);
      im = await imageFromURL(url);
    } catch {
      im = await imageFromURL(await readPhotoData(file));
    }
    return encodePhoto(im, im.naturalWidth, im.naturalHeight);
  } finally {
    if (url) URL.revokeObjectURL(url);
  }
}
function encodePhoto(source, width, height) {
    if (!width || !height) throw Error();
    const c = document.createElement("canvas");
    const ctx = c.getContext("2d", { alpha: false });
    if (!ctx) throw Error();
    for (const [edge, quality] of [[2000, 0.86], [1600, 0.78], [1200, 0.72]]) {
      const scale = Math.min(1, edge / Math.max(width, height));
      c.width = Math.max(1, Math.round(width * scale));
      c.height = Math.max(1, Math.round(height * scale));
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(source, 0, 0, c.width, c.height);
      const jpeg = c.toDataURL("image/jpeg", quality);
      if (jpeg.startsWith("data:image/jpeg;base64,") && jpeg.length <= 1800000) return jpeg;
    }
    throw Error();
}
const pickerKey = photoDraftKey + ":pending";
function rememberPicker(active) {
  try {
    if (active) prefs.setItem(pickerKey, String(Date.now()));
    else prefs.removeItem(pickerKey);
  } catch {}
}
async function importPhotoFile(file, from, request) {
  toast("正在处理照片…");
  try {
    const result = await compressPhoto(file);
    if (request !== photoRequest || page !== from) return;
    setPhoto(result);
    preview();
  } catch {
    if (request === photoRequest && page === from)
      toast("无法读取这张图。可试相册截图，或点「粘贴照片」。");
  }
}
const photoPickers = new Map();
let photoRequest = 0;
function choose(cam) {
  if (!photoPickers.has(cam)) {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    if (cam) input.setAttribute("capture", "environment");
    input.tabIndex = -1;
    input.setAttribute("aria-hidden", "true");
    input.style.cssText = "position:fixed;left:-10000px;width:1px;height:1px;opacity:0";
    document.body.append(input);
    photoPickers.set(cam, input);
  }
  const input = photoPickers.get(cam);
  const request = ++photoRequest;
  input.value = "";
  input.oncancel = () => {
    if (request === photoRequest) rememberPicker(false);
  };
  input.onchange = async () => {
    const file = input.files?.[0];
    try {
      if (file && request === photoRequest) await importPhotoFile(file, page, request);
    } finally {
      if (request === photoRequest) {
        input.value = "";
        rememberPicker(false);
      }
    }
  };
  rememberPicker(true);
  try { input.click(); } catch {
    rememberPicker(false);
    toast("系统选图未打开，请试「粘贴照片」。");
  }
}
function pastePhoto() {
  show("pastePhoto", head("粘贴照片", "add") +
    '<div class="card"><p>在「照片」中打开图片，点分享 → 拷贝照片。回来长按下面的框，选择「粘贴」。</p>' +
    '<div id="pasteImage" contenteditable="true" role="textbox" aria-label="粘贴照片" style="min-height:64px;border:1px solid currentColor;border-radius:12px;padding:12px"></div>' +
    '<p id="pasteHint" role="status" class="sub">图片只在本机处理。</p></div>', false);
  const box = $("#pasteImage");
  box.addEventListener("beforeinput", (e) => {
    if (e.inputType !== "insertFromPaste") e.preventDefault();
  });
  box.addEventListener("paste", (e) => {
    e.preventDefault();
    const clip = e.clipboardData;
    const files = Array.from(clip?.files || []);
    const items = Array.from(clip?.items || []);
    const file = files.find((f) => f.type.startsWith("image/")) ||
      items.find((i) => i.kind === "file" && i.type.startsWith("image/"))?.getAsFile();
    if (!file) {
      $("#pasteHint").textContent = "剪贴板里没有图片。请在「照片」里点「拷贝照片」，不要复制链接。";
      return;
    }
    $("#pasteHint").textContent = "正在处理照片…";
    void importPhotoFile(file, "pastePhoto", ++photoRequest);
  });
}
let cameraStream = null, cameraRequest = 0;
function stopCamera() {
  ++cameraRequest;
  if (cameraStream) {
    cameraStream.getTracks().forEach((t) => t.stop());
    cameraStream = null;
  }
}
async function liveCamera() {
  show("liveCamera", head("在拾题里拍照", "add") +
    '<div class="card"><video id="liveVideo" autoplay playsinline muted style="width:100%;max-height:55vh;background:#111;border-radius:12px"></video>' +
    '<p id="cameraHint" role="status">正在打开相机…</p>' +
    btn("snapPhoto", "拍下并预览", "camera", "primary") +
    btn("pastePhoto", "改用粘贴照片", "image", "link") + "</div>", false);
  const token = ++cameraRequest;
  const video = $("#liveVideo");
  const hint = $("#cameraHint");
  const snap = main.querySelector('[data-act="snapPhoto"]');
  snap.disabled = true;
  video.muted = true;
  video.playsInline = true;
  video.addEventListener("playing", () => {
    if (token !== cameraRequest || !video.videoWidth) return;
    snap.disabled = false;
    hint.textContent = "对准题目后，点「拍下并预览」。";
  }, { once: true });
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 } },
    });
    if (token !== cameraRequest || page !== "liveCamera" || document.hidden) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    cameraStream = stream;
    video.srcObject = stream;
    await video.play();
  } catch {
    if (token !== cameraRequest || page !== "liveCamera") return;
    stopCamera();
    hint.textContent = "相机没打开。可允许相机权限后重试，或改用「粘贴照片」。";
  }
}
function snapPhoto() {
  const video = $("#liveVideo");
  if (!cameraStream || !video?.videoWidth || video.readyState < 2)
    return toast("相机还没准备好。");
  try {
    setPhoto(encodePhoto(video, video.videoWidth, video.videoHeight));
    preview();
  } catch {
    toast("这张照片没处理成功，请重试。");
  }
}
function pauseCamera() {
  if (page !== "liveCamera") return;
  stopCamera();
  const snap = main.querySelector('[data-act="snapPhoto"]');
  if (snap) snap.disabled = true;
  const hint = $("#cameraHint");
  if (hint) hint.textContent = "相机已关闭。返回后可重新打开相机。";
}
document.addEventListener("visibilitychange", () => { if (document.hidden) pauseCamera(); });
window.addEventListener("pagehide", pauseCamera);
const instruction = String.raw`请识别我发的照片中一道完整的题，去掉手写答案和批改，保留选项、图表条件与单位。若有不清楚之处请指出，不要猜测。请独立验算并分步讲解。请把完整回复放在一个纯文本代码块内（代码块语言标为 text），代码块外不要写任何内容。代码块内严格按以下五个标签输出，每个标签另起一行，不要添加 Markdown 标题。
题目、答案、解析中，每条数学公式都必须用一对半角美元符号 $...$ 包起来，例如 $\dfrac{x^2}{4}+y^2=1$、$OQ\perp OD$、$F_1$。化学式用 $\ce{...}$，例如 $\ce{SO4^{2-}}$。保留公式两边的美元符号和命令中的反斜杠；不要输出裸露的 LaTeX，也不要用其他定界符。
【学科】只写学科名
【知识点】简短的知识点
【题目】完整题干和选项，不要答案或提示
【答案】最终答案
【解析】分步骤讲解`;
function preview() {
  importAI();
}
function importAI() {
  show(
    "importAI",
    head("豆包录题", photo ? "discardPhoto" : "home") +
      (photo
        ? '<img class="photo" style="max-height:23vh" src="' + photo + '">'
        : "") +
      '<div class="card"><h3>① 在豆包里发题</h3><p class="sub">复制提示词，切到豆包 App，在同一条消息里附上题图并粘贴提示词。请遮住个人信息。</p>' +
      btn("copyPrompt", "复制提示词", "sparkles", "primary spaced") +
      (photo
        ? btn("sharePic", "分享或存储照片", "upload", "secondary spaced") +
          btn("album", "换一张照片", "image", "link") +
          '<p class="sub">照片只保存在本机。拾题不会自动传图给豆包；可以在豆包里从相册附图。</p>'
        : "") +
      '<details class="spaced" id="promptBox"><summary>查看提示词</summary><textarea readonly rows="6" id="promptText">' +
      esc(instruction) +
      "</textarea></details></div>" +
      '<div class="card"><h3>② 粘贴豆包的完整回复</h3><textarea class="spaced" rows="5" id="reply" placeholder="长按此处粘贴，自动拆分题目、答案和解析"></textarea><p id="notice" role="status" class="warn"></p>' +
      btn("parse", "整理并核对", "check", "primary spaced") +
      "</div>" +
      btn("manual", "手动录入", "pencil", "link"),
    false,
  );
}
function parse() {
  const text = $("#reply")
    .value.trim()
    .replace(/\r/g, "")
    .replace(/^```(?:text|plaintext|txt)?[ \t]*\n([\s\S]*?)\n```[ \t]*$/i, "$1")
    .replace(/^\s*(?:#{1,6}\s*)?\*\*([^*\n]+?)\*\*/gm, "$1");
  const matches = [
    ...text.matchAll(
      /^[ \t]*(?:【(学科|科目|知识点|题目|题干|答案|参考答案|解析|解题过程)】[：:]?|(学科|科目|知识点|题目|题干|答案|参考答案|解析|解题过程)[：:])/gm,
    ),
  ];
  let r = { photo };
  const labels = {
    学科: "subject",
    科目: "subject",
    知识点: "topic",
    题目: "q",
    题干: "q",
    答案: "answer",
    参考答案: "answer",
    解析: "steps",
    解题过程: "steps",
  };
  for (let [i, m] of matches.entries()) {
    let k = labels[m[1] || m[2]];
    if (k in r)
      return ($("#notice").textContent = "标签重复，请一次只粘贴一道题。");
    r[k] = text
      .slice(m.index + m[0].length, matches[i + 1]?.index ?? text.length)
      .trim();
  }
  if (!valid(r))
    return ($("#notice").textContent =
      "请核对每一项是否另起一行并填写内容：【学科】【知识点】【题目】【答案】【解析】。");
  editor(r);
}
async function copyPrompt() {
  try {
    await navigator.clipboard.writeText(instruction);
    toast("已复制，请到豆包粘贴并附上照片");
  } catch {
    $("#promptBox").open = true;
    $("#promptText").select();
    toast("请长按选中的提示词复制");
  }
}
async function sharePic() {
  if (!photo) return;
  let file;
  try {
    const bytes = Uint8Array.from(atob(photo.split(",")[1]), (c) => c.charCodeAt(0));
    file = new File([bytes], "题目.jpg", { type: "image/jpeg" });
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (e) {
        if (e.name === "AbortError") return;
      }
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = "题目.jpg";
    document.body.append(a);
    try { a.click(); } finally {
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
    toast("若未弹出下载，请长按上方图片存到相册。");
  } catch {
    toast("请长按上方图片存到相册。");
  }
}
const fields = {
  subject: "学科",
  topic: "知识点",
  q: "题干和选项",
  answer: "参考答案",
  steps: "解题过程",
};
function valid(r) {
  return (
    r &&
    Object.keys(fields).every(
      (k) => typeof r[k] === "string" && r[k].trim() && r[k].length <= 30000,
    )
  );
}
function editor(r) {
  draft = r;
  show(
    "editor",
    head(
      r.id ? "编辑错题" : "核对并收录",
      "discard",
      r.id ? btn("delete", "删除", "trash-2", "danger") : "",
    ) +
      "<small>核对公式、上下标和解题过程。公式用 $...$ 包裹。</small>" +
      (r.photo ? '<img class="photo" src="' + r.photo + '">' : "") +
      Object.entries(fields)
        .map(
          ([k, t], i) =>
            "<label>" +
            t +
            (i < 2
              ? '<input maxlength="80" id="' +
                k +
                '" value="' +
                esc(r[k]) +
                '">'
              : '<textarea maxlength="30000" id="' +
                k +
                '" rows="' +
                [0, 0, 5, 2, 6][i] +
                '">' +
                esc(r[k]) +
                "</textarea>") +
            "</label>",
        )
        .join("") +
      btn("save", "保存错题", "check", "primary spaced"),
    false,
  );
}
function settings() {
  show(
    "settings",
    head("设置", photo ? "preview" : "home") +
      '<div class="card"><h3>本机数据 · ' +
      rows.length +
      ' 道</h3><p class="sub">清理网站数据或换设备前请导出。备份含照片，请妥善保管。导入时保留本机已有的同编号题。</p><div class="grid">' +
      btn("export", "导出", "download", "secondary") +
      btn("import", "导入", "upload", "secondary") +
      "</div></div>" +
      btn("theme", "切换深浅色", "moon", "link"),
    !photo,
  );
}
function restore() {
  const f = document.createElement("input");
  f.type = "file";
  f.accept = ".json,application/json";
  f.onchange = async () => {
    try {
      const { version, items } = JSON.parse(await f.files[0].text());
      if (
        version !== 1 ||
        !Array.isArray(items) ||
        !items.every(
          (r) =>
            valid(r) &&
            typeof r.id === "string" &&
            r.id !== "demo" &&
            [r.due, r.created, r.times, r.grade].every(Number.isSafeInteger) &&
            typeof r.photo === "string" &&
            (!r.photo ||
              /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(r.photo)),
        )
      )
        throw Error();
      const a = items.filter((r) => !rows.some((x) => x.id === r.id));
      if (!confirm("合并 " + a.length + " 道题？")) return;
      await store((s) => a.forEach((r) => s.add(r)));
      settings();
      toast("导入成功");
    } catch {
      toast("无法导入，请检查备份格式和剩余空间");
    }
  };
  f.click();
}
const actions = {
  home,
  list,
  add,
  review,
  settings,
  preview,
  reveal,
  importAI,
  parse,
  copyPrompt,
  sharePic,
  album: () => choose(false),
  camera: () => { void liveCamera(); },
  pastePhoto,
  snapPhoto,

  demo: () => begin([sample]),
  start: () => begin(due()),
  all: () => begin(rows.slice()),
  filtered: () => begin(filtered()),
  shuffle: () => {
    let a = rows.slice();
    for (let i = a.length - 1; i > 0; i--) {
      let j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    begin(a);
  },
  discardPhoto() {
    ++photoRequest;
    setPhoto("");
    add();
  },
  manual: () => editor({ photo }),
  edit: () => editor(current),
  discard() {
    if (confirm("放弃这次编辑？"))
      draft.id ? practice() : photo ? preview() : add();
  },
  async save() {
    let v = Object.fromEntries(
      Object.keys(fields).map((k) => [k, $("#" + k).value.trim()]),
    );
    if (!valid(v)) return toast("请填写所有字段");
    let r = {
      id: crypto.randomUUID(),
      created: now(),
      due: now(),
      times: 0,
      grade: 0,
      ...draft,
      ...v,
    };
    await store((s) => s.put(r));
    if (!draft.id) setPhoto("");
    if (draft.id) {
      queue[pos] = r;
      practice();
    } else home();
    toast("已保存到本机");
  },
  async delete() {
    if (confirm("从本机删除这道错题及原图？")) {
      await store((s) => s.delete(draft.id));
      list();
    }
  },
  theme() {
    prefs.shitiTheme =
      document.documentElement.className === "dark" ? "light" : "dark";
    theme();
  },
  export() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify({ version: 1, items: rows })], {
        type: "application/json",
      }),
    );
    a.download = "拾题-" + now() + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  },
  import: restore,
};
document.onclick = async (e) => {
  let a = e.target.closest("button")?.dataset.act;
  if (!a) return;

  if (writing) return;
  writing = true;
  try {
    if (a.startsWith("open-")) begin([rows[+a.slice(5)]]);
    else if (a.startsWith("grade-")) {
      let grade = +a.slice(6),
        d = new Date();
      d.setDate(d.getDate() + grade);
      d.setHours(0, 0, 0, 0);
      await store((s) =>
        s.put({ ...current, grade, due: +d, times: current.times + 1 }),
      );
      pos++;
      practice(true);
    } else await actions[a]();
  } catch (e) {
    toast("操作失败，请检查浏览器存储空间或权限");
    console.error(e);
  } finally {
    writing = false;
  }
};
const openDB = indexedDB.open(
  "shiti:" + location.pathname.replace(/index\.html$/, ""),
  1,
);
openDB.onupgradeneeded = () =>
  openDB.result.createObjectStore("items", { keyPath: "id" });
openDB.onsuccess = async () => {
  db = openDB.result;
  await store(() => {});
  try {
    const saved = prefs.getItem(photoDraftKey);
    if (saved?.startsWith("data:image/jpeg;base64,") && saved.length <= 1800000)
      photo = saved;
    const pending = Number(prefs.getItem(pickerKey));
    rememberPicker(false);
    if (pending && Date.now() - pending < 300000) {
      add();
      toast("上次选图时页面重新加载了。请试「粘贴照片」。");
      return;
    }
  } catch {}
  home();
};
openDB.onerror = () =>
  (main.textContent = "请允许浏览器使用本地数据库后重试。");
if ("serviceWorker" in navigator)
  navigator.serviceWorker
    .register("./sw.js")
    .catch(() => toast("离线缓存不可用"));
