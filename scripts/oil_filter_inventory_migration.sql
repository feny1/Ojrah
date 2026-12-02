-- ============================================================================
-- نظام الأجرة / مسارات (Ojrah Fleet Management System)
-- ملف الترحيل الإضافي الآمن لقاعدة البيانات (Additive Non-Destructive Migration)
-- الميزات المضافة:
--   1. حصة وعداد تغيير الزيت والسيفون لكل مركبة وعقد
--   2. إدارة مخزون الزيوت والسيفونات وحركات التوريد والصرف التلقائي
--   3. مرونة الإعدادات وبيانات الشركة لدعم النسخ لشركات تأجير أخرى
-- ملاحظة: جميع التعديلات إضافية بالكامل مع قيم افتراضية آمنة للحفاظ على البيانات السابقة
-- ============================================================================

-- ----------------------------------------------------------------------------
-- أولاً: جدول الإعدادات العامة وبيانات المنشأة (Multi-Tenant / White-Label Settings)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS system_settings (
    setting_key VARCHAR(100) PRIMARY KEY,
    setting_value TEXT NOT NULL,
    description VARCHAR(255) DEFAULT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO system_settings (setting_key, setting_value, description) VALUES
    ('company_name', 'مسارات', 'الاسم المختصر للشركة في الواجهة الرئيسية'),
    ('company_legal_name', 'مؤسسة مسارات لتأجير وتشغيل المركبات', 'الاسم الرسمي الكامل للمنشأة في العقود والفواتير والسندات'),
    ('company_subtitle', 'نظام إدارة وتشغيل أسطول المركبات', 'الوصف الفرعي لنشاط الشركة'),
    ('company_cr_number', '', 'رقم السجل التجاري للمنشأة'),
    ('company_phone', '', 'رقم التواصل الرسمي للمنشأة'),
    ('company_address', 'المملكة العربية السعودية', 'العنوان الوطني / المقر الرئيسي'),
    ('vat_number', '310123456700003', 'الرقم الضريبي للمنشأة'),
    ('weekly_due_day', '5', 'يوم الاستحقاق الأسبوعي للعقود (5 = الجمعة)'),
    ('auto_recurring_enabled', '1', 'تفعيل أتمتة الاستحقاق الأسبوعي'),
    ('default_oil_quota', '3', 'الحد الافتراضي لعدد مرات تغيير الزيت والسيفون المشمولة لكل مركبة'),
    ('default_oil_sale_price', '85.00', 'السعر الافتراضي لاحتساب الزيت في المديونية عند تجاوز الحصة'),
    ('default_filter_sale_price', '35.00', 'السعر الافتراضي لاحتساب السيفون في المديونية عند تجاوز الحصة')
ON DUPLICATE KEY UPDATE setting_key = setting_key;

-- ----------------------------------------------------------------------------
-- ثانياً: التعديلات الإضافية الآمنة على جدول المركبات والعقود
-- ----------------------------------------------------------------------------
ALTER TABLE cars
    ADD COLUMN oil_change_quota INT NOT NULL DEFAULT 3 COMMENT 'عدد مرات تغيير الزيت والسيفون المشمولة مجاناً للمركبة',
    ADD COLUMN oil_quota_reset_after_id INT NULL DEFAULT NULL COMMENT 'معرف آخر سجل صيانة قبل بدء دورة حصة جديدة للمركبة';

ALTER TABLE contracts
    ADD COLUMN oil_change_quota INT NULL DEFAULT 3 COMMENT 'حصة تغيير الزيت والسيفون المخصصة للعقد';

-- ----------------------------------------------------------------------------
-- ثالثاً: جدول أصناف مخزون الزيوت والسيفونات (Oil & Filter Inventory Items)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS inventory_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    item_name VARCHAR(191) NOT NULL COMMENT 'اسم الصنف (مثل: زيت محرك تخليقي أو سيفون أصلي)',
    item_type ENUM('oil', 'filter') NOT NULL COMMENT 'نوع الصنف: oil = زيت، filter = سيفون',
    brand VARCHAR(120) DEFAULT '' COMMENT 'الماركة أو الشركة المصنعة',
    viscosity VARCHAR(80) DEFAULT '' COMMENT 'درجة اللزوجة للزيت أو رقم الموديل للسيفون',
    unit VARCHAR(50) NOT NULL DEFAULT 'عبوة' COMMENT 'وحدة القياس (عبوة / لتر / حبة)',
    quantity DECIMAL(10, 2) NOT NULL DEFAULT 0.00 COMMENT 'الكمية المتوفرة حالياً في المخزون',
    purchase_cost DECIMAL(10, 2) NOT NULL DEFAULT 0.00 COMMENT 'تكلفة الشراء للوحدة الواحدة',
    sale_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00 COMMENT 'سعر الاحتساب في المديونية على السائق عند تجاوز الحصة',
    min_stock_alert DECIMAL(10, 2) NOT NULL DEFAULT 5.00 COMMENT 'حد التنبيه لنقص المخزون',
    notes TEXT DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- رابعاً: جدول حركات المخزون (التوريد الوارد والخصم التلقائي للصيانة)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS inventory_transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    item_id INT NOT NULL COMMENT 'معرف الصنف في جدول المخزون',
    transaction_type ENUM('supply', 'maintenance_deduction', 'reversal', 'adjustment') NOT NULL COMMENT 'نوع الحركة المخزنية',
    quantity DECIMAL(10, 2) NOT NULL COMMENT 'الكمية الواردة أو المنصرفة',
    quantity_before DECIMAL(10, 2) NOT NULL DEFAULT 0.00 COMMENT 'الرصيد قبل الحركة',
    quantity_after DECIMAL(10, 2) NOT NULL DEFAULT 0.00 COMMENT 'الرصيد بعد الحركة',
    unit_cost DECIMAL(10, 2) NOT NULL DEFAULT 0.00 COMMENT 'تكلفة الوحدة وقت الحركة',
    unit_sale_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00 COMMENT 'سعر الاحتساب وقت الحركة',
    related_maintenance_id INT NULL DEFAULT NULL COMMENT 'معرف سجل الصيانة المرتبط بالخصم التلقائي',
    related_car_id INT NULL DEFAULT NULL COMMENT 'معرف المركبة المستفيدة',
    related_driver_id INT NULL DEFAULT NULL COMMENT 'معرف السائق المرتبط',
    supplier_name VARCHAR(191) DEFAULT '' COMMENT 'اسم المورد أو جهة التوريد عند الإضافة',
    reference_number VARCHAR(100) DEFAULT '' COMMENT 'رقم فاتورة التوريد أو المرجع',
    notes TEXT DEFAULT NULL COMMENT 'تفاصيل وبيان الحركة بالعربية',
    transaction_date DATE NOT NULL,
    created_by VARCHAR(100) DEFAULT 'admin',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_inv_tx_item FOREIGN KEY (item_id) REFERENCES inventory_items(id) ON DELETE CASCADE
);

-- ----------------------------------------------------------------------------
-- خامساً: التعديلات الإضافية على جدول الصيانة لربط المخزون والحصة والمديونية
-- ----------------------------------------------------------------------------
ALTER TABLE maintenance
    ADD COLUMN driver_id INT NULL DEFAULT NULL COMMENT 'معرف السائق المرتبط بالمركبة وقت الصيانة',
    ADD COLUMN oil_item_id INT NULL DEFAULT NULL COMMENT 'معرف صنف الزيت المخصوم من المخزون',
    ADD COLUMN oil_quantity DECIMAL(10, 2) NOT NULL DEFAULT 0.00 COMMENT 'كمية الزيت المستهلكة',
    ADD COLUMN filter_item_id INT NULL DEFAULT NULL COMMENT 'معرف صنف السيفون المخصوم من المخزون',
    ADD COLUMN filter_quantity DECIMAL(10, 2) NOT NULL DEFAULT 0.00 COMMENT 'كمية السيفون المستهلكة',
    ADD COLUMN quota_sequence INT NULL DEFAULT NULL COMMENT 'ترتيب عملية تغيير الزيت للمركبة (مثلاً 1، 2، 3، 4)',
    ADD COLUMN quota_limit INT NULL DEFAULT NULL COMMENT 'الحد الأقصى للحصة المشمولة وقت العملية',
    ADD COLUMN quota_status VARCHAR(40) NOT NULL DEFAULT 'not_applicable' COMMENT 'included = ضمن الحصة، exceeded = تجاوز الحصة',
    ADD COLUMN quota_status_label VARCHAR(150) NOT NULL DEFAULT 'صيانة عامة' COMMENT 'التصنيف العربي للحصة (ضمن الحصة المشمولة / تجاوز الحصة - على حساب السائق/العميل)';
