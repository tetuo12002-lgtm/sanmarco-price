// 切花の過去2週間分を kiri-hist.js にまとめる（GitHub Actions から実行）
// data.js は Excel のマクロが毎回上書きするので、git の履歴から日ごとの最後の版を取り出す。
const { execSync } = require("child_process");
const fs = require("fs");
const vm = require("vm");

const DAYS = 14;
const sh = (c) => execSync(c, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

// 日本時間の今日から DAYS 日前
const now = new Date(Date.now() + 9 * 3600e3);
const cut = new Date(now.getTime() - DAYS * 864e5).toISOString().slice(0, 10);

const shas = sh(`git log --since="${DAYS + 2} days ago" --format=%H -- data.js`).trim().split("\n").filter(Boolean);
const byDay = {};
for (const sha of shas) {                       // 新しい順
  let src;
  try { src = sh(`git show ${sha}:data.js`); } catch (e) { continue; }
  const box = { window: {} };
  try { vm.runInNewContext(src, box); } catch (e) { continue; }
  const p = box.window.PRICE_DATA;
  if (!p || !p.items) continue;
  const m = String(p.updated || "").match(/(\d{4})年(\d{1,2})月(\d{1,2})日/);
  if (!m) continue;
  const d = `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  if (d < cut || byDay[d]) continue;            // 同じ日は最後（いちばん新しい）の版だけ
  byDay[d] = { d, updated: p.updated, items: p.items, enc: p.enc || "" };
}

const list = Object.keys(byDay).sort().reverse().map((d) => byDay[d]);
const out =
  "// 切花の過去2週間分（自動で作られます。手で直さないでください）\n" +
  "window.KIRI_HIST=" + JSON.stringify(list) + ";\n";
const old = fs.existsSync("kiri-hist.js") ? fs.readFileSync("kiri-hist.js", "utf8") : "";
if (old !== out) { fs.writeFileSync("kiri-hist.js", out); console.log("updated", list.map((x) => x.d).join(" ")); }
else console.log("no change");
