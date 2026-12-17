const FIREBASE_LOOKUP = "https://identitytoolkit.googleapis.com/v1/accounts:lookup";
function field(doc, name) { return doc?.fields?.[name]; }
function str(doc, name) { return field(doc, name)?.stringValue || ""; }
function bool(doc, name) { return field(doc, name)?.booleanValue === true; }
function timestamp(doc, name) { return field(doc, name)?.timestampValue || ""; }
async function getGoogleToken() {
  const form = new URLSearchParams({ client_id: Netlify.env.get("GOOGLE_CLIENT_ID") || "", client_secret: Netlify.env.get("GOOGLE_CLIENT_SECRET") || "", refresh_token: Netlify.env.get("GOOGLE_REFRESH_TOKEN") || "", grant_type: "refresh_token" });
  const response = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form });
  const data = await response.json();
  if (!response.ok || !data.access_token) throw new Error("Drive connection unavailable.");
  return data.access_token;
}
export default async (request) => {
  if (request.method !== "GET") return new Response("Method not allowed", { status: 405 });
  try {
    const authorization = request.headers.get("authorization") || "";
    const idToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!idToken) return Response.json({ error: "Sign in to preview this book." }, { status: 401 });
    const apiKey = Netlify.env.get("FIREBASE_API_KEY") || "";
    const projectId = Netlify.env.get("FIREBASE_PROJECT_ID") || "";
    const folderId = Netlify.env.get("GOOGLE_DRIVE_FOLDER_ID") || "";
    if (!apiKey || !projectId || !folderId) return Response.json({ error: "Private preview service is not configured." }, { status: 503 });
    const identityResponse = await fetch(`${FIREBASE_LOOKUP}?key=${encodeURIComponent(apiKey)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken }) });
    const identity = await identityResponse.json();
    const user = identity.users?.[0];
    if (!identityResponse.ok || !user?.localId) return Response.json({ error: "Your sign-in has expired. Sign in again." }, { status: 401 });
    const bookId = new URL(request.url).searchParams.get("bookId") || "";
    if (!/^[A-Za-z0-9_-]{1,150}$/.test(bookId)) return Response.json({ error: "Invalid book." }, { status: 400 });
    const bookResponse = await fetch(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/books/${encodeURIComponent(bookId)}`, { headers: { Authorization: `Bearer ${idToken}` } });
    const book = await bookResponse.json();
    if (!bookResponse.ok || !bool(book, "digital") || str(book, "listingStatus") !== "approved") return Response.json({ error: "This digital book is not available." }, { status: 404 });
    const previewId = str(book, "digitalPreviewDriveFileId");
    const ownerUid = str(book, "ownerUid");
    if (!previewId || !ownerUid) return Response.json({ error: "The preview file is not configured." }, { status: 404 });
    const email = (user.email || "").toLowerCase();
    let isAdmin = email === "s.mouviyan@gmail.com";
    if (!isAdmin && email) {
      const adminResponse = await fetch(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/admins/${encodeURIComponent(email)}`, { headers: { Authorization: `Bearer ${idToken}` } });
      isAdmin = adminResponse.ok;
    }
    if (!isAdmin) {
      const profileResponse = await fetch(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/users/${encodeURIComponent(user.localId)}`, { headers: { Authorization: `Bearer ${idToken}` } });
      const profile = await profileResponse.json();
      const activeUntil = profile?.fields?.subscription?.mapValue?.fields?.activeUntil?.timestampValue || "";
      if (!profileResponse.ok || !activeUntil || new Date(activeUntil).getTime() <= Date.now()) return Response.json({ error: "An active three-month preview subscription is required." }, { status: 403 });
    }
    const googleToken = await getGoogleToken();
    const metadataResponse = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(previewId)}?fields=id,mimeType,parents,appProperties`, { headers: { Authorization: `Bearer ${googleToken}` } });
    const metadata = await metadataResponse.json();
    const props = metadata.appProperties || {};
    if (!metadataResponse.ok || metadata.mimeType !== "application/pdf" || !(metadata.parents || []).includes(folderId) || props.puthagamOwnerUid !== ownerUid || props.puthagamSubmissionId !== bookId || props.puthagamRole !== "preview") return Response.json({ error: "This preview file is not authorized for this book." }, { status: 403 });
    const pdfResponse = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(previewId)}?alt=media`, { headers: { Authorization: `Bearer ${googleToken}` } });
    if (!pdfResponse.ok || !pdfResponse.body) return Response.json({ error: "Could not load the preview PDF." }, { status: 502 });
    return new Response(pdfResponse.body, { status: 200, headers: { "Content-Type": "application/pdf", "Content-Disposition": "inline; filename=\"puthagam-preview.pdf\"", "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "frame-ancestors 'self'" } });
  } catch (error) {
    return Response.json({ error: error.message || "Preview service error." }, { status: 500 });
  }
};