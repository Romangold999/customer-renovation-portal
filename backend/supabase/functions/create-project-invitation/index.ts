import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405, headers: cors });

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const appUrl = Deno.env.get("PORTAL_APP_URL");
    if (!url || !anonKey || !serviceKey || !appUrl) {
      return Response.json({ error: "Server configuration is incomplete" }, { status: 500, headers: cors });
    }

    const authorization = req.headers.get("Authorization");
    if (!authorization) return Response.json({ error: "Authentication required" }, { status: 401, headers: cors });

    const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user) return Response.json({ error: "Invalid session" }, { status: 401, headers: cors });

    const body = await req.json();
    const projectId = String(body.project_id || "");
    const email = String(body.email || "").trim().toLowerCase();
    if (!/^[0-9a-f-]{36}$/i.test(projectId) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return Response.json({ error: "Valid project_id and customer email are required" }, { status: 400, headers: cors });
    }

    const admin = createClient(url, serviceKey);
    const { data: project, error: projectError } = await admin
      .from("projects").select("id,owner_id").eq("id", projectId).maybeSingle();
    if (projectError || !project) return Response.json({ error: "Project not found" }, { status: 404, headers: cors });
    if (project.owner_id !== userData.user.id) return Response.json({ error: "Only the project owner can invite customers" }, { status: 403, headers: cors });

    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const token = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
    const tokenHash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const { error: insertError } = await admin.from("project_invitations").insert({
      project_id: projectId,
      email,
      token_hash: tokenHash,
      created_by: userData.user.id,
      expires_at: expiresAt,
    });
    if (insertError) return Response.json({ error: "Could not create invitation" }, { status: 500, headers: cors });

    const inviteUrl = appUrl.replace(/\/+$/, "") + "/?invite=" + encodeURIComponent(token);
    return Response.json({ invite_url: inviteUrl, email, expires_at: expiresAt }, { headers: cors });
  } catch {
    return Response.json({ error: "Unexpected invitation error" }, { status: 500, headers: cors });
  }
});
