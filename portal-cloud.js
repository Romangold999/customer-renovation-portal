/* Supabase adapter for the Renovation Portal.
 * This module defines cloud operations only; it performs no network writes on load.
 * The UI must explicitly call these methods after authentication.
 */
(function () {
  'use strict';
  const config = window.SUPABASE_CONFIG;
  let client = null;

  function getClient() {
    if (client) return client;
    if (!window.supabase || typeof window.supabase.createClient !== 'function') {
      throw new Error('Supabase SDK не загружен');
    }
    if (!config || !config.url || !config.publishableKey) {
      throw new Error('Не настроены параметры Supabase');
    }
    client = window.supabase.createClient(config.url, config.publishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    return client;
  }

  async function requireUser() {
    const { data, error } = await getClient().auth.getUser();
    if (error) throw error;
    if (!data.user) throw new Error('Требуется вход в аккаунт');
    return data.user;
  }

  async function getProfile() {
    const user = await requireUser();
    const { data, error } = await getClient().from('profiles')
      .select('id,email,full_name,role').eq('id', user.id).single();
    if (error) throw error;
    return data;
  }

  async function assertMaster() {
    const profile = await getProfile();
    if (profile.role !== 'master') throw new Error('Доступ только для мастера');
    return profile;
  }

  async function signIn(email, password) {
    const { data, error } = await getClient().auth.signInWithPassword({
      email: String(email || '').trim().toLowerCase(), password: String(password || '')
    });
    if (error) throw error;
    return { user: data.user, session: data.session, profile: await getProfile() };
  }

  async function signUp(email, password, fullName, redirectTo) {
    const options = { data: { full_name: String(fullName || '').trim() } };
    if (redirectTo) options.emailRedirectTo = redirectTo;
    const { data, error } = await getClient().auth.signUp({
      email: String(email || '').trim().toLowerCase(),
      password: String(password || ''),
      options
    });
    if (error) throw error;
    return { user: data.user, session: data.session, confirmationRequired: !data.session };
  }

  async function signOut() {
    const { error } = await getClient().auth.signOut();
    if (error) throw error;
  }

  async function claimAccessCode(code) {
    await requireUser();
    const normalized = String(code || '').trim();
    if (!/^[0-9a-f]{32}$/i.test(normalized)) {
      throw new Error('Неверный формат облачного кода. Нужен код из 32 символов.');
    }
    const { data, error } = await getClient().rpc('claim_project_access_code', {
      input_code: normalized
    });
    if (error) throw error;
    return getProject(data);
  }

  async function getProject(projectId) {
    const db = getClient();
    const { data, error } = await db.from('projects')
      .select('id,owner_id,customer_id,name,address,status,budget,paid,start_date,target_date,created_at,updated_at')
      .eq('id', projectId).single();
    if (error) throw error;
    return data;
  }

  async function listProjects() {
    await requireUser();
    const { data, error } = await getClient().from('projects')
      .select('id,owner_id,customer_id,name,address,status,budget,paid,start_date,target_date,created_at,updated_at')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  }

  async function createProject(project) {
    await assertMaster();
    const payload = {
      name: String(project.name || '').trim(),
      address: String(project.address || '').trim(),
      budget: Number(project.budget || 0)
    };
    if (!payload.name) throw new Error('Укажите название объекта');
    if (!Number.isFinite(payload.budget) || payload.budget < 0) {
      throw new Error('Бюджет должен быть неотрицательным числом');
    }
    const { data, error } = await getClient().rpc('create_master_project', {
      p_name: payload.name,
      p_address: payload.address,
      p_budget: payload.budget
    }).single();
    if (error) throw error;
    return data;
  }

  async function createAccessCode(projectId) {
    await assertMaster();
    const { data, error } = await getClient().rpc('create_project_access_code', {
      target_project: projectId
    });
    if (error) throw error;
    return data;
  }

  async function getPublicProject(code) {
    const { data, error } = await getClient().functions.invoke('project-access', {
      body: { action: 'view', code: String(code || '').trim() }
    });
    if (error) throw new Error(error.message || 'Не удалось открыть объект по ссылке');
    if (!data || !data.project) throw new Error('Объект не найден или ссылка недействительна');
    return data;
  }

  async function revokeProjectLink(projectId) {
    await assertMaster();
    const { data, error } = await getClient().functions.invoke('project-access', {
      body: { action: 'revoke', projectId: String(projectId || '') }
    });
    if (error) throw new Error(error.message || 'Не удалось отозвать ссылку');
    if (!data || data.success !== true) throw new Error((data && data.error) || 'Отзыв ссылки не подтверждён сервером');
    return data;
  }

  async function deleteProject(projectId) {
    await assertMaster();
    const { data, error } = await getClient().functions.invoke('project-access', {
      body: { action: 'delete', projectId: String(projectId || '') }
    });
    if (error) throw new Error(error.message || 'Не удалось удалить объект');
    if (!data || data.success !== true) throw new Error((data && data.error) || 'Удаление не подтверждено сервером');
    return data;
  }

  async function listProjectRows(table, projectId, columns) {
    await requireUser();
    const { data, error } = await getClient().from(table).select(columns || '*')
      .eq('project_id', projectId).order('created_at', { ascending: true });
    if (error) throw error;
    return data || [];
  }

  async function addStage(projectId, stage) {
    await assertMaster();
    const { data, error } = await getClient().from('stages').insert({
      project_id: projectId, title: String(stage.title || '').trim(),
      description: String(stage.description || ''), position: Number(stage.position || 0),
      status: stage.status || 'planned', start_date: stage.start_date || null,
      due_date: stage.due_date || null
    }).select().single();
    if (error) throw error;
    return data;
  }

  async function addExpense(projectId, expense) {
    await assertMaster();
    const { data, error } = await getClient().from('expenses').insert({
      project_id: projectId, title: String(expense.title || '').trim(),
      category: expense.category || 'materials', amount: Number(expense.amount),
      expense_date: expense.expense_date || new Date().toISOString().slice(0, 10),
      note: String(expense.note || '')
    }).select().single();
    if (error) throw error;
    return data;
  }

  async function updateProjectWorkTotal(projectId, amount) {
    await assertMaster();
    const value = Number(amount);
    if (!Number.isFinite(value) || value < 0) throw new Error('Стоимость работ должна быть неотрицательной');
    const { data, error } = await getClient().from('projects')
      .update({ budget: value }).eq('id', projectId).select('id,budget').single();
    if (error) throw error;
    return data;
  }

  async function createFinanceEntry(projectId, entryType, description, amount) {
    await assertMaster();
    if (!['work_payment','material_funding'].includes(entryType)) throw new Error('Неизвестный тип финансовой операции');
    const text = String(description || '').trim();
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) throw new Error('Сумма должна быть больше нуля');
    const { data, error } = await getClient().from('project_finance_entries').insert({
      project_id: projectId, entry_type: entryType, description: text, amount: value
    }).select().single();
    if (error) throw error;
    return data;
  }

  async function deleteFinanceEntry(entryId) {
    await assertMaster();
    const { error } = await getClient().from('project_finance_entries').delete().eq('id', entryId);
    if (error) throw error;
  }

  async function createEstimate(projectId, items, notes) {
    await assertMaster();
    const db = getClient();
    // Every project has a unique (project_id, version); always append the next version.
    const { data: previous, error: previousError } = await db.from('estimates')
      .select('version').eq('project_id', projectId)
      .order('version', { ascending: false }).limit(1);
    if (previousError) throw previousError;
    const nextVersion = (previous && previous.length ? Number(previous[0].version) : 0) + 1;
    const { data: estimate, error } = await db.from('estimates').insert({
      project_id: projectId, version: nextVersion, notes: String(notes || ''), status: 'draft'
    }).select().single();
    if (error) throw error;
    const rows = (items || []).map((item, index) => ({
      estimate_id: estimate.id, title: String(item.title || '').trim(),
      category: item.category || 'work', unit: item.unit || 'шт.',
      quantity: Number(item.quantity || 1), unit_price: Number(item.unit_price || 0),
      position: index, status: item.status || 'planned'
    }));
    try {
      if (rows.length) {
        const result = await db.from('estimate_items').insert(rows);
        if (result.error) throw result.error;
      }
      return estimate;
    } catch (error) {
      // Avoid leaving an empty/incomplete estimate if its line items fail to save.
      await db.from('estimates').delete().eq('id', estimate.id);
      throw error;
    }
  }

  async function createReport(projectId, title, note, files) {
    await assertMaster();
    const db = getClient();
    const { data: report, error } = await db.from('reports').insert({
      project_id: projectId, title: String(title || 'Фотоотчёт'),
      note: String(note || '')
    }).select().single();
    if (error) throw error;

    const uploaded = [];
    try {
      for (const file of Array.from(files || [])) {
        if (!(file instanceof File)) continue;
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100) || 'photo';
        const path = projectId + '/' + report.id + '/' + crypto.randomUUID() + '-' + safeName;
        const result = await db.storage.from('project-reports').upload(path, file, {
          contentType: file.type || 'application/octet-stream', upsert: false
        });
        if (result.error) throw result.error;
        uploaded.push({
          report_id: report.id, storage_path: path, original_name: file.name,
          mime_type: file.type || 'application/octet-stream', size_bytes: file.size
        });
      }
      if (uploaded.length) {
        const saved = await db.from('report_files').insert(uploaded);
        if (saved.error) throw saved.error;
      }
    } catch (error) {
      // Do not silently leave orphaned uploaded objects if metadata creation fails.
      if (uploaded.length) {
        await db.storage.from('project-reports').remove(uploaded.map(x => x.storage_path));
      }
      await db.from('reports').delete().eq('id', report.id);
      throw error;
    }
    return { report, files: uploaded };
  }

  async function signedReportUrl(path, expiresInSeconds) {
    await requireUser();
    const { data, error } = await getClient().storage.from('project-reports')
      .createSignedUrl(path, expiresInSeconds || 300);
    if (error) throw error;
    return data.signedUrl;
  }

  async function createPurchase(projectId, description, amount, files) {
    await assertMaster();
    const text = String(description || '').trim();
    const value = Number(amount);
    if (!text) throw new Error('Добавьте описание покупки');
    if (!Number.isFinite(value) || value < 0) throw new Error('Укажите корректную сумму');
    const db = getClient();
    const { data: purchase, error } = await db.from('project_purchases').insert({
      project_id: projectId, description: text, amount: value
    }).select().single();
    if (error) throw error;
    const uploaded = [];
    try {
      for (const file of Array.from(files || [])) {
        if (!(file instanceof File)) continue;
        const mime = file.type || (/\.pdf$/i.test(file.name) ? 'application/pdf' : '');
        if (!(mime === 'application/pdf' || mime.startsWith('image/'))) {
          throw new Error('Можно прикреплять только фотографии и PDF');
        }
        if (file.size > 25 * 1024 * 1024) throw new Error('Файл больше 25 МБ: ' + file.name);
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100) || 'receipt';
        const path = projectId + '/purchases/' + purchase.id + '/' + crypto.randomUUID() + '-' + safeName;
        const result = await db.storage.from('project-reports').upload(path, file, {
          contentType: mime, upsert: false
        });
        if (result.error) throw result.error;
        uploaded.push({
          purchase_id: purchase.id, storage_path: path, original_name: file.name,
          mime_type: mime, size_bytes: file.size
        });
      }
      if (uploaded.length) {
        const saved = await db.from('purchase_files').insert(uploaded);
        if (saved.error) throw saved.error;
      }
    } catch (error) {
      if (uploaded.length) await db.storage.from('project-reports').remove(uploaded.map(x => x.storage_path));
      await db.from('project_purchases').delete().eq('id', purchase.id);
      throw error;
    }
    return purchase;
  }

  async function listPurchaseFiles(purchaseIds) {
    await requireUser();
    const ids = Array.from(purchaseIds || []).filter(Boolean);
    if (!ids.length) return [];
    const { data, error } = await getClient().from('purchase_files')
      .select('id,purchase_id,storage_path,original_name,mime_type,size_bytes,created_at')
      .in('purchase_id', ids).order('created_at', { ascending: true });
    if (error) throw error;
    return data || [];
  }

  async function signedPurchaseUrl(path, expiresInSeconds) {
    await requireUser();
    const { data, error } = await getClient().storage.from('project-reports')
      .createSignedUrl(path, expiresInSeconds || 900);
    if (error) throw error;
    return data.signedUrl;
  }

  async function deletePurchase(purchaseId) {
    await assertMaster();
    const db = getClient();
    const { data: files, error: filesError } = await db.from('purchase_files')
      .select('storage_path').eq('purchase_id', purchaseId);
    if (filesError) throw filesError;
    const paths = (files || []).map(x => x.storage_path).filter(Boolean);
    if (paths.length) {
      const { error } = await db.storage.from('project-reports').remove(paths);
      if (error) throw new Error('Не удалось удалить файлы чека: ' + error.message);
    }
    const { error } = await db.from('project_purchases').delete().eq('id', purchaseId);
    if (error) throw error;
  }

  async function updateStage(projectId, stageId, patch) {
    await assertMaster();
    const allowed = {};
    for (const key of ['title','description','position','status','start_date','due_date']) {
      if (Object.prototype.hasOwnProperty.call(patch || {}, key)) allowed[key] = patch[key];
    }
    const { data, error } = await getClient().from('stages').update(allowed)
      .eq('id', stageId).eq('project_id', projectId).select().single();
    if (error) throw error;
    return data;
  }

  async function listEstimateItems(estimateIds) {
    await requireUser();
    const ids = Array.from(estimateIds || []).filter(Boolean);
    if (!ids.length) return [];
    const { data, error } = await getClient().from('estimate_items')
      .select('id,estimate_id,title,category,unit,quantity,unit_price,total,position,status')
      .in('estimate_id', ids).order('position', { ascending: true });
    if (error) throw error;
    return data || [];
  }

  async function listReportFiles(reportId) {
    await requireUser();
    const { data, error } = await getClient().from('report_files')
      .select('id,storage_path,original_name,mime_type,size_bytes,created_at')
      .eq('report_id', reportId).order('created_at', { ascending: true });
    if (error) throw error;
    return data || [];
  }

  window.PortalCloud = Object.freeze({
    getClient, getProfile, signIn, signUp, signOut, requireUser,
    claimAccessCode, listProjects, getProject, createProject, createAccessCode, getPublicProject, revokeProjectLink, deleteProject,
    listProjectRows, addStage, updateStage, addExpense, createEstimate, listEstimateItems, createReport, listReportFiles, signedReportUrl, createPurchase, listPurchaseFiles, signedPurchaseUrl, deletePurchase, createFinanceEntry, deleteFinanceEntry, updateProjectWorkTotal
  });
})();
