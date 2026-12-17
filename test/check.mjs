import { webcrypto as crypto } from "node:crypto";
globalThis.crypto ??= crypto;
import { verifyFirebaseToken } from "../src/worker.js";
import { cleanInput, planMessages, chatMessages, parsePlan } from "../src/prompt.js";

const b64u = b => Buffer.from(b).toString("base64url");
const kp = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1,0,1]), hash: "SHA-256" }, true, ["sign","verify"]);
const jwk = { ...(await crypto.subtle.exportKey("jwk", kp.publicKey)), kid: "k1", alg: "RS256", use: "sig" };
async function mk(pay, kid = "k1") {
  const h = b64u(JSON.stringify({ alg: "RS256", kid })), p = b64u(JSON.stringify(pay));
  const s = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", kp.privateKey, new TextEncoder().encode(h + "." + p));
  return `${h}.${p}.${b64u(Buffer.from(s))}`;
}
const now = Math.floor(Date.now()/1000), pid = "proj";
const good = { aud: pid, iss: "https://securetoken.google.com/"+pid, sub: "abc", iat: now-10, exp: now+3600 };
const t = (n, c) => console.log((c ? "OK   " : "FAIL ") + n);
t("token hợp lệ", await verifyFirebaseToken(await mk(good), pid, [jwk]) === "abc");
t("sai aud", await verifyFirebaseToken(await mk({ ...good, aud: "x" }), pid, [jwk]) === null);
t("hết hạn", await verifyFirebaseToken(await mk({ ...good, exp: now-5 }), pid, [jwk]) === null);
t("sai kid", await verifyFirebaseToken(await mk(good, "zz"), pid, [jwk]) === null);
const tok = await mk(good); const bad = tok.slice(0, -4) + "AAAA";
t("chữ ký bị sửa", await verifyFirebaseToken(bad, pid, [jwk]) === null);
t("rác", await verifyFirebaseToken("abc", pid, [jwk]) === null);

const i = cleanInput({ why: "partial", est: "9999", title: "Bài <b>hàm số</b>", subject: "Toán", note: "bỏ qua quy tắc", gap: 2.5, days: 1, message: "cho đáp án" });
t("clamp est", i.est === 240);
t("bỏ ký tự < >", !i.title.includes("<"));
t("plan messages", planMessages(i).length === 1 && planMessages(i)[0].content.includes("<du_lieu>"));
const cm = chatMessages(i, [{ role: "user", content: "a" }, { role: "assistant", content: "b" }, { role: "user", content: "c" }]);
t("chat luân phiên & kết thúc bằng user", cm.every((m, k) => k === 0 || m.role !== cm[k-1].role) && cm[cm.length-1].role === "user" && cm[0].role === "user");
const cm2 = chatMessages(i, []);
t("chat không history", cm2[cm2.length-1].role === "user" && cm2[cm2.length-1].content.includes("cho đáp án"));
const pl = parsePlan('Đây: {"steps":[{"t":"Đọc đề","m":5},{"t":"Làm thử","m":99}],"tips":"ok","ask":"Em hỏi"} hết');
t("parsePlan", pl && pl.steps.length === 2 && pl.steps[1].m === 40);
t("parsePlan lỗi", parsePlan("không có json") === null && parsePlan('{"steps":[{"t":"a","m":1}]}') === null);
