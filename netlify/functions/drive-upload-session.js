const json = (statusCode, body) => ({ statusCode, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: JSON.stringify(body) });
async function verifyFirebaseToken(idToken) {
  const key = process.env.FIREBASE_API_KEY;
  if (!key) throw new Error("FIREBASE_API_KEY is not configured.");
  const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(key)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken }) });
  const data = await response.json();
  if (!response.ok || !data.users?.[0]?.localId) throw new Error("Your PUTHAGAM sign-in has expired. Sign in again.");
  return data.users[0];
}
async function googleAccessToken() {
  const response = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID || "", client_secret: process.env.GOOGLE_CLIENT_SECRET || "", refresh_token: process.env.GOOGLE_REFRESH_TOKEN || "", grant_type: "refresh_token" }) });
  const data = await response.json();
  if (!response.ok || !data.access_token) throw new Error("Google Drive connection is not configured correctly.");
  return data.access_token;
}
exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers: { "Access-Control-Allow-Origin": "https://puthagam.netlify.app", "Access-Control-Allow-Headers": "Authorization, Content-Type", "Access-Control-Allow-Methods": "POST, OPTIONS" }, body: "" };
  if (event.httpMethod !== "POST") return json(405, { error: "Method not allowed." });
  try {
    const authorization = event.headers.authorization || event.headers.Authorization || "";
    const idToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!idToken) return json(401, { error: "Sign in is required." });
    const user = await verifyFirebaseToken(idToken);
    const input = JSON.parse(event.body || "{}");
    const { submissionId, role, fileName, size } = input;
    if (typeof submissionId !== "string" || !/^[A-Za-z0-9_-]{10,100}$/.test(submissionId)) return json(400, { error: "Invalid submission ID." });
    if (!["original", "preview"].includes(role)) return json(400, { error: "Invalid PDF type." });
    if (!Number.isInteger(size) || size < 1 || size > 50 * 1024 * 1024) return json(400, { error: "PDF must be 50 MB or smaller." });
    const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID;
    if (!folderId) return json(500, { error: "PUTHAGAM Google Drive folder is not configured." });
    const accessToken = await googleAccessToken();
    const metadata = { name: `puthagam-${submissionId}-${role}.pdf`, mimeType: "application/pdf", parents: [folderId], appProperties: { puthagamOwnerUid: user.localId, puthagamSubmissionId: submissionId, puthagamRole: role } };
    const response = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,mimeType", { method: "POST", headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": "application/pdf", "X-Upload-Content-Length": String(size) }, body: JSON.stringify(metadata) });
    if (!response.ok || !response.headers.get("location")) return json(502, { error: "Google Drive could not start the PDF upload." });
    return json(200, { uploadUrl: response.headers.get("location") });
  } catch (error) {
    return json(500, { error: error.message || "Could not create the private Drive upload." });
  }
};