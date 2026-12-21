export const EMPLOYEE_REQUIRED_MESSAGE =
  "Заповніть обов'язкові поля перед збереженням.";

// Використовується сторінкою "Співробітники" фінансиста (таблиця + дровер
// редагування ставки) для однакового форматування суми в обох місцях.
const CURRENCY_SYMBOLS = { UAH: '₴', USD: '$', EUR: '€' };

export const formatRate = (rate, currency) => {
  const symbol = CURRENCY_SYMBOLS[currency] || '';
  const formattedNumber = String(rate).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${symbol}${formattedNumber}`;
};

// Відомості показують суми цілими (точні значення лишаються в розрахунках).
export const formatWholeAmount = (value, currency) =>
  formatRate(Math.round(Number(value) || 0), currency);

// Використовується в "Зарплатній відомості" — і inline-редагуванням у таблиці,
// і масовим редагуванням — щоб обидва місця клемпили однаково.
export const clampToRange = (value, min, max) => {
  if (value === '') return value;
  const num = Number(value);
  if (Number.isNaN(num)) return value;
  return String(Math.min(max, Math.max(min, num)));
};

// "Налаштовано" — коли заповнені організаційні поля призначення (unit,
// department, subdivision, керівник, дата прийому) і фінансові (ставка,
// валюта, форма оплати, дата дії ставки, податки, реквізити).
const CONFIG_FIELD_LABELS = {
  unit: 'unit',
  department: 'Department',
  subdivision: 'Subdivision',
  manager: 'Керівник',
  hire_date: 'Дата прийому',
  rate: 'Ставка',
  currency: 'Валюта',
  payment_form: 'Форма оплати',
  payment_details: 'Реквізити',
  rate_date: 'Дата початку',
  tax_formula: 'Податки',
};

// Усі поля, крім payment_details, належать конкретному призначенню, не
// людині — тому другий аргумент.
export const getMissingConfigFields = (employee, assignment = employee) =>
  Object.entries(CONFIG_FIELD_LABELS)
    .filter(([key]) => {
      const value = key === 'payment_details' ? employee?.[key] : assignment?.[key];
      return !value;
    })
    .map(([, label]) => label);

export const isEmployeeConfigured = (employee, assignment = employee) =>
  getMissingConfigFields(employee, assignment).length === 0;

// Один статус на всього співробітника — "Налаштовано" лише коли ВСІ його
// призначення повністю заповнені, не хоча б одне.
export const getEmployeeMissingConfigFields = employee => {
  const slots = employee?.assignments?.length ? employee.assignments : [employee];
  const missing = new Set();
  slots.forEach(assignment => {
    getMissingConfigFields(employee, assignment).forEach(label => missing.add(label));
  });
  return [...missing];
};

export const isEmployeeFullyConfigured = employee =>
  getEmployeeMissingConfigFields(employee).length === 0;

export const employeeFields = [
  { key: 'unit', label: 'unit' },
  { key: 'department', label: 'Department' },
  { key: 'subdivision', label: 'Subdivision' },
  { key: 'position', label: 'Position' },
  { key: 'full_name', label: 'Full Name' },
  { key: 'accounting_full_name', label: 'ПІБ 1С' },
  { key: 'local_full_name', label: 'ПІБ' },
  { key: 'payment_form', label: 'Форма оплати' },
  { key: 'payment_details', label: 'Реквізити' },
  { key: 'tax_id', label: 'ІПН' },
  { key: 'gender', label: 'Стать' },
  { key: 'work_schedule', label: 'Графік роботи' },
  { key: 'contacts', label: 'Контакти' },
  { key: 'manager', label: 'Керівник' },
  { key: 'hire_date', label: 'Дата прийому' },
  { key: 'termination_date', label: 'Дата звільнення' },
];

export const employeeLookupFieldIds = {
  unit: 'unit_id',
  department: 'department_id',
  subdivision: 'subdivision_id',
  payment_form: 'payment_form_id',
  manager: 'manager_id',
};

// Мінімальний набір для створення кадровиком — решта необов'язкові.
export const requiredEmployeeFields = [
  'local_full_name',
  'accounting_full_name',
  'tax_id',
  'payment_details',
];

// "Особисті дані" — заповнюються один раз на людину. "Призначення" —
// окремий блок на кожного керівника (unit/department/subdivision/посада/
// графік/дати/форма оплати/сам керівник) — один співробітник може мати
// кілька таких блоків одночасно (MAX_ASSIGNMENTS_PER_EMPLOYEE = 3,
// синхронізовано з бекендом).
export const MAX_ASSIGNMENTS_PER_EMPLOYEE = 3;

export const personFieldKeys = [
  'full_name',
  'accounting_full_name',
  'local_full_name',
  'payment_details',
  'tax_id',
  'gender',
  'contacts',
];

export const assignmentFieldKeys = [
  'manager',
  'unit',
  'department',
  'subdivision',
  'position',
  'work_schedule',
  'payment_form',
  'hire_date',
  'termination_date',
];

export const emptyAssignment = {
  id: null,
  manager_id: '',
  unit_id: '',
  department_id: '',
  subdivision_id: '',
  position: '',
  work_schedule: '',
  payment_form_id: '',
  hire_date: '',
  termination_date: '',
};

export const normalizeAssignment = assignment => ({
  ...emptyAssignment,
  id: assignment?.id ?? null,
  manager_id: assignment?.manager_id ?? assignment?.manager_user?.id ?? '',
  unit_id: assignment?.unit_id ?? assignment?.unit_details?.id ?? '',
  department_id:
    assignment?.department_id ?? assignment?.department_details?.id ?? '',
  subdivision_id:
    assignment?.subdivision_id ?? assignment?.subdivision_details?.id ?? '',
  position: assignment?.position ?? '',
  work_schedule: assignment?.work_schedule ?? '',
  payment_form_id:
    assignment?.payment_form_id ?? assignment?.payment_form_details?.id ?? '',
  hire_date: String(assignment?.hire_date ?? '').slice(0, 10),
  termination_date: String(assignment?.termination_date ?? '').slice(0, 10),
});

export const buildAssignmentPayload = assignment => ({
  manager_id: assignment.manager_id || null,
  unit_id: assignment.unit_id || null,
  department_id: assignment.department_id || null,
  subdivision_id: assignment.subdivision_id || null,
  position: normalizeEmployeeValue(assignment.position),
  work_schedule: normalizeEmployeeValue(assignment.work_schedule),
  payment_form_id: assignment.payment_form_id || null,
  hire_date: normalizeEmployeeValue(assignment.hire_date),
  termination_date: normalizeEmployeeValue(assignment.termination_date) || null,
});

// Формула розрахунку поки не зашита на фронті — лише фіксований список назв
// для вибору фінансистом (StaffRateDrawer), синхронізований з
// TAX_FORMULA_OPTIONS у fin_bk_back/routes/employees.py.
export const taxFormulaOptions = [
  'ставка Nett',
  'ставка Gross',
  'ставка без КП',
  'ставка + КП (6%)',
  'ставка + КП (6%+ЄСВ)',
];

export const genderOptions = [
  { value: 'Ж', label: 'Ж' },
  { value: 'Ч', label: 'Ч' },
];

export const workScheduleOptions = [
  { value: 'Part', label: 'Part' },
  { value: 'Full', label: 'Full' },
];

export const employeeImportAliases = {
  unit: ['unit', 'юніт'],
  department: ['department', 'департамент'],
  subdivision: ['subdivision', 'підрозділ'],
  position: ['position', 'посада'],
  full_name: ['full name', 'fullname'],
  accounting_full_name: ['піб 1с', 'піб1с', '1с'],
  local_full_name: ['піб'],
  payment_form: ['форма оплати'],
  payment_details: ['реквізити'],
  tax_id: ['іпн', 'ipn', 'tax id', 'tax_id'],
  gender: ['стать', 'gender'],
  work_schedule: ['графік роботи', 'графік', 'work schedule', 'work_schedule'],
  contacts: ['контакти', 'contacts'],
  manager: ['керівник', 'manager'],
  hire_date: ['дата прийому', 'hire date', 'hire_date'],
  termination_date: ['дата звільнення', 'termination date', 'termination_date'],
};

export const emptyEmployee = employeeFields.reduce((acc, field) => {
  acc[field.key] = '';
  return acc;
}, {});

Object.values(employeeLookupFieldIds).forEach(field => {
  emptyEmployee[field] = '';
});

export const normalizeEmployeeValue = value =>
  String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ');

export const normalizeComparableValue = value =>
  normalizeEmployeeValue(value).toLowerCase();

export const toEmployeeOptionLabel = value =>
  normalizeEmployeeValue(
    value?.name ?? value?.label ?? value?.title ?? value?.value ?? value
  );

export const buildEmployeeOptions = values => {
  const labels = values.map(toEmployeeOptionLabel).filter(Boolean);
  const uniqueLabels = [...new Set(labels)];

  return uniqueLabels
    .sort((a, b) =>
      a.localeCompare(b, 'uk', { numeric: true, sensitivity: 'base' })
    )
    .map(label => ({
      value: label,
      label,
    }));
};

export const buildEmployeeFieldOptions = (
  employees,
  fieldKey,
  extraValues = []
) =>
  buildEmployeeOptions([
    ...extraValues,
    ...(employees || []).map(employee => employee?.[fieldKey]),
  ]);

export const getEmployeeId = employee =>
  employee?.id ?? employee?.employee_id ?? employee?.profile_id;

export const normalizeEmployee = employee => ({
  ...emptyEmployee,
  ...employee,
  id: getEmployeeId(employee),
  unit_id: employee?.unit_id ?? employee?.unit_details?.id ?? '',
  department_id:
    employee?.department_id ?? employee?.department_details?.id ?? '',
  subdivision_id:
    employee?.subdivision_id ?? employee?.subdivision_details?.id ?? '',
  payment_form_id:
    employee?.payment_form_id ?? employee?.payment_form_details?.id ?? '',
  manager_id: employee?.manager_id ?? employee?.manager_user?.id ?? '',
  tax_id: normalizeEmployeeValue(employee?.tax_id ?? employee?.ipn),
  accounting_full_name: normalizeEmployeeValue(
    employee?.accounting_full_name ?? employee?.pib_1c
  ),
  local_full_name: normalizeEmployeeValue(
    employee?.local_full_name ?? employee?.pib
  ),
  hire_date: normalizeEmployeeValue(employee?.hire_date).slice(0, 10),
  termination_date: normalizeEmployeeValue(employee?.termination_date).slice(
    0,
    10
  ),
});

// Тільки особисті дані людини — Unit/Department/Subdivision/Position/
// керівник/графік/дати тепер належать окремому призначенню
// (buildAssignmentPayload), не самій людині.
export const buildEmployeePayload = (data, creationSource = undefined) => {
  const payload = personFieldKeys.reduce((acc, key) => {
    const lookupIdField = employeeLookupFieldIds[key];

    if (lookupIdField) {
      acc[lookupIdField] = data[lookupIdField] || null;
      return acc;
    }

    acc[key] = normalizeEmployeeValue(data[key]);
    return acc;
  }, {});

  if (creationSource) {
    payload.creation_source = creationSource;
  }

  return payload;
};

const hasSharedNamePart = (left, right) => {
  const leftParts = normalizeComparableValue(left)
    .split(' ')
    .filter(part => part.length >= 3);
  const rightValue = normalizeComparableValue(right);

  return leftParts.some(part => rightValue.includes(part));
};

export const findEmployeeDuplicate = (employees, candidate, ignoredId = null) => {
  const payload = buildEmployeePayload(candidate);
  const taxId = normalizeComparableValue(payload.tax_id);
  const accountingName = normalizeComparableValue(payload.accounting_full_name);

  const comparableEmployees = employees
    .map(normalizeEmployee)
    .filter(employee => String(employee.id) !== String(ignoredId ?? ''));

  const fullDuplicate = comparableEmployees.find(employee => {
    return (
      taxId &&
      accountingName &&
      normalizeComparableValue(employee.tax_id) === taxId &&
      normalizeComparableValue(employee.accounting_full_name) === accountingName
    );
  });

  if (fullDuplicate) {
    return { type: 'error', reason: 'full', employee: fullDuplicate };
  }

  const taxDuplicate = comparableEmployees.find(
    employee => taxId && normalizeComparableValue(employee.tax_id) === taxId
  );

  if (taxDuplicate) {
    return { type: 'error', reason: 'tax_id', employee: taxDuplicate };
  }

  const similarName = comparableEmployees.find(employee => {
    return (
      hasSharedNamePart(payload.accounting_full_name, employee.accounting_full_name) ||
      hasSharedNamePart(payload.local_full_name, employee.local_full_name) ||
      hasSharedNamePart(payload.local_full_name, employee.accounting_full_name)
    );
  });

  if (similarName) {
    return { type: 'warning', reason: 'similar_name', employee: similarName };
  }

  return null;
};

export const getEmployeeHistory = employee =>
  employee?.history ?? employee?.profile_history ?? employee?.audit_log ?? [];
