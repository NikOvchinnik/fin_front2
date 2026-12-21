import { useCallback, useEffect, useMemo, useState } from 'react';
import { Notify } from 'notiflix';
import { Tooltip, useMediaQuery } from '@mui/material';
import DocTitle from '../../components/DocTitle/DocTitle';
import Form from '../../components/Form/Form';
import Icon from '../../components/Icon/Icon';
import Loader from '../../components/Loader/Loader';
import ModalWindow from '../../components/ModalWindow/ModalWindow';
import Table from '../../components/Table/Table';
import EmployeeForm from '../../components/Forms/EmployeeForm/EmployeeForm';
import GoogleSheetImportForm from '../../components/Forms/GoogleSheetImportForm/GoogleSheetImportForm';
import ModalColumnsForm from '../../components/Forms/ModalColumnsForm/ModalColumnsForm';
import StaffRateDrawer from '../../components/StaffRateDrawer/StaffRateDrawer';
import PaymentChangeNote from '../../components/PaymentChangeNote/PaymentChangeNote';
import { getEmployees } from '../../helpers/axios/employees';
import {
  buildEmployeeFieldOptions,
  employeeFields,
  formatRate,
  getEmployeeHistory,
  getEmployeeMissingConfigFields,
  isEmployeeFullyConfigured,
  normalizeEmployee,
} from '../../helpers/employees';
import { exportToCSV } from '../../helpers/exportToCSV';
import { FILTER_ALL } from '../../helpers/status';
import style from './EmployeesPage.module.css';

const EMPLOYEE_STATUS_ACTIVE = 'active';
const EMPLOYEE_STATUS_TERMINATED = 'terminated';
const SHOW_EMPLOYEE_HISTORY_ACTION = false;
const PAYMENT_NOTE_KEYS = ['payment_form', 'payment_details'];

const withAllOption = options => [
  { value: FILTER_ALL, label: 'Усі' },
  ...options,
];

// Ці поля належать конкретному призначенню (керівнику), не людині — якщо в
// співробітника кілька призначень і значення в них різні, показуємо бейдж
// "+N" з розгортанням решти значень просто в цій-таки комірці.
const ASSIGNMENT_DISPLAY_FIELD_KEYS = [
  'unit',
  'department',
  'subdivision',
  'position',
  'work_schedule',
  'payment_form',
  'payment_details',
  'manager',
  'hire_date',
  'termination_date',
];

const isAssignmentTerminated = assignment => Boolean(assignment?.termination_date);

const slotClassName = (index, assignment) =>
  `${index === 0 ? style.multiValuePrimary : style.multiValueExtra} ${
    isAssignmentTerminated(assignment) ? style.multiValueTerminated : ''
  }`;

const EmployeesPage = () => {
  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState([]);
  const [modalType, setModalType] = useState(null);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [showAllFilters, setShowAllFilters] = useState(false);
  const [selectedFilters, setSelectedFilters] = useState({
    unit: FILTER_ALL,
    department: FILTER_ALL,
    subdivision: FILTER_ALL,
    position: FILTER_ALL,
    payment_form: FILTER_ALL,
    manager: FILTER_ALL,
    status: FILTER_ALL,
  });
  const [textFilters, setTextFilters] = useState({
    name: '',
    tax_id: '',
  });
  const [visibleColumns, setVisibleColumns] = useState(() => {
    const saved = localStorage.getItem('visibleEmployeeColumns');
    return saved ? JSON.parse(saved) : 'All';
  });
  const [expandedRowIds, setExpandedRowIds] = useState(() => new Set());
  const [rateDrawerEmployee, setRateDrawerEmployee] = useState(null);
  const [rateDrawerAssignmentId, setRateDrawerAssignmentId] = useState(null);
  const isMobile = useMediaQuery('(max-width: 1024px)');

  const toggleRowExpand = employeeId => {
    setExpandedRowIds(prev => {
      const next = new Set(prev);
      if (next.has(employeeId)) next.delete(employeeId);
      else next.add(employeeId);
      return next;
    });
  };

  // Сирий об'єкт з employees, не з employeeRows (там порожні поля — "-").
  const openRateDrawer = useCallback(
    (employee, assignmentId) => {
      const rawEmployee = employees.find(e => e.id === employee.id) || employee;
      setRateDrawerEmployee(rawEmployee);
      setRateDrawerAssignmentId(
        assignmentId ?? rawEmployee.assignments?.[0]?.id ?? null
      );
    },
    [employees]
  );

  const fetchData = useCallback(async () => {
    try {
      const response = await getEmployees();
      const list = Array.isArray(response) ? response : response?.employees ?? [];
      setEmployees(list.map(normalizeEmployee));
    } catch {
      Notify.failure('Сталася помилка, спробуйте ще раз');
      setEmployees([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const closeModal = useCallback(() => {
    setModalType(null);
    setSelectedEmployee(null);
  }, []);

  // Таблиця рендериться з employeeRows, де кожне порожнє поле замінене на
  // "-" для показу (див. employeeRows нижче) — тому row.original з таблиці
  // не годиться напряму для редагування. Береться реальний об'єкт
  // співробітника з employees за id, щоб порожні поля лишались порожніми.
  const openEditModal = useCallback(employee => {
    const rawEmployee = employees.find(e => e.id === employee.id) || employee;
    setSelectedEmployee(rawEmployee);
    setModalType('edit');
  }, [employees]);

  const openHistoryModal = useCallback(employee => {
    const rawEmployee = employees.find(e => e.id === employee.id) || employee;
    setSelectedEmployee(rawEmployee);
    setModalType('history');
  }, [employees]);

  const filterOptions = useMemo(
    () => ({
      unit: withAllOption(buildEmployeeFieldOptions(employees, 'unit')),
      department: withAllOption(
        buildEmployeeFieldOptions(employees, 'department')
      ),
      subdivision: withAllOption(
        buildEmployeeFieldOptions(employees, 'subdivision')
      ),
      position: withAllOption(buildEmployeeFieldOptions(employees, 'position')),
      payment_form: withAllOption(
        buildEmployeeFieldOptions(employees, 'payment_form')
      ),
      manager: withAllOption(buildEmployeeFieldOptions(employees, 'manager')),
    }),
    [employees]
  );

  const filteredEmployees = useMemo(() => {
    let rows = employees;

    Object.entries(selectedFilters).forEach(([key, value]) => {
      if (!value || value === FILTER_ALL || key === 'status') return;
      rows = rows.filter(employee => employee[key] === value);
    });

    if (selectedFilters.status === EMPLOYEE_STATUS_ACTIVE) {
      rows = rows.filter(employee => !employee.termination_date);
    }

    if (selectedFilters.status === EMPLOYEE_STATUS_TERMINATED) {
      rows = rows.filter(employee => employee.termination_date);
    }

    if (textFilters.name) {
      rows = rows.filter(employee =>
        [
          employee.full_name,
          employee.accounting_full_name,
          employee.local_full_name,
        ]
          .join(' ')
          .toLowerCase()
          .includes(textFilters.name)
      );
    }

    if (textFilters.tax_id) {
      rows = rows.filter(employee =>
        String(employee.tax_id ?? '').includes(textFilters.tax_id)
      );
    }

    return rows;
  }, [employees, selectedFilters, textFilters]);

  const employeeRows = useMemo(
    () =>
      [...filteredEmployees]
        // "Не налаштовано" — згори. Сортуємо до підміни полів на "-" нижче.
        .sort((a, b) => {
          const aConfigured = isEmployeeFullyConfigured(a) ? 1 : 0;
          const bConfigured = isEmployeeFullyConfigured(b) ? 1 : 0;
          return aConfigured - bConfigured;
        })
        .map(employee => {
          const row = { ...employee };

          employeeFields.forEach(field => {
            row[field.key] = employee[field.key] || '-';
            row[`${field.key}_plain`] = employee[field.key] || '';
          });

          return row;
        }),
    [filteredEmployees]
  );

  // CSV не має поняття "згорнути/розгорнути" — тому для експорту, на
  // відміну від показу в таблиці, кожне ДОДАТКОВЕ призначення співробітника
  // стає окремим рядком (інакше друге/третє призначення просто губилось би).
  const csvRows = useMemo(
    () =>
      employeeRows.flatMap(employee => {
        const assignments = employee.assignments || [];
        if (assignments.length <= 1) return [employee];

        return assignments.map(assignment => {
          const row = { ...employee };
          ASSIGNMENT_DISPLAY_FIELD_KEYS.forEach(key => {
            const value = assignment?.[key] || '';
            row[key] = value || '-';
            row[`${key}_plain`] = value;
          });
          return row;
        });
      }),
    [employeeRows]
  );

  // Обидва рахуємо з ОДНОГО й того самого (вже відфільтрованого) списку —
  // інакше, коли фільтр звужує вибірку, підсумкові бейджі показують суміш
  // "загальна кількість по всій компанії" і "кількість у поточному фільтрі".
  const activeEmployeesCount = filteredEmployees.filter(
    employee => !employee.termination_date
  ).length;
  const terminatedEmployeesCount =
    filteredEmployees.length - activeEmployeesCount;

  const columns = useMemo(
    () => [
      {
        accessorKey: 'status',
        header: 'Статус',
        cell: ({ row }) => {
          const employee =
            employees.find(e => e.id === row.original.id) || row.original;
          const missingFields = getEmployeeMissingConfigFields(employee);
          const configured = missingFields.length === 0;
          const badge = (
            <span
              className={`${style.statusBadge} ${
                configured ? style.statusConfigured : style.statusNotConfigured
              }`}
            >
              <span className={style.statusDot} />
              {configured ? 'Налаштовано' : 'Не налаштовано'}
            </span>
          );

          return (
            <div className={style.multiValueCell}>
              <div className={style.multiValuePrimary}>
                {configured ? (
                  badge
                ) : (
                  <Tooltip
                    title={`Незаповнені поля: ${missingFields.join(', ')}`}
                    arrow
                  >
                    {badge}
                  </Tooltip>
                )}
              </div>
            </div>
          );
        },
      },
      ...employeeFields.map((field, fieldIndex) => ({
        accessorKey: field.key,
        header: field.label,
        cell: ({ row }) => {
          const employee = row.original;
          const assignments = employee.assignments || [];
          const hasMultipleAssignments = assignments.length > 1;
          const primaryValue = employee[field.key] || '-';
          const isFirstColumn = fieldIndex === 0;
          const isExpanded = expandedRowIds.has(employee.id);

          // Стрілочка розгортання сидить лише в першій колонці — клік по
          // ній (або будь-де в рядку) розгортає решту призначень.
          const showToggle = isFirstColumn && hasMultipleAssignments;

          // Кожна колонка, що належить призначенню, а не людині, при
          // розгортанні показує решту значень нижче основного — але лише
          // якщо вони справді відрізняються (щоб не дублювати однакове
          // значення, коли в обох призначеннях, наприклад, той самий Unit).
          const uniqueValues =
            ASSIGNMENT_DISPLAY_FIELD_KEYS.includes(field.key) &&
            hasMultipleAssignments
              ? [...new Set(assignments.map(item => item?.[field.key] || '-'))]
              : [primaryValue];
          const extraValues =
            uniqueValues.length > 1 ? uniqueValues.slice(1) : [];

          // Завжди та сама структура (обгортка + фіксована висота рядка),
          // навіть коли додавати нічого — щоб висота першого рядка
          // збігалась в усіх колонках і другі рядки вирівнювались по одній
          // лінії.

          return (
            <div className={style.multiValueCell}>
              <div className={style.multiValuePrimary}>
                {showToggle && (
                  <button
                    type="button"
                    className={style.rowExpandToggle}
                    onClick={event => {
                      event.stopPropagation();
                      toggleRowExpand(employee.id);
                    }}
                  >
                    <Icon
                      id="chevron-up"
                      className={`${style.multiValueChevron} ${
                        isExpanded ? '' : style.multiValueChevronCollapsed
                      }`}
                    />
                  </button>
                )}
                {PAYMENT_NOTE_KEYS.includes(field.key) ? (
                  <PaymentChangeNote
                    field={field.key}
                    notes={
                      employees.find(e => e.id === employee.id)
                        ?.payment_change_notes?.[field.key]
                    }
                  >
                    <span>{primaryValue}</span>
                  </PaymentChangeNote>
                ) : (
                  <span>{primaryValue}</span>
                )}
              </div>
              {isExpanded &&
                extraValues.map((value, index) => (
                  <div key={index} className={style.multiValueExtra}>
                    {value}
                  </div>
                ))}
            </div>
          );
        },
      })),
      {
        accessorKey: 'taxes',
        header: 'Податки',
        cell: ({ row }) => {
          const employee =
            employees.find(e => e.id === row.original.id) || row.original;
          const assignments = employee.assignments || [];
          const isExpanded = expandedRowIds.has(employee.id);
          const slots = assignments.length ? assignments : [employee];

          return (
            <div className={style.multiValueCell}>
              {slots.map((assignment, index) => {
                if (index > 0 && !isExpanded) return null;
                return (
                  <div
                    key={assignment?.id ?? index}
                    className={slotClassName(index, assignment)}
                  >
                    {assignment.tax_formula ? (
                      <div className={style.rateValueCell}>
                        <span>{assignment.tax_formula}</span>
                        <Tooltip title="Редагувати податки" arrow>
                          <button
                            type="button"
                            className={style.rateEditBtn}
                            onClick={event => {
                              event.stopPropagation();
                              openRateDrawer(employee, assignment?.id);
                            }}
                          >
                            <Icon id="edit" className={style.rateEditIcon} />
                          </button>
                        </Tooltip>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className={style.addRateBtn}
                        onClick={event => {
                          event.stopPropagation();
                          openRateDrawer(employee, assignment?.id);
                        }}
                      >
                        <Icon id="add" className={style.addRateIcon} />
                        Обрати податки
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          );
        },
      },
      {
        accessorKey: 'currency',
        header: 'Валюта',
        cell: ({ row }) => {
          const employee =
            employees.find(e => e.id === row.original.id) || row.original;
          const assignments = employee.assignments || [];
          const isExpanded = expandedRowIds.has(employee.id);
          const slots = assignments.length ? assignments : [employee];

          return (
            <div className={style.multiValueCell}>
              {slots.map((assignment, index) => {
                if (index > 0 && !isExpanded) return null;
                return (
                  <div
                    key={assignment?.id ?? index}
                    className={slotClassName(index, assignment)}
                  >
                    {assignment.currency || '-'}
                  </div>
                );
              })}
            </div>
          );
        },
      },
      {
        accessorKey: 'rate',
        header: 'Ставка',
        cell: ({ row }) => {
          const employee =
            employees.find(e => e.id === row.original.id) || row.original;
          const assignments = employee.assignments || [];
          const hasMultipleAssignments = assignments.length > 1;
          const isExpanded = expandedRowIds.has(employee.id);
          const slots = assignments.length ? assignments : [employee];

          return (
            <div className={style.multiValueCell}>
              {slots.map((assignment, index) => {
                if (index > 0 && !isExpanded) return null;
                return (
                  <div
                    key={assignment?.id ?? index}
                    className={slotClassName(index, assignment)}
                  >
                    {assignment.rate ? (
                      <div className={style.rateValueCell}>
                        <span>{formatRate(assignment.rate, assignment.currency)}</span>
                        <Tooltip title="Редагувати ставку" arrow>
                          <button
                            type="button"
                            className={style.rateEditBtn}
                            onClick={event => {
                              event.stopPropagation();
                              openRateDrawer(employee, assignment?.id);
                            }}
                          >
                            <Icon id="edit" className={style.rateEditIcon} />
                          </button>
                        </Tooltip>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className={style.addRateBtn}
                        onClick={event => {
                          event.stopPropagation();
                          openRateDrawer(employee, assignment?.id);
                        }}
                      >
                        <Icon id="add" className={style.addRateIcon} />
                        Додати ставку
                      </button>
                    )}
                    {index === 0 && hasMultipleAssignments && (
                      <button
                        type="button"
                        className={style.rowExpandToggle}
                        onClick={event => {
                          event.stopPropagation();
                          toggleRowExpand(employee.id);
                        }}
                      >
                        <Icon
                          id="chevron-up"
                          className={`${style.multiValueChevron} ${
                            isExpanded ? '' : style.multiValueChevronCollapsed
                          }`}
                        />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          );
        },
      },
      {
        accessorKey: 'actions',
        header: 'Дії',
        cell: ({ row }) => (
          <div className={style.actionsCell}>
            <button
              type="button"
              className={style.iconBtn}
              title="Редагувати"
              onClick={event => {
                event.stopPropagation();
                openEditModal(row.original);
              }}
            >
              <Icon id="edit" className={style.actionIcon} />
            </button>
            {SHOW_EMPLOYEE_HISTORY_ACTION && (
              <button
                type="button"
                className={style.historyBtn}
                onClick={event => {
                  event.stopPropagation();
                  openHistoryModal(row.original);
                }}
              >
                Історія
              </button>
            )}
          </div>
        ),
      },
    ],
    [openEditModal, openHistoryModal, openRateDrawer, expandedRowIds, employees]
  );

  const filteredColumns = useMemo(() => {
    if (visibleColumns === 'All') return columns;
    return columns.filter(col => visibleColumns.includes(col.accessorKey));
  }, [columns, visibleColumns]);

  const hiddenColumnsCount =
    visibleColumns === 'All' ? 0 : columns.length - visibleColumns.length;

  const handleColumnToggle = accessorKey => {
    setVisibleColumns(prev => {
      let updated;

      if (prev === 'All') {
        updated = columns
          .map(column => column.accessorKey)
          .filter(key => key !== accessorKey);
      } else {
        updated = prev.includes(accessorKey)
          ? prev.filter(key => key !== accessorKey)
          : [...prev, accessorKey];

        if (updated.length === columns.length) updated = 'All';
      }

      localStorage.setItem('visibleEmployeeColumns', JSON.stringify(updated));
      return updated;
    });
  };

  const handleFilterChange = (name, value) => {
    setSelectedFilters(prev => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSearchChange = event => {
    const { name, value } = event.target;

    setTextFilters(prev => ({
      ...prev,
      [name]: value.toLowerCase().trim(),
    }));
  };

  const history = getEmployeeHistory(selectedEmployee);

  return (
    <>
      {loading ? (
        <Loader />
      ) : (
        <section className={style.mainContainer}>
          <DocTitle>Співробітники</DocTitle>

          <div className={style.header}>
            <div>
              <h1 className={style.title}>Співробітники</h1>
              <p className={style.subtitle}>
                Окрема база співробітників для нарахування зарплатні.
              </p>
            </div>

            <div className={style.headerActions}>
              <button
                type="button"
                className={style.secondaryBtn}
                onClick={() => setModalType('import')}
              >
                <Icon id="upload" className={style.btnIcon} />
                Імпорт з Google Sheets
              </button>
              <button
                type="button"
                className={style.primaryBtn}
                onClick={() => setModalType('create')}
              >
                <span className={style.plus}>+</span>
                Додати співробітника
              </button>
            </div>
          </div>

          <div className={style.summaryRow}>
            <div className={style.summaryItem}>
              <span>Усього</span>
              <strong>{filteredEmployees.length}</strong>
            </div>
            <div className={style.summaryItem}>
              <span>Активні</span>
              <strong>{activeEmployeesCount}</strong>
            </div>
            <div className={style.summaryItem}>
              <span>Звільнені</span>
              <strong>{terminatedEmployeesCount}</strong>
            </div>
          </div>

          <div className={style.filterContainer}>
            <div className={style.filterActionsRow}>
              <button
                className={style.filterBtn}
                type="button"
                onClick={() => setShowAllFilters(prev => !prev)}
              >
                <Icon id="filter_list" className={style.filterIcon} />
                {showAllFilters ? 'Сховати фільтри' : 'Усі фільтри'}
              </button>
              <button
                className={style.csvBtn}
                type="button"
                onClick={() =>
                  exportToCSV({
                    rows: csvRows,
                    columns: filteredColumns,
                    filePrefix: 'employees',
                  })
                }
              >
                Export CSV
              </button>
              <button
                className={style.filterBtn}
                type="button"
                onClick={() => setModalType('columns')}
              >
                <Icon id="filter_list" className={style.filterIcon} />
                Фільтр колонок
                {hiddenColumnsCount > 0 && (
                  <span className={style.filterCountBadge}>
                    {hiddenColumnsCount}
                  </span>
                )}
              </button>
            </div>

            <div className={style.formsContainer}>
              <Form
                fields={[
                  {
                    type: 'select',
                    name: 'unit',
                    label: 'unit',
                    options: filterOptions.unit,
                    onChange: value => handleFilterChange('unit', value),
                  },
                ]}
                defaultValues={{ unit: selectedFilters.unit }}
              />
              <Form
                fields={[
                  {
                    type: 'select',
                    name: 'department',
                    label: 'Department',
                    options: filterOptions.department,
                    onChange: value => handleFilterChange('department', value),
                  },
                ]}
                defaultValues={{ department: selectedFilters.department }}
              />
              <form className={style.searchContainer}>
                <label className={style.labelContainer}>
                  <input
                    type="text"
                    name="name"
                    className={style.inputContainer}
                    placeholder="ПІБ / Full Name"
                    onChange={handleSearchChange}
                  />
                </label>
              </form>
              <Form
                fields={[
                  {
                    type: 'select',
                    name: 'payment_form',
                    label: 'Форма оплати',
                    options: filterOptions.payment_form,
                    onChange: value =>
                      handleFilterChange('payment_form', value),
                  },
                ]}
                defaultValues={{ payment_form: selectedFilters.payment_form }}
              />
            </div>

            {showAllFilters && (
              <div className={style.formsContainer}>
                <Form
                  fields={[
                    {
                      type: 'select',
                      name: 'subdivision',
                      label: 'Subdivision',
                      options: filterOptions.subdivision,
                      onChange: value =>
                        handleFilterChange('subdivision', value),
                    },
                  ]}
                  defaultValues={{ subdivision: selectedFilters.subdivision }}
                />
                <Form
                  fields={[
                    {
                      type: 'select',
                      name: 'position',
                      label: 'Position',
                      options: filterOptions.position,
                      onChange: value => handleFilterChange('position', value),
                    },
                  ]}
                  defaultValues={{ position: selectedFilters.position }}
                />
                <Form
                  fields={[
                    {
                      type: 'select',
                      name: 'manager',
                      label: 'Керівник',
                      options: filterOptions.manager,
                      onChange: value => handleFilterChange('manager', value),
                    },
                  ]}
                  defaultValues={{ manager: selectedFilters.manager }}
                />
                <form className={style.searchContainer}>
                  <label className={style.labelContainer}>
                    <input
                      type="text"
                      name="tax_id"
                      className={style.inputContainer}
                      placeholder="ІПН"
                      onChange={handleSearchChange}
                    />
                  </label>
                </form>
              </div>
            )}

            <ul className={style.statuscontainer}>
              {[
                { value: FILTER_ALL, label: 'Усі' },
                { value: EMPLOYEE_STATUS_ACTIVE, label: 'Активні' },
                { value: EMPLOYEE_STATUS_TERMINATED, label: 'Звільнені' },
              ].map(status => (
                <li key={status.value}>
                  <button
                    className={`${style.statusBtn} ${
                      selectedFilters.status === status.value
                        ? style.activeBtn
                        : ''
                    }`}
                    type="button"
                    onClick={() => handleFilterChange('status', status.value)}
                  >
                    {status.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {employeeRows.length > 0 ? (
            <Table
              data={employeeRows}
              columns={filteredColumns}
              fixedFirstColumn={isMobile}
              styles="analyticTable"
              visibleColumns={25}
              visibleColumnsMobile={2}
              rowsPerPage={15}
              enableHorizontalScroll={isMobile ? false : true}
              onRowClick={employee => {
                if ((employee.assignments || []).length > 1) {
                  toggleRowExpand(employee.id);
                }
              }}
            />
          ) : employees.length > 0 ? (
            <div className={style.emptyState}>
              <p>За вибраними фільтрами співробітників не знайдено.</p>
            </div>
          ) : (
            <div className={style.emptyState}>
              <p>Список співробітників порожній.</p>
              <button
                type="button"
                className={style.primaryBtn}
                onClick={() => setModalType('create')}
              >
                <span className={style.plus}>+</span>
                Додати співробітника
              </button>
            </div>
          )}

          <ModalWindow
            isModalOpen={modalType === 'create'}
            onCloseModal={closeModal}
            customStyles={{ maxWidth: '94vw' }}
          >
            <EmployeeForm
              closeModal={closeModal}
              onRefresh={fetchData}
              employees={employees}
              mode="create"
            />
          </ModalWindow>

          <ModalWindow
            isModalOpen={modalType === 'edit'}
            onCloseModal={closeModal}
            customStyles={{ maxWidth: '94vw' }}
          >
            <EmployeeForm
              closeModal={closeModal}
              onRefresh={fetchData}
              employees={employees}
              employee={selectedEmployee}
              mode="edit"
            />
          </ModalWindow>

          <ModalWindow
            isModalOpen={modalType === 'import'}
            onCloseModal={closeModal}
            customStyles={{ maxWidth: '96vw' }}
          >
            <GoogleSheetImportForm
              title="Імпорт співробітників з Google Sheets"
              importType="employees"
              closeModal={closeModal}
              onImported={fetchData}
            />
          </ModalWindow>

          <ModalWindow
            isModalOpen={modalType === 'columns'}
            onCloseModal={closeModal}
          >
            <ModalColumnsForm
              columns={columns}
              visibleColumns={visibleColumns}
              handleColumnToggle={handleColumnToggle}
            />
          </ModalWindow>

          <ModalWindow
            isModalOpen={modalType === 'history'}
            onCloseModal={closeModal}
            customStyles={{ maxWidth: '92vw' }}
          >
            <div className={style.historyModal}>
              <h2>Історія змін профілю</h2>
              <p className={style.historyEmployee}>
                {selectedEmployee?.local_full_name ||
                  selectedEmployee?.accounting_full_name ||
                  '-'}
              </p>
              {history.length > 0 ? (
                <ul className={style.historyList}>
                  {history.map((item, index) => (
                    <li key={item.id ?? index} className={style.historyItem}>
                      <div className={style.historyMeta}>
                        <span>{item.created_at ?? item.date ?? '-'}</span>
                        <span>{item.created_by ?? item.author ?? '-'}</span>
                        <span>{item.source ?? item.creation_source ?? '-'}</span>
                      </div>
                      <p>
                        {item.description ??
                          item.action ??
                          item.change_summary ??
                          'Зміна картки співробітника'}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={style.emptyHistory}>
                  Історія змін відсутня у відповіді API.
                </p>
              )}
            </div>
          </ModalWindow>

          <StaffRateDrawer
            key={`${rateDrawerEmployee?.id}-${rateDrawerAssignmentId}`}
            isOpen={!!rateDrawerEmployee}
            employee={
              employees.find(e => e.id === rateDrawerEmployee?.id) || rateDrawerEmployee
            }
            initialAssignmentId={rateDrawerAssignmentId}
            onClose={() => {
              setRateDrawerEmployee(null);
              setRateDrawerAssignmentId(null);
            }}
            onSaved={fetchData}
          />
        </section>
      )}
    </>
  );
};

export default EmployeesPage;
