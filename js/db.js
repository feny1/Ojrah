(function() {
  // Inject manifest and register service worker for offline support
  if (typeof document !== 'undefined') {
    if (!document.querySelector('link[rel="manifest"]')) {
      const link = document.createElement('link');
      link.rel = 'manifest';
      link.href = 'manifest.json';
      document.head.appendChild(link);
    }
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./service-worker.js')
          .then(reg => {
            console.log('Service Worker registered:', reg.scope);
            reg.update();
          })
          .catch(err => console.error('Service Worker registration failed:', err));
      });
    }
  }

  // 1. Initialize localStorage tables if not present
  const TABLES = [
    'cars', 'drivers', 'contracts', 'violations', 'maintenance',
    'vouchers', 'car_documents', 'settings', 'invoices', 'purchases',
    'downtimes', 'purchase_items', 'invoice_items', 'general_settlements',
    'weekly_deliveries', 'audit_logs', 'users',
    'inventory_items', 'inventory_transactions'
  ];

  const DEFAULT_SYSTEM_SETTINGS = {
    vat_number: '310123456700003',
    weekly_due_day: 5,
    auto_recurring_enabled: 1,
    default_oil_quota: 3,
    default_oil_sale_price: 85,
    default_filter_sale_price: 35,
    company_name: 'مسارات',
    company_legal_name: 'مؤسسة مسارات لتأجير وتشغيل المركبات',
    company_subtitle: 'نظام إدارة وتشغيل أسطول المركبات',
    company_cr_number: '',
    company_phone: '',
    company_address: 'المملكة العربية السعودية'
  };

  function getSystemSettings() {
    try {
      const raw = JSON.parse(localStorage.getItem('db_settings') || '{}');
      const parsedQuota = (raw.default_oil_quota !== undefined && raw.default_oil_quota !== '' && !isNaN(parseInt(raw.default_oil_quota, 10)))
        ? Math.max(0, parseInt(raw.default_oil_quota, 10))
        : DEFAULT_SYSTEM_SETTINGS.default_oil_quota;
      return {
        ...DEFAULT_SYSTEM_SETTINGS,
        ...raw,
        default_oil_quota: parsedQuota
      };
    } catch (e) {
      return { ...DEFAULT_SYSTEM_SETTINGS };
    }
  }
  
  function getTable(name) {
    const data = localStorage.getItem('db_' + name);
    return data ? JSON.parse(data) : [];
  }
  
  function setTable(name, arr) {
    localStorage.setItem('db_' + name, JSON.stringify(arr));
  }
  
  // Comprehensive System Modules List
  const MASARAT_MODULES = [
    { id: 'dashboard', name: 'لوحة القيادة والمراقبة', icon: '📊', actions: ['view', 'print'] },
    { id: 'drivers', name: 'إدارة السائقين', icon: '👤', actions: ['view', 'create', 'edit', 'delete', 'print'] },
    { id: 'cars', name: 'إدارة أسطول المركبات', icon: '🚗', actions: ['view', 'create', 'edit', 'delete', 'print'] },
    { id: 'contracts', name: 'العقود والتشغيل الأسبوعي', icon: '📜', actions: ['view', 'create', 'edit', 'delete', 'print', 'approve'] },
    { id: 'vouchers', name: 'السندات المالية', icon: '💵', actions: ['view', 'create', 'edit', 'delete', 'print', 'approve'] },
    { id: 'settlements', name: 'التسويات وكشوف الحساب', icon: '⚖️', actions: ['view', 'create', 'edit', 'delete', 'print', 'approve'] },
    { id: 'purchases', name: 'المصاريف العامة والمشتريات', icon: '🛒', actions: ['view', 'create', 'edit', 'delete', 'print'] },
    { id: 'invoices', name: 'الفواتير الضريبية (ZATCA)', icon: '🧾', actions: ['view', 'create', 'edit', 'delete', 'print', 'approve'] },
    { id: 'violations', name: 'المخالفات المرورية', icon: '⚠️', actions: ['view', 'create', 'edit', 'delete', 'print'] },
    { id: 'maintenance', name: 'الصيانة الدورية وقطع الغيار', icon: '🔧', actions: ['view', 'create', 'edit', 'delete', 'print'] },
    { id: 'inventory', name: 'مخزون الزيت والسيفون', icon: '🛢️', actions: ['view', 'create', 'edit', 'delete', 'print'] },
    { id: 'downtime', name: 'وقوف السيارات وتوقف التشغيل', icon: '⏸️', actions: ['view', 'create', 'edit', 'delete', 'print'] },
    { id: 'treasury', name: 'حركة الصندوق والخزينة', icon: '🏦', actions: ['view', 'create', 'edit', 'delete', 'print', 'approve'] },
    { id: 'reports', name: 'التقارير المالية والذمم', icon: '📈', actions: ['view', 'print'] },
    { id: 'settings', name: 'إعدادات النظام والنسخ الاحتياطي', icon: '⚙️', actions: ['view', 'edit', 'delete'] },
    { id: 'users', name: 'إدارة المستخدمين والصلاحيات', icon: '🛡️', actions: ['view', 'create', 'edit', 'delete'] }
  ];

  function generateRolePermissions(role) {
    const perms = {};
    MASARAT_MODULES.forEach(m => {
      perms[m.id] = { view: false, create: false, edit: false, delete: false, print: false, approve: false };
    });

    if (role === 'admin') {
      MASARAT_MODULES.forEach(m => {
        m.actions.forEach(act => { perms[m.id][act] = true; });
      });
    } else if (role === 'accountant') {
      ['dashboard', 'drivers', 'cars', 'contracts', 'violations', 'maintenance', 'downtime', 'reports'].forEach(mod => {
        perms[mod].view = true;
        perms[mod].print = true;
      });
      ['vouchers', 'settlements', 'invoices', 'treasury'].forEach(mod => {
        perms[mod].view = true;
        perms[mod].create = true;
        perms[mod].edit = true;
        perms[mod].print = true;
        perms[mod].approve = true;
      });
      ['purchases', 'inventory'].forEach(mod => {
        perms[mod].view = true;
        perms[mod].create = true;
        perms[mod].edit = true;
        perms[mod].print = true;
      });
    } else if (role === 'supervisor') {
      ['dashboard', 'drivers', 'cars', 'contracts', 'violations', 'maintenance', 'inventory', 'downtime'].forEach(mod => {
        perms[mod].view = true;
        perms[mod].create = true;
        perms[mod].edit = true;
        perms[mod].print = true;
      });
      ['vouchers', 'settlements', 'reports'].forEach(mod => {
        perms[mod].view = true;
        perms[mod].print = true;
      });
      perms.purchases.view = true;
      perms.purchases.create = true;
    } else if (role === 'data_entry') {
      ['dashboard', 'drivers', 'cars', 'contracts', 'vouchers', 'purchases', 'violations', 'maintenance', 'inventory', 'downtime'].forEach(mod => {
        perms[mod].view = true;
        perms[mod].create = true;
        perms[mod].print = true;
      });
      perms.settlements.view = true;
    } else if (role === 'viewer') {
      MASARAT_MODULES.forEach(m => {
        if (m.id !== 'settings' && m.id !== 'users') {
          perms[m.id].view = true;
          perms[m.id].print = true;
        }
      });
    }
    return perms;
  }

  // Single Preassigned System Admin Account (No extra dummy accounts)
  const DEFAULT_USERS = [
    {
      id: 1,
      username: 'admin',
      password: 'pass12314',
      name: 'مدير النظام العام',
      fullName: 'مدير النظام العام',
      role: 'admin',
      role_title: 'مدير نظام أعلى (Super Admin)',
      isActive: true,
      active: true,
      created_at: '2026-01-01',
      permissions: generateRolePermissions('admin')
    }
  ];

  // Central Audit Log Helper - logs every operation and event across the entire system
  function logActivity(username, action, details, meta = {}) {
    try {
      const logs = getTable('audit_logs');
      const now = new Date();
      
      let userObj = null;
      let uname = typeof username === 'string' ? username.trim() : '';
      if (!uname && window.MasaratAuth) {
        userObj = window.MasaratAuth.getCurrentUser();
        if (userObj) uname = userObj.username;
      }
      if (!uname) uname = 'admin';

      if (!userObj && window.MasaratAuth) {
        const users = window.MasaratAuth.getUsers();
        userObj = users.find(u => u.username.toLowerCase() === uname.toLowerCase());
      }

      const nextId = logs.length > 0 ? Math.max(...logs.map(l => l.id || 0)) + 1 : 1;
      
      const formattedDate = now.toLocaleDateString('ar-SA', {
        year: 'numeric', month: '2-digit', day: '2-digit'
      });
      const formattedTime = now.toLocaleTimeString('ar-SA', {
        hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true
      });

      const entry = {
        id: nextId,
        timestamp: now.toISOString(),
        formatted_datetime: `${formattedDate} ${formattedTime}`,
        date_str: now.toISOString().split('T')[0],
        username: uname,
        user_fullname: (userObj && (userObj.fullName || userObj.name)) || (uname === 'admin' ? 'مدير النظام العام' : uname),
        user_role: (userObj && userObj.role) || (uname === 'admin' ? 'admin' : 'user'),
        action: String(action || 'GENERAL_ACTION').toUpperCase(),
        details: String(details || ''),
        session_id: meta.session_id || (window.MasaratAuth ? (window.MasaratAuth.getSession() || {}).token : null) || 'sess_active',
        ip_address: meta.ip_address || '127.0.0.1 (محلي)',
        created_at: now.toISOString()
      };

      logs.push(entry);

      // Keep recent 10,000 logs (FIFO retention)
      if (logs.length > 10000) {
        logs.splice(0, logs.length - 10000);
      }

      setTable('audit_logs', logs);
      return entry;
    } catch (e) {
      console.error('[Audit Log Error]:', e);
      return null;
    }
  }

  // Seed users if empty, or purge legacy demo accounts and ensure single editable admin account
  let existingUsers = getTable('users');
  const demoPurged = localStorage.getItem('masarat_legacy_demo_purged_v2');

  if (!localStorage.getItem('db_users') || existingUsers.length === 0) {
    setTable('users', DEFAULT_USERS);
    existingUsers = DEFAULT_USERS;
    localStorage.setItem('masarat_legacy_demo_purged_v2', 'true');
  } else {
    let needsUpdate = false;
    let filteredUsers = [...existingUsers];

    // One-time purge of legacy mock accounts if not already purged
    if (!demoPurged) {
      const legacyDemoUsernames = ['accountant', 'supervisor', 'entry', 'auditor'];
      filteredUsers = filteredUsers.filter(u => {
        if (u.id !== 1 && legacyDemoUsernames.includes(u.username) && (!u.created_at || u.created_at === '2026-01-01' || u.password === '123456')) {
          needsUpdate = true;
          return false;
        }
        return true;
      });
      localStorage.setItem('masarat_legacy_demo_purged_v2', 'true');
    }

    // Ensure admin user (id 1) exists, is active, has admin role, and default password if previously 'admin123'
    let adminUser = filteredUsers.find(u => u.id === 1);
    if (!adminUser) {
      adminUser = DEFAULT_USERS[0];
      filteredUsers.unshift(adminUser);
      needsUpdate = true;
    } else {
      if (adminUser.password === 'admin123' || !adminUser.password) {
        adminUser.password = 'pass12314';
        needsUpdate = true;
      }
      adminUser.role = 'admin';
      adminUser.isActive = true;
      adminUser.active = true;
      if (!adminUser.permissions || typeof adminUser.permissions !== 'object' || Array.isArray(adminUser.permissions)) {
        adminUser.permissions = generateRolePermissions('admin');
        needsUpdate = true;
      }
    }

    filteredUsers = filteredUsers.map(u => {
      let updated = { ...u };
      if (!updated.password) {
        updated.password = updated.id === 1 ? 'pass12314' : '123456';
        needsUpdate = true;
      }
      if (updated.isActive === undefined) {
        updated.isActive = updated.active !== undefined ? updated.active : true;
        needsUpdate = true;
      }
      if (!updated.permissions || Array.isArray(updated.permissions)) {
        updated.permissions = generateRolePermissions(updated.role || (updated.id === 1 ? 'admin' : 'viewer'));
        needsUpdate = true;
      }
      return updated;
    });

    if (needsUpdate) {
      setTable('users', filteredUsers);
      existingUsers = filteredUsers;
    }
  }

  // Ensure an active session exists on startup for Super Admin if user has not explicitly logged out
  const hasActiveSession = localStorage.getItem('masarat_session') || sessionStorage.getItem('masarat_session');
  const wasLoggedOut = localStorage.getItem('masarat_logged_out') === 'true';
  if (!hasActiveSession && !wasLoggedOut) {
    const adminUser = existingUsers.find(u => u.id === 1) || DEFAULT_USERS[0];
    const initialSession = {
      token: 'masarat_tok_init_' + Date.now(),
      userId: adminUser.id,
      username: adminUser.username,
      name: adminUser.name || adminUser.fullName,
      role: adminUser.role,
      role_title: adminUser.role_title,
      loginTime: new Date().toISOString()
    };
    localStorage.setItem('masarat_session', JSON.stringify(initialSession));
    localStorage.setItem('masarat_current_user', JSON.stringify(adminUser));
  }

  // Seed if settings table is empty
  const currentSettings = localStorage.getItem('db_settings');
  if (!currentSettings) {
    localStorage.setItem('db_settings', JSON.stringify(DEFAULT_SYSTEM_SETTINGS));
    
    // Seed some mock cars
    setTable('cars', [
      { id: 1, company: 'تويوتا', model: 'كامري', year: 2023, purchase_date: '2023-01-15', plate_number: 'أ ب ج 1234', color: 'أبيض', purchase_cost: 95000, depreciation_method: 'قسط ثابت', assigned_driver_ids: [1], oil_change_quota: 3 },
      { id: 2, company: 'هيونداي', model: 'إلنترا', year: 2022, purchase_date: '2022-05-20', plate_number: 'د هـ و 5678', color: 'فضي', purchase_cost: 80000, depreciation_method: 'قسط ثابت', assigned_driver_ids: [2], oil_change_quota: 3 }
    ]);
    
    // Seed some mock drivers
    setTable('drivers', [
      { id: 1, name: 'أحمد محمد العتيبي', phone: '0501234567', national_id: '1023456789', hire_date: '2023-02-01' },
      { id: 2, name: 'خالد عبد الله الحربي', phone: '0559876543', national_id: '1098765432', hire_date: '2023-06-15' }
    ]);

    // Seed contracts
    setTable('contracts', [
      { id: 1, driver_id: 1, car_id: 1, start_date: '2023-02-01', weekly_required: 700, total_required: 36400, rollover_count: 0, last_rollover_date: '2023-02-01', oil_change_quota: 3 }
    ]);

    // Seed vouchers
    setTable('vouchers', [
      { id: 1, voucher_number: 'V-1688123456789', voucher_type: 'سند تسليم مركبة', auto_generated: 1, voucher_date: '2023-02-01', amount: 0, related_driver_id: 1, related_car_id: 1, description: 'سند تسليم مركبة تلقائي لتوقيع العقد', cash_amount: 0, network_amount: 0 },
      { id: 2, voucher_number: 'V-1688234567890', voucher_type: 'سند قبض', auto_generated: 0, voucher_date: '2023-02-08', amount: 700, related_driver_id: 1, related_car_id: 1, description: 'سداد أجرة الأسبوع الأول', cash_amount: 700, network_amount: 0 }
    ]);

    // Seed initial oil & filter inventory items
    setTable('inventory_items', [
      { id: 1, item_name: 'زيت محرك تخليقي كامل تويوتا', item_type: 'oil', brand: 'تويوتا', viscosity: '5W-30', unit: 'عبوة', quantity: 15, purchase_cost: 65, sale_price: 85, min_stock_alert: 5, notes: 'رصيد افتتاحي للزيوت المعتمدة', created_at: '2026-01-01', updated_at: '2026-01-01' },
      { id: 2, item_name: 'سيفون زيت محرك أصلي', item_type: 'filter', brand: 'تويوتا / هيونداي', viscosity: 'قياسي', unit: 'حبة', quantity: 15, purchase_cost: 22, sale_price: 35, min_stock_alert: 5, notes: 'رصيد افتتاحي للسيفونات المعتمدة', created_at: '2026-01-01', updated_at: '2026-01-01' }
    ]);
    setTable('inventory_transactions', []);
  }

  // Transaction simulation runner (ACID guarantee for localStorage operations)
  function runInTransaction(operationFn) {
    const snapshot = {};
    TABLES.forEach(t => {
      snapshot[t] = localStorage.getItem('db_' + t);
    });
    try {
      const result = operationFn();
      return { success: true, data: result };
    } catch (error) {
      // Rollback on any failure
      Object.keys(snapshot).forEach(t => {
        if (snapshot[t] !== null) {
          localStorage.setItem('db_' + t, snapshot[t]);
        } else {
          localStorage.removeItem('db_' + t);
        }
      });
      console.error('[Transaction Rollback]:', error);
      return { success: false, error: error.message || error };
    }
  }

  // Date indexing & fast lookup helpers
  function inDateRange(dateStr, from, to) {
    if (!dateStr) return false;
    // Normalize date format if timestamp
    const d = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr;
    if (from && d < from) return false;
    if (to && d > to) return false;
    return true;
  }

  // Strict timezone-safe local date parser & formatter (immune to UTC midnight shifts)
  function parseLocalDate(dateStr) {
    if (!dateStr) return null;
    const cleanStr = String(dateStr).includes('T') ? String(dateStr).split('T')[0] : String(dateStr);
    const parts = cleanStr.split('-');
    if (parts.length < 3) return null;
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);
    if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
    return new Date(y, m, d, 12, 0, 0); // Midday prevents midnight timezone slips
  }

  function formatLocalDate(d) {
    if (!d || isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  // Strict Friday Schedule Helpers (dayOfWeek === 5)
  function isFriday(dateStr) {
    const d = parseLocalDate(dateStr);
    return d ? d.getDay() === 5 : false;
  }

  function getFirstFridayOnOrAfter(dateStr) {
    const d = parseLocalDate(dateStr);
    if (!d) return '';
    const day = d.getDay(); // 0: Sun, 1: Mon, 2: Tue, 3: Wed, 4: Thu, 5: Fri, 6: Sat
    const daysUntilFriday = (5 - day + 7) % 7;
    d.setDate(d.getDate() + daysUntilFriday);
    const result = formatLocalDate(d);
    return result;
  }

  function getContractFridayDates(c, weeksCount) {
    if (!c || !c.start_date || weeksCount <= 0) return [];
    const dates = [];
    const firstFridayStr = getFirstFridayOnOrAfter(c.start_date);
    const firstFriday = parseLocalDate(firstFridayStr);
    if (!firstFriday) return [];

    for (let i = 0; i < weeksCount; i++) {
      const d = new Date(firstFriday.getFullYear(), firstFriday.getMonth(), firstFriday.getDate() + (i * 7), 12, 0, 0);
      const dateStr = formatLocalDate(d);
      // Strictly enforce: never prior to contract start date, and strictly Friday
      if (dateStr >= c.start_date && isFriday(dateStr)) {
        dates.push(dateStr);
      }
    }
    return dates;
  }

  // Transactional, Idempotent Weekly Delivery Sanitization, Purge & Strict Friday Alignment
  function cleanAndAlignWeeklyDeliveries() {
    let result = { purged_count: 0, realigned_count: 0, vouchers_purged: 0, total_aligned: 0 };
    const tx = runInTransaction(() => {
      const contracts = getTable('contracts');
      let deliveries = getTable('weekly_deliveries');
      let auditLogs = getTable('audit_logs');
      let vouchers = getTable('vouchers');
      let purgedCount = 0;
      let realignedCount = 0;

      // A. Purge Invalid Pre-Contract Records from weekly_deliveries
      const validDeliveries = [];
      deliveries.forEach(del => {
        const contract = contracts.find(c => c.id == del.contract_id);
        const delDate = del.delivery_date || del.due_date;
        if (contract && delDate < contract.start_date) {
          // Delete invalid pre-contract row (specifically 2023-01-31 and any pre-contract row)
          auditLogs.push({
            id: Date.now() + Math.random(),
            action: 'PURGE_PRE_CONTRACT_WEEKLY_DUE',
            target_table: 'weekly_deliveries',
            record_id: del.id,
            contract_id: contract.id,
            contract_start_date: contract.start_date,
            invalid_due_date: delDate,
            reason: `حذف استحقاق أسبوعي يسبق تاريخ بدء العقد (${delDate} يسبق ${contract.start_date})`,
            original_record: del,
            purged_at: formatLocalDate(new Date())
          });
          purgedCount++;
        } else {
          validDeliveries.push(del);
        }
      });

      // B. Purge any pre-contract auto-generated rent voucher in vouchers if any exists
      const cleanVouchers = [];
      let vouchersPurged = 0;
      vouchers.forEach(v => {
        const isRentVoucher = v.voucher_type === 'استحقاق أسبوعي تلقائي' || v.voucher_type === 'استحقاق أسبوعي';
        if (isRentVoucher && v.related_driver_id) {
          const c = contracts.find(con => con.driver_id == v.related_driver_id);
          if (c && v.voucher_date < c.start_date) {
            auditLogs.push({
              id: Date.now() + Math.random(),
              action: 'PURGE_PRE_CONTRACT_WEEKLY_VOUCHER',
              target_table: 'vouchers',
              record_id: v.id,
              contract_id: c.id,
              invalid_date: v.voucher_date,
              reason: `حذف سند استحقاق يسبق تاريخ بدء العقد (${v.voucher_date} يسبق ${c.start_date})`,
              original_record: v,
              purged_at: formatLocalDate(new Date())
            });
            vouchersPurged++;
            return;
          }
        }
        cleanVouchers.push(v);
      });
      if (vouchersPurged > 0) {
        setTable('vouchers', cleanVouchers);
      }

      // C. Align all weekly dues strictly to Fridays & renumber sequentially starting from Week 1 (الأسبوع 1)
      const alignedDeliveries = [];
      let nextDelId = 1;

      contracts.forEach(c => {
        const weeksCount = getContractWeeksCount(c);
        const fridayDates = getContractFridayDates(c, weeksCount);
        
        // Existing valid deliveries for this contract, sorted chronologically
        const existingForContract = validDeliveries
          .filter(d => d.contract_id == c.id)
          .sort((a, b) => (a.delivery_date || a.due_date || '').localeCompare(b.delivery_date || b.due_date || ''));

        // Align existing records to Friday dates sequentially
        fridayDates.forEach((fDate, idx) => {
          const weekNumber = idx + 1;
          const isPastOrToday = fDate <= formatLocalDate(new Date());
          const existing = existingForContract[idx];

          if (existing) {
            if (existing.delivery_date !== fDate || existing.week_number !== weekNumber || !isFriday(existing.delivery_date)) {
              realignedCount++;
            }
            alignedDeliveries.push({
              ...existing,
              id: existing.id || nextDelId++,
              contract_id: c.id,
              driver_id: c.driver_id,
              car_id: c.car_id,
              delivery_date: fDate, // Strictly Friday
              due_date: fDate,
              week_number: weekNumber, // Sequentially Week 1, Week 2, ...
              amount_due: parseFloat(existing.amount_due || c.weekly_required || 0),
              status: existing.status === 'مسدد' ? 'مسدد' : (isPastOrToday ? 'مستحق' : 'مجدول'),
              notes: `استحقاق توريد أسبوعي إلزامي ليوم الجمعة (الأسبوع ${weekNumber})`,
              created_at: existing.created_at || c.start_date
            });
          } else {
            // Generate missing Friday slot
            alignedDeliveries.push({
              id: nextDelId++,
              contract_id: c.id,
              driver_id: c.driver_id,
              car_id: c.car_id,
              delivery_date: fDate,
              due_date: fDate,
              week_number: weekNumber,
              amount_due: parseFloat(c.weekly_required || 0),
              amount_paid: 0,
              status: isPastOrToday ? 'مستحق' : 'مجدول',
              notes: `استحقاق توريد أسبوعي إلزامي ليوم الجمعة (الأسبوع ${weekNumber})`,
              created_at: c.start_date
            });
            realignedCount++;
          }
        });
      });

      // Preserve any deliveries for other contracts if not covered
      validDeliveries.forEach(del => {
        if (!contracts.some(c => c.id == del.contract_id)) {
          alignedDeliveries.push(del);
        }
      });

      // Normalize IDs
      let maxDelId = 0;
      alignedDeliveries.forEach(d => {
        if (!d.id || d.id <= maxDelId) {
          d.id = ++maxDelId;
        } else {
          maxDelId = d.id;
        }
      });

      setTable('weekly_deliveries', alignedDeliveries);
      setTable('audit_logs', auditLogs);

      // Ensure settings default weekly due day strictly to Friday (5)
      const settings = JSON.parse(localStorage.getItem('db_settings') || '{}');
      if (settings.weekly_due_day !== 5) {
        settings.weekly_due_day = 5;
        localStorage.setItem('db_settings', JSON.stringify(settings));
      }

      return {
        purged_count: purgedCount,
        realigned_count: realignedCount,
        vouchers_purged: vouchersPurged,
        total_aligned: alignedDeliveries.length
      };
    });

    if (tx.success) {
      result = tx.data;
    } else {
      console.error('[cleanAndAlignWeeklyDeliveries] Transaction failed:', tx.error);
    }
    return result;
  }

  // Non-Destructive Migrations & Backfill (Zero Data Loss)
  function runZeroDataLossMigrations() {
    try {
      // 1. Multi-Item Purchase Invoices Backfill (100% historical data preservation)
      const purchases = getTable('purchases');
      let purchaseItems = getTable('purchase_items');
      let purchasesBackfilled = 0;

      purchases.forEach(p => {
        const existing = purchaseItems.filter(it => it.purchase_id === p.id || it.invoice_id === p.id);
        if (existing.length === 0) {
          const nextItemId = purchaseItems.length > 0 ? Math.max(...purchaseItems.map(it => it.id)) + 1 : 1;
          const totalVal = parseFloat(p.total_amount || p.grand_total || 0);
          purchaseItems.push({
            id: nextItemId,
            purchase_id: p.id,
            invoice_id: p.id,
            description: p.product_name || 'بند مشتريات أساسي',
            quantity: 1,
            unit_price: totalVal,
            line_total: totalVal,
            created_at: p.invoice_date || formatLocalDate(new Date())
          });
          purchasesBackfilled++;
        }
      });
      if (purchasesBackfilled > 0) {
        setTable('purchase_items', purchaseItems);
        console.log(`[Zero Data Loss] Backfilled ${purchasesBackfilled} historical purchase invoices into purchase_items.`);
      }

      // 2. Sales/Tax Invoices Backfill into invoice_items
      const invoices = getTable('invoices');
      let invoiceItems = getTable('invoice_items');
      let invoicesBackfilled = 0;

      invoices.forEach(inv => {
        const existing = invoiceItems.filter(it => it.invoice_id === inv.id);
        if (existing.length === 0) {
          const nextItemId = invoiceItems.length > 0 ? Math.max(...invoiceItems.map(it => it.id)) + 1 : 1;
          const amtVal = parseFloat(inv.amount || 0);
          invoiceItems.push({
            id: nextItemId,
            invoice_id: inv.id,
            description: inv.service_type || 'خدمة نقل ركاب بالسيارات الأجرة العامة',
            quantity: 1,
            unit_price: amtVal,
            line_total: amtVal,
            created_at: inv.invoice_date || formatLocalDate(new Date())
          });
          invoicesBackfilled++;
        }
      });
      if (invoicesBackfilled > 0) {
        setTable('invoice_items', invoiceItems);
        console.log(`[Zero Data Loss] Backfilled ${invoicesBackfilled} tax invoices into invoice_items.`);
      }

      // 3. Weekly Delivery Sanitization, Purge & Strict Friday Alignment (Idempotent Transactional Backfill)
      const weeklyStats = cleanAndAlignWeeklyDeliveries();
      console.log(`[Zero Data Loss] Cleaned and aligned weekly deliveries:`, weeklyStats);

      // 4. Cars Multi-Driver Alignment Backfill
      const cars = getTable('cars');
      const contracts = getTable('contracts');
      let carsUpdated = false;
      cars.forEach(car => {
        if (!Array.isArray(car.assigned_driver_ids)) {
          car.assigned_driver_ids = [];
          contracts.filter(c => c.car_id === car.id).forEach(c => {
            if (c.driver_id && !car.assigned_driver_ids.includes(c.driver_id)) {
              car.assigned_driver_ids.push(c.driver_id);
            }
          });
          carsUpdated = true;
        }
      });
      if (carsUpdated) {
        setTable('cars', cars);
      }

      // 5. Settlements Credit/Debit Strict Integrity Migration
      const settlements = getTable('general_settlements');
      let settlementsFixed = 0;
      settlements.forEach(s => {
        if (s.driver_impact === 'debit') {
          if (s.settlement_type === 'خصم خاص' || s.settlement_type === 'تعويض') {
            s.settlement_type = 'مديونية / مدين';
            settlementsFixed++;
          }
        } else if (s.driver_impact === 'credit') {
          if (s.settlement_type === 'مديونية' || s.settlement_type === 'غرامة') {
            s.settlement_type = 'تعويض / دائن';
            settlementsFixed++;
          }
        } else {
          // No driver_impact yet: derive cleanly
          if (s.settlement_type === 'تعويض' || s.settlement_type === 'مكافأة') {
            s.driver_impact = 'credit';
          } else {
            s.driver_impact = 'debit';
          }
          settlementsFixed++;
        }
      });
      if (settlementsFixed > 0) {
        setTable('general_settlements', settlements);
      }

      // 6. Users Table Initialization & Integrity + Inventory RBAC Backfill
      let currentUsers = getTable('users');
      if (currentUsers.length === 0) {
        setTable('users', DEFAULT_USERS);
      } else {
        let usersPermsUpdated = false;
        currentUsers = currentUsers.map(u => {
          if (u.permissions && typeof u.permissions === 'object' && !Array.isArray(u.permissions) && !u.permissions.inventory) {
            const rolePerms = generateRolePermissions(u.role || (u.id === 1 ? 'admin' : 'viewer'));
            const maintPerm = u.permissions.maintenance;
            u.permissions.inventory = maintPerm
              ? { ...maintPerm, approve: false }
              : (rolePerms.inventory || { view: true, create: false, edit: false, delete: false, print: true, approve: false });
            usersPermsUpdated = true;
          }
          return u;
        });
        if (usersPermsUpdated) {
          setTable('users', currentUsers);
        }
      }

      // 7. System Settings Multi-Tenant & Oil Quota Defaults Backfill
      const mergedSettings = getSystemSettings();
      localStorage.setItem('db_settings', JSON.stringify(mergedSettings));

      // 8. Cars Oil & Filter Quota Safe Additive Backfill
      const currentCars = getTable('cars');
      let carsQuotaBackfilled = false;
      currentCars.forEach(car => {
        if (car.oil_change_quota === undefined || car.oil_change_quota === null || car.oil_change_quota === '') {
          car.oil_change_quota = mergedSettings.default_oil_quota;
          carsQuotaBackfilled = true;
        }
      });
      if (carsQuotaBackfilled) {
        setTable('cars', currentCars);
      }

      // 9. Inventory Tables Safe Initialization
      if (localStorage.getItem('db_inventory_items') === null) {
        setTable('inventory_items', [
          { id: 1, item_name: 'زيت محرك تخليقي كامل تويوتا', item_type: 'oil', brand: 'تويوتا', viscosity: '5W-30', unit: 'عبوة', quantity: 15, purchase_cost: 65, sale_price: 85, min_stock_alert: 5, notes: 'صنف افتراضي قابل للتعديل', created_at: formatLocalDate(new Date()), updated_at: formatLocalDate(new Date()) },
          { id: 2, item_name: 'سيفون زيت محرك أصلي', item_type: 'filter', brand: 'تويوتا / هيونداي', viscosity: 'قياسي', unit: 'حبة', quantity: 15, purchase_cost: 22, sale_price: 35, min_stock_alert: 5, notes: 'صنف افتراضي قابل للتعديل', created_at: formatLocalDate(new Date()), updated_at: formatLocalDate(new Date()) }
        ]);
      }
      if (localStorage.getItem('db_inventory_transactions') === null) {
        setTable('inventory_transactions', []);
      }
    } catch (e) {
      console.error('[Migration Error]:', e);
    }
  }

  // Execute non-destructive migration on startup
  runZeroDataLossMigrations();

  // Helper to compute vehicle oil & filter maintenance quota & usage counter
  function getCarOilQuotaStats(car, maintenanceList, settingsObj) {
    const sysSettings = settingsObj || getSystemSettings();
    const defaultQuota = sysSettings.default_oil_quota !== undefined ? parseInt(sysSettings.default_oil_quota, 10) : 3;
    const quota = (car && car.oil_change_quota !== undefined && car.oil_change_quota !== null && car.oil_change_quota !== '' && !isNaN(parseInt(car.oil_change_quota, 10)))
      ? Math.max(0, parseInt(car.oil_change_quota, 10))
      : defaultQuota;

    const resetAfterId = (car && car.oil_quota_reset_after_id) ? parseInt(car.oil_quota_reset_after_id, 10) : 0;
    const allMaint = Array.isArray(maintenanceList) ? maintenanceList : getTable('maintenance');
    const oilChanges = allMaint.filter(m =>
      car && m.car_id == car.id &&
      (Boolean(m.oil_change) || Boolean(m.filter_change)) &&
      (!resetAfterId || m.id > resetAfterId)
    );

    const used = oilChanges.length;
    const remaining = Math.max(0, quota - used);
    const isExhausted = used >= quota;
    const isExceeded = used > quota;
    const exceededBy = Math.max(0, used - quota);

    return {
      quota,
      used,
      remaining,
      is_exhausted: isExhausted,
      is_exceeded: isExceeded,
      exceeded_by: exceededBy,
      display: `${used} من ${quota}`,
      next_sequence: used + 1,
      will_next_exceed: (used + 1) > quota
    };
  }

  // Helper to compute weeks count for a contract based on auto recurring calculation & manual rollover
  function getContractWeeksCount(c) {
    if (!c || !c.start_date) return 1;
    const firstFridayStr = getFirstFridayOnOrAfter(c.start_date);
    const firstFriday = parseLocalDate(firstFridayStr);
    if (!firstFriday) return 1;

    const todayStr = formatLocalDate(new Date());
    const today = parseLocalDate(todayStr);

    let fridayWeeks = 1;
    if (today >= firstFriday) {
      const diffDays = Math.floor((today.getTime() - firstFriday.getTime()) / (1000 * 60 * 60 * 24));
      fridayWeeks = Math.floor(diffDays / 7) + 1;
    }
    const manualRollover = parseInt(c.rollover_count || 0);
    return Math.max(1, fridayWeeks, manualRollover + 1);
  }

  // 2. Helper to compute driver financials with Netting & Recurring Billing
  function getDriverFinancials(d, contracts, vouchers, violations, maintenance, purchases) {
    const driverContracts = contracts.filter(c => c.driver_id == d.id);
    const activeContract = driverContracts.length > 0 ? driverContracts[driverContracts.length - 1] : null;

    let total_debits = 0;
    let total_credits = 0;

    // Contracts rent (recurring weekly entitlement strictly on Fridays on or after start_date)
    driverContracts.forEach(c => {
      const weeksCount = getContractWeeksCount(c);
      const fridayDates = getContractFridayDates(c, weeksCount);
      const validFridayWeeks = fridayDates.filter(dStr => dStr >= c.start_date && isFriday(dStr)).length;
      total_debits += validFridayWeeks * parseFloat(c.weekly_required || 0);
    });

    // Violations
    const vils = violations.filter(v => {
      return driverContracts.some(c => c.id == v.contract_id);
    });
    vils.forEach(v => {
      total_debits += parseFloat(v.amount || 0);
    });

    // Maintenance (Netting & driver charges, including exceeded oil/filter quota debts)
    const maints = maintenance.filter(m => {
      if (m.driver_id !== undefined && m.driver_id !== null && m.driver_id !== '') {
        return m.driver_id == d.id;
      }
      return driverContracts.some(c => c.car_id == m.car_id);
    });
    maints.forEach(m => {
      total_debits += parseFloat(m.amount_from_driver || 0);
      total_credits += parseFloat(m.deducted_from_weekly || 0);
    });

    // Purchases (Netting reimbursements & debt charges)
    const driverPurchases = purchases.filter(p => p.driver_id == d.id);
    driverPurchases.forEach(p => {
      total_credits += parseFloat(p.reimbursement_amount || 0);
      total_debits += parseFloat(p.debt_charge_amount || 0);
    });

    // Downtimes (Vehicle idle deductions from driver's required amount)
    const downtimes = getTable('downtimes');
    const driverDowntimes = downtimes.filter(dt => dt.driver_id == d.id);
    driverDowntimes.forEach(dt => {
      total_credits += parseFloat(dt.total_deduction || 0);
    });

    // General Settlements (Netting reimbursements & debt charges)
    const settlements = getTable('general_settlements');
    const driverSettlements = settlements.filter(s => s.driver_id == d.id && s.status !== 'ملغاة');
    driverSettlements.forEach(s => {
      const amt = parseFloat(s.amount || 0);
      if (s.driver_impact === 'credit') {
        total_credits += amt;
      } else if (s.driver_impact === 'debit') {
        total_debits += amt;
      } else if (s.settlement_type === 'تعويض' || s.settlement_type === 'مكافأة') {
        total_credits += amt;
      } else {
        total_debits += amt;
      }
    });

    // Vouchers (receipts, advances)
    const driverVouchers = vouchers.filter(v => v.related_driver_id == d.id);
    driverVouchers.forEach(v => {
      const isCredit = v.voucher_type === 'سند قبض' || v.voucher_type === 'سند تسديد مخالفة' || v.voucher_type === 'سند تأمين (قبض)';
      const isDebit = v.voucher_type === 'سلفة' || v.voucher_type === 'سند تأمين (مديونية)';
      
      if (isCredit) {
        total_credits += parseFloat(v.amount || 0);
      } else if (isDebit || (v.voucher_type !== 'سند تسليم مركبة' && parseFloat(v.amount || 0) > 0)) {
        total_debits += parseFloat(v.amount || 0);
      }
    });

    const net_balance = total_debits - total_credits;

    // Current Cycle Calculations & Netting
    let weekly_target = 0;
    let cash_collected = 0;
    let network_collected = 0;
    let reimbursements = 0;
    let downtime_deductions = 0;
    let last_rollover_date = '';
    let current_week_index = 1;

    if (activeContract) {
      const weeksCount = getContractWeeksCount(activeContract);
      current_week_index = weeksCount;
      weekly_target = parseFloat(activeContract.weekly_required || 0);

      const fridayDates = getContractFridayDates(activeContract, weeksCount);
      const currentCycleFriday = fridayDates[fridayDates.length - 1] || activeContract.start_date;
      last_rollover_date = activeContract.last_rollover_date || currentCycleFriday;

      const rolloverDateStr = last_rollover_date.includes('T') ? last_rollover_date.split('T')[0] : last_rollover_date;

      // Vouchers since current cycle rollover
      driverVouchers.forEach(v => {
        const isCredit = v.voucher_type === 'سند قبض' || v.voucher_type === 'سند تسديد مخالفة' || v.voucher_type === 'سند تأمين (قبض)';
        if (isCredit) {
          const vDate = v.voucher_date ? (v.voucher_date.includes('T') ? v.voucher_date.split('T')[0] : v.voucher_date) : '';
          if (vDate >= rolloverDateStr) {
            cash_collected += parseFloat(v.cash_amount || 0);
            network_collected += parseFloat(v.network_amount || 0);
          }
        }
      });

      // Maintenance deductions in current cycle
      maints.forEach(m => {
        const mDate = m.maintenance_date || m.invoice_date || activeContract.start_date;
        const cleanMDate = mDate.includes('T') ? mDate.split('T')[0] : mDate;
        if (cleanMDate >= rolloverDateStr) {
          reimbursements += parseFloat(m.deducted_from_weekly || 0);
        }
      });

      // Purchases reimbursements since current cycle rollover
      driverPurchases.forEach(p => {
        const pDate = p.invoice_date || '';
        const cleanPDate = pDate.includes('T') ? pDate.split('T')[0] : pDate;
        if (cleanPDate >= rolloverDateStr) {
          reimbursements += parseFloat(p.reimbursement_amount || 0);
        }
      });

      // General settlements reimbursements since current cycle rollover
      driverSettlements.forEach(s => {
        const sDate = s.settlement_date || '';
        const cleanSDate = sDate.includes('T') ? sDate.split('T')[0] : sDate;
        if (cleanSDate >= rolloverDateStr) {
          const amt = parseFloat(s.amount || 0);
          const isCredit = s.driver_impact === 'credit' || (!s.driver_impact && (s.settlement_type === 'تعويض' || s.settlement_type === 'مكافأة'));
          if (isCredit) {
            reimbursements += amt;
          }
        }
      });

      // Downtime deductions in current cycle
      driverDowntimes.forEach(dt => {
        const dtDate = dt.start_date || '';
        const cleanDtDate = dtDate.includes('T') ? dtDate.split('T')[0] : dtDate;
        if (cleanDtDate >= rolloverDateStr) {
          downtime_deductions += parseFloat(dt.total_deduction || 0);
        }
      });
      reimbursements += downtime_deductions;
    }

    const current_cycle_payments = cash_collected + network_collected + reimbursements;
    let accumulated_debt = net_balance - weekly_target + current_cycle_payments;
    
    return {
      net_balance,
      weekly_target,
      cash_collected,
      network_collected,
      reimbursements,
      downtime_deductions,
      accumulated_debt,
      last_rollover_date,
      current_week_index,
      active_contract_id: activeContract ? activeContract.id : null,
      active_car_id: activeContract ? activeContract.car_id : null
    };
  }

  // 3. Intercept window.fetch
  const originalFetch = window.fetch;
  
  window.fetch = async function(url, options = {}) {
    const urlString = typeof url === 'string' ? url : url.url;
    
    // Check if it's an API call
    if (urlString.includes('/api/')) {
      try {
        let base = window.location.origin;
        if (!base || base === 'null') {
          base = 'http://localhost';
        }
        const parsedUrl = new URL(urlString, base);
        let path = parsedUrl.pathname;
        
        // Remove trailing slash if present
        if (path.endsWith('/') && path.length > 1) {
          path = path.slice(0, -1);
        }
        
        const method = (options.method || 'GET').toUpperCase();
        let body = {};
        if (options.body) {
          if (typeof options.body === 'string') {
            try {
              body = JSON.parse(options.body);
            } catch (e) {
              body = {};
            }
          } else {
            body = options.body;
          }
        }
        
        let responseData = null;
        let status = 200;
        
        // Strict Zero-Trust RBAC & Session Enforcement
        const isAuthRoute = path.startsWith('/api/auth/login');
        const authUser = window.MasaratAuth ? window.MasaratAuth.getCurrentUser() : null;
        const currentUsername = authUser ? authUser.username : 'admin';

        if (!isAuthRoute) {
          if (!authUser && !path.startsWith('/api/auth/')) {
            return new Response(JSON.stringify({ error: 'جلسة المستخدم غير صالحة أو منتهية، يرجى تسجيل الدخول مجدداً.' }), {
              status: 401,
              headers: { 'Content-Type': 'application/json; charset=utf-8' }
            });
          }

          if (authUser && authUser.role !== 'admin') {
            let reqModule = null;
            let reqAction = null;

            if (path.startsWith('/api/drivers')) {
              reqModule = 'drivers';
              reqAction = method === 'POST' ? 'create' : (method === 'PUT' ? 'edit' : (method === 'DELETE' ? 'delete' : 'view'));
            } else if (path.startsWith('/api/cars')) {
              reqModule = 'cars';
              reqAction = method === 'POST' ? 'create' : (method === 'PUT' ? 'edit' : (method === 'DELETE' ? 'delete' : 'view'));
            } else if (path.startsWith('/api/contracts')) {
              reqModule = 'contracts';
              reqAction = method === 'POST' ? 'create' : (method === 'PUT' ? 'edit' : (method === 'DELETE' ? 'delete' : 'view'));
            } else if (path.startsWith('/api/vouchers')) {
              reqModule = 'vouchers';
              reqAction = method === 'POST' ? 'create' : (method === 'PUT' ? 'edit' : (method === 'DELETE' ? 'delete' : 'view'));
            } else if (path.startsWith('/api/general-settlements')) {
              reqModule = 'settlements';
              reqAction = method === 'POST' ? 'create' : (method === 'PUT' ? 'approve' : (method === 'DELETE' ? 'delete' : 'view'));
            } else if (path.startsWith('/api/purchases')) {
              reqModule = 'purchases';
              reqAction = method === 'POST' ? 'create' : (method === 'PUT' ? 'edit' : (method === 'DELETE' ? 'delete' : 'view'));
            } else if (path.startsWith('/api/invoices')) {
              reqModule = 'invoices';
              reqAction = method === 'POST' ? 'create' : (method === 'PUT' ? 'approve' : (method === 'DELETE' ? 'delete' : 'view'));
            } else if (path.startsWith('/api/violations')) {
              reqModule = 'violations';
              reqAction = method === 'POST' ? 'create' : (method === 'PUT' ? 'edit' : (method === 'DELETE' ? 'delete' : 'view'));
            } else if (path.startsWith('/api/maintenance')) {
              reqModule = 'maintenance';
              reqAction = method === 'POST' ? 'create' : (method === 'PUT' ? 'edit' : (method === 'DELETE' ? 'delete' : 'view'));
            } else if (path.startsWith('/api/inventory')) {
              if (method === 'GET' && window.MasaratAuth && (window.MasaratAuth.hasPermission('inventory', 'view') || window.MasaratAuth.hasPermission('maintenance', 'view'))) {
                reqModule = null;
                reqAction = null;
              } else {
                reqModule = 'inventory';
                reqAction = method === 'POST' ? 'create' : (method === 'PUT' ? 'edit' : (method === 'DELETE' ? 'delete' : 'view'));
              }
            } else if (path.startsWith('/api/downtimes') || path.startsWith('/api/downtime')) {
              reqModule = 'downtime';
              reqAction = method === 'POST' ? 'create' : (method === 'PUT' ? 'edit' : (method === 'DELETE' ? 'delete' : 'view'));
            } else if (path.startsWith('/api/treasury')) {
              reqModule = 'treasury';
              reqAction = method === 'POST' ? 'create' : 'view';
            } else if (path.startsWith('/api/settings') || path === '/api/clear-all' || path === '/api/data-reset') {
              reqModule = 'settings';
              reqAction = method === 'GET' ? 'view' : (path === '/api/clear-all' || path === '/api/data-reset' ? 'delete' : 'edit');
            } else if (path.startsWith('/api/users')) {
              reqModule = 'users';
              reqAction = method === 'POST' ? 'create' : (method === 'PUT' ? 'edit' : (method === 'DELETE' ? 'delete' : 'view'));
            }

            if (reqModule && reqAction && window.MasaratAuth && !window.MasaratAuth.hasPermission(reqModule, reqAction)) {
              logActivity(currentUsername, 'SECURITY_VIOLATION', `محاولة غير مصرح بها لإجراء [${reqAction}] على وحدة [${reqModule}] من مسار [${path}]`);
              return new Response(JSON.stringify({ 
                error: `تم الرفض الأمني (Default-Deny): لا تملك صلاحية (${reqAction}) في قسم (${reqModule}).`
              }), {
                status: 403,
                headers: { 'Content-Type': 'application/json; charset=utf-8' }
              });
            }
          }
        }
        
        // --- ROUTING HANDLERS ---
        
        // GET /api/dashboard/summary
        if (path === '/api/dashboard/summary' && method === 'GET') {
          const vouchers = getTable('vouchers');
          const drivers = getTable('drivers');
          const contracts = getTable('contracts');
          const violations = getTable('violations');
          const maintenance = getTable('maintenance');
          const purchases = getTable('purchases');
          const settlements = getTable('general_settlements');
          const deliveries = getTable('weekly_deliveries');
          const cars = getTable('cars');
          const settings = JSON.parse(localStorage.getItem('db_settings') || '{"vat_number":"310123456700003","weekly_due_day":5}');

          // Parse query date range parameters
          let fromDate = parsedUrl.searchParams.get('from');
          let toDate = parsedUrl.searchParams.get('to');
          const isAllTime = parsedUrl.searchParams.get('all') === '1' || parsedUrl.searchParams.get('all') === 'true';

          // Sensible default fallback: Current month if no explicit range set
          if (!fromDate && !toDate && !isAllTime) {
            const now = new Date();
            fromDate = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
            toDate = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];
          }

          // 1. Filtered Actual Revenue (Receipts in date range)
          const filteredVouchers = (fromDate || toDate)
            ? vouchers.filter(v => inDateRange(v.voucher_date, fromDate, toDate))
            : vouchers;
          const actualResult = filteredVouchers
            .filter(v => v.voucher_type === 'سند قبض' || v.voucher_type === 'سند تسديد مخالفة' || v.voucher_type === 'سند تأمين (قبض)')
            .reduce((sum, v) => sum + parseFloat(v.amount || 0), 0);

          // 2. Filtered Weekly Deliveries (Strict Friday scheduled deliveries in date range)
          const filteredDeliveries = (fromDate || toDate)
            ? deliveries.filter(d => inDateRange(d.delivery_date, fromDate, toDate))
            : deliveries;
          const weeklyDeliveryScheduled = filteredDeliveries.length;
          const weeklyDeliveryExpectedAmt = filteredDeliveries.reduce((sum, d) => sum + parseFloat(d.amount_due || 0), 0);
          const weeklyDeliveryFulfilled = filteredDeliveries.filter(d => d.status === 'مسدد' || parseFloat(d.amount_paid || 0) >= parseFloat(d.amount_due || 0)).length;
          const weeklyDeliveryPending = Math.max(0, weeklyDeliveryScheduled - weeklyDeliveryFulfilled);

          // 3. Filtered Violations & Expected Revenue in Range
          const filteredViolations = (fromDate || toDate)
            ? violations.filter(v => inDateRange(v.violation_date, fromDate, toDate))
            : violations;
          const violationsAmt = filteredViolations.reduce((sum, v) => sum + parseFloat(v.amount || 0), 0);

          let expected_revenue = 0;
          if (fromDate || toDate) {
            expected_revenue = weeklyDeliveryExpectedAmt + violationsAmt;
          } else {
            drivers.forEach(d => {
              const financials = getDriverFinancials(d, contracts, vouchers, violations, maintenance, purchases);
              expected_revenue += (financials.weekly_target + financials.accumulated_debt);
            });
          }

          // 4. Purchases & Settlements in Range
          const filteredPurchases = (fromDate || toDate)
            ? purchases.filter(p => inDateRange(p.invoice_date, fromDate, toDate))
            : purchases;
          const purchasesTotal = filteredPurchases.reduce((sum, p) => sum + parseFloat(p.total_amount || p.grand_total || 0), 0);

          const filteredSettlements = (fromDate || toDate)
            ? settlements.filter(s => inDateRange(s.settlement_date, fromDate, toDate) && s.status !== 'ملغاة')
            : settlements.filter(s => s.status !== 'ملغاة');
          const settlementsTotal = filteredSettlements.reduce((sum, s) => sum + parseFloat(s.amount || 0), 0);

          const collectionRate = expected_revenue > 0 ? Math.min(100, Math.round((actualResult / expected_revenue) * 100)) : 100;

          // 5. Build Trend Chart Data
          const chartMap = {};
          filteredVouchers.forEach(v => {
            if (v.voucher_type === 'سند قبض' || v.voucher_type === 'سند تسديد مخالفة' || v.voucher_type === 'سند تأمين (قبض)') {
              const dStr = v.voucher_date;
              if (dStr) {
                if (!chartMap[dStr]) chartMap[dStr] = { date: dStr, actual: 0, expected: 0, deliveries: 0 };
                chartMap[dStr].actual += parseFloat(v.amount || 0);
              }
            }
          });
          filteredDeliveries.forEach(del => {
            const dStr = del.delivery_date;
            if (dStr) {
              if (!chartMap[dStr]) chartMap[dStr] = { date: dStr, actual: 0, expected: 0, deliveries: 0 };
              chartMap[dStr].expected += parseFloat(del.amount_due || 0);
              chartMap[dStr].deliveries += 1;
            }
          });
          const chartData = Object.keys(chartMap).sort().map(k => ({
            ...chartMap[k],
            actual: parseFloat(chartMap[k].actual.toFixed(2)),
            expected: parseFloat(chartMap[k].expected.toFixed(2))
          }));

          // 6. Drivers Due List
          const drivers_due = [];
          const todayDay = new Date().getDay();
          const dueDay = parseInt(settings.weekly_due_day || 5);
          const isDueOrPast = todayDay >= dueDay;

          drivers.forEach(d => {
            const financials = getDriverFinancials(d, contracts, vouchers, violations, maintenance, purchases);
            const payments = financials.cash_collected + financials.network_collected + financials.reimbursements;

            if (financials.active_contract_id) {
              const car = cars.find(c => c.id == financials.active_car_id);
              const is_warning = isDueOrPast && (payments < financials.weekly_target);

              drivers_due.push({
                driver_id: d.id,
                driver_name: d.name,
                vehicle: car ? `${car.plate_number} - ${car.company} ${car.model}` : 'غير معروفة',
                car_id: financials.active_car_id,
                weekly_target: financials.weekly_target,
                cash_collected: financials.cash_collected,
                network_collected: financials.network_collected,
                reimbursements: financials.reimbursements,
                accumulated_debt: financials.accumulated_debt,
                net_balance: financials.net_balance,
                is_warning,
                contract_id: financials.active_contract_id,
                last_rollover_date: financials.last_rollover_date
              });
            }
          });
          
          drivers_due.sort((a, b) => b.net_balance - a.net_balance);
          
          responseData = {
            actual_revenue: actualResult,
            expected_revenue,
            weekly_deliveries: {
              scheduled: weeklyDeliveryScheduled,
              fulfilled: weeklyDeliveryFulfilled,
              pending: weeklyDeliveryPending,
              expected_amount: weeklyDeliveryExpectedAmt
            },
            purchases_total: purchasesTotal,
            settlements_total: settlementsTotal,
            collection_rate: collectionRate,
            chart_data: chartData,
            drivers_due,
            date_range: {
              from: fromDate || null,
              to: toDate || null,
              is_all_time: isAllTime
            }
          };
        }
        
        // GET /api/debts
        else if (path === '/api/debts' && method === 'GET') {
          const vouchers = getTable('vouchers');
          const drivers = getTable('drivers');
          const contracts = getTable('contracts');
          const violations = getTable('violations');
          const maintenance = getTable('maintenance');
          const purchases = getTable('purchases');
          
          let all_debts = [];
          drivers.forEach(d => {
            const financials = getDriverFinancials(d, contracts, vouchers, violations, maintenance, purchases);
            if (financials.net_balance > 0 || financials.accumulated_debt > 0) {
              all_debts.push({
                driver_id: d.id,
                driver_name: d.name,
                net_balance: financials.net_balance,
                accumulated_debt: financials.accumulated_debt,
                active_contract: financials.active_contract_id ? true : false
              });
            }
          });
          
          all_debts.sort((a, b) => b.net_balance - a.net_balance);
          responseData = all_debts;
        }
        
        // GET /api/summary
        else if (path === '/api/summary' && method === 'GET') {
          const cars = getTable('cars');
          const drivers = getTable('drivers');
          responseData = {
            total_cars: cars.length,
            active_cars: 0,
            total_expected_income: 0,
            total_actual_income: 0,
            document_alerts: []
          };
        }
        
        // GET /api/settings
        else if (path === '/api/settings' && method === 'GET') {
          responseData = getSystemSettings();
        }
        
        // POST /api/settings
        else if (path === '/api/settings' && method === 'POST') {
          const existingSettings = getSystemSettings();
          const updatedSettings = {
            ...existingSettings,
            vat_number: body.vat_number !== undefined ? String(body.vat_number).trim() : existingSettings.vat_number,
            weekly_due_day: body.weekly_due_day !== undefined ? parseInt(body.weekly_due_day || 0, 10) : existingSettings.weekly_due_day,
            auto_recurring_enabled: body.auto_recurring_enabled !== undefined ? parseInt(body.auto_recurring_enabled, 10) : existingSettings.auto_recurring_enabled,
            default_oil_quota: (body.default_oil_quota !== undefined && body.default_oil_quota !== '' && !isNaN(parseInt(body.default_oil_quota, 10)))
              ? Math.max(0, parseInt(body.default_oil_quota, 10))
              : existingSettings.default_oil_quota,
            default_oil_sale_price: (body.default_oil_sale_price !== undefined && body.default_oil_sale_price !== '' && !isNaN(parseFloat(body.default_oil_sale_price)))
              ? Math.max(0, parseFloat(body.default_oil_sale_price))
              : existingSettings.default_oil_sale_price,
            default_filter_sale_price: (body.default_filter_sale_price !== undefined && body.default_filter_sale_price !== '' && !isNaN(parseFloat(body.default_filter_sale_price)))
              ? Math.max(0, parseFloat(body.default_filter_sale_price))
              : existingSettings.default_filter_sale_price,
            company_name: body.company_name !== undefined ? (String(body.company_name).trim() || existingSettings.company_name) : existingSettings.company_name,
            company_legal_name: body.company_legal_name !== undefined ? (String(body.company_legal_name).trim() || existingSettings.company_legal_name) : existingSettings.company_legal_name,
            company_subtitle: body.company_subtitle !== undefined ? String(body.company_subtitle).trim() : existingSettings.company_subtitle,
            company_cr_number: body.company_cr_number !== undefined ? String(body.company_cr_number).trim() : existingSettings.company_cr_number,
            company_phone: body.company_phone !== undefined ? String(body.company_phone).trim() : existingSettings.company_phone,
            company_address: body.company_address !== undefined ? String(body.company_address).trim() : existingSettings.company_address
          };
          localStorage.setItem('db_settings', JSON.stringify(updatedSettings));

          if (body.apply_quota_to_all_cars) {
            const cars = getTable('cars');
            cars.forEach(c => { c.oil_change_quota = updatedSettings.default_oil_quota; });
            setTable('cars', cars);
          }

          logActivity(currentUsername, 'UPDATE_SETTINGS', `تم تحديث إعدادات المنشأة (${updatedSettings.company_name}) والرقم الضريبي وحصة الزيت الافتراضية (${updatedSettings.default_oil_quota})`);
          responseData = { message: 'تم حفظ الإعدادات بنجاح', settings: updatedSettings };
        }
        
        // DELETE /api/clear-all
        else if (path === '/api/clear-all' && method === 'DELETE') {
          TABLES.forEach(table => {
            localStorage.setItem('db_' + table, '[]');
          });
          localStorage.setItem('db_settings', JSON.stringify(DEFAULT_SYSTEM_SETTINGS));
          logActivity(currentUsername, 'CLEAR_DATABASE', 'تم تفريغ كافة سجلات وبيانات النظام بالكامل');
          responseData = { message: 'تم تفريغ جميع البيانات بنجاح' };
        }
        
        // GET /api/cars
        else if (path === '/api/cars' && method === 'GET') {
          const cars = getTable('cars');
          const drivers = getTable('drivers');
          const contracts = getTable('contracts');
          const allMaintenance = getTable('maintenance');
          const sysSettings = getSystemSettings();

          responseData = cars.map(car => {
            const assignedIds = Array.isArray(car.assigned_driver_ids) ? [...car.assigned_driver_ids] : [];
            // Merge driver IDs from contracts if any
            contracts.filter(c => c.car_id === car.id).forEach(c => {
              if (c.driver_id && !assignedIds.includes(c.driver_id)) {
                assignedIds.push(c.driver_id);
              }
            });

            const assignedDrivers = assignedIds.map(dId => {
              const d = drivers.find(dr => dr.id === dId);
              return d ? { id: d.id, name: d.name, phone: d.phone, national_id: d.national_id } : null;
            }).filter(Boolean);

            const quotaStats = getCarOilQuotaStats(car, allMaintenance, sysSettings);

            return {
              ...car,
              oil_change_quota: quotaStats.quota,
              oil_changes_used: quotaStats.used,
              oil_quota_remaining: quotaStats.remaining,
              oil_quota_exhausted: quotaStats.is_exhausted,
              oil_quota_exceeded: quotaStats.is_exceeded,
              oil_quota_display: quotaStats.display,
              oil_quota_stats: quotaStats,
              assigned_driver_ids: assignedIds,
              assigned_drivers: assignedDrivers,
              assigned_drivers_names: assignedDrivers.map(d => d.name).join('، ') || 'غير مسند'
            };
          });
        }
        
        // POST /api/cars
        else if (path === '/api/cars' && method === 'POST') {
          const cars = getTable('cars');
          const sysSettings = getSystemSettings();
          const nextId = cars.length > 0 ? Math.max(...cars.map(c => c.id)) + 1 : 1;
          const assigned_driver_ids = Array.isArray(body.assigned_driver_ids) 
            ? body.assigned_driver_ids.map(Number).filter(n => !isNaN(n))
            : (body.driver_id ? [parseInt(body.driver_id)] : []);
          const oil_change_quota = (body.oil_change_quota !== undefined && body.oil_change_quota !== '' && !isNaN(parseInt(body.oil_change_quota, 10)))
            ? Math.max(0, parseInt(body.oil_change_quota, 10))
            : sysSettings.default_oil_quota;
          const newCar = { 
            id: nextId, 
            ...body, 
            oil_change_quota,
            assigned_driver_ids
          };
          cars.push(newCar);
          setTable('cars', cars);
          logActivity(currentUsername, 'ADD_VEHICLE', `تمت إضافة مركبة جديدة: [${newCar.company || ''} ${newCar.model || ''} - ${newCar.plate_number || ''}] رقم #${nextId} بحصة زيت وسيفون (${oil_change_quota})`);
          responseData = { message: 'تمت إضافة المركبة بنجاح', id: nextId, car: newCar };
        }
        
        // POST /api/cars/:id/reset-oil-quota
        else if (path.startsWith('/api/cars/') && path.endsWith('/reset-oil-quota') && method === 'POST') {
          const id = parseInt(path.split('/')[3]);
          const cars = getTable('cars');
          const carIndex = cars.findIndex(c => c.id === id);
          if (carIndex === -1) {
            status = 404;
            responseData = { error: 'المركبة غير موجودة' };
          } else {
            const carMaints = getTable('maintenance').filter(m => m.car_id === id);
            const maxMaintId = carMaints.length > 0 ? Math.max(...carMaints.map(m => m.id || 0)) : 0;
            cars[carIndex].oil_quota_reset_after_id = maxMaintId;
            if (body.oil_change_quota !== undefined && body.oil_change_quota !== '' && !isNaN(parseInt(body.oil_change_quota, 10))) {
              cars[carIndex].oil_change_quota = Math.max(0, parseInt(body.oil_change_quota, 10));
            }
            setTable('cars', cars);
            logActivity(currentUsername, 'EDIT_VEHICLE', `تم بدء دورة حصة زيت وسيفون جديدة للمركبة #${id} (${cars[carIndex].plate_number || ''}) مع حفظ السجلات السابقة`);
            responseData = { message: 'تم بدء دورة حصة تغيير زيت وسيفون جديدة للمركبة بنجاح', car: cars[carIndex] };
          }
        }

        // GET /api/cars/:id or PUT /api/cars/:id
        else if (path.startsWith('/api/cars/')) {
          const id = parseInt(path.split('/')[3]);
          const cars = getTable('cars');
          const carIndex = cars.findIndex(c => c.id === id);
          
          if (method === 'GET') {
            if (carIndex === -1) {
              status = 404;
              responseData = { error: 'المركبة غير موجودة' };
            } else {
              const car = cars[carIndex];
              const allMaintenance = getTable('maintenance');
              const maintenance = allMaintenance.filter(m => m.car_id === id);
              const documents = getTable('car_documents').filter(d => d.car_id === id);
              const contracts = getTable('contracts').filter(c => c.car_id === id);
              const allDrivers = getTable('drivers');
              const quotaStats = getCarOilQuotaStats(car, allMaintenance, getSystemSettings());

              const assignedIds = Array.isArray(car.assigned_driver_ids) ? [...car.assigned_driver_ids] : [];
              contracts.forEach(c => {
                if (c.driver_id && !assignedIds.includes(c.driver_id)) {
                  assignedIds.push(c.driver_id);
                }
              });

              const assignedDrivers = assignedIds.map(dId => {
                const d = allDrivers.find(dr => dr.id === dId);
                const relContract = contracts.find(c => c.driver_id === dId);
                return d ? {
                  id: d.id,
                  name: d.name,
                  phone: d.phone,
                  national_id: d.national_id,
                  contract_id: relContract ? relContract.id : null,
                  start_date: relContract ? relContract.start_date : null
                } : null;
              }).filter(Boolean);

              const current_driver = assignedDrivers[0] || null;
              responseData = { 
                ...car, 
                oil_change_quota: quotaStats.quota,
                oil_changes_used: quotaStats.used,
                oil_quota_remaining: quotaStats.remaining,
                oil_quota_exhausted: quotaStats.is_exhausted,
                oil_quota_exceeded: quotaStats.is_exceeded,
                oil_quota_display: quotaStats.display,
                oil_quota_stats: quotaStats,
                assigned_driver_ids: assignedIds,
                assigned_drivers: assignedDrivers,
                maintenance, 
                documents, 
                current_driver, 
                timeline: [] 
              };
            }
          } else if (method === 'PUT') {
            if (carIndex === -1) {
              status = 404;
              responseData = { error: 'المركبة غير موجودة' };
            } else {
              const assigned_driver_ids = body.assigned_driver_ids !== undefined
                ? (Array.isArray(body.assigned_driver_ids) ? body.assigned_driver_ids.map(Number).filter(n => !isNaN(n)) : [])
                : (cars[carIndex].assigned_driver_ids || []);
              const oil_change_quota = (body.oil_change_quota !== undefined && body.oil_change_quota !== '' && !isNaN(parseInt(body.oil_change_quota, 10)))
                ? Math.max(0, parseInt(body.oil_change_quota, 10))
                : (cars[carIndex].oil_change_quota !== undefined ? cars[carIndex].oil_change_quota : getSystemSettings().default_oil_quota);
              cars[carIndex] = { 
                ...cars[carIndex], 
                ...body, 
                id,
                oil_change_quota,
                assigned_driver_ids
              };
              setTable('cars', cars);
              logActivity(currentUsername, 'EDIT_VEHICLE', `تم تعديل بيانات المركبة رقم #${id} (${cars[carIndex].plate_number || ''}) - حصة الزيت: ${oil_change_quota}`);
              responseData = { message: 'تم تحديث بيانات المركبة بنجاح', car: cars[carIndex] };
            }
          } else if (method === 'DELETE') {
            if (carIndex === -1) {
              status = 404;
              responseData = { error: 'المركبة غير موجودة' };
            } else {
              const carPlate = cars[carIndex].plate_number || '';
              cars.splice(carIndex, 1);
              setTable('cars', cars);
              logActivity(currentUsername, 'DELETE_VEHICLE', `تم حذف المركبة رقم #${id} (${carPlate})`);
              responseData = { message: 'تم حذف المركبة بنجاح' };
            }
          }
        }
        
        // GET /api/drivers
        else if (path === '/api/drivers' && method === 'GET') {
          responseData = getTable('drivers');
        }
        
        // POST /api/drivers
        else if (path === '/api/drivers' && method === 'POST') {
          const drivers = getTable('drivers');
          const nextId = drivers.length > 0 ? Math.max(...drivers.map(d => d.id)) + 1 : 1;
          const newDriver = { id: nextId, ...body };
          drivers.push(newDriver);
          setTable('drivers', drivers);
          logActivity(currentUsername, 'ADD_DRIVER', `تم إضافة سائق جديد: [${newDriver.name || ''}] رقم #${nextId}`);
          responseData = { message: 'Driver added successfully', id: nextId };
        }
        
        // GET /api/drivers/:id or PUT /api/drivers/:id or DELETE /api/drivers/:id
        else if (path.startsWith('/api/drivers/')) {
          const id = parseInt(path.split('/')[3]);
          const drivers = getTable('drivers');
          const driverIndex = drivers.findIndex(d => d.id === id);
          if (method === 'GET') {
            if (driverIndex === -1) {
              status = 404;
              responseData = { error: 'Driver not found' };
            } else {
              const driver = drivers[driverIndex];
              const contracts = getTable('contracts').filter(c => c.driver_id === id);
              let current_week_required = 0;
              let statements = [];
              
              if (contracts.length > 0) {
                // Rent debits (Recurring Weekly Entitlements strictly on Fridays on or after contract start date)
                contracts.forEach(c => {
                  const weeksCount = getContractWeeksCount(c);
                  const fridayDates = getContractFridayDates(c, weeksCount);
                  fridayDates.forEach((cycleDate, idx) => {
                    // Strictly enforce: never prior to contract start date, and strictly Friday
                    if (cycleDate < c.start_date || !isFriday(cycleDate)) return;
                    const weekNum = idx + 1;
                    const isCurrent = (idx === fridayDates.length - 1);
                    statements.push({
                      id: `${c.id}-rent-${idx}`,
                      date: cycleDate,
                      description: `استحقاق توريد أسبوعي إلزامي (يوم الجمعة) - الأسبوع ${weekNum}${isCurrent ? ' (الدورة الحالية)' : ' (دورة سابقة مغلقة)'}`,
                      debit: parseFloat(c.weekly_required || 0),
                      credit: 0,
                      category: 'contract',
                      week_index: weekNum,
                      is_current_cycle: isCurrent,
                      is_auto_recurring: true
                    });
                  });
                });
                
                const violations = getTable('violations').filter(v => {
                  return contracts.some(c => c.id === v.contract_id);
                });
                violations.forEach(v => {
                  statements.push({
                    id: `violation-${v.id}`,
                    date: v.violation_date,
                    description: "مخالفة: " + v.reason,
                    debit: parseFloat(v.amount || 0),
                    credit: 0,
                    category: 'violation'
                  });
                  current_week_required += parseFloat(v.amount || 0);
                });
              }

              // Maintenance records linked directly to driver_id or via driver's contracts
              const maintenance = getTable('maintenance').filter(m => {
                if (m.driver_id !== undefined && m.driver_id !== null && m.driver_id !== '') {
                  return m.driver_id == id;
                }
                return contracts.some(c => c.car_id === m.car_id);
              });
              maintenance.forEach(m => {
                const defaultDate = (contracts.length > 0 && contracts[0].start_date) ? contracts[0].start_date : formatLocalDate(new Date());
                if (parseFloat(m.amount_from_driver || 0) > 0) {
                  const isQuotaExceeded = m.quota_status === 'exceeded';
                  const descText = isQuotaExceeded
                    ? `${m.description || 'تغيير زيت وسيفون'} (${m.quota_status_label || 'تجاوز الحصة - على حساب السائق/العميل'})`
                    : `تحمل تكلفة صيانة (${m.description || ''}) - أجرة الصيانة: ${m.labor_cost || 0}`;
                  statements.push({
                    id: `maint-driver-${m.id}`,
                    date: m.maintenance_date || m.invoice_date || defaultDate,
                    description: descText,
                    debit: parseFloat(m.amount_from_driver || 0),
                    credit: 0,
                    category: 'maintenance',
                    quota_status: m.quota_status || null,
                    quota_status_label: m.quota_status_label || null,
                    quota_sequence: m.quota_sequence || null,
                    quota_limit: m.quota_limit || null
                  });
                  current_week_required += parseFloat(m.amount_from_driver || 0);
                }
                if (parseFloat(m.deducted_from_weekly || 0) > 0) {
                  statements.push({
                    id: `maint-deduct-${m.id}`,
                    date: m.maintenance_date || m.invoice_date || defaultDate,
                    description: `خصم تعويض صيانة من المطلوب (${m.description || ''})`,
                    debit: 0,
                    credit: parseFloat(m.deducted_from_weekly || 0),
                    category: 'maintenance'
                  });
                  current_week_required -= parseFloat(m.deducted_from_weekly || 0);
                }
              });

              // Downtime records for this driver
              const downtimes = getTable('downtimes').filter(dt => dt.driver_id === id);
              downtimes.forEach(dt => {
                const totalDed = parseFloat(dt.total_deduction || 0);
                if (totalDed > 0) {
                  const carInfo = getTable('cars').find(c => c.id == dt.car_id);
                  const carLabel = carInfo ? `${carInfo.plate_number}` : `سيارة #${dt.car_id}`;
                  statements.push({
                    id: `downtime-${dt.id}`,
                    date: dt.start_date,
                    description: `خصم وقوف ${dt.days_count} أيام للسيارة ${carLabel} (${dt.reason || 'بدون سبب'})`,
                    debit: 0,
                    credit: totalDed,
                    category: 'downtime'
                  });
                  current_week_required -= totalDed;
                }
              });
              
              const purchases = getTable('purchases').filter(p => p.driver_id === id);
              purchases.forEach(p => {
                if (parseFloat(p.reimbursement_amount || 0) > 0) {
                  statements.push({
                    id: `purchase-reimb-${p.id}`,
                    date: p.invoice_date,
                    description: `تعويض مشتريات: ${p.product_name}`,
                    debit: 0,
                    credit: parseFloat(p.reimbursement_amount || 0),
                    category: 'purchase'
                  });
                  current_week_required -= parseFloat(p.reimbursement_amount || 0);
                }
                if (parseFloat(p.debt_charge_amount || 0) > 0) {
                  statements.push({
                    id: `purchase-debt-${p.id}`,
                    date: p.invoice_date,
                    description: `تحميل مشتريات مديونية: ${p.product_name}`,
                    debit: parseFloat(p.debt_charge_amount || 0),
                    credit: 0,
                    category: 'purchase'
                  });
                  current_week_required += parseFloat(p.debt_charge_amount || 0);
                }
              });

              // General settlements records for this driver
              const driverSettlements = getTable('general_settlements').filter(s => s.driver_id === id && s.status !== 'ملغاة');
              driverSettlements.forEach(s => {
                const amt = parseFloat(s.amount || 0);
                const isCredit = s.driver_impact === 'credit' || (!s.driver_impact && (s.settlement_type === 'تعويض' || s.settlement_type === 'مكافأة'));
                statements.push({
                  id: `settlement-${s.id}`,
                  date: s.settlement_date,
                  description: `تسوية عامة (${s.category || (isCredit ? 'دائن (له)' : 'مدين (عليه)')}): ${s.description || ''}`,
                  debit: isCredit ? 0 : amt,
                  credit: isCredit ? amt : 0,
                  category: 'settlement'
                });
                if (isCredit) {
                  current_week_required -= amt;
                } else {
                  current_week_required += amt;
                }
              });
              
              const vouchers = getTable('vouchers').filter(v => v.related_driver_id === id);
              const invoices = getTable('invoices');
              
              vouchers.forEach(v => {
                const inv = invoices.find(i => i.voucher_id === v.id);
                const isCredit = v.voucher_type === 'سند قبض' || v.voucher_type === 'سند تسديد مخالفة' || v.voucher_type === 'سند تأمين (قبض)';
                const isDebit = v.voucher_type === 'سلفة' || v.voucher_type === 'سند تأمين (مديونية)';

                if (isCredit) {
                  const cash = parseFloat(v.cash_amount || 0);
                  const net = parseFloat(v.network_amount || 0);
                  let baseDesc = v.description + ` (${v.voucher_type})`;
                  
                  if (cash > 0) {
                    statements.push({
                      id: `voucher-cash-${v.id}`,
                      date: v.voucher_date,
                      description: baseDesc + ' (كاش)',
                      debit: 0,
                      credit: cash,
                      category: 'cash',
                      invoice_id: inv ? inv.id : null
                    });
                  }
                  if (net > 0) {
                    statements.push({
                      id: `voucher-net-${v.id}`,
                      date: v.voucher_date,
                      description: baseDesc + ' (شبكة)',
                      debit: 0,
                      credit: net,
                      category: 'network',
                      invoice_id: inv ? inv.id : null
                    });
                  }
                  current_week_required -= parseFloat(v.amount || 0);
                } else if (isDebit) {
                  statements.push({
                    id: `voucher-debit-${v.id}`,
                    date: v.voucher_date,
                    description: v.description + ` (${v.voucher_type})`,
                    debit: parseFloat(v.amount || 0),
                    credit: 0,
                    category: 'advance'
                  });
                  current_week_required += parseFloat(v.amount || 0);
                } else {
                  if (parseFloat(v.amount || 0) > 0) {
                    statements.push({
                      id: `voucher-misc-${v.id}`,
                      date: v.voucher_date,
                      description: v.description,
                      debit: parseFloat(v.amount || 0),
                      credit: 0,
                      category: 'advance'
                    });
                    current_week_required += parseFloat(v.amount || 0);
                  }
                }
              });
              
              if (statements.length > 0) {
                statements.sort((a, b) => {
                  const dateA = a.date || '';
                  const dateB = b.date || '';
                  if (dateA !== dateB) return dateA.localeCompare(dateB);
                  return String(a.id).localeCompare(String(b.id));
                });
                
                let runningBalance = 0;
                statements = statements.map(s => {
                  runningBalance += (s.debit - s.credit);
                  return { ...s, balance: Math.round(runningBalance * 100) / 100 };
                });
                
                statements.reverse();
              }
              
              const financials = getDriverFinancials(driver, contracts, getTable('vouchers'), getTable('violations'), getTable('maintenance'), getTable('purchases'));
              responseData = { ...driver, contracts, statements, current_week_required: financials.net_balance, financials };
            }
          } else if (method === 'PUT') {
            if (driverIndex === -1) {
              status = 404;
              responseData = { error: 'Driver not found' };
            } else {
              drivers[driverIndex] = { id, ...body };
              setTable('drivers', drivers);
              logActivity(currentUsername, 'EDIT_DRIVER', `تم تعديل بيانات السائق رقم #${id}: [${drivers[driverIndex].name || ''}]`);
              responseData = { message: 'Driver updated successfully' };
            }
          } else if (method === 'DELETE') {
            if (driverIndex === -1) {
              status = 404;
              responseData = { error: 'Driver not found' };
            } else {
              const driverName = drivers[driverIndex].name || '';
              drivers.splice(driverIndex, 1);
              setTable('drivers', drivers);
              logActivity(currentUsername, 'DELETE_DRIVER', `تم حذف السائق رقم #${id} [${driverName}]`);
              responseData = { message: 'Deleted successfully' };
            }
          }
        }
        
        // GET /api/contracts
        else if (path === '/api/contracts' && method === 'GET') {
          const contracts = getTable('contracts');
          const drivers = getTable('drivers');
          const cars = getTable('cars');
          const allMaint = getTable('maintenance');
          const sysSettings = getSystemSettings();
          
          responseData = contracts.map(c => {
            const driver = drivers.find(d => d.id == c.driver_id);
            const car = cars.find(car => car.id == c.car_id);
            const quotaStats = car ? getCarOilQuotaStats(car, allMaint, sysSettings) : null;
            return {
              ...c,
              oil_change_quota: c.oil_change_quota !== undefined ? c.oil_change_quota : (quotaStats ? quotaStats.quota : sysSettings.default_oil_quota),
              oil_quota_display: quotaStats ? quotaStats.display : `0 من ${c.oil_change_quota || sysSettings.default_oil_quota}`,
              driver_name: driver ? driver.name : 'غير معروف',
              plate_number: car ? car.plate_number : 'غير معروف'
            };
          });
        }
        
        // POST /api/contracts
        else if (path === '/api/contracts' && method === 'POST') {
          const contracts = getTable('contracts');
          const cars = getTable('cars');
          const sysSettings = getSystemSettings();
          const nextId = contracts.length > 0 ? Math.max(...contracts.map(c => c.id)) + 1 : 1;
          const targetCarIdx = cars.findIndex(c => c.id == body.car_id);
          const resolvedQuota = (body.oil_change_quota !== undefined && body.oil_change_quota !== '' && !isNaN(parseInt(body.oil_change_quota, 10)))
            ? Math.max(0, parseInt(body.oil_change_quota, 10))
            : (targetCarIdx !== -1 && cars[targetCarIdx].oil_change_quota !== undefined ? cars[targetCarIdx].oil_change_quota : sysSettings.default_oil_quota);

          if (targetCarIdx !== -1 && body.oil_change_quota !== undefined && body.oil_change_quota !== '') {
            cars[targetCarIdx].oil_change_quota = resolvedQuota;
            setTable('cars', cars);
          }

          const newContract = { 
            id: nextId, 
            ...body, 
            oil_change_quota: resolvedQuota,
            rollover_count: 0, 
            last_rollover_date: body.start_date 
          };
          contracts.push(newContract);
          setTable('contracts', contracts);
          
          // Auto generate voucher
          const vouchers = getTable('vouchers');
          const nextVId = vouchers.length > 0 ? Math.max(...vouchers.map(v => v.id)) + 1 : 1;
          const vNumber = "V-" + Date.now();
          
          vouchers.push({
            id: nextVId,
            voucher_number: vNumber,
            voucher_type: "سند تسليم مركبة",
            auto_generated: 1,
            voucher_date: body.start_date,
            amount: 0,
            related_driver_id: parseInt(body.driver_id),
            related_car_id: parseInt(body.car_id),
            description: "سند تسليم مركبة تلقائي لتوقيع العقد",
            cash_amount: 0,
            network_amount: 0
          });
          setTable('vouchers', vouchers);
          
          logActivity(currentUsername, 'CREATE_CONTRACT', `تم إنشاء عقد تشغيل جديد رقم #${nextId} للسائق #${body.driver_id} والمركبة #${body.car_id}`);
          responseData = { message: 'تم اعتماد العقد وإنشاء السند بنجاح', id: nextId };
        }
        
        // DELETE /api/contracts/:id
        else if (path.startsWith('/api/contracts/') && method === 'DELETE') {
          const id = parseInt(path.split('/')[3]);
          const contracts = getTable('contracts');
          const index = contracts.findIndex(c => c.id === id);
          if (index !== -1) {
            contracts.splice(index, 1);
            setTable('contracts', contracts);
            logActivity(currentUsername, 'DELETE_CONTRACT', `تم حذف عقد التشغيل رقم #${id}`);
            responseData = { message: 'تم الحذف بنجاح' };
          } else {
            status = 404;
            responseData = { error: 'السجل غير موجود' };
          }
        }
        
        // GET /api/violations
        else if (path === '/api/violations' && method === 'GET') {
          responseData = getTable('violations').reverse();
        }
        
        // POST /api/violations
        else if (path === '/api/violations' && method === 'POST') {
          const violations = getTable('violations');
          const nextId = violations.length > 0 ? Math.max(...violations.map(v => v.id)) + 1 : 1;
          const newViolation = { id: nextId, ...body };
          violations.push(newViolation);
          setTable('violations', violations);
          logActivity(currentUsername, 'ADD_VIOLATION', `تم رصد مخالفة مرورية برقم #${nextId} للسائق #${body.driver_id || 'عام'} بقيمة ${body.amount || 0} ر.س`);
          responseData = { message: 'Violation added successfully', id: nextId };
        }
        
        // DELETE /api/violations/:id
        else if (path.startsWith('/api/violations/') && method === 'DELETE') {
          const id = parseInt(path.split('/')[3]);
          const violations = getTable('violations');
          const index = violations.findIndex(v => v.id === id);
          if (index !== -1) {
            violations.splice(index, 1);
            setTable('violations', violations);
            logActivity(currentUsername, 'DELETE_VIOLATION', `تم حذف المخالفة المرورية رقم #${id}`);
            responseData = { message: 'Deleted successfully' };
          } else {
            status = 404;
            responseData = { error: 'Record not found' };
          }
        }

        // ==========================================
        // OIL & FILTER INVENTORY API ENDPOINTS
        // ==========================================
        // GET /api/inventory
        else if (path === '/api/inventory' && method === 'GET') {
          const items = getTable('inventory_items');
          const itemTypeFilter = parsedUrl.searchParams.get('type');
          let resultItems = items.map(it => {
            const qty = parseFloat(it.quantity || 0);
            const minAlert = parseFloat(it.min_stock_alert !== undefined ? it.min_stock_alert : 5);
            return {
              ...it,
              quantity: qty,
              purchase_cost: parseFloat(it.purchase_cost || 0),
              sale_price: parseFloat(it.sale_price || 0),
              min_stock_alert: minAlert,
              item_type_label: it.item_type === 'oil' ? 'زيت محرك' : 'سيفون (فلتر زيت)',
              is_out_of_stock: qty <= 0,
              is_low_stock: qty > 0 && qty <= minAlert
            };
          });
          if (itemTypeFilter === 'oil' || itemTypeFilter === 'filter') {
            resultItems = resultItems.filter(it => it.item_type === itemTypeFilter);
          }
          responseData = resultItems;
        }

        // GET /api/inventory/transactions
        else if (path === '/api/inventory/transactions' && method === 'GET') {
          const txs = getTable('inventory_transactions');
          const items = getTable('inventory_items');
          const cars = getTable('cars');
          const drivers = getTable('drivers');

          responseData = txs.map(t => {
            const item = items.find(i => i.id == t.item_id);
            const car = cars.find(c => c.id == t.related_car_id);
            const driver = drivers.find(d => d.id == t.related_driver_id);
            return {
              ...t,
              item_name: t.item_name || (item ? item.item_name : 'صنف محذوف'),
              item_type: t.item_type || (item ? item.item_type : 'oil'),
              item_type_label: (t.item_type || (item ? item.item_type : 'oil')) === 'oil' ? 'زيت' : 'سيفون',
              car_label: car ? `${car.plate_number} - ${car.company} ${car.model}` : '—',
              driver_name: driver ? driver.name : '—'
            };
          }).reverse();
        }

        // POST /api/inventory (Create new inventory item + optional initial supply)
        else if (path === '/api/inventory' && method === 'POST') {
          const txResult = runInTransaction(() => {
            const items = getTable('inventory_items');
            const txs = getTable('inventory_transactions');
            const itemName = String(body.item_name || '').trim();
            const itemType = body.item_type === 'filter' ? 'filter' : (body.item_type === 'oil' ? 'oil' : '');

            if (!itemName) {
              throw new Error('يرجى إدخال اسم الصنف.');
            }
            if (!itemType) {
              throw new Error('يرجى تحديد نوع الصنف (زيت أو سيفون).');
            }

            const qty = parseFloat(body.quantity || 0);
            const purchaseCost = parseFloat(body.purchase_cost || 0);
            const salePrice = parseFloat(body.sale_price || 0);
            const minAlert = parseFloat(body.min_stock_alert !== undefined && body.min_stock_alert !== '' ? body.min_stock_alert : 5);

            if (isNaN(qty) || qty < 0) {
              throw new Error('لا يمكن أن تكون الكمية الواردة أقل من الصفر.');
            }
            if (isNaN(purchaseCost) || purchaseCost < 0 || isNaN(salePrice) || salePrice < 0) {
              throw new Error('يرجى إدخال تكلفة شراء وسعر احتساب صحيحين.');
            }

            const nextId = items.length > 0 ? Math.max(...items.map(i => i.id || 0)) + 1 : 1;
            const todayStr = formatLocalDate(new Date());
            const defaultUnit = itemType === 'oil' ? 'عبوة' : 'حبة';

            const newItem = {
              id: nextId,
              item_name: itemName,
              item_type: itemType,
              brand: String(body.brand || '').trim(),
              viscosity: String(body.viscosity || '').trim(),
              unit: String(body.unit || defaultUnit).trim(),
              quantity: parseFloat(qty.toFixed(2)),
              purchase_cost: parseFloat(purchaseCost.toFixed(2)),
              sale_price: parseFloat(salePrice.toFixed(2)),
              min_stock_alert: parseFloat(minAlert.toFixed(2)),
              notes: String(body.notes || '').trim(),
              created_at: todayStr,
              updated_at: todayStr
            };

            items.push(newItem);
            setTable('inventory_items', items);

            if (qty > 0) {
              const nextTxId = txs.length > 0 ? Math.max(...txs.map(t => t.id || 0)) + 1 : 1;
              txs.push({
                id: nextTxId,
                item_id: nextId,
                item_name: newItem.item_name,
                item_type: newItem.item_type,
                transaction_type: 'supply',
                transaction_type_label: 'توريد رصيد افتتاحي / وارد جديد',
                quantity: newItem.quantity,
                quantity_before: 0,
                quantity_after: newItem.quantity,
                unit_cost: newItem.purchase_cost,
                unit_sale_price: newItem.sale_price,
                supplier_name: String(body.supplier_name || '').trim(),
                reference_number: String(body.reference_number || '').trim(),
                notes: body.notes ? `توريد صنف جديد: ${body.notes}` : 'إضافة صنف جديد وتوريد كمية للمخزون',
                transaction_date: body.transaction_date || todayStr,
                created_by: currentUsername,
                created_at: new Date().toISOString()
              });
              setTable('inventory_transactions', txs);
            }

            return newItem;
          });

          if (txResult.success) {
            logActivity(currentUsername, 'ADD_INVENTORY', `تمت إضافة صنف مخزون جديد [${txResult.data.item_name}] بكمية (${txResult.data.quantity})`);
            responseData = { message: 'تمت إضافة الصنف وتوريد الكمية في المخزون بنجاح', item: txResult.data };
          } else {
            status = 400;
            responseData = { error: txResult.error };
          }
        }

        // POST /api/inventory/restock (Supply incoming quantity to existing item)
        else if (path === '/api/inventory/restock' && method === 'POST') {
          const txResult = runInTransaction(() => {
            const items = getTable('inventory_items');
            const txs = getTable('inventory_transactions');
            const itemId = parseInt(body.item_id, 10);
            const idx = items.findIndex(i => i.id === itemId);

            if (idx === -1) {
              throw new Error('الصنف المحدد غير موجود في المخزون.');
            }

            const addedQty = parseFloat(body.quantity || 0);
            if (isNaN(addedQty) || addedQty <= 0) {
              throw new Error('يرجى إدخال كمية توريد واردة صحيحة أكبر من الصفر.');
            }

            const item = items[idx];
            const qtyBefore = parseFloat(item.quantity || 0);
            const qtyAfter = parseFloat((qtyBefore + addedQty).toFixed(2));
            const todayStr = formatLocalDate(new Date());

            item.quantity = qtyAfter;
            if (body.purchase_cost !== undefined && body.purchase_cost !== '' && !isNaN(parseFloat(body.purchase_cost))) {
              item.purchase_cost = parseFloat(parseFloat(body.purchase_cost).toFixed(2));
            }
            if (body.sale_price !== undefined && body.sale_price !== '' && !isNaN(parseFloat(body.sale_price))) {
              item.sale_price = parseFloat(parseFloat(body.sale_price).toFixed(2));
            }
            if (body.min_stock_alert !== undefined && body.min_stock_alert !== '' && !isNaN(parseFloat(body.min_stock_alert))) {
              item.min_stock_alert = parseFloat(parseFloat(body.min_stock_alert).toFixed(2));
            }
            item.updated_at = todayStr;
            items[idx] = item;
            setTable('inventory_items', items);

            const nextTxId = txs.length > 0 ? Math.max(...txs.map(t => t.id || 0)) + 1 : 1;
            txs.push({
              id: nextTxId,
              item_id: item.id,
              item_name: item.item_name,
              item_type: item.item_type,
              transaction_type: 'supply',
              transaction_type_label: 'توريد كمية واردة للمخزون',
              quantity: addedQty,
              quantity_before: qtyBefore,
              quantity_after: qtyAfter,
              unit_cost: item.purchase_cost,
              unit_sale_price: item.sale_price,
              supplier_name: String(body.supplier_name || '').trim(),
              reference_number: String(body.reference_number || '').trim(),
              notes: String(body.notes || 'توريد كمية واردة إضافية للمخزون').trim(),
              transaction_date: body.transaction_date || todayStr,
              created_by: currentUsername,
              created_at: new Date().toISOString()
            });
            setTable('inventory_transactions', txs);

            return item;
          });

          if (txResult.success) {
            logActivity(currentUsername, 'RESTOCK_INVENTORY', `تم توريد كمية إضافية (${body.quantity}) للصنف [${txResult.data.item_name}] — الرصيد الجديد: ${txResult.data.quantity}`);
            responseData = { message: 'تم توريد الكمية وتحديث رصيد المخزون بنجاح', item: txResult.data };
          } else {
            status = 400;
            responseData = { error: txResult.error };
          }
        }

        // PUT /api/inventory/:id or DELETE /api/inventory/:id
        else if (path.startsWith('/api/inventory/') && path !== '/api/inventory/restock' && path !== '/api/inventory/transactions') {
          const id = parseInt(path.split('/')[3], 10);
          if (method === 'PUT') {
            const txResult = runInTransaction(() => {
              const items = getTable('inventory_items');
              const txs = getTable('inventory_transactions');
              const idx = items.findIndex(i => i.id === id);
              if (idx === -1) {
                throw new Error('الصنف غير موجود في المخزون.');
              }

              const oldItem = items[idx];
              const qtyBefore = parseFloat(oldItem.quantity || 0);
              const newQty = body.quantity !== undefined && body.quantity !== '' ? parseFloat(body.quantity) : qtyBefore;
              if (isNaN(newQty) || newQty < 0) {
                throw new Error('لا يمكن أن يكون الرصيد أقل من الصفر.');
              }

              const todayStr = formatLocalDate(new Date());
              const updatedItem = {
                ...oldItem,
                item_name: body.item_name !== undefined ? String(body.item_name).trim() : oldItem.item_name,
                item_type: (body.item_type === 'oil' || body.item_type === 'filter') ? body.item_type : oldItem.item_type,
                brand: body.brand !== undefined ? String(body.brand).trim() : (oldItem.brand || ''),
                viscosity: body.viscosity !== undefined ? String(body.viscosity).trim() : (oldItem.viscosity || ''),
                unit: body.unit !== undefined ? String(body.unit).trim() : (oldItem.unit || (oldItem.item_type === 'oil' ? 'عبوة' : 'حبة')),
                quantity: parseFloat(newQty.toFixed(2)),
                purchase_cost: body.purchase_cost !== undefined ? parseFloat(parseFloat(body.purchase_cost || 0).toFixed(2)) : oldItem.purchase_cost,
                sale_price: body.sale_price !== undefined ? parseFloat(parseFloat(body.sale_price || 0).toFixed(2)) : oldItem.sale_price,
                min_stock_alert: body.min_stock_alert !== undefined ? parseFloat(parseFloat(body.min_stock_alert || 0).toFixed(2)) : oldItem.min_stock_alert,
                notes: body.notes !== undefined ? String(body.notes).trim() : (oldItem.notes || ''),
                updated_at: todayStr
              };

              items[idx] = updatedItem;
              setTable('inventory_items', items);

              if (Math.abs(updatedItem.quantity - qtyBefore) > 0.001) {
                const nextTxId = txs.length > 0 ? Math.max(...txs.map(t => t.id || 0)) + 1 : 1;
                txs.push({
                  id: nextTxId,
                  item_id: updatedItem.id,
                  item_name: updatedItem.item_name,
                  item_type: updatedItem.item_type,
                  transaction_type: 'adjustment',
                  transaction_type_label: 'تعديل جردي مباشر للرصيد',
                  quantity: parseFloat((updatedItem.quantity - qtyBefore).toFixed(2)),
                  quantity_before: qtyBefore,
                  quantity_after: updatedItem.quantity,
                  unit_cost: updatedItem.purchase_cost,
                  unit_sale_price: updatedItem.sale_price,
                  notes: 'تعديل بيانات ورصيد الصنف من شاشة إدارة المخزون',
                  transaction_date: todayStr,
                  created_by: currentUsername,
                  created_at: new Date().toISOString()
                });
                setTable('inventory_transactions', txs);
              }

              return updatedItem;
            });

            if (txResult.success) {
              logActivity(currentUsername, 'EDIT_INVENTORY', `تم تحديث بيانات صنف المخزون رقم #${id} [${txResult.data.item_name}]`);
              responseData = { message: 'تم تحديث بيانات الصنف بنجاح', item: txResult.data };
            } else {
              status = 400;
              responseData = { error: txResult.error };
            }
          } else if (method === 'DELETE') {
            const items = getTable('inventory_items');
            const idx = items.findIndex(i => i.id === id);
            if (idx === -1) {
              status = 404;
              responseData = { error: 'الصنف غير موجود في المخزون' };
            } else {
              const deletedName = items[idx].item_name;
              items.splice(idx, 1);
              setTable('inventory_items', items);
              logActivity(currentUsername, 'DELETE_INVENTORY', `تم حذف صنف المخزون رقم #${id} [${deletedName}]`);
              responseData = { message: 'تم حذف الصنف من المخزون بنجاح' };
            }
          }
        }

        // GET /api/maintenance
        else if (path === '/api/maintenance' && method === 'GET') {
          const maintenance = getTable('maintenance');
          const cars = getTable('cars');
          const drivers = getTable('drivers');
          const contracts = getTable('contracts');

          responseData = maintenance.map(m => {
            const car = cars.find(c => c.id == m.car_id);
            let driver = m.driver_id ? drivers.find(d => d.id == m.driver_id) : null;
            if (!driver && car) {
              const relContract = contracts.filter(c => c.car_id == car.id).pop();
              if (relContract) driver = drivers.find(d => d.id == relContract.driver_id);
              else if (Array.isArray(car.assigned_driver_ids) && car.assigned_driver_ids.length > 0) {
                driver = drivers.find(d => d.id == car.assigned_driver_ids[0]);
              }
            }
            return {
              ...m,
              plate_number: car ? car.plate_number : 'غير معروفة',
              car_label: car ? `${car.plate_number} - ${car.company} ${car.model}` : `مركبة #${m.car_id}`,
              driver_name: driver ? driver.name : 'غير محدد'
            };
          }).reverse();
        }
        
        // POST /api/maintenance (Transactional with Quota Counter, Automatic Debt & Inventory Deduction)
        else if (path === '/api/maintenance' && method === 'POST') {
          const txResult = runInTransaction(() => {
            const maintenance = getTable('maintenance');
            const cars = getTable('cars');
            const contracts = getTable('contracts');
            const drivers = getTable('drivers');
            const inventoryItems = getTable('inventory_items');
            const inventoryTxs = getTable('inventory_transactions');
            const sysSettings = getSystemSettings();

            const carId = parseInt(body.car_id, 10);
            const car = cars.find(c => c.id === carId);
            if (!car) {
              throw new Error('يرجى اختيار مركبة صحيحة مسجلة في النظام.');
            }

            // Resolve linked driver (explicit -> active contract -> car assigned driver)
            let driverId = body.driver_id ? parseInt(body.driver_id, 10) : null;
            if (!driverId) {
              const carContracts = contracts.filter(c => c.car_id === carId);
              if (carContracts.length > 0) {
                driverId = parseInt(carContracts[carContracts.length - 1].driver_id, 10);
              } else if (Array.isArray(car.assigned_driver_ids) && car.assigned_driver_ids.length > 0) {
                driverId = parseInt(car.assigned_driver_ids[0], 10);
              }
            }

            const hasOilChange = Boolean(body.oil_change);
            const hasFilterChange = Boolean(body.filter_change);
            const isOilOrFilterOp = hasOilChange || hasFilterChange;
            const maintDate = body.maintenance_date || formatLocalDate(new Date());

            // 1. Validate & deduct inventory automatically for Oil & Filter
            const inventoryDeductions = [];
            let invPurchaseCostTotal = 0;
            let invSalePriceTotal = 0;
            const consumedLabels = [];

            if (hasOilChange) {
              if (!body.oil_item_id) {
                throw new Error('يرجى اختيار صنف الزيت من قائمة المخزون لإتمام عملية تغيير الزيت وخصم الكمية تلقائياً.');
              }
              const oilIdx = inventoryItems.findIndex(i => i.id == body.oil_item_id && i.item_type === 'oil');
              if (oilIdx === -1) {
                throw new Error('صنف الزيت المختار غير موجود في المخزون.');
              }
              const oilItem = inventoryItems[oilIdx];
              const availOil = parseFloat(oilItem.quantity || 0);
              const reqOilQty = parseFloat(body.oil_quantity || 1);

              if (availOil <= 0) {
                throw new Error(`عذراً، لا يمكن إتمام عملية الصيانة: رصيد صنف الزيت المختار (${oilItem.item_name}) يساوي صفراً وقد نفدت الكمية من المخزون.`);
              }
              if (reqOilQty <= 0) {
                throw new Error('يرجى تحديد كمية زيت صحيحة أكبر من الصفر.');
              }
              if (availOil < reqOilQty) {
                throw new Error(`عذراً، الكمية المطلوبة من الزيت (${reqOilQty}) تتجاوز الرصيد المتاح حالياً في المخزون (${availOil}).`);
              }

              const afterOil = parseFloat((availOil - reqOilQty).toFixed(2));
              oilItem.quantity = afterOil;
              oilItem.updated_at = maintDate;
              inventoryItems[oilIdx] = oilItem;

              invPurchaseCostTotal += parseFloat((parseFloat(oilItem.purchase_cost || 0) * reqOilQty).toFixed(2));
              invSalePriceTotal += parseFloat((parseFloat(oilItem.sale_price || 0) * reqOilQty).toFixed(2));
              consumedLabels.push(`زيت: ${oilItem.item_name} (الكمية: ${reqOilQty})`);
              inventoryDeductions.push({
                item_id: oilItem.id,
                item_name: oilItem.item_name,
                item_type: 'oil',
                quantity: reqOilQty,
                qty_before: availOil,
                qty_after: afterOil,
                unit_cost: parseFloat(oilItem.purchase_cost || 0),
                unit_sale_price: parseFloat(oilItem.sale_price || 0)
              });
            }

            if (hasFilterChange) {
              if (!body.filter_item_id) {
                throw new Error('يرجى اختيار صنف السيفون (فلتر الزيت) من قائمة المخزون لإتمام العملية وخصم الكمية تلقائياً.');
              }
              const filterIdx = inventoryItems.findIndex(i => i.id == body.filter_item_id && i.item_type === 'filter');
              if (filterIdx === -1) {
                throw new Error('صنف السيفون المختار غير موجود في المخزون.');
              }
              const filterItem = inventoryItems[filterIdx];
              const availFilter = parseFloat(filterItem.quantity || 0);
              const reqFilterQty = parseFloat(body.filter_quantity || 1);

              if (availFilter <= 0) {
                throw new Error(`عذراً، لا يمكن إتمام عملية الصيانة: رصيد صنف السيفون المختار (${filterItem.item_name}) يساوي صفراً وقد نفدت الكمية من المخزون.`);
              }
              if (reqFilterQty <= 0) {
                throw new Error('يرجى تحديد كمية سيفون صحيحة أكبر من الصفر.');
              }
              if (availFilter < reqFilterQty) {
                throw new Error(`عذراً، الكمية المطلوبة من السيفون (${reqFilterQty}) تتجاوز الرصيد المتاح حالياً في المخزون (${availFilter}).`);
              }

              const afterFilter = parseFloat((availFilter - reqFilterQty).toFixed(2));
              filterItem.quantity = afterFilter;
              filterItem.updated_at = maintDate;
              inventoryItems[filterIdx] = filterItem;

              invPurchaseCostTotal += parseFloat((parseFloat(filterItem.purchase_cost || 0) * reqFilterQty).toFixed(2));
              invSalePriceTotal += parseFloat((parseFloat(filterItem.sale_price || 0) * reqFilterQty).toFixed(2));
              consumedLabels.push(`سيفون: ${filterItem.item_name} (الكمية: ${reqFilterQty})`);
              inventoryDeductions.push({
                item_id: filterItem.id,
                item_name: filterItem.item_name,
                item_type: 'filter',
                quantity: reqFilterQty,
                qty_before: availFilter,
                qty_after: afterFilter,
                unit_cost: parseFloat(filterItem.purchase_cost || 0),
                unit_sale_price: parseFloat(filterItem.sale_price || 0)
              });
            }

            // 2. Calculate Oil & Filter Maintenance Quota & Automatic Driver Debt
            const quotaStats = getCarOilQuotaStats(car, maintenance, sysSettings);
            let quotaSequence = null;
            let quotaLimit = quotaStats.quota;
            let quotaStatus = 'not_applicable';
            let quotaStatusLabel = 'صيانة عامة';
            let isQuotaExceeded = false;

            const laborCost = parseFloat(body.labor_cost || 0);
            let finalPartsCost = body.cost !== undefined && parseFloat(body.cost) > 0
              ? parseFloat(body.cost)
              : parseFloat(invPurchaseCostTotal.toFixed(2));
            let finalAmountFromDriver = parseFloat(body.amount_from_driver || 0);
            let finalDeductedFromWeekly = parseFloat(body.deducted_from_weekly || 0);

            if (isOilOrFilterOp) {
              quotaSequence = quotaStats.used + 1;
              quotaLimit = quotaStats.quota;

              if (quotaSequence > quotaLimit) {
                isQuotaExceeded = true;
                quotaStatus = 'exceeded';
                quotaStatusLabel = 'تجاوز الحصة - على حساب السائق/العميل';

                if (!driverId) {
                  throw new Error('هذه المركبة تجاوزت الحصة المجانية لتغيير الزيت والسيفون، يرجى تحديد السائق أو المستأجر المرتبط بالمركبة لتسجيل التكلفة كمديونية على حسابه المالي.');
                }

                const calculatedDebt = parseFloat((invSalePriceTotal + laborCost).toFixed(2));
                const fallbackDebt = parseFloat((finalPartsCost + laborCost).toFixed(2));
                const autoDebt = calculatedDebt > 0 ? calculatedDebt : fallbackDebt;

                if (!finalAmountFromDriver || finalAmountFromDriver <= 0) {
                  finalAmountFromDriver = autoDebt;
                }
                finalDeductedFromWeekly = 0;
              } else {
                isQuotaExceeded = false;
                quotaStatus = 'included';
                quotaStatusLabel = 'ضمن الحصة المشمولة';
              }
            }

            const nextId = maintenance.length > 0 ? Math.max(...maintenance.map(m => m.id || 0)) + 1 : 1;

            let autoDescParts = [];
            if (body.description && String(body.description).trim()) {
              autoDescParts.push(String(body.description).trim());
            }
            if (consumedLabels.length > 0) {
              autoDescParts.push(consumedLabels.join(' + '));
            }
            if (isOilOrFilterOp) {
              autoDescParts.push(`العداد: ${quotaSequence} من ${quotaLimit} (${quotaStatusLabel})`);
            }
            const finalDescription = autoDescParts.join(' — ') || 'صيانة دورية للمركبة';

            const newMaint = {
              id: nextId,
              car_id: carId,
              driver_id: driverId || null,
              kilometers: parseInt(body.kilometers || 0, 10),
              oil_change: hasOilChange ? 1 : 0,
              filter_change: hasFilterChange ? 1 : 0,
              oil_item_id: hasOilChange && body.oil_item_id ? parseInt(body.oil_item_id, 10) : null,
              oil_quantity: hasOilChange ? parseFloat(body.oil_quantity || 1) : 0,
              filter_item_id: hasFilterChange && body.filter_item_id ? parseInt(body.filter_item_id, 10) : null,
              filter_quantity: hasFilterChange ? parseFloat(body.filter_quantity || 1) : 0,
              inventory_deductions: inventoryDeductions,
              quota_sequence: quotaSequence,
              quota_limit: quotaLimit,
              quota_status: quotaStatus,
              quota_status_label: quotaStatusLabel,
              cost: finalPartsCost,
              labor_cost: laborCost,
              amount_from_driver: finalAmountFromDriver,
              deducted_from_weekly: finalDeductedFromWeekly,
              description: finalDescription,
              maintenance_date: maintDate
            };

            maintenance.push(newMaint);
            setTable('maintenance', maintenance);

            if (inventoryDeductions.length > 0) {
              setTable('inventory_items', inventoryItems);
              let nextTxId = inventoryTxs.length > 0 ? Math.max(...inventoryTxs.map(t => t.id || 0)) + 1 : 1;
              inventoryDeductions.forEach(ded => {
                inventoryTxs.push({
                  id: nextTxId++,
                  item_id: ded.item_id,
                  item_name: ded.item_name,
                  item_type: ded.item_type,
                  transaction_type: 'maintenance_deduction',
                  transaction_type_label: isQuotaExceeded
                    ? 'صرف صيانة تلقائي (تجاوز الحصة - مديونية على السائق)'
                    : 'صرف صيانة تلقائي (ضمن الحصة المشمولة للمركبة)',
                  quantity: ded.quantity,
                  quantity_before: ded.qty_before,
                  quantity_after: ded.qty_after,
                  unit_cost: ded.unit_cost,
                  unit_sale_price: ded.unit_sale_price,
                  related_maintenance_id: nextId,
                  related_car_id: carId,
                  related_driver_id: driverId || null,
                  notes: `خصم تلقائي لصيانة المركبة (${car.plate_number}) — التغيير ${quotaSequence} من ${quotaLimit}`,
                  transaction_date: maintDate,
                  created_by: currentUsername,
                  created_at: new Date().toISOString()
                });
              });
              setTable('inventory_transactions', inventoryTxs);
            }

            const driverObj = driverId ? drivers.find(d => d.id === driverId) : null;
            return {
              maintenance: newMaint,
              car_plate: car.plate_number,
              driver_name: driverObj ? driverObj.name : null,
              is_quota_exceeded: isQuotaExceeded,
              quota_display: isOilOrFilterOp ? `${quotaSequence} من ${quotaLimit}` : null
            };
          });

          if (txResult.success) {
            const d = txResult.data;
            const m = d.maintenance;
            const logMsg = d.is_quota_exceeded
              ? `تم تسجيل تغيير زيت وسيفون للمركبة [${d.car_plate}] (${d.quota_display} - تجاوز الحصة) وقيد مديونية بقيمة ${m.amount_from_driver} ر.س على السائق [${d.driver_name || m.driver_id}]`
              : `تم تسجيل عملية صيانة للمركبة [${d.car_plate}]${d.quota_display ? ` (عداد الحصة: ${d.quota_display})` : ''} بتكلفة ${m.cost || 0} ر.س`;
            logActivity(currentUsername, 'ADD_MAINTENANCE', logMsg);
            responseData = {
              message: d.is_quota_exceeded
                ? `تم حفظ العملية وتحديث العداد (${d.quota_display}) وتسجيل مديونية بمبلغ ${m.amount_from_driver} ريال على حساب السائق (${d.driver_name || ''}) وخصم الأصناف من المخزون.`
                : `تم حفظ عملية الصيانة بنجاح${d.quota_display ? ` وتحديث عداد المركبة (${d.quota_display})` : ''} وخصم الكمية من المخزون.`,
              id: m.id,
              ...d
            };
          } else {
            status = 400;
            responseData = { error: txResult.error };
          }
        }
        
        // DELETE /api/maintenance/:id (Transactional with Inventory Restoration)
        else if (path.startsWith('/api/maintenance/') && method === 'DELETE') {
          const id = parseInt(path.split('/')[3], 10);
          const txResult = runInTransaction(() => {
            const maintenance = getTable('maintenance');
            const index = maintenance.findIndex(m => m.id === id);
            if (index === -1) {
              throw new Error('سجل الصيانة غير موجود');
            }
            const targetMaint = maintenance[index];
            if (Array.isArray(targetMaint.inventory_deductions) && targetMaint.inventory_deductions.length > 0) {
              const items = getTable('inventory_items');
              const txs = getTable('inventory_transactions');
              let nextTxId = txs.length > 0 ? Math.max(...txs.map(t => t.id || 0)) + 1 : 1;
              const todayStr = formatLocalDate(new Date());

              targetMaint.inventory_deductions.forEach(ded => {
                const itemIdx = items.findIndex(i => i.id == ded.item_id);
                if (itemIdx !== -1) {
                  const before = parseFloat(items[itemIdx].quantity || 0);
                  const restored = parseFloat((before + parseFloat(ded.quantity || 0)).toFixed(2));
                  items[itemIdx].quantity = restored;
                  items[itemIdx].updated_at = todayStr;

                  txs.push({
                    id: nextTxId++,
                    item_id: items[itemIdx].id,
                    item_name: items[itemIdx].item_name,
                    item_type: items[itemIdx].item_type,
                    transaction_type: 'reversal',
                    transaction_type_label: 'استرجاع تلقائي للمخزون (حذف صيانة)',
                    quantity: parseFloat(ded.quantity || 0),
                    quantity_before: before,
                    quantity_after: restored,
                    unit_cost: ded.unit_cost || items[itemIdx].purchase_cost,
                    unit_sale_price: ded.unit_sale_price || items[itemIdx].sale_price,
                    related_maintenance_id: id,
                    related_car_id: targetMaint.car_id,
                    related_driver_id: targetMaint.driver_id || null,
                    notes: `إعادة الكمية للمخزون إثر حذف سجل الصيانة رقم #${id}`,
                    transaction_date: todayStr,
                    created_by: currentUsername,
                    created_at: new Date().toISOString()
                  });
                }
              });

              setTable('inventory_items', items);
              setTable('inventory_transactions', txs);
            }

            maintenance.splice(index, 1);
            setTable('maintenance', maintenance);
            return targetMaint;
          });

          if (txResult.success) {
            logActivity(currentUsername, 'DELETE_MAINTENANCE', `تم حذف سجل الصيانة رقم #${id} وتحديث عداد الحصة والرصيد المخزني والمالي تلقائياً`);
            responseData = { message: 'تم حذف سجل الصيانة واسترجاع المخزون وتحديث العداد بنجاح' };
          } else {
            status = 404;
            responseData = { error: txResult.error };
          }
        }
        
        // POST /api/car_documents
        else if (path === '/api/car_documents' && method === 'POST') {
          const documents = getTable('car_documents');
          const nextId = documents.length > 0 ? Math.max(...documents.map(d => d.id)) + 1 : 1;
          const newDoc = { id: nextId, ...body };
          documents.push(newDoc);
          setTable('car_documents', documents);
          responseData = { id: nextId };
        }
        
        // DELETE /api/car_documents/:id
        else if (path.startsWith('/api/car_documents/') && method === 'DELETE') {
          const id = parseInt(path.split('/')[3]);
          const documents = getTable('car_documents');
          const index = documents.findIndex(d => d.id === id);
          if (index !== -1) {
            documents.splice(index, 1);
            setTable('car_documents', documents);
            responseData = { message: 'Deleted successfully' };
          } else {
            status = 404;
            responseData = { error: 'Record not found' };
          }
        }
        
        // GET /api/vouchers
        else if (path === '/api/vouchers' && method === 'GET') {
          const vouchers = getTable('vouchers');
          const invoices = getTable('invoices');
          
          responseData = vouchers.map(v => {
            const inv = invoices.find(i => i.voucher_id === v.id);
            return {
              ...v,
              invoice_id: inv ? inv.id : null
            };
          }).reverse();
        }
        
        // GET /api/vouchers/:id
        else if (path.startsWith('/api/vouchers/') && !path.endsWith('/convert-to-invoice') && method === 'GET') {
          const id = parseInt(path.split('/')[3]);
          const vouchers = getTable('vouchers');
          const voucher = vouchers.find(v => v.id === id);
          
          if (!voucher) {
            status = 404;
            responseData = { error: 'Voucher not found' };
          } else {
            const driver = getTable('drivers').find(d => d.id == voucher.related_driver_id);
            const car = getTable('cars').find(c => c.id == voucher.related_car_id);
            
            const detailedVoucher = {
              ...voucher,
              driver_name: driver ? driver.name : null,
              driver_national_id: driver ? driver.national_id : null,
              driver_phone: driver ? driver.phone : null,
              plate_number: car ? car.plate_number : null,
              car_company: car ? car.company : null,
              car_model: car ? car.model : null,
              car_year: car ? car.year : null,
              car_color: car ? car.color : null
            };
            
            if (voucher.voucher_type === 'سند تسليم مركبة' && voucher.related_driver_id && voucher.related_car_id) {
              const contract = getTable('contracts').find(c => c.driver_id == voucher.related_driver_id && c.car_id == voucher.related_car_id);
              if (contract) detailedVoucher.contract = contract;
            }
            responseData = detailedVoucher;
          }
        }
        
        // POST /api/vouchers
        else if (path === '/api/vouchers' && method === 'POST') {
          const vouchers = getTable('vouchers');
          const nextId = vouchers.length > 0 ? Math.max(...vouchers.map(v => v.id)) + 1 : 1;
          const vNumber = "V-" + Date.now();
          
          let cash_amount = parseFloat(body.cash_amount || 0);
          let network_amount = parseFloat(body.network_amount || 0);
          
          if (cash_amount === 0 && network_amount === 0 && body.amount) {
            const amt = parseFloat(body.amount || 0);
            if (body.payment_method === 'شبكة') {
              network_amount = amt;
            } else {
              cash_amount = amt;
            }
          }
          
          const totalAmount = cash_amount + network_amount;
          
          const newVoucher = {
            id: nextId,
            voucher_number: vNumber,
            voucher_type: body.voucher_type,
            auto_generated: 0,
            voucher_date: body.voucher_date,
            amount: totalAmount,
            related_driver_id: body.related_driver_id ? parseInt(body.related_driver_id) : null,
            related_car_id: body.related_car_id ? parseInt(body.related_car_id) : null,
            description: body.description || '',
            cash_amount,
            network_amount
          };
          vouchers.push(newVoucher);
          setTable('vouchers', vouchers);
          logActivity(currentUsername, 'CREATE_VOUCHER', `تم إنشاء سند [${newVoucher.voucher_type}] رقم #${newVoucher.voucher_number} بقيمة ${totalAmount} ر.س`);
          responseData = { id: nextId };
        }
        
        // POST /api/contracts/:id/rollover
        else if (path.startsWith('/api/contracts/') && path.endsWith('/rollover') && method === 'POST') {
          const contractId = parseInt(path.split('/')[3]);
          const contracts = getTable('contracts');
          const contractIndex = contracts.findIndex(c => c.id === contractId);
          if (contractIndex === -1) {
            status = 404;
            responseData = { error: 'العقد غير موجود' };
          } else {
            const contract = contracts[contractIndex];
            const currentWeeks = getContractWeeksCount(contract);
            contract.rollover_count = Math.max(parseInt(contract.rollover_count || 0), currentWeeks);
            const fridayDates = getContractFridayDates(contract, contract.rollover_count + 1);
            contract.last_rollover_date = fridayDates[fridayDates.length - 1] || formatLocalDate(new Date());
            contracts[contractIndex] = contract;
            setTable('contracts', contracts);
            responseData = { message: 'تم ترحيل وفتح الدورة الأسبوعية الجديدة بنجاح', week_number: contract.rollover_count + 1 };
          }
        }

        // POST /api/recurring-billing/process
        else if (path === '/api/recurring-billing/process' && method === 'POST') {
          const contracts = getTable('contracts');
          let updatedCount = 0;
          contracts.forEach(c => {
            const autoWeeks = getContractWeeksCount(c);
            if (autoWeeks > (c.rollover_count || 0) + 1) {
              c.rollover_count = autoWeeks - 1;
              updatedCount++;
            }
          });
          setTable('contracts', contracts);
          // Also run cleanup and alignment to keep weekly dues strictly synchronized to Fridays
          const stats = cleanAndAlignWeeklyDeliveries();
          responseData = { message: 'تم تحديث وأتمتة الاستحقاق الأسبوعي بنجاح', updated_contracts: updatedCount, ...stats };
        }
        
        // GET /api/purchases
        else if (path === '/api/purchases' && method === 'GET') {
          const purchases = getTable('purchases');
          const purchaseItems = getTable('purchase_items');
          const drivers = getTable('drivers');
          const cars = getTable('cars');
          
          responseData = purchases.map(p => {
            const driver = drivers.find(d => d.id == p.driver_id);
            const car = cars.find(c => c.id == p.car_id);
            const items = purchaseItems.filter(it => it.purchase_id === p.id || it.invoice_id === p.id);
            const grandTotal = parseFloat(p.grand_total || p.total_amount || 0);
            const isCompany = p.expense_category === 'company' || (!p.driver_id && !p.car_id);

            return {
              ...p,
              grand_total: grandTotal,
              total_amount: grandTotal,
              items: items,
              items_count: items.length,
              driver_name: driver ? driver.name : (isCompany ? '🏢 مصروف مؤسسة عام' : 'غير مرتبط'),
              plate_number: car ? car.plate_number : '—'
            };
          }).reverse();
        }

        // GET /api/purchases/:id
        else if (path.startsWith('/api/purchases/') && method === 'GET' && !path.includes('/items')) {
          const id = parseInt(path.split('/')[3]);
          const purchases = getTable('purchases');
          const p = purchases.find(item => item.id === id);
          if (!p) {
            status = 404;
            responseData = { error: 'فاتورة المشتريات غير موجودة' };
          } else {
            const purchaseItems = getTable('purchase_items');
            const driver = getTable('drivers').find(d => d.id == p.driver_id);
            const car = getTable('cars').find(c => c.id == p.car_id);
            const items = purchaseItems.filter(it => it.purchase_id === id || it.invoice_id === id);
            const isCompany = p.expense_category === 'company' || (!p.driver_id && !p.car_id);

            responseData = {
              ...p,
              grand_total: parseFloat(p.grand_total || p.total_amount || 0),
              total_amount: parseFloat(p.grand_total || p.total_amount || 0),
              items,
              driver_name: driver ? driver.name : (isCompany ? '🏢 مصروف مؤسسة عام' : 'غير مرتبط'),
              plate_number: car ? car.plate_number : '—'
            };
          }
        }
        
        // POST /api/purchases (Multi-item transactional architecture)
        else if (path === '/api/purchases' && method === 'POST') {
          const txResult = runInTransaction(() => {
            const purchases = getTable('purchases');
            const purchaseItems = getTable('purchase_items');
            const nextId = purchases.length > 0 ? Math.max(...purchases.map(p => p.id)) + 1 : 1;

            let itemsList = Array.isArray(body.items) && body.items.length > 0 ? body.items : null;
            let grandTotal = 0;

            if (itemsList) {
              itemsList = itemsList.map(it => {
                const qty = parseFloat(it.quantity || 1);
                const price = parseFloat(it.unit_price || 0);
                const lineTotal = parseFloat((qty * price).toFixed(2));
                grandTotal += lineTotal;
                return {
                  description: (it.description || it.product_name || 'بند مشتريات').trim(),
                  quantity: qty,
                  unit_price: price,
                  line_total: lineTotal
                };
              });
              grandTotal = parseFloat(grandTotal.toFixed(2));
            } else {
              grandTotal = parseFloat(body.total_amount || body.grand_total || 0);
              itemsList = [{
                description: (body.product_name || 'بند مشتريات رئيسي').trim(),
                quantity: 1,
                unit_price: grandTotal,
                line_total: grandTotal
              }];
            }

            if (grandTotal <= 0) {
              throw new Error('يجب أن يكون إجمالي فاتورة المشتريات أكبر من الصفر.');
            }

            const isCompanyExpense = body.expense_category === 'company' || (!body.driver_id && !body.car_id);
            const driverId = body.driver_id ? parseInt(body.driver_id) : null;
            const carId = body.car_id ? parseInt(body.car_id) : null;

            const driverPaid = isCompanyExpense ? 0 : parseFloat(body.driver_paid_amount || 0);
            const debtCharge = isCompanyExpense ? 0 : parseFloat(body.debt_charge_amount || 0);
            const reimbursement = isCompanyExpense ? 0 : parseFloat(body.reimbursement_amount || 0);

            if (!isCompanyExpense) {
              if ((driverPaid + debtCharge) > grandTotal + 0.01) {
                throw new Error('مجموع (المبلغ المدفوع من السائق + الدين المقيد) لا يمكن أن يكون أكبر من المبلغ الكلي للفاتورة.');
              }
              if (reimbursement > driverPaid + 0.01) {
                throw new Error('لا يمكن أن يكون مبلغ التعويض أكبر من المبلغ الفعلي الذي دفعه السائق.');
              }
            }

            const productSummary = itemsList.map(it => it.description).join('، ');

            const newPurchase = {
              id: nextId,
              invoice_number: body.invoice_number || ('PINV-' + Date.now()),
              vendor_name: body.vendor_name || 'مورد عام / محلي',
              vendor_id: body.vendor_id || null,
              driver_id: driverId,
              car_id: carId,
              expense_category: isCompanyExpense ? 'company' : 'driver',
              expense_category_title: isCompanyExpense ? 'مصاريف المؤسسة العامة / مشتريات إدارية' : 'مشتريات تشغيلية لسائق/مركبة',
              invoice_date: body.invoice_date || new Date().toISOString().split('T')[0],
              product_name: productSummary || body.product_name,
              total_amount: grandTotal,
              grand_total: grandTotal,
              driver_paid_amount: driverPaid,
              reimbursement_amount: reimbursement,
              debt_charge_amount: debtCharge,
              settlement_type: isCompanyExpense ? 'company_expense' : (body.settlement_type || (debtCharge > 0 ? 'debt' : 'reimbursement')),
              status: 'مكتملة',
              created_at: new Date().toISOString()
            };

            purchases.push(newPurchase);
            setTable('purchases', purchases);

            // Backfill and create child line-items in purchase_items
            let nextItemId = purchaseItems.length > 0 ? Math.max(...purchaseItems.map(it => it.id)) + 1 : 1;
            itemsList.forEach(it => {
              purchaseItems.push({
                id: nextItemId++,
                purchase_id: nextId,
                invoice_id: nextId,
                description: it.description,
                quantity: it.quantity,
                unit_price: it.unit_price,
                line_total: it.line_total,
                created_at: newPurchase.invoice_date
              });
            });
            setTable('purchase_items', purchaseItems);

            return { id: nextId, invoice_number: newPurchase.invoice_number, items_count: itemsList.length };
          });

          if (txResult.success) {
            logActivity(currentUsername, 'ADD_EXPENSE', `تم تسجيل فاتورة مشتريات/مصروف برقم #${txResult.data.invoice_number || txResult.data.id} بقيمة إجمالية ${body.total_amount || 0} ر.س`);
            responseData = { message: 'تم تسجيل فاتورة المشتريات متعددة البنود بنجاح', ...txResult.data };
          } else {
            status = 400;
            responseData = { error: txResult.error };
          }
        }
        
        // PUT /api/purchases/:id (Multi-item transactional update)
        else if (path.startsWith('/api/purchases/') && method === 'PUT') {
          const id = parseInt(path.split('/')[3]);
          const txResult = runInTransaction(() => {
            const purchases = getTable('purchases');
            const purchaseItems = getTable('purchase_items');
            const index = purchases.findIndex(p => p.id === id);
            if (index === -1) {
              throw new Error('فاتورة المشتريات غير موجودة');
            }

            let itemsList = Array.isArray(body.items) && body.items.length > 0 ? body.items : null;
            let grandTotal = 0;

            if (itemsList) {
              itemsList = itemsList.map(it => {
                const qty = parseFloat(it.quantity || 1);
                const price = parseFloat(it.unit_price || 0);
                const lineTotal = parseFloat((qty * price).toFixed(2));
                grandTotal += lineTotal;
                return {
                  description: (it.description || it.product_name || 'بند مشتريات').trim(),
                  quantity: qty,
                  unit_price: price,
                  line_total: lineTotal
                };
              });
              grandTotal = parseFloat(grandTotal.toFixed(2));
            } else {
              grandTotal = parseFloat(body.total_amount || body.grand_total || 0);
              itemsList = [{
                description: (body.product_name || 'بند مشتريات رئيسي').trim(),
                quantity: 1,
                unit_price: grandTotal,
                line_total: grandTotal
              }];
            }

            if (grandTotal <= 0) {
              throw new Error('يجب أن يكون إجمالي فاتورة المشتريات أكبر من الصفر.');
            }

            const isCompanyExpense = body.expense_category === 'company' || (!body.driver_id && !body.car_id);
            const driverId = body.driver_id ? parseInt(body.driver_id) : null;
            const carId = body.car_id ? parseInt(body.car_id) : null;

            const driverPaid = isCompanyExpense ? 0 : parseFloat(body.driver_paid_amount || 0);
            const debtCharge = isCompanyExpense ? 0 : parseFloat(body.debt_charge_amount || 0);
            const reimbursement = isCompanyExpense ? 0 : parseFloat(body.reimbursement_amount || 0);

            if (!isCompanyExpense) {
              if ((driverPaid + debtCharge) > grandTotal + 0.01) {
                throw new Error('مجموع (المبلغ المدفوع من السائق + الدين المقيد) لا يمكن أن يكون أكبر من المبلغ الكلي للفاتورة.');
              }
              if (reimbursement > driverPaid + 0.01) {
                throw new Error('لا يمكن أن يكون مبلغ التعويض أكبر من المبلغ الفعلي الذي دفعه السائق.');
              }
            }

            const productSummary = itemsList.map(it => it.description).join('، ');

            const updatedPurchase = {
              ...purchases[index],
              invoice_number: body.invoice_number || purchases[index].invoice_number || ('PINV-' + id),
              vendor_name: body.vendor_name || purchases[index].vendor_name || 'مورد عام / محلي',
              vendor_id: body.vendor_id || purchases[index].vendor_id || null,
              driver_id: driverId,
              car_id: carId,
              expense_category: isCompanyExpense ? 'company' : (body.expense_category || purchases[index].expense_category || 'driver'),
              expense_category_title: isCompanyExpense ? 'مصاريف المؤسسة العامة / مشتريات إدارية' : 'مشتريات تشغيلية لسائق/مركبة',
              invoice_date: body.invoice_date || purchases[index].invoice_date,
              product_name: productSummary || body.product_name,
              total_amount: grandTotal,
              grand_total: grandTotal,
              driver_paid_amount: driverPaid,
              reimbursement_amount: reimbursement,
              debt_charge_amount: debtCharge,
              settlement_type: isCompanyExpense ? 'company_expense' : (body.settlement_type || purchases[index].settlement_type || (debtCharge > 0 ? 'debt' : 'reimbursement'))
            };

            purchases[index] = updatedPurchase;
            setTable('purchases', purchases);

            // Re-sync items in purchase_items
            const remainingItems = purchaseItems.filter(it => it.purchase_id !== id && it.invoice_id !== id);
            let nextItemId = remainingItems.length > 0 ? Math.max(...remainingItems.map(it => it.id)) + 1 : 1;
            itemsList.forEach(it => {
              remainingItems.push({
                id: nextItemId++,
                purchase_id: id,
                invoice_id: id,
                description: it.description,
                quantity: it.quantity,
                unit_price: it.unit_price,
                line_total: it.line_total,
                created_at: updatedPurchase.invoice_date
              });
            });
            setTable('purchase_items', remainingItems);

            return { id, items_count: itemsList.length };
          });

          if (txResult.success) {
            logActivity(currentUsername, 'EDIT_EXPENSE', `تم تعديل فاتورة المصروف/المشتريات رقم #${id}`);
            responseData = { message: 'تم تحديث فاتورة المشتريات والبنود بنجاح' };
          } else {
            status = 400;
            responseData = { error: txResult.error };
          }
        }
        
        // DELETE /api/purchases/:id (Multi-item transactional delete)
        else if (path.startsWith('/api/purchases/') && method === 'DELETE') {
          const id = parseInt(path.split('/')[3]);
          const txResult = runInTransaction(() => {
            const purchases = getTable('purchases');
            const purchaseItems = getTable('purchase_items');
            const index = purchases.findIndex(p => p.id === id);
            if (index === -1) {
              throw new Error('السجل غير موجود');
            }
            purchases.splice(index, 1);
            setTable('purchases', purchases);

            const filteredItems = purchaseItems.filter(it => it.purchase_id !== id && it.invoice_id !== id);
            setTable('purchase_items', filteredItems);
            return { id };
          });

          if (txResult.success) {
            logActivity(currentUsername, 'DELETE_EXPENSE', `تم حذف فاتورة المصروف/المشتريات رقم #${id}`);
            responseData = { message: 'تم حذف فاتورة المشتريات وكافة بنودها بنجاح' };
          } else {
            status = 404;
            responseData = { error: txResult.error };
          }
        }

        // ==========================================
        // GENERAL SETTLEMENTS (التسوية العامة) CRUD
        // ==========================================
        // GET /api/general-settlements
        else if (path === '/api/general-settlements' && method === 'GET') {
          const settlements = getTable('general_settlements');
          const drivers = getTable('drivers');
          const cars = getTable('cars');

          responseData = settlements.map(s => {
            const driver = drivers.find(d => d.id == s.driver_id);
            const car = cars.find(c => c.id == s.car_id);
            return {
              ...s,
              driver_name: driver ? driver.name : 'غير محدد',
              plate_number: car ? `${car.plate_number} - ${car.company} ${car.model}` : 'غير محددة'
            };
          }).reverse();
        }

        // GET /api/general-settlements/:id
        else if (path.startsWith('/api/general-settlements/') && method === 'GET') {
          const id = parseInt(path.split('/')[3]);
          const settlements = getTable('general_settlements');
          const s = settlements.find(item => item.id === id);
          if (!s) {
            status = 404;
            responseData = { error: 'سجل التسوية العامة غير موجود' };
          } else {
            const driver = getTable('drivers').find(d => d.id == s.driver_id);
            const car = getTable('cars').find(c => c.id == s.car_id);
            responseData = {
              ...s,
              driver_name: driver ? driver.name : 'غير محدد',
              plate_number: car ? car.plate_number : 'غير محددة'
            };
          }
        }

        // POST /api/general-settlements
        else if (path === '/api/general-settlements' && method === 'POST') {
          const txResult = runInTransaction(() => {
            const settlements = getTable('general_settlements');
            const nextId = settlements.length > 0 ? Math.max(...settlements.map(s => s.id)) + 1 : 1;

            const amount = parseFloat(body.amount || 0);
            if (isNaN(amount) || amount <= 0) {
              throw new Error('يرجى تحديد مبلغ تسوية صحيح أكبر من الصفر.');
            }
            if (!body.driver_id) {
              throw new Error('يرجى اختيار السائق المعني بالتسوية.');
            }
            if (!body.settlement_date) {
              throw new Error('يرجى تحديد تاريخ التسوية.');
            }

            const newSettlement = {
              id: nextId,
              settlement_number: 'SET-' + Date.now(),
              driver_id: parseInt(body.driver_id),
              car_id: body.car_id ? parseInt(body.car_id) : null,
              settlement_date: body.settlement_date,
              category: body.category || 'تسوية رصيد عامة',
              settlement_type: body.settlement_type || 'تعويض',
              driver_impact: body.driver_impact || 'credit', // 'credit' (دائن للسائق) or 'debit' (مدين على السائق)
              amount: amount,
              description: body.description || '',
              notes: body.notes || '',
              status: body.status || 'معتمدة',
              created_at: new Date().toISOString()
            };

            settlements.push(newSettlement);
            setTable('general_settlements', settlements);
            return newSettlement;
          });

          if (txResult.success) {
            logActivity(currentUsername, 'UPDATE_SETTLEMENT', `تم تسجيل تسوية عامة برقم #${txResult.data.settlement_number || txResult.data.id} بمبلغ ${txResult.data.amount} ر.س للسائق #${txResult.data.driver_id}`);
            responseData = { message: 'تم تسجيل التسوية العامة بنجاح', ...txResult.data };
          } else {
            status = 400;
            responseData = { error: txResult.error };
          }
        }

        // PUT /api/general-settlements/:id
        else if (path.startsWith('/api/general-settlements/') && method === 'PUT') {
          const id = parseInt(path.split('/')[3]);
          const txResult = runInTransaction(() => {
            const settlements = getTable('general_settlements');
            const index = settlements.findIndex(s => s.id === id);
            if (index === -1) {
              throw new Error('سجل التسوية العامة غير موجود');
            }

            const amount = parseFloat(body.amount || 0);
            if (isNaN(amount) || amount <= 0) {
              throw new Error('يرجى تحديد مبلغ تسوية صحيح أكبر من الصفر.');
            }

            settlements[index] = {
              ...settlements[index],
              driver_id: parseInt(body.driver_id),
              car_id: body.car_id ? parseInt(body.car_id) : null,
              settlement_date: body.settlement_date,
              category: body.category || settlements[index].category,
              settlement_type: body.settlement_type || settlements[index].settlement_type,
              driver_impact: body.driver_impact || settlements[index].driver_impact,
              amount: amount,
              description: body.description || settlements[index].description,
              notes: body.notes !== undefined ? body.notes : settlements[index].notes,
              status: body.status || settlements[index].status
            };

            setTable('general_settlements', settlements);
            return settlements[index];
          });

          if (txResult.success) {
            logActivity(currentUsername, 'UPDATE_SETTLEMENT', `تم تحديث التسوية العامة رقم #${id} بمبلغ ${txResult.data.amount} ر.س`);
            responseData = { message: 'تم تحديث التسوية العامة بنجاح', data: txResult.data };
          } else {
            status = 400;
            responseData = { error: txResult.error };
          }
        }

        // DELETE /api/general-settlements/:id
        else if (path.startsWith('/api/general-settlements/') && method === 'DELETE') {
          const id = parseInt(path.split('/')[3]);
          const settlements = getTable('general_settlements');
          const index = settlements.findIndex(s => s.id === id);
          if (index !== -1) {
            settlements.splice(index, 1);
            setTable('general_settlements', settlements);
            logActivity(currentUsername, 'DELETE_SETTLEMENT', `تم حذف سجل التسوية العامة رقم #${id}`);
            responseData = { message: 'تم حذف التسوية العامة بنجاح' };
          } else {
            status = 404;
            responseData = { error: 'سجل التسوية غير موجود' };
          }
        }

        // ==========================================
        // WEEKLY DELIVERIES (التوريد الأسبوعي)
        // ==========================================
        // GET /api/weekly-deliveries
        else if (path === '/api/weekly-deliveries' && method === 'GET') {
          const deliveries = getTable('weekly_deliveries');
          const drivers = getTable('drivers');
          const cars = getTable('cars');
          const contracts = getTable('contracts');

          let filtered = [...deliveries];
          const driverId = parsedUrl.searchParams.get('driver_id');
          const fromDate = parsedUrl.searchParams.get('from');
          const toDate = parsedUrl.searchParams.get('to');

          if (driverId) filtered = filtered.filter(d => d.driver_id == driverId);
          if (fromDate || toDate) filtered = filtered.filter(d => inDateRange(d.delivery_date, fromDate, toDate));

          responseData = filtered.map(del => {
            const driver = drivers.find(d => d.id == del.driver_id);
            const car = cars.find(c => c.id == del.car_id);
            const contract = contracts.find(c => c.id == del.contract_id);
            return {
              ...del,
              driver_name: driver ? driver.name : 'غير محدد',
              plate_number: car ? `${car.plate_number} - ${car.company} ${car.model}` : 'غير محددة',
              contract_start_date: contract ? contract.start_date : null
            };
          }).sort((a, b) => new Date(b.delivery_date) - new Date(a.delivery_date));
        }

        // POST /api/weekly-deliveries
        else if (path === '/api/weekly-deliveries' && method === 'POST') {
          const txResult = runInTransaction(() => {
            const deliveries = getTable('weekly_deliveries');
            const contracts = getTable('contracts');
            const nextId = deliveries.length > 0 ? Math.max(...deliveries.map(d => d.id)) + 1 : 1;

            const deliveryDate = body.delivery_date || body.due_date;
            if (!deliveryDate) {
              throw new Error('يرجى تحديد تاريخ التوريد الأسبوعي.');
            }

            // 1. Enforce strict Friday schedule (dayOfWeek === 5)
            if (!isFriday(deliveryDate)) {
              throw new Error('قاعدة التوريد الأسبوعي الصارمة: يجب أن يكون تاريخ التوريد يوم الجمعة حصراً.');
            }

            // 2. Enforce contract boundary: delivery_date >= contract_date
            const contract = contracts.find(c => c.id == body.contract_id);
            if (contract && deliveryDate < contract.start_date) {
              throw new Error(`خطأ: تاريخ التوريد (${deliveryDate}) لا يمكن أن يسبق تاريخ بدء العقد (${contract.start_date}).`);
            }

            const newDelivery = {
              id: nextId,
              contract_id: body.contract_id ? parseInt(body.contract_id) : null,
              driver_id: parseInt(body.driver_id),
              car_id: body.car_id ? parseInt(body.car_id) : null,
              delivery_date: deliveryDate,
              due_date: deliveryDate,
              week_number: parseInt(body.week_number || 1),
              amount_due: parseFloat(body.amount_due || 0),
              amount_paid: parseFloat(body.amount_paid || 0),
              status: body.status || 'مستحق',
              notes: body.notes || 'توريد أسبوعي ليوم الجمعة',
              created_at: formatLocalDate(new Date())
            };

            deliveries.push(newDelivery);
            setTable('weekly_deliveries', deliveries);
            return newDelivery;
          });

          if (txResult.success) {
            responseData = { message: 'تم تسجيل التوريد الأسبوعي بنجاح', ...txResult.data };
          } else {
            status = 400;
            responseData = { error: txResult.error };
          }
        }

        // POST /api/weekly-deliveries/sanitize & POST /api/weekly-deliveries/cleanup-and-backfill
        else if ((path === '/api/weekly-deliveries/sanitize' || path === '/api/weekly-deliveries/cleanup-and-backfill') && method === 'POST') {
          const stats = cleanAndAlignWeeklyDeliveries();
          responseData = {
            message: `تم فحص وتطهير ومواءمة التوريدات الأسبوعية بنجاح ليوم الجمعة حصراً. تم حذف ${stats.purged_count} سجل غير صالح ومواءمة ${stats.realigned_count} استحقاق.`,
            ...stats
          };
        }
        
        // POST /api/vouchers/:id/convert-to-invoice
        else if (path.startsWith('/api/vouchers/') && path.endsWith('/convert-to-invoice')) {
          const voucherId = parseInt(path.split('/')[3]);
          const vouchers = getTable('vouchers');
          const voucher = vouchers.find(v => v.id === voucherId);
          
          if (!voucher) {
            status = 404;
            responseData = { error: 'السند غير موجود' };
          } else if (voucher.voucher_type !== 'سند قبض') {
            status = 400;
            responseData = { error: 'يمكن فقط تحويل سندات القبض إلى فواتير' };
          } else {
            const invoices = getTable('invoices');
            const existing = invoices.find(i => i.voucher_id === voucherId);
            if (existing) {
              status = 400;
              responseData = { error: 'هذا السند تم تحويله بالفعل إلى فاتورة' };
            } else {
              const nextId = invoices.length > 0 ? Math.max(...invoices.map(i => i.id)) + 1 : 1;
              const invoice_number = 'INV-' + Date.now();
              const service_type = 'خدمة نقل ركاب بالسيارات الأجرة العامة';
              
              const newInvoice = {
                id: nextId,
                invoice_number,
                vehicle_id: voucher.related_car_id || null,
                amount: parseFloat(voucher.amount || 0),
                service_type,
                invoice_date: voucher.voucher_date,
                voucher_id: voucher.id,
                driver_id: voucher.related_driver_id || null
              };
              
              invoices.push(newInvoice);
              setTable('invoices', invoices);
              logActivity(currentUsername, 'CREATE_INVOICE', `تم تحويل السند #${voucher.voucher_number} إلى فاتورة ضريبية برقم #${invoice_number}`);
              responseData = { id: nextId, invoice_number };
            }
          }
        }
        
        // DELETE /api/vouchers/:id
        else if (path.startsWith('/api/vouchers/') && method === 'DELETE') {
          const id = parseInt(path.split('/')[3]);
          const vouchers = getTable('vouchers');
          const index = vouchers.findIndex(v => v.id === id);
          if (index !== -1) {
            const vNum = vouchers[index].voucher_number || id;
            vouchers.splice(index, 1);
            setTable('vouchers', vouchers);
            logActivity(currentUsername, 'DELETE_VOUCHER', `تم حذف السند المالي رقم #${id} (${vNum})`);
            responseData = { message: 'Deleted successfully' };
          } else {
            status = 404;
            responseData = { error: 'Record not found' };
          }
        }
        
        // GET /api/invoices
        else if (path === '/api/invoices' && method === 'GET') {
          const invoices = getTable('invoices');
          const cars = getTable('cars');
          const drivers = getTable('drivers');
          const vouchers = getTable('vouchers');
          
          responseData = invoices.map(inv => {
            const car = cars.find(c => c.id == inv.vehicle_id);
            const driver = drivers.find(d => d.id == inv.driver_id);
            const voucher = vouchers.find(v => v.id == inv.voucher_id);
            return {
              ...inv,
              plate_number: car ? car.plate_number : null,
              company: car ? car.company : null,
              model: car ? car.model : null,
              driver_name: driver ? driver.name : null,
              receipt_number: voucher ? voucher.voucher_number : null
            };
          }).reverse();
        }
        
        // GET /api/invoices/:id
        else if (path.startsWith('/api/invoices/') && method === 'GET') {
          const id = parseInt(path.split('/')[3]);
          const invoices = getTable('invoices');
          const invoice = invoices.find(i => i.id === id);
          
          if (!invoice) {
            status = 404;
            responseData = { error: 'Invoice not found' };
          } else {
            const car = getTable('cars').find(c => c.id == invoice.vehicle_id);
            const driver = getTable('drivers').find(d => d.id == invoice.driver_id);
            const voucher = getTable('vouchers').find(v => v.id == invoice.voucher_id);
            
            responseData = {
              ...invoice,
              plate_number: car ? car.plate_number : null,
              company: car ? car.company : null,
              model: car ? car.model : null,
              year: car ? car.year : null,
              color: car ? car.color : null,
              driver_name: driver ? driver.name : null,
              driver_national_id: driver ? driver.national_id : null,
              receipt_number: voucher ? voucher.voucher_number : null
            };
          }
        }
        
        // POST /api/invoices
        else if (path === '/api/invoices' && method === 'POST') {
          const invoices = getTable('invoices');
          const nextId = invoices.length > 0 ? Math.max(...invoices.map(i => i.id)) + 1 : 1;
          const invoice_number = 'INV-' + Date.now();
          const date = body.invoice_date || new Date().toISOString().split('T')[0];
          
          const newInvoice = {
            id: nextId,
            invoice_number,
            vehicle_id: body.vehicle_id || null,
            amount: parseFloat(body.amount || 0),
            service_type: body.service_type || 'خدمة نقل ركاب بالسيارات الأجرة العامة',
            invoice_date: date,
            voucher_id: body.voucher_id || null,
            driver_id: body.driver_id || null
          };
          invoices.push(newInvoice);
          setTable('invoices', invoices);
          logActivity(currentUsername, 'CREATE_INVOICE', `تم إصدار فاتورة ضريبية برقم #${invoice_number} بقيمة ${newInvoice.amount} ر.س`);
          responseData = { id: nextId, invoice_number };
        }
        
        // DELETE /api/:table/:id fallback (excludes users table which has strict RBAC & lockout prevention)
        else if (method === 'DELETE' && path.match(/^\/api\/([a-z_]+)\/(\d+)$/) && !path.startsWith('/api/users/')) {
          const match = path.match(/^\/api\/([a-z_]+)\/(\d+)$/);
          const table = match[1];
          const id = parseInt(match[2]);
          const arr = getTable(table);
          const index = arr.findIndex(item => item.id === id);
          if (index !== -1) {
            arr.splice(index, 1);
            setTable(table, arr);
            logActivity(currentUsername, 'DELETE_RECORD', `تم حذف سجل من جدول [${table}] رقم #${id}`);
            responseData = { message: 'Deleted successfully' };
          } else {
            status = 404;
            responseData = { error: 'Record not found' };
          }
        }
        
        // GET /api/downtimes
        else if (path === '/api/downtimes' && method === 'GET') {
          const downtimes = getTable('downtimes');
          const drivers = getTable('drivers');
          const cars = getTable('cars');
          responseData = downtimes.map(dt => {
            const driver = drivers.find(d => d.id == dt.driver_id);
            const car = cars.find(c => c.id == dt.car_id);
            return {
              ...dt,
              driver_name: driver ? driver.name : 'غير معروف',
              plate_number: car ? car.plate_number : 'غير معروف',
              car_label: car ? `${car.plate_number} - ${car.company} ${car.model}` : 'غير معروف'
            };
          }).reverse();
        }

        // POST /api/downtimes
        else if (path === '/api/downtimes' && method === 'POST') {
          const downtimes = getTable('downtimes');
          const nextId = downtimes.length > 0 ? Math.max(...downtimes.map(d => d.id)) + 1 : 1;

          if (!body.car_id || !body.driver_id || !body.start_date || !body.end_date) {
            status = 400;
            responseData = { error: 'يرجى تعبئة جميع الحقول المطلوبة (السيارة، السائق، تاريخ البداية والنهاية)' };
          } else {
            const startD = new Date(body.start_date + 'T00:00:00');
            const endD = new Date(body.end_date + 'T00:00:00');
            if (endD < startD) {
              status = 400;
              responseData = { error: 'تاريخ النهاية يجب أن يكون بعد تاريخ البداية' };
            } else {
              const diffMs = endD.getTime() - startD.getTime();
              const days_count = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)) + 1);
              let daily_deduction = parseFloat(body.daily_deduction || 0);

              // Auto-calculate from contract if not provided
              if (daily_deduction <= 0) {
                const contracts = getTable('contracts');
                const driverContract = contracts.filter(c => c.driver_id == body.driver_id);
                if (driverContract.length > 0) {
                  const latestContract = driverContract[driverContract.length - 1];
                  daily_deduction = parseFloat(latestContract.weekly_required || 0) / 7;
                }
              }

              const total_deduction = Math.round(daily_deduction * days_count * 100) / 100;

              const newDowntime = {
                id: nextId,
                car_id: parseInt(body.car_id),
                driver_id: parseInt(body.driver_id),
                start_date: body.start_date,
                end_date: body.end_date,
                days_count,
                daily_deduction,
                total_deduction,
                reason: body.reason || '',
                created_at: new Date().toISOString().split('T')[0]
              };
              downtimes.push(newDowntime);
              setTable('downtimes', downtimes);
              logActivity(currentUsername, 'ADD_DOWNTIME', `تم تسجيل توقف للمركبة #${body.car_id} بقيمة خصم إجمالية ${total_deduction} ر.س`);
              responseData = { message: 'تم تسجيل وقوف السيارة بنجاح', id: nextId, total_deduction };
            }
          }
        }

        // DELETE /api/downtimes/:id
        else if (path.startsWith('/api/downtimes/') && method === 'DELETE') {
          const id = parseInt(path.split('/')[3]);
          const downtimes = getTable('downtimes');
          const index = downtimes.findIndex(d => d.id === id);
          if (index !== -1) {
            downtimes.splice(index, 1);
            setTable('downtimes', downtimes);
            logActivity(currentUsername, 'DELETE_DOWNTIME', `تم حذف سجل وقوف السيارة رقم #${id}`);
            responseData = { message: 'تم حذف سجل الوقوف بنجاح' };
          } else {
            status = 404;
            responseData = { error: 'سجل الوقوف غير موجود' };
          }
        }

        // POST /api/data-reset
        else if (path === '/api/data-reset' && method === 'POST') {
          const cutoffDate = body.cutoff_date || '2026-09-01';
          const cutoffTime = new Date(cutoffDate + 'T00:00:00').getTime();
          const report = {};

          const financialTables = [
            { name: 'vouchers', dateField: 'voucher_date' },
            { name: 'invoices', dateField: 'invoice_date' },
            { name: 'purchases', dateField: 'invoice_date' },
            { name: 'maintenance', dateField: 'maintenance_date' },
            { name: 'violations', dateField: 'violation_date' },
            { name: 'downtimes', dateField: 'start_date' }
          ];

          financialTables.forEach(({ name, dateField }) => {
            const data = getTable(name);
            const before = data.length;
            const filtered = data.filter(item => {
              const itemDate = item[dateField];
              if (!itemDate) return true;
              const itemTime = new Date(itemDate + 'T00:00:00').getTime();
              return itemTime >= cutoffTime;
            });
            setTable(name, filtered);
            report[name] = { before, after: filtered.length, deleted: before - filtered.length };
          });

          logActivity(currentUsername, 'RESET_DATA', `تم تنظيف وتصفير السجلات المالية السابقة لتاريخ ${cutoffDate}`);

          responseData = {
            message: `تم تنظيف السجلات المالية السابقة لتاريخ ${cutoffDate} بنجاح`,
            report,
            preserved: ['cars', 'drivers', 'contracts', 'settings', 'car_documents', 'inventory_items']
          };
        }

        // GET /api/treasury-report
        else if (path === '/api/treasury-report' && method === 'GET') {
          const fromDate = parsedUrl.searchParams.get('from') || '2000-01-01';
          const toDate = parsedUrl.searchParams.get('to') || '2099-12-31';
          const fromTime = new Date(fromDate + 'T00:00:00').getTime();
          const toTime = new Date(toDate + 'T23:59:59').getTime();

          const vouchers = getTable('vouchers');
          const purchases = getTable('purchases');
          const maintenance = getTable('maintenance');

          // INFLOW: receipts from drivers
          let inflow_vouchers = 0;
          let inflow_violations = 0;
          let inflow_insurance = 0;
          const inflowDetails = [];

          vouchers.forEach(v => {
            const vTime = new Date((v.voucher_date || '2000-01-01') + 'T00:00:00').getTime();
            if (vTime < fromTime || vTime > toTime) return;

            if (v.voucher_type === 'سند قبض') {
              inflow_vouchers += parseFloat(v.amount || 0);
              inflowDetails.push({ date: v.voucher_date, description: v.description || 'سند قبض', amount: parseFloat(v.amount || 0), type: 'سند قبض' });
            } else if (v.voucher_type === 'سند تسديد مخالفة') {
              inflow_violations += parseFloat(v.amount || 0);
              inflowDetails.push({ date: v.voucher_date, description: v.description || 'سند تسديد مخالفة', amount: parseFloat(v.amount || 0), type: 'سند تسديد مخالفة' });
            } else if (v.voucher_type === 'سند تأمين (قبض)') {
              inflow_insurance += parseFloat(v.amount || 0);
              inflowDetails.push({ date: v.voucher_date, description: v.description || 'سند تأمين', amount: parseFloat(v.amount || 0), type: 'سند تأمين (قبض)' });
            }
          });

          const totalInflow = inflow_vouchers + inflow_violations + inflow_insurance;

          // OUTFLOW: purchases, maintenance, advances
          let outflow_purchases = 0;
          let outflow_maintenance = 0;
          let outflow_advances = 0;
          const outflowDetails = [];

          purchases.forEach(p => {
            const pTime = new Date((p.invoice_date || '2000-01-01') + 'T00:00:00').getTime();
            if (pTime < fromTime || pTime > toTime) return;
            const amt = parseFloat(p.total_amount || 0) - parseFloat(p.driver_paid_amount || 0);
            if (amt > 0) {
              outflow_purchases += amt;
              outflowDetails.push({ date: p.invoice_date, description: `مشتريات: ${p.product_name || ''}`, amount: amt, type: 'مشتريات' });
            }
          });

          maintenance.forEach(m => {
            const mTime = new Date((m.maintenance_date || '2000-01-01') + 'T00:00:00').getTime();
            if (mTime < fromTime || mTime > toTime) return;
            const amt = parseFloat(m.cost || 0);
            if (amt > 0) {
              outflow_maintenance += amt;
              outflowDetails.push({ date: m.maintenance_date, description: `صيانة: ${m.description || ''}`, amount: amt, type: 'صيانة' });
            }
          });

          vouchers.forEach(v => {
            const vTime = new Date((v.voucher_date || '2000-01-01') + 'T00:00:00').getTime();
            if (vTime < fromTime || vTime > toTime) return;
            if (v.voucher_type === 'سلفة') {
              outflow_advances += parseFloat(v.amount || 0);
              outflowDetails.push({ date: v.voucher_date, description: v.description || 'سلفة', amount: parseFloat(v.amount || 0), type: 'سلفة' });
            }
          });

          const totalOutflow = outflow_purchases + outflow_maintenance + outflow_advances;

          responseData = {
            period: { from: fromDate, to: toDate },
            inflow: {
              total: Math.round(totalInflow * 100) / 100,
              vouchers_receipts: Math.round(inflow_vouchers * 100) / 100,
              violation_payments: Math.round(inflow_violations * 100) / 100,
              insurance_receipts: Math.round(inflow_insurance * 100) / 100,
              details: inflowDetails.sort((a, b) => new Date(a.date) - new Date(b.date))
            },
            outflow: {
              total: Math.round(totalOutflow * 100) / 100,
              purchases: Math.round(outflow_purchases * 100) / 100,
              maintenance: Math.round(outflow_maintenance * 100) / 100,
              advances: Math.round(outflow_advances * 100) / 100,
              details: outflowDetails.sort((a, b) => new Date(a.date) - new Date(b.date))
            },
            net_balance: Math.round((totalInflow - totalOutflow) * 100) / 100
          };
        }

        // ==========================================
        // CENTRAL AUDIT LOGS API ENDPOINTS
        // ==========================================
        // GET /api/audit-logs
        else if (path.startsWith('/api/audit-logs') && method === 'GET') {
          if (!authUser || (authUser.role !== 'admin' && authUser.id !== 1)) {
            status = 403;
            responseData = { error: 'غير مصرح لك بعرض سجل النشاطات، هذه الشاشة مخصصة لمدير النظام فقط.' };
          } else {
            let logs = getTable('audit_logs');
            logs.sort((a, b) => new Date(b.timestamp || b.created_at || 0) - new Date(a.timestamp || a.created_at || 0));

            const search = parsedUrl.searchParams.get('search');
            const action = parsedUrl.searchParams.get('action');
            const username = parsedUrl.searchParams.get('username');
            const fromDate = parsedUrl.searchParams.get('from');
            const toDate = parsedUrl.searchParams.get('to');
            const limit = parseInt(parsedUrl.searchParams.get('limit')) || 1000;

            if (search) {
              const q = search.trim().toLowerCase();
              logs = logs.filter(l => 
                (l.details && String(l.details).toLowerCase().includes(q)) ||
                (l.username && String(l.username).toLowerCase().includes(q)) ||
                (l.user_fullname && String(l.user_fullname).toLowerCase().includes(q)) ||
                (l.action && String(l.action).toLowerCase().includes(q))
              );
            }
            if (action && action !== 'ALL') {
              logs = logs.filter(l => l.action === action);
            }
            if (username && username !== 'ALL') {
              logs = logs.filter(l => l.username && l.username.toLowerCase() === username.toLowerCase());
            }
            if (fromDate) {
              logs = logs.filter(l => (l.date_str || (l.timestamp && l.timestamp.split('T')[0])) >= fromDate);
            }
            if (toDate) {
              logs = logs.filter(l => (l.date_str || (l.timestamp && l.timestamp.split('T')[0])) <= toDate);
            }

            responseData = {
              total: logs.length,
              logs: logs.slice(0, limit)
            };
          }
        }

        // POST /api/audit-logs (Manual audit logging)
        else if (path === '/api/audit-logs' && method === 'POST') {
          const uname = body.username || currentUsername;
          const entry = logActivity(uname, body.action || 'GENERAL_ACTION', body.details || '', body.meta || {});
          responseData = { message: 'تم تسجيل الحدث بنجاح', entry };
        }

        // DELETE /api/audit-logs/clear
        else if (path === '/api/audit-logs/clear' && method === 'DELETE') {
          if (!authUser || (authUser.role !== 'admin' && authUser.id !== 1)) {
            status = 403;
            responseData = { error: 'غير مصرح لك بمسح سجل النشاطات' };
          } else {
            setTable('audit_logs', []);
            logActivity(currentUsername, 'CLEAR_AUDIT_LOGS', 'قام مدير النظام بمسح وتفريغ سجل النشاطات والعمليات.');
            responseData = { message: 'تم تفريغ سجل النشاطات بنجاح' };
          }
        }

        // ==========================================
        // USERS & RBAC API ENDPOINTS
        // ==========================================
        // GET /api/users
        else if (path === '/api/users' && method === 'GET') {
          const users = getTable('users');
          responseData = users.length > 0 ? users : DEFAULT_USERS;
        }

        // POST /api/users
        else if (path === '/api/users' && method === 'POST') {
          const users = getTable('users');
          const cleanUsername = (body.username || '').trim().toLowerCase();
          
          if (!cleanUsername) {
            status = 400;
            responseData = { error: 'يرجى إدخال اسم المستخدم (Username).' };
          } else if (users.some(u => u.username && u.username.toLowerCase() === cleanUsername)) {
            status = 400;
            responseData = { error: `اسم المستخدم [${cleanUsername}] مسجل مسبقاً لمستخدم آخر. يرجى اختيار اسم مختلف.` };
          } else {
            const nextId = users.length > 0 ? Math.max(...users.map(u => u.id)) + 1 : 1;
            const roleTitles = {
              admin: 'مدير نظام أعلى (Super Admin)',
              accountant: 'محاسب مالي',
              supervisor: 'مشرف أسطول وحركة',
              data_entry: 'مدخل بيانات / مشرف',
              viewer: 'قارئ ومدقق',
              custom: 'مخصص'
            };
            const rawRole = body.role || 'data_entry';
            let userPerms = body.permissions;
            if (!userPerms || (typeof userPerms === 'object' && Object.keys(userPerms).length === 0)) {
              userPerms = generateRolePermissions(rawRole);
            }
            const newUser = {
              id: nextId,
              username: cleanUsername,
              name: (body.fullName || body.name || cleanUsername).trim(),
              fullName: (body.fullName || body.name || cleanUsername).trim(),
              password: (body.password || '123456').trim(),
              role: rawRole,
              role_title: roleTitles[rawRole] || body.role_title || 'مستخدم',
              permissions: userPerms,
              isActive: body.isActive !== undefined ? Boolean(body.isActive) : (body.active !== undefined ? Boolean(body.active) : true),
              active: body.isActive !== undefined ? Boolean(body.isActive) : (body.active !== undefined ? Boolean(body.active) : true),
              created_at: new Date().toISOString().split('T')[0]
            };
            users.push(newUser);
            setTable('users', users);
            logActivity(currentUsername, 'CREATE_USER', `تم إنشاء مستخدم جديد: [${newUser.username}] (${newUser.fullName}) بصلاحية [${newUser.role_title}]`);
            responseData = { message: 'تمت إضافة المستخدم وتثبيت مصفوفة الصلاحيات بنجاح', user: newUser };
          }
        }

        // PUT /api/users/:id
        else if (path.startsWith('/api/users/') && method === 'PUT') {
          const id = parseInt(path.split('/')[3]);
          const users = getTable('users');
          const index = users.findIndex(u => u.id === id);
          if (index === -1) {
            status = 404;
            responseData = { error: 'المستخدم غير موجود' };
          } else {
            const targetUsername = body.username ? body.username.trim().toLowerCase() : users[index].username;
            if (targetUsername !== users[index].username && users.some(u => u.id !== id && u.username && u.username.toLowerCase() === targetUsername)) {
              status = 400;
              responseData = { error: `اسم المستخدم [${targetUsername}] مسجل مسبقاً لمستخدم آخر.` };
            } else {
              const roleTitles = {
                admin: 'مدير نظام أعلى (Super Admin)',
                accountant: 'محاسب عام',
                supervisor: 'مشرف أسطول',
                data_entry: 'مدخل بيانات / مشرف',
                viewer: 'قارئ ومدقق',
                custom: 'مخصص'
              };
              const role = (id === 1) ? 'admin' : (body.role || users[index].role);
              users[index] = {
                ...users[index],
                name: body.name !== undefined ? body.name.trim() : (body.fullName !== undefined ? body.fullName.trim() : users[index].name),
                fullName: body.fullName !== undefined ? body.fullName.trim() : (body.name !== undefined ? body.name.trim() : (users[index].fullName || users[index].name)),
                username: targetUsername,
                password: body.password ? body.password : users[index].password,
                role: role,
                role_title: (id === 1) ? 'مدير نظام أعلى (Super Admin)' : (roleTitles[role] || body.role_title || users[index].role_title),
                permissions: (id === 1) ? generateRolePermissions('admin') : (body.permissions || users[index].permissions),
                isActive: (id === 1) ? true : (body.isActive !== undefined ? Boolean(body.isActive) : (body.active !== undefined ? Boolean(body.active) : users[index].isActive))
              };
              users[index].active = users[index].isActive;
              setTable('users', users);
              
              // If active user updated, sync session
              const cur = window.MasaratAuth ? window.MasaratAuth.getCurrentUser() : null;
              if (cur && cur.id === id) {
                localStorage.setItem('masarat_current_user', JSON.stringify(users[index]));
                window.dispatchEvent(new CustomEvent('masarat_user_changed', { detail: users[index] }));
              }
              logActivity(currentUsername, 'EDIT_USER', `تم تعديل بيانات وصلاحيات المستخدم رقم #${id} [${users[index].username}] (${users[index].fullName})`);
              responseData = { message: 'تم تحديث بيانات وصلاحيات المستخدم بنجاح', user: users[index] };
            }
          }
        }

        // DELETE /api/users/:id
        else if (path.startsWith('/api/users/') && method === 'DELETE') {
          const id = parseInt(path.split('/')[3]);
          if (id === 1) {
            status = 400;
            responseData = { error: 'لا يمكن حذف حساب مدير النظام الرئيسي (Super Admin) حمايةً للنظام من القفل (Lockout Prevention).' };
          } else {
            const users = getTable('users');
            const index = users.findIndex(u => u.id === id);
            if (index === -1) {
              status = 404;
              responseData = { error: 'المستخدم غير موجود' };
            } else {
              const cur = window.MasaratAuth ? window.MasaratAuth.getCurrentUser() : null;
              if (cur && cur.id === id) {
                status = 400;
                responseData = { error: 'لا يمكنك حذف حسابك الشخصي النشط حالياً.' };
              } else {
                const deletedUsername = users[index].username;
                users.splice(index, 1);
                setTable('users', users);
                logActivity(currentUsername, 'DELETE_USER', `تم حذف حساب المستخدم رقم #${id} [${deletedUsername}]`);
                responseData = { message: 'تم حذف المستخدم بنجاح' };
              }
            }
          }
        }

        // POST /api/auth/login
        else if (path === '/api/auth/login' && method === 'POST') {
          const { username, password, remember } = body;
          if (!username || !password) {
            status = 400;
            responseData = { error: 'يرجى إدخال اسم المستخدم وكلمة المرور' };
          } else {
            const loginRes = window.MasaratAuth.login(username, password, Boolean(remember));
            if (loginRes.success) {
              status = 200;
              responseData = loginRes;
            } else {
              status = 401;
              responseData = { error: loginRes.error };
            }
          }
        }

        // POST /api/auth/logout
        else if (path === '/api/auth/logout' && method === 'POST') {
          if (window.MasaratAuth) {
            window.MasaratAuth.logout();
          }
          responseData = { message: 'تم تسجيل الخروج بنجاح' };
        }

        // GET /api/auth/current-user or /api/auth/me
        else if ((path === '/api/auth/current-user' || path === '/api/auth/me') && method === 'GET') {
          responseData = window.MasaratAuth ? window.MasaratAuth.getCurrentUser() : null;
        }

        // POST /api/auth/switch-user
        else if (path === '/api/auth/switch-user' && method === 'POST') {
          const targetId = parseInt(body.user_id);
          const users = getTable('users');
          const target = users.find(u => u.id === targetId);
          if (!target) {
            status = 404;
            responseData = { error: 'المستخدم المطلوب غير موجود' };
          } else if (target.isActive === false) {
            status = 403;
            responseData = { error: 'هذا الحساب موقوف ولا يمكن التبديل إليه.' };
          } else {
            const session = {
              token: 'masarat_tok_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
              userId: target.id,
              username: target.username,
              name: target.name || target.fullName,
              role: target.role,
              role_title: target.role_title,
              loginTime: new Date().toISOString()
            };
            localStorage.setItem('masarat_session', JSON.stringify(session));
            localStorage.setItem('masarat_current_user', JSON.stringify(target));
            window.dispatchEvent(new CustomEvent('masarat_user_changed', { detail: target }));
            responseData = { message: `تم التبديل بنجاح إلى: ${target.name}`, user: target };
          }
        }

        // Unknown route
        else {
          status = 404;
          responseData = { error: 'Route not found' };
        }
        
        // Return intercepted response
        return new Response(JSON.stringify(responseData), {
          status,
          headers: { 'Content-Type': 'application/json; charset=utf-8' }
        });
        
      } catch (err) {
        console.error("API Mock Intercept Error:", err);
        return new Response(JSON.stringify({ error: err.message }), {
          status: 500,
          headers: { 'Content-Type': 'application/json; charset=utf-8' }
        });
      }
    }
    
    // Pass-through standard fetch calls (e.g. locally hosted files)
    return originalFetch.apply(this, arguments);
  };

  // ==========================================
  // GLOBAL MASARAT AUTHENTICATION & STRICT RBAC/ABAC
  // ==========================================
  window.MasaratAuth = {
    MODULES: MASARAT_MODULES,

    generateRolePermissions(role) {
      return generateRolePermissions(role);
    },

    getUsers() {
      const users = getTable('users');
      return users.length > 0 ? users : DEFAULT_USERS;
    },

    getSession() {
      try {
        const s = localStorage.getItem('masarat_session') || sessionStorage.getItem('masarat_session');
        if (s) return JSON.parse(s);
        const curUser = localStorage.getItem('masarat_current_user');
        if (curUser && localStorage.getItem('masarat_logged_out') !== 'true') {
          const u = JSON.parse(curUser);
          return {
            token: 'masarat_tok_restored_' + u.id,
            userId: u.id,
            username: u.username,
            name: u.name || u.fullName,
            role: u.role,
            role_title: u.role_title,
            loginTime: new Date().toISOString()
          };
        }
        return null;
      } catch (e) {
        return null;
      }
    },

    getCurrentUser() {
      const session = this.getSession();
      if (!session || !session.userId) {
        return null;
      }
      const users = this.getUsers();
      const freshUser = users.find(u => u.id === session.userId);
      if (!freshUser || freshUser.isActive === false) {
        // Auto-invalidate session if user deleted or disabled
        sessionStorage.removeItem('masarat_session');
        localStorage.removeItem('masarat_session');
        localStorage.removeItem('masarat_current_user');
        return null;
      }
      return freshUser;
    },

    login(username, password, remember = true) {
      if (!username || !password) {
        return { success: false, error: 'يرجى إدخال اسم المستخدم وكلمة المرور.' };
      }
      const cleanUser = String(username).trim().toLowerCase();
      const cleanPass = String(password).trim();

      const users = this.getUsers();
      const user = users.find(u => u.username && u.username.toLowerCase() === cleanUser);

      if (!user) {
        logActivity(cleanUser, 'LOGIN_FAILED', `محاولة تسجيل دخول فاشلة - اسم المستخدم غير موجود: [${cleanUser}]`);
        return { success: false, error: 'اسم المستخدم أو كلمة المرور غير صحيحة.' };
      }

      if (user.isActive === false) {
        logActivity(cleanUser, 'LOGIN_BLOCKED', `محاولة تسجيل دخول لحساب موقوف: [${cleanUser}]`);
        return { success: false, error: 'تم تجميد هذا الحساب من قبل الإدارة. يرجى التواصل مع مدير النظام.' };
      }

      // Password comparison (direct or fallback for admin pass12314)
      const isMatch = (user.password && user.password === cleanPass) || (user.id === 1 && cleanPass === (user.password || 'pass12314'));
      if (!isMatch) {
        logActivity(cleanUser, 'LOGIN_FAILED', `محاولة تسجيل دخول فاشلة بكلمة مرور غير صحيحة للمستخدم: [${cleanUser}]`);
        return { success: false, error: 'اسم المستخدم أو كلمة المرور غير صحيحة.' };
      }

      const session = {
        token: 'masarat_tok_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
        userId: user.id,
        username: user.username,
        name: user.name || user.fullName,
        role: user.role,
        role_title: user.role_title,
        loginTime: new Date().toISOString()
      };

      localStorage.removeItem('masarat_logged_out');
      localStorage.setItem('masarat_session', JSON.stringify(session));
      sessionStorage.setItem('masarat_session', JSON.stringify(session));
      localStorage.setItem('masarat_current_user', JSON.stringify(user));

      logActivity(user.username, 'LOGIN', `تسجيل دخول ناجح للمستخدم [${user.fullName || user.name || user.username}] بصلاحية [${user.role}]`);

      return { success: true, user, session };
    },

    logout() {
      const cur = this.getCurrentUser();
      if (cur) {
        logActivity(cur.username, 'LOGOUT', `تسجيل خروج للمستخدم [${cur.fullName || cur.name || cur.username}] وإنهاء الجلسة`);
      }
      localStorage.setItem('masarat_logged_out', 'true');
      sessionStorage.removeItem('masarat_session');
      localStorage.removeItem('masarat_session');
      localStorage.removeItem('masarat_current_user');
      window.location.replace('login.html');
    },

    getCurrentPageModule() {
      if (typeof document === 'undefined') return 'dashboard';
      if (document.body && document.body.dataset && document.body.dataset.module) {
        return document.body.dataset.module;
      }
      const page = window.location.pathname.split('/').pop().toLowerCase();
      if (!page || page === 'index.html' || page === 'summary.html') return 'dashboard';
      if (page.startsWith('driver')) return 'drivers';
      if (page.startsWith('car')) return 'cars';
      if (page.startsWith('contract')) return 'contracts';
      if (page.startsWith('voucher')) return 'vouchers';
      if (page.startsWith('settlement')) return 'settlements';
      if (page.startsWith('purchase')) return 'purchases';
      if (page.startsWith('invoice')) return 'invoices';
      if (page.startsWith('violation')) return 'violations';
      if (page.startsWith('maintenance')) return 'maintenance';
      if (page.startsWith('inventory')) return 'inventory';
      if (page.startsWith('downtime')) return 'downtime';
      if (page.startsWith('treasury')) return 'treasury';
      if (page.startsWith('debt')) return 'reports';
      if (page.startsWith('setting')) return 'settings';
      if (page.startsWith('login')) return 'login';
      return 'dashboard';
    },

    // Strict Zero-Trust & Default-Deny Permission Check
    hasPermission(moduleOrPerm, action) {
      const user = this.getCurrentUser();
      if (!user || user.isActive === false) return false;

      // Super Admin Wildcard Bypass
      if (user.role === 'admin' || user.id === 1) return true;

      let module = moduleOrPerm;
      let act = action;

      if (typeof moduleOrPerm === 'string' && moduleOrPerm.includes(':')) {
        const parts = moduleOrPerm.split(':');
        module = parts[0];
        act = parts[1];
      } else if (!action) {
        module = this.getCurrentPageModule();
        act = moduleOrPerm;
      }

      // Action aliases normalization
      if (act === 'add') act = 'create';
      if (act === 'settle' || act === 'settlements') act = 'approve';
      if (act === 'export') act = 'print';
      if (act === 'settings') act = 'edit';

      if (!module || !act) return false;

      // Object-based granular matrix check
      if (user.permissions && typeof user.permissions === 'object' && !Array.isArray(user.permissions)) {
        if (user.permissions[module] && user.permissions[module][act] === true) {
          return true;
        }
      }

      // Legacy array check fallback
      if (Array.isArray(user.permissions)) {
        if (user.permissions.includes(act) || user.permissions.includes(module + ':' + act)) {
          return true;
        }
      }

      // Default-Deny: any unspecified permission is strictly rejected
      return false;
    },

    can(moduleOrPerm, action) {
      return this.hasPermission(moduleOrPerm, action);
    },

    // Execution Layer Guard Clause Helper
    guard(module, action, callback) {
      if (!this.hasPermission(module, action)) {
        const msg = `عذراً، تم الرفض الأمني (Zero-Trust): غير مصرح لك بتنفيذ إجراء (${action}) في قسم (${module}).`;
        alert(msg);
        console.error('[Security Guard Denied]:', { module, action });
        return false;
      }
      if (typeof callback === 'function') {
        return callback();
      }
      return true;
    },

    // Session Route Guard
    requireAuth() {
      if (typeof window === 'undefined') return true;
      const path = window.location.pathname.split('/').pop().toLowerCase();
      if (path === 'login.html') {
        if (this.getCurrentUser()) {
          window.location.replace('index.html');
          return false;
        }
        return true;
      }

      const user = this.getCurrentUser();
      if (!user) {
        const returnUrl = encodeURIComponent(path + window.location.search);
        window.location.replace('login.html?redirect=' + returnUrl);
        return false;
      }
      return true;
    },

    // Page-Level View Permission Guard
    requirePermission(module, action = 'view') {
      if (!this.requireAuth()) return false;
      if (!this.hasPermission(module, action)) {
        this.renderAccessDeniedScreen(module, action);
        return false;
      }
      return true;
    },

    renderAccessDeniedScreen(module, action) {
      if (typeof document === 'undefined') return;
      document.body.innerHTML = `
        <div style="min-height: 100vh; background: #0f172a; color: #f8fafc; font-family: 'Cairo', sans-serif; display: flex; align-items: center; justify-content: center; padding: 20px; direction: rtl;">
          <div style="background: #1e293b; border: 2px solid #ef4444; border-radius: 24px; padding: 40px; max-width: 520px; width: 100%; text-align: center; box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);">
            <div style="width: 80px; height: 80px; background: rgba(239, 68, 68, 0.15); border: 2px solid #ef4444; border-radius: 20px; display: flex; align-items: center; justify-content: center; font-size: 38px; margin: 0 auto 20px;">
              🚫
            </div>
            <span style="background: rgba(239, 68, 68, 0.2); color: #fca5a5; font-size: 11px; font-weight: 900; padding: 4px 12px; border-radius: 9999px; border: 1px solid rgba(239, 68, 68, 0.3);">
              خطأ 403 - وصول محظور (Default-Deny)
            </span>
            <h1 style="font-size: 24px; font-weight: 900; margin: 15px 0 8px; color: #ffffff;">غير مصرح لك بالوصول لهذا القسم</h1>
            <p style="font-size: 13px; color: #94a3b8; line-height: 1.6; margin-bottom: 24px;">
              حسابك الحالي (<strong style="color: #F5B800;">${(this.getCurrentUser() || {}).name || 'مستخدم'}</strong>) لا يمتلك الصلاحيات الكافية لتنفيذ إجراء <strong>[${action}]</strong> على وحدة <strong>[${module}]</strong>.
            </p>
            <div style="display: flex; gap: 12px; justify-content: center;">
              <a href="index.html" style="background: #F5B800; color: #000; padding: 12px 24px; border-radius: 12px; font-weight: 900; font-size: 13px; text-decoration: none; box-shadow: 0 4px 12px rgba(245, 184, 0, 0.3);">
                العودة للرئيسية
              </a>
              <button onclick="window.MasaratAuth.logout()" style="background: #334155; color: #e2e8f0; padding: 12px 20px; border-radius: 12px; font-weight: 700; font-size: 13px; border: 1px solid #475569; cursor: pointer;">
                تبديل الحساب
              </button>
            </div>
          </div>
        </div>
      `;
    },

    // UI Elements Strict Enforcement
    applyUIGuards() {
      if (typeof document === 'undefined') return;
      const path = window.location.pathname.split('/').pop().toLowerCase();
      if (path === 'login.html') return;

      // 1. Session check
      if (!this.requireAuth()) return;

      const pageModule = this.getCurrentPageModule();

      // 2. Page-level view guard (Skip dashboard & login)
      if (pageModule !== 'dashboard' && pageModule !== 'login') {
        if (!this.hasPermission(pageModule, 'view')) {
          this.renderAccessDeniedScreen(pageModule, 'view');
          return;
        }
      }

      // 3. Index.html Application Cards Guard (Default-Deny)
      if (pageModule === 'dashboard') {
        document.querySelectorAll('[data-module]').forEach(card => {
          const mod = card.getAttribute('data-module');
          if (mod && !this.hasPermission(mod, 'view')) {
            card.style.display = 'none';
          } else {
            card.style.display = '';
          }
        });
      }

      // 4. Element-Level Action Guards ([data-permission])
      document.querySelectorAll('[data-permission]').forEach(el => {
        const rawPerm = el.getAttribute('data-permission');
        if (!this.hasPermission(rawPerm)) {
          if (el.dataset.guardMode === 'disable') {
            el.disabled = true;
            el.classList.add('opacity-30', 'cursor-not-allowed', 'pointer-events-none');
            el.title = 'لا تمتلك صلاحية لهذا الإجراء (' + rawPerm + ')';
          } else {
            el.style.display = 'none';
          }
        } else {
          if (el.dataset.guardMode === 'disable') {
            el.disabled = false;
            el.classList.remove('opacity-30', 'cursor-not-allowed', 'pointer-events-none');
          } else if (el.style.display === 'none') {
            el.style.display = '';
          }
        }
      });

      // 5. User badge widget mount
      const mount = document.getElementById('masarat-user-badge');
      if (mount) {
        this.renderUserWidget(mount);
      }
    },

    renderUserWidget(mountElement) {
      if (!mountElement) return;
      const user = this.getCurrentUser();
      if (!user) return;

      const roleBadges = {
        admin: '<span class="px-2 py-0.5 rounded-md text-[10px] font-black bg-masarat-gold text-slate-950">👑 مدير عام</span>',
        accountant: '<span class="px-2 py-0.5 rounded-md text-[10px] font-black bg-indigo-100 text-indigo-700">💼 محاسب</span>',
        supervisor: '<span class="px-2 py-0.5 rounded-md text-[10px] font-black bg-sky-100 text-sky-800">🚗 مشرف أسطول</span>',
        data_entry: '<span class="px-2 py-0.5 rounded-md text-[10px] font-black bg-emerald-100 text-emerald-800">✍️ مدخل</span>',
        viewer: '<span class="px-2 py-0.5 rounded-md text-[10px] font-black bg-purple-100 text-purple-800">👁️ مدقق</span>',
        custom: '<span class="px-2 py-0.5 rounded-md text-[10px] font-black bg-slate-200 text-slate-700">⚙️ مخصص</span>'
      };

      mountElement.innerHTML = `
        <div class="relative inline-flex items-center gap-2.5 bg-slate-950 text-white px-3.5 py-1.5 rounded-xl border border-masarat-gold/50 text-xs shadow-md">
          <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
          <span class="text-slate-400 hidden md:inline">المستخدم:</span>
          <span class="font-black text-masarat-gold">${user.name}</span>
          ${roleBadges[user.role] || roleBadges.custom}
          
          <button onclick="window.MasaratAuth.logout()" class="mr-2 bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white px-2.5 py-1 rounded-lg border border-rose-500/40 text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer" title="تسجيل الخروج وإنهاء الجلسة">
            <span>🚪</span>
            <span>خروج</span>
          </button>
        </div>
      `;
    },

    applyGuards() {
      return this.applyUIGuards();
    },

    async switchUser(userId) {
      const res = await fetch('/api/auth/switch-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId })
      });
      return res.json();
    }
  };

  // Multi-Tenant / White-Label Dynamic Company Settings Helper
  function applyCompanyBranding() {
    if (typeof document === 'undefined') return;
    const s = getSystemSettings();
    const companyName = s.company_name || 'مسارات';
    const legalName = s.company_legal_name || companyName;
    const subtitle = s.company_subtitle || 'نظام إدارة وتشغيل أسطول المركبات';

    document.querySelectorAll('[data-company-name]').forEach(el => {
      el.textContent = companyName;
    });
    document.querySelectorAll('[data-company-legal-name]').forEach(el => {
      el.textContent = legalName;
    });
    document.querySelectorAll('[data-company-subtitle]').forEach(el => {
      el.textContent = subtitle;
    });
    document.querySelectorAll('[data-company-address]').forEach(el => {
      el.textContent = s.company_address || '';
    });
    document.querySelectorAll('[data-company-phone]').forEach(el => {
      el.textContent = s.company_phone || '';
    });

    if (companyName !== 'مسارات' && document.title && document.title.includes('مسارات')) {
      document.title = document.title.replace(/مسارات/g, companyName);
    }
  }

  window.MasaratSettings = {
    get: getSystemSettings,
    applyBranding: applyCompanyBranding,
    getCarOilQuotaStats: getCarOilQuotaStats
  };

  // Expose module definitions and role generator
  window.MASARAT_MODULES = MASARAT_MODULES;
  window.MasaratAuth.MODULES = MASARAT_MODULES;
  window.MasaratAuth.generateRolePermissions = generateRolePermissions;
  window.MasaratAuth.logActivity = logActivity;
  window.logActivity = logActivity;

  // Backward compatibility alias
  window.MasaratRBAC = window.MasaratAuth;

  // Global automatic print audit logger
  if (typeof window !== 'undefined') {
    window.addEventListener('beforeprint', () => {
      const cur = window.MasaratAuth ? window.MasaratAuth.getCurrentUser() : null;
      const mod = window.MasaratAuth ? window.MasaratAuth.getCurrentPageModule() : 'dashboard';
      logActivity(cur ? cur.username : 'admin', 'PRINT_REPORT', `طباعة أو تصدير تقرير من شاشة [${mod}]`);
    });
  }

  // Global automatic execution on DOMContentLoaded
  if (typeof document !== 'undefined') {
    window.addEventListener('DOMContentLoaded', () => {
      applyCompanyBranding();
      window.MasaratAuth.applyUIGuards();
    });
  }
})();
