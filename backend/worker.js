const FIREBASE_LOOKUP = "https://identitytoolkit.googleapis.com/v1/accounts:lookup";
const DRIVE_UPLOAD = "https://www.googleapis.com/upload/drive/v3/files";
const DRIVE_API = "https://www.googleapis.com/drive/v3/files";

const json = (data, status = 200, origin = "*") => new Response(JSON.stringify(data), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Access-Control-Allow-Origin": origin, "Vary": "Origin" }
});
function corsHeaders(origin) {
  return { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type", "Access-Control-Max-Age": "86400", "Vary": "Origin" };
}
function getOrigin(request, env) {
  const origin = request.headers.get("Origin") || "";
  if (!origin || origin !== env.PUTHAGAM_ORIGIN) throw new Error("Origin not allowed.");
  return origin;
}
async function verifyUser(request, env) {
  const auth = request.headers.get("Authorization") || "";
  const idToken = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!idToken) throw new Response("Sign in is required.", { status: 401 });
  if (!env.FIREBASE_API_KEY) throw new Error("Firebase API key is not configured.");
  const response = await fetch(`${FIREBASE_LOOKUP}?key=${encodeURIComponent(env.FIREBASE_API_KEY)}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken })
  });
  const data = await response.json();
  const user = data.users?.[0];
  if (!response.ok || !user?.localId) throw new Response("Your PUTHAGAM sign-in has expired. Sign in again.", { status: 401 });
  return { user, idToken };
}
async function googleToken(env) {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID || "", client_secret: env.GOOGLE_CLIENT_SECRET || "",
      refresh_token: env.GOOGLE_REFRESH_TOKEN || "", grant_type: "refresh_token" })
  });
  const data = await response.json();
  if (!response.ok || !data.access_token) throw new Error("Google Drive connection is not configured correctly.");
  return data.access_token;
}
async function firestoreDocument(projectId, path, idToken) {
  const response = await fetch(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${path}`,
    { headers: { Authorization: `Bearer ${idToken}` } });
  return { response, data: await response.json() };
}
function field(doc, name) { return doc?.fields?.[name]; }
function str(doc, name) { return field(doc, name)?.stringValue || ""; }
function truth(doc, name) { return field(doc, name)?.booleanValue === true; }
async function isAdmin(user, idToken, projectId) {
  const email = (user.email || "").toLowerCase();
  if (email === "s.mouviyan@gmail.com") return true;
  if (!email) return false;
  const result = await firestoreDocument(projectId, `admins/${encodeURIComponent(email)}`, idToken);
  return result.response.ok;
}
async function upload(request, env, origin) {
  const { user } = await verifyUser(request, env);
  const url = new URL(request.url);
  const submissionId = url.searchParams.get("submissionId") || "";
  const role = url.searchParams.get("role") || "";
  const size = Number(request.headers.get("Content-Length") || 0);
  if (!/^[A-Za-z0-9_-]{10,100}$/.test(submissionId)) return json({ error: "Invalid submission ID." }, 400, origin);
  if (!["original", "preview"].includes(role)) return json({ error: "Invalid PDF type." }, 400, origin);
  if (request.headers.get("Content-Type")?.split(";")[0] !== "application/pdf") return json({ error: "Only PDF uploads are accepted." }, 415, origin);
  if (!Number.isSafeInteger(size) || size < 1 || size > 50 * 1024 * 1024) return json({ error: "PDF must be 50 MB or smaller." }, 413, origin);
  if (!env.GOOGLE_DRIVE_FOLDER_ID) return json({ error: "PUTHAGAM Drive folder is not configured." }, 503, origin);
  const token = await googleToken(env);
  const metadata = { name: `puthagam-${submissionId}-${role}.pdf`, mimeType: "application/pdf", parents: [env.GOOGLE_DRIVE_FOLDER_ID],
    appProperties: { puthagamOwnerUid: user.localId, puthagamSubmissionId: submissionId, puthagamRole: role } };
  const session = await fetch(`${DRIVE_UPLOAD}?uploadType=resumable&fields=id,name,mimeType`, {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Type": "application/pdf", "X-Upload-Content-Length": String(size) }, body: JSON.stringify(metadata)
  });
  const uploadUrl = session.headers.get("Location");
  if (!session.ok || !uploadUrl) return json({ error: "Google Drive could not start the private upload." }, 502, origin);
  const pdfBytes = await request.arrayBuffer();
  const uploaded = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": "application/pdf" }, body: pdfBytes });
  const result = await uploaded.json().catch(() => ({}));
  if (!uploaded.ok || !result.id) return json({ error: "Google Drive upload failed. Check Drive API permissions and try again." }, 502, origin);
  return json({ id: result.id }, 200, origin);
}
async function preview(request, env, origin) {
  const { user, idToken } = await verifyUser(request, env);
  const projectId = env.FIREBASE_PROJECT_ID;
  const bookId = new URL(request.url).searchParams.get("bookId") || "";
  if (!projectId || !/^[A-Za-z0-9_-]{1,150}$/.test(bookId) || !env.GOOGLE_DRIVE_FOLDER_ID)
    return json({ error: "Invalid book or backend configuration." }, 400, origin);
  const bookResult = await firestoreDocument(projectId, `books/${encodeURIComponent(bookId)}`, idToken);
  const book = bookResult.data;
  if (!bookResult.response.ok || !truth(book, "digital") || str(book, "listingStatus") !== "approved")
    return json({ error: "This digital book is not available." }, 404, origin);
  const previewId = str(book, "digitalPreviewDriveFileId");
  const ownerUid = str(book, "ownerUid");
  if (!previewId || !ownerUid) return json({ error: "The preview file is not configured." }, 404, origin);
  if (!(await isAdmin(user, idToken, projectId))) {
    const profileResult = await firestoreDocument(projectId, `users/${encodeURIComponent(user.localId)}`, idToken);
    const activeUntil = profileResult.data?.fields?.subscription?.mapValue?.fields?.activeUntil?.timestampValue || "";
    if (!profileResult.response.ok || !activeUntil || new Date(activeUntil).getTime() <= Date.now())
      return json({ error: "An active three-month preview subscription is required." }, 403, origin);
  }
  const token = await googleToken(env);
  const metaResponse = await fetch(`${DRIVE_API}/${encodeURIComponent(previewId)}?fields=id,mimeType,parents,appProperties`,
    { headers: { Authorization: `Bearer ${token}` } });
  const meta = await metaResponse.json();
  const props = meta.appProperties || {};
  if (!metaResponse.ok || meta.mimeType !== "application/pdf" || !(meta.parents || []).includes(env.GOOGLE_DRIVE_FOLDER_ID) ||
      props.puthagamOwnerUid !== ownerUid || props.puthagamSubmissionId !== bookId || props.puthagamRole !== "preview")
    return json({ error: "This preview file is not authorized for this book." }, 403, origin);
  const pdf = await fetch(`${DRIVE_API}/${encodeURIComponent(previewId)}?alt=media`, { headers: { Authorization: `Bearer ${token}` } });
  if (!pdf.ok || !pdf.body) return json({ error: "Could not load the preview PDF." }, 502, origin);
  return new Response(pdf.body, { status: 200, headers: { ...corsHeaders(origin), "Content-Type": "application/pdf",
    "Content-Disposition": 'inline; filename="puthagam-preview.pdf"', "Cache-Control": "private, no-store, max-age=0",
    "X-Content-Type-Options": "nosniff" } });
}
export default {
  async fetch(request, env) {
    let origin;
    try { origin = getOrigin(request, env); }
    catch { return new Response("Origin not allowed.", { status: 403 }); }
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(origin) });
    try {
      const path = new URL(request.url).pathname;
      if (path === "/api/drive/upload" && request.method === "POST") return await upload(request, env, origin);
      if (path === "/api/drive/preview" && request.method === "GET") return await preview(request, env, origin);
      return json({ error: "Not found." }, 404, origin);
    } catch (error) {
      if (error instanceof Response) return json({ error: await error.text() }, error.status, origin);
      return json({ error: error?.message || "Private Drive service error." }, 500, origin);
    }
  }
};
