import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: corsHeaders });
}
function getAdmin() {
  const url = Deno.env.get("SUPABASE_URL");
  const rawKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
  let secret = "";
  if (rawKeys) {
    try { const parsed = JSON.parse(rawKeys); secret = parsed.default || Object.values(parsed)[0] || ""; }
    catch { secret = rawKeys; }
  }
  secret ||= Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!url || !secret) throw new Error("Server credentials are not configured");
  return createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}
async function hashCode(code: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const body = await req.json(), admin = getAdmin();
    if (body?.action === "view") {
      const code = String(body.code || "").trim();
      if (!/^[0-9a-f]{32}$/i.test(code)) return json({ error: "Ссылка повреждена или неполная." }, 400);
      const { data: access, error: accessError } = await admin.from("project_access_codes").select("project_id")
        .eq("code_hash", await hashCode(code)).is("revoked_at", null).gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (accessError) throw accessError;
      if (!access) return json({ error: "Ссылка недействительна или отозвана. Попросите мастера создать новую." }, 404);
      const projectId = access.project_id;
      const [projectResult, stagesResult, expensesResult, estimatesResult, reportsResult, purchasesResult, financeEntriesResult] = await Promise.all([
        admin.from("projects").select("id,name,address,status,budget,paid,start_date,target_date").eq("id", projectId).maybeSingle(),
        admin.from("stages").select("id,title,description,status,start_date,due_date,position").eq("project_id", projectId).order("position", { ascending: true }),
        admin.from("expenses").select("id,title,category,amount,expense_date,note").eq("project_id", projectId).order("expense_date", { ascending: false }),
        admin.from("estimates").select("id,version,status,notes,created_at").eq("project_id", projectId).order("version", { ascending: false }),
        admin.from("reports").select("id,title,note,report_date,created_at").eq("project_id", projectId).order("report_date", { ascending: false }),
        admin.from("project_purchases").select("id,description,amount,created_at").eq("project_id", projectId).order("created_at", { ascending: false }),
        admin.from("project_finance_entries").select("id,entry_type,description,amount,created_at").eq("project_id", projectId).order("created_at", { ascending: false }),
      ]);
      for (const result of [projectResult, stagesResult, expensesResult, estimatesResult, reportsResult, purchasesResult, financeEntriesResult]) if (result.error) throw result.error;
      if (!projectResult.data) return json({ error: "Объект больше не существует." }, 404);
      const estimates = estimatesResult.data || [], estimateIds = estimates.map(x => x.id);
      let estimateItems: any[] = [];
      if (estimateIds.length) {
        const { data, error } = await admin.from("estimate_items").select("id,estimate_id,title,category,unit,quantity,unit_price,total,position,status")
          .in("estimate_id", estimateIds).order("position", { ascending: true });
        if (error) throw error; estimateItems = data || [];
      }
      const reports = reportsResult.data || [], reportIds = reports.map(x => x.id);
      let reportFiles: any[] = [];
      if (reportIds.length) {
        const { data, error } = await admin.from("report_files").select("id,report_id,original_name,mime_type,storage_path")
          .in("report_id", reportIds).order("created_at", { ascending: true });
        if (error) throw error; reportFiles = data || [];
      }
      const filesByReport = new Map<string, any[]>();
      for (const file of reportFiles) {
        const { data, error } = await admin.storage.from("project-reports").createSignedUrl(file.storage_path, 1800);
        if (error) throw error;
        const list = filesByReport.get(file.report_id) || [];
        list.push({ original_name: file.original_name, mime_type: file.mime_type, url: data.signedUrl });
        filesByReport.set(file.report_id, list);
      }
      const purchases = purchasesResult.data || [], purchaseIds = purchases.map(x => x.id);
      let purchaseFiles: any[] = [];
      if (purchaseIds.length) {
        const { data, error } = await admin.from("purchase_files").select("id,purchase_id,original_name,mime_type,storage_path")
          .in("purchase_id", purchaseIds).order("created_at", { ascending: true });
        if (error) throw error; purchaseFiles = data || [];
      }
      const filesByPurchase = new Map<string, any[]>();
      for (const file of purchaseFiles) {
        const { data, error } = await admin.storage.from("project-reports").createSignedUrl(file.storage_path, 1800);
        if (error) throw error;
        const list = filesByPurchase.get(file.purchase_id) || [];
        list.push({ original_name: file.original_name, mime_type: file.mime_type, url: data.signedUrl });
        filesByPurchase.set(file.purchase_id, list);
      }
      return json({ project: projectResult.data, stages: stagesResult.data || [], expenses: expensesResult.data || [],
        estimates, estimateItems, financeEntries: financeEntriesResult.data || [], purchases: purchases.map(purchase => ({ ...purchase, files: filesByPurchase.get(purchase.id) || [] })),
        reports: reports.map(report => ({ ...report, files: filesByReport.get(report.id) || [] })) });
    }
    if (body?.action === "revoke") {
      const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\\s+/i, "").trim();
      if (!jwt) return json({ error: "Для отзыва ссылки требуется вход мастера." }, 401);
      const { data: authData, error: authError } = await admin.auth.getUser(jwt);
      if (authError || !authData.user) return json({ error: "Сессия мастера недействительна. Войдите заново." }, 401);
      const userId = authData.user.id;
      const { data: profile, error: profileError } = await admin.from("profiles").select("role").eq("id", userId).maybeSingle();
      if (profileError) throw profileError;
      if (profile?.role !== "master") return json({ error: "Отзывать ссылки может только мастер." }, 403);
      const projectId = String(body.projectId || "");
      if (!/^[0-9a-f-]{36}$/i.test(projectId)) return json({ error: "Некорректный объект." }, 400);
      const { data: project, error: projectError } = await admin.from("projects").select("id,owner_id").eq("id", projectId).maybeSingle();
      if (projectError) throw projectError;
      if (!project || project.owner_id !== userId) return json({ error: "Объект не найден или принадлежит другому мастеру." }, 404);
      const { data: revoked, error: revokeError } = await admin.from("project_access_codes")
        .update({ revoked_at: new Date().toISOString() }).eq("project_id", projectId).is("revoked_at", null).select("id");
      if (revokeError) throw revokeError;
      return json({ success: true, revokedLinks: (revoked || []).length });
    }
    if (body?.action === "delete") {
      const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
      if (!jwt) return json({ error: "Для удаления требуется вход мастера." }, 401);
      const { data: authData, error: authError } = await admin.auth.getUser(jwt);
      if (authError || !authData.user) return json({ error: "Сессия мастера недействительна. Войдите заново." }, 401);
      const userId = authData.user.id;
      const { data: profile, error: profileError } = await admin.from("profiles").select("role").eq("id", userId).maybeSingle();
      if (profileError) throw profileError;
      if (profile?.role !== "master") return json({ error: "Удалять объекты может только мастер." }, 403);
      const projectId = String(body.projectId || "");
      if (!/^[0-9a-f-]{36}$/i.test(projectId)) return json({ error: "Некорректный объект." }, 400);
      const { data: project, error: projectError } = await admin.from("projects").select("id,owner_id").eq("id", projectId).maybeSingle();
      if (projectError) throw projectError;
      if (!project || project.owner_id !== userId) return json({ error: "Объект не найден или принадлежит другому мастеру." }, 404);
      const { data: reports, error: reportsError } = await admin.from("reports").select("id").eq("project_id", projectId);
      if (reportsError) throw reportsError;
      const reportIds = (reports || []).map(x => x.id);
      let paths: string[] = [];
      if (reportIds.length) {
        const { data: files, error: filesError } = await admin.from("report_files").select("storage_path").in("report_id", reportIds);
        if (filesError) throw filesError; paths.push(...(files || []).map(x => x.storage_path).filter(Boolean));
      }
      const { data: purchases, error: purchasesError } = await admin.from("project_purchases").select("id").eq("project_id", projectId);
      if (purchasesError) throw purchasesError;
      const purchaseIds = (purchases || []).map(x => x.id);
      if (purchaseIds.length) {
        const { data: files, error: filesError } = await admin.from("purchase_files").select("storage_path").in("purchase_id", purchaseIds);
        if (filesError) throw filesError; paths.push(...(files || []).map(x => x.storage_path).filter(Boolean));
      }
      if (paths.length) {
        const { error } = await admin.storage.from("project-reports").remove(paths);
        if (error) throw new Error("Не удалось удалить фотографии из хранилища. Объект не удалён: " + error.message);
      }
      const { data: deleted, error: deleteError } = await admin.from("projects").delete()
        .eq("id", projectId).eq("owner_id", userId).select("id").maybeSingle();
      if (deleteError) throw deleteError;
      if (!deleted) return json({ error: "Не удалось удалить объект." }, 409);
      return json({ success: true, deletedProjectId: deleted.id, deletedFiles: paths.length });
    }
    return json({ error: "Неизвестное действие." }, 400);
  } catch (error) {
    console.error("project-access error", error);
    return json({ error: error instanceof Error ? error.message : "Internal server error" }, 500);
  }
});
