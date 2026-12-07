import { useEffect, useState } from 'react';
import dayjs from 'dayjs';
import { Notify } from 'notiflix';
import { Tooltip } from '@mui/material';
import DatePicker, { registerLocale } from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import uk from 'date-fns/locale/uk';
import ModalWindow from '../ModalWindow/ModalWindow';
import Form from '../Form/Form';
import Icon from '../Icon/Icon';
import style from './StaffRateDrawer.module.css';
import { employeeFields, formatRate, taxFormulaOptions } from '../../helpers/employees';
import {
  postEmployeeRate,
  postEmployeeTax,
  putEmployeeRate,
  putEmployeeTax,
} from '../../helpers/axios/employees';

registerLocale('uk', {
  ...uk,
  options: { weekStartsOn: 1 },
});

const currencyOptions = ['UAH', 'USD', 'EUR'];

// "Спільні дані" — однакові для людини незалежно від того, скільки в неї
// призначень (керівників). Керівник/юніт/департамент/підрозділ/посада/
// графік належать конкретному призначенню — показуються нижче, під
// вкладкою обраного керівника.
const sharedInfoKeys = ['payment_form', 'payment_details', 'gender'];

const assignmentInfoKeys = [
  'unit',
  'department',
  'subdivision',
  'position',
  'work_schedule',
];

const employeeFieldByKey = employeeFields.reduce((acc, field) => {
  acc[field.key] = field;
  return acc;
}, {});

// Запис історії, чинний на дату (ISO "YYYY-MM-DD"); при однаковій даті — пізніше внесений.
const getEntryOnDate = (history, isoDate) =>
  history
    .filter(item => item.effective_date && item.effective_date <= isoDate)
    .sort(
      (a, b) =>
        a.effective_date.localeCompare(b.effective_date) ||
        dayjs(a.created_at).valueOf() - dayjs(b.created_at).valueOf()
    )
    .at(-1) || null;

// Найближча запланована зміна (дата дії після сьогодні).
const getNextEntry = (history, isoToday) =>
  history
    .filter(item => item.effective_date && item.effective_date > isoToday)
    .sort((a, b) => a.effective_date.localeCompare(b.effective_date))[0] || null;

const formatEffectiveDate = isoDate => dayjs(isoDate).format('DD.MM.YYYY');

const drawerCustomStyles = {
  position: 'fixed',
  top: 0,
  right: 0,
  left: 'auto',
  bottom: 0,
  transform: 'none',
  width: '556px',
  maxWidth: '100vw',
  height: '100%',
  maxHeight: '100vh',
  borderRadius: 0,
  padding: 0,
};

const StaffRateDrawer = ({
  isOpen,
  employee,
  initialAssignmentId = null,
  onClose,
  onSaved,
}) => {
  // Бекенд завжди віддає хоча б одне призначення; про всяк випадок — якщо
  // раптом масив порожній — падаємо назад на самого employee (у нього ці
  // самі поля лежать сплющено, для сумісності зі старим кодом). Обчислюємо
  // ДО хуків (звичайний JS, не хук) — потрібно для initial-значення стейту
  // нижче.
  const assignments = employee?.assignments?.length
    ? employee.assignments
    : employee
    ? [employee]
    : [];
  const initialIndex = Math.max(
    assignments.findIndex(item => item.id === initialAssignmentId),
    0
  );

  const [selectedAssignmentIndex, setSelectedAssignmentIndex] =
    useState(initialIndex);
  const [pendingTabIndex, setPendingTabIndex] = useState(null);
  const [rateDate, setRateDate] = useState(() => new Date());
  const [rateValue, setRateValue] = useState('');
  const [currency, setCurrency] = useState('UAH');
  const [taxFormula, setTaxFormula] = useState('');
  const [savedTaxFormula, setSavedTaxFormula] = useState('');
  const [taxDate, setTaxDate] = useState(() => new Date());
  const [taxHistory, setTaxHistory] = useState([]);
  const [editingTaxId, setEditingTaxId] = useState(null);
  const [editTaxFormula, setEditTaxFormula] = useState('');
  const [editTaxDate, setEditTaxDate] = useState(new Date());
  const [savingTaxFormula, setSavingTaxFormula] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showUnsavedConfirm, setShowUnsavedConfirm] = useState(false);
  // Попередження "ця дата дії потрапляє у вже оброблений місяць" —
  // { message, onConfirm } | null. onConfirm повторює той самий запит із
  // confirm_retroactive: true.
  const [retroactiveWarning, setRetroactiveWarning] = useState(null);
  const [rateHistory, setRateHistory] = useState([]);
  const [editingEntryId, setEditingEntryId] = useState(null);
  const [editRateValue, setEditRateValue] = useState('');
  const [editCurrency, setEditCurrency] = useState('UAH');
  const [editRateDate, setEditRateDate] = useState(new Date());
  const [editSaving, setEditSaving] = useState(false);

  const selectedAssignment =
    assignments[selectedAssignmentIndex] || assignments[0] || null;

  // При відкритті/перемиканні вкладки керівника — скидаємо поле нової
  // ставки (це чернетка саме для ЦЬОГО керівника) і підвантажуємо історію
  // саме його призначення, а не когось іншого.
  useEffect(() => {
    setCurrency(selectedAssignment?.currency || 'UAH');
    setRateValue('');
    setRateDate(new Date());
    setRateHistory(selectedAssignment?.rate_history || []);
    setEditingEntryId(null);
    setTaxFormula(selectedAssignment?.tax_formula || '');
    setSavedTaxFormula(selectedAssignment?.tax_formula || '');
    setTaxDate(new Date());
    setTaxHistory(selectedAssignment?.tax_history || []);
    setEditingTaxId(null);
  }, [selectedAssignment?.id]);

  if (!employee) return null;

  const combinedHistory = [
    ...rateHistory.map(item => ({ ...item, type: 'rate' })),
    ...taxHistory.map(item => ({ ...item, type: 'tax' })),
  ].sort((a, b) => dayjs(b.created_at).valueOf() - dayjs(a.created_at).valueOf());

  const isoToday = dayjs().format('YYYY-MM-DD');
  const currentRate = getEntryOnDate(rateHistory, isoToday);
  const nextRate = getNextEntry(rateHistory, isoToday);
  const currentTax = getEntryOnDate(taxHistory, isoToday);
  const nextTax = getNextEntry(taxHistory, isoToday);
  // Без історії — податок з призначення (діє з дати прийому).
  const currentTaxFormula = taxHistory.length ? currentTax?.tax_formula : savedTaxFormula;

  // Податок, який уже діятиме на обрану дату — такий самий зберігати нема сенсу.
  const taxOnSelectedDate = taxHistory.length
    ? getEntryOnDate(taxHistory, dayjs(taxDate).format('YYYY-MM-DD'))?.tax_formula ?? null
    : savedTaxFormula || null;

  const canSave = rateValue.trim() !== '' && !!currency && !!rateDate;
  const isTaxFormulaChanged = (taxFormula || null) !== taxOnSelectedDate;
  const hasUnsavedChanges = rateValue.trim() !== '' || isTaxFormulaChanged;

  const handleRequestClose = () => {
    if (hasUnsavedChanges) {
      setPendingTabIndex(null);
      setShowUnsavedConfirm(true);
    } else {
      onClose();
    }
  };

  const handleTabClick = index => {
    if (index === selectedAssignmentIndex) return;
    if (hasUnsavedChanges) {
      setPendingTabIndex(index);
      setShowUnsavedConfirm(true);
      return;
    }
    setSelectedAssignmentIndex(index);
  };

  const handleContinueEditing = () => {
    setShowUnsavedConfirm(false);
    setPendingTabIndex(null);
  };

  const handleDiscardClose = () => {
    setShowUnsavedConfirm(false);
    if (pendingTabIndex !== null) {
      setSelectedAssignmentIndex(pendingTabIndex);
      setPendingTabIndex(null);
    } else {
      onClose();
    }
  };

  const handleSave = async ({ confirmRetroactive = false } = {}) => {
    setSaving(true);
    try {
      await postEmployeeRate(employee.id, selectedAssignment.id, {
        rate: rateValue,
        currency,
        rate_date: dayjs(rateDate).format('DD.MM.YYYY'),
        ...(confirmRetroactive ? { confirm_retroactive: true } : {}),
      });
      setRetroactiveWarning(null);
      Notify.success('Ставку збережено.');
      await onSaved();
      onClose();
    } catch (error) {
      if (!confirmRetroactive && error?.response?.data?.code === 'RATE_AFFECTS_PROCESSED_MONTH') {
        setRetroactiveWarning({
          message: error.response.data.message,
          onConfirm: () => handleSave({ confirmRetroactive: true }),
        });
      } else {
        Notify.failure('Не вдалося зберегти ставку.');
      }
    } finally {
      setSaving(false);
    }
  };

  const applyTaxHistoryFromResponse = updatedEmployee => {
    const updatedAssignment = (updatedEmployee?.assignments || []).find(
      item => item.id === selectedAssignment.id
    );
    setTaxHistory(updatedAssignment?.tax_history || []);
  };

  const handleRetroactiveError = (error, retry) => {
    if (error?.response?.data?.code !== 'RATE_AFFECTS_PROCESSED_MONTH') return false;
    setRetroactiveWarning({ message: error.response.data.message, onConfirm: retry });
    return true;
  };

  // "Податки" зберігаються окремою кнопкою під полем, не разом зі ставкою.
  const handleSaveTaxFormula = async ({ confirmRetroactive = false } = {}) => {
    setSavingTaxFormula(true);
    try {
      const updatedEmployee = await postEmployeeTax(employee.id, selectedAssignment.id, {
        tax_formula: taxFormula || null,
        tax_date: dayjs(taxDate).format('DD.MM.YYYY'),
        ...(confirmRetroactive ? { confirm_retroactive: true } : {}),
      });
      applyTaxHistoryFromResponse(updatedEmployee);
      setSavedTaxFormula(taxFormula);
      setTaxDate(new Date());
      setRetroactiveWarning(null);
      Notify.success('Податки оновлено.');
      onSaved();
    } catch (error) {
      const retry = () => handleSaveTaxFormula({ confirmRetroactive: true });
      if (error?.response?.data?.code === 'TAX_UNCHANGED') {
        Notify.warning(error.response.data.message);
      } else if (confirmRetroactive || !handleRetroactiveError(error, retry)) {
        Notify.failure('Не вдалося оновити податки.');
      }
    } finally {
      setSavingTaxFormula(false);
    }
  };

  const startEditingTax = entry => {
    setEditingTaxId(entry.id);
    setEditTaxFormula(entry.tax_formula || '');
    setEditTaxDate(dayjs(entry.effective_date).toDate());
  };

  const handleSaveTaxEdit = async (taxId, { confirmRetroactive = false } = {}) => {
    setEditSaving(true);
    try {
      const updatedEmployee = await putEmployeeTax(employee.id, selectedAssignment.id, taxId, {
        tax_formula: editTaxFormula || null,
        tax_date: dayjs(editTaxDate).format('DD.MM.YYYY'),
        ...(confirmRetroactive ? { confirm_retroactive: true } : {}),
      });
      applyTaxHistoryFromResponse(updatedEmployee);
      setEditingTaxId(null);
      setRetroactiveWarning(null);
      Notify.success('Запис оновлено.');
      onSaved();
    } catch (error) {
      const retry = () => handleSaveTaxEdit(taxId, { confirmRetroactive: true });
      if (error?.response?.data?.code === 'TAX_UNCHANGED') {
        Notify.warning(error.response.data.message);
      } else if (confirmRetroactive || !handleRetroactiveError(error, retry)) {
        Notify.failure('Не вдалося оновити запис.');
      }
    } finally {
      setEditSaving(false);
    }
  };

  const startEditingEntry = entry => {
    setEditingEntryId(entry.id);
    setEditRateValue(String(entry.rate));
    setEditCurrency(entry.currency);
    setEditRateDate(dayjs(entry.effective_date).toDate());
  };

  const cancelEditingEntry = () => {
    setEditingEntryId(null);
  };

  const handleSaveEntryEdit = async (entryId, { confirmRetroactive = false } = {}) => {
    setEditSaving(true);
    try {
      const updatedEmployee = await putEmployeeRate(
        employee.id,
        selectedAssignment.id,
        entryId,
        {
          rate: editRateValue,
          currency: editCurrency,
          rate_date: dayjs(editRateDate).format('DD.MM.YYYY'),
          ...(confirmRetroactive ? { confirm_retroactive: true } : {}),
        }
      );
      const updatedAssignment = (updatedEmployee.assignments || []).find(
        item => item.id === selectedAssignment.id
      );
      setRateHistory(updatedAssignment?.rate_history || []);
      setEditingEntryId(null);
      setRetroactiveWarning(null);
      Notify.success('Запис оновлено.');
      // Оновлюємо таблицю на фоні — дровер лишається відкритим.
      onSaved();
    } catch (error) {
      if (!confirmRetroactive && error?.response?.data?.code === 'RATE_AFFECTS_PROCESSED_MONTH') {
        setRetroactiveWarning({
          message: error.response.data.message,
          onConfirm: () => handleSaveEntryEdit(entryId, { confirmRetroactive: true }),
        });
      } else {
        Notify.failure('Не вдалося оновити запис.');
      }
    } finally {
      setEditSaving(false);
    }
  };

  return (
    <ModalWindow
      isModalOpen={isOpen}
      onCloseModal={handleRequestClose}
      closeBtn={false}
      customStyles={drawerCustomStyles}
    >
      <div className={style.drawer}>
        <div className={`${style.section} ${style.header}`}>
          <div className={style.titleContainer}>
            <p className={style.name}>{employee.local_full_name || '-'}</p>
            <p className={style.jobTitle}>ІПН: {employee.tax_id || '-'}</p>
          </div>
          <button
            type="button"
            className={style.closeBtn}
            onClick={handleRequestClose}
          >
            <Icon id="close" className={style.closeIcon} />
          </button>
        </div>

        <div className={style.section}>
          <p className={style.sectionTitle}>Спільні дані</p>
          <div className={style.infoList}>
            {sharedInfoKeys.map(key => (
              <div key={key} className={style.infoItem}>
                <p className={style.infoLabel}>
                  {employeeFieldByKey[key]?.label || key}
                </p>
                <p className={style.infoValue}>{employee[key] || '-'}</p>
              </div>
            ))}
          </div>
        </div>

        <div className={style.section}>
          <p className={style.sectionTitle}>Дані по керівнику</p>
          <div className={style.managerTabs}>
            {assignments.map((assignment, index) => (
              <button
                key={assignment.id ?? index}
                type="button"
                className={`${style.managerTab} ${
                  index === selectedAssignmentIndex ? style.managerTabActive : ''
                }`}
                onClick={() => handleTabClick(index)}
              >
                {assignment.manager || '-'}
              </button>
            ))}
          </div>
          <div className={style.infoList}>
            {assignmentInfoKeys.map(key => (
              <div key={key} className={style.infoItem}>
                <p className={style.infoLabel}>
                  {employeeFieldByKey[key]?.label || key}
                </p>
                <p className={style.infoValue}>
                  {selectedAssignment[key] || '-'}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className={style.section}>
          <p className={style.sectionTitle}>Оплата праці</p>
          <p className={style.currentValue}>
            Зараз: {currentTaxFormula || 'податок не обрано'}
            {currentTax && ` з ${formatEffectiveDate(currentTax.effective_date)}`}
            {nextTax &&
              ` • з ${formatEffectiveDate(nextTax.effective_date)}: ${
                nextTax.tax_formula || 'не обрано'
              }`}
          </p>
          <div className={`${style.field} ${style.styledFormField}`}>
            <Form
              key={selectedAssignment.id}
              fields={[
                {
                  type: 'select',
                  name: 'tax_formula',
                  label: 'Податки',
                  options: [
                    { value: '', label: '—' },
                    ...taxFormulaOptions.map(option => ({
                      value: option,
                      label: option,
                    })),
                  ],
                  onChange: value => setTaxFormula(value ?? ''),
                },
              ]}
              defaultValues={{ tax_formula: selectedAssignment?.tax_formula || '' }}
            />
          </div>
          <div className={style.field}>
            <p className={style.fieldLabel}>Новий податок діє з</p>
            <DatePicker
              selected={taxDate}
              onChange={date => setTaxDate(date)}
              dateFormat="dd.MM.yyyy"
              locale="uk"
              className={style.fieldInput}
              wrapperClassName={style.dateWrapper}
            />
            <button
              type="button"
              className={style.taxSaveBtn}
              disabled={!isTaxFormulaChanged || !taxDate || savingTaxFormula}
              onClick={() => handleSaveTaxFormula()}
            >
              {savingTaxFormula ? 'Зберігаю...' : 'Зберегти податки'}
            </button>
          </div>
          <p className={style.currentValue}>
            Зараз:{' '}
            {currentRate
              ? `${formatRate(currentRate.rate, currentRate.currency)} з ${formatEffectiveDate(
                  currentRate.effective_date
                )}`
              : 'ставку не задано'}
            {nextRate &&
              ` • з ${formatEffectiveDate(nextRate.effective_date)}: ${formatRate(
                nextRate.rate,
                nextRate.currency
              )}`}
          </p>
          <div className={style.salaryRow}>
            <div className={style.field}>
              <p className={style.fieldLabel}>Ставка</p>
              <input
                type="text"
                inputMode="numeric"
                className={style.fieldInput}
                placeholder="0"
                value={rateValue}
                onChange={e =>
                  setRateValue(e.target.value.replace(/\D/g, ''))
                }
              />
            </div>
            <div className={`${style.field} ${style.styledFormField}`}>
              <Form
                // Form (react-hook-form) бере defaultValues лише при
                // монтуванні — без key, прив'язаного до обраного
                // призначення, видима валюта не оновлювалась би при
                // перемиканні вкладки керівника (хоч внутрішній стейт і
                // збереження вже й так були б правильні).
                key={selectedAssignment.id}
                fields={[
                  {
                    type: 'select',
                    name: 'currency',
                    label: 'Валюта',
                    options: currencyOptions.map(option => ({
                      value: option,
                      label: option,
                    })),
                    onChange: value => setCurrency(value),
                  },
                ]}
                defaultValues={{ currency }}
              />
            </div>
          </div>
          <div className={style.field}>
            <p className={style.fieldLabel}>Нова ставка діє з</p>
            <DatePicker
              selected={rateDate}
              onChange={date => setRateDate(date)}
              dateFormat="dd.MM.yyyy"
              locale="uk"
              className={style.fieldInput}
              wrapperClassName={style.dateWrapper}
            />
            <p className={style.fieldHint}>
              * За замовчуванням — сьогодні. Можна вказати іншу дату
              (наприклад, заднім числом або на майбутнє).
            </p>
          </div>
        </div>

        <div className={style.section}>
          <p className={style.sectionTitle}>Історія змін</p>
          {combinedHistory.length > 0 ? (
            <div className={style.historyList}>
              {combinedHistory.map(entry =>
                entry.type === 'tax' && editingTaxId === entry.id ? (
                  <div key={`tax-${entry.id}`} className={style.historyEditRow}>
                    <div className={style.historyEditFields}>
                      <select
                        className={style.historyEditSelect}
                        value={editTaxFormula}
                        onChange={e => setEditTaxFormula(e.target.value)}
                      >
                        <option value="">—</option>
                        {taxFormulaOptions.map(option => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                      <DatePicker
                        selected={editTaxDate}
                        onChange={date => setEditTaxDate(date)}
                        dateFormat="dd.MM.yyyy"
                        locale="uk"
                        className={style.historyEditInput}
                        wrapperClassName={style.historyEditDateWrapper}
                      />
                    </div>
                    <div className={style.historyEditActions}>
                      <button
                        type="button"
                        className={style.historyConfirmBtn}
                        disabled={editSaving || !editTaxDate}
                        onClick={() => handleSaveTaxEdit(entry.id)}
                      >
                        <Icon id="check" className={style.historyActionIcon} />
                      </button>
                      <button
                        type="button"
                        className={style.historyCancelBtn}
                        disabled={editSaving}
                        onClick={() => setEditingTaxId(null)}
                      >
                        <Icon id="close" className={style.historyActionIcon} />
                      </button>
                    </div>
                  </div>
                ) : entry.type === 'tax' ? (
                  <div key={`tax-${entry.id}`} className={style.historyItem}>
                    <span className={style.historyTax}>
                      Податки: {entry.tax_formula || 'не обрано'}
                    </span>
                    <span className={style.historyMeta}>
                      {dayjs(entry.effective_date).format('DD.MM.YY')}
                      {' • '}
                      {entry.created_by_name
                        ? `Внесено: ${entry.created_by_name}`
                        : 'Автор невідомий'}
                    </span>
                    {entry.is_editable ? (
                      <Tooltip title="Редагувати запис" arrow>
                        <button
                          type="button"
                          className={style.historyActionBtn}
                          onClick={() => startEditingTax(entry)}
                        >
                          <Icon id="edit" className={style.historyActionIcon} />
                        </button>
                      </Tooltip>
                    ) : (
                      <Tooltip title="Редагування недоступне" arrow>
                        <span className={style.historyLockBtn}>
                          <Icon id="lock" className={style.historyActionIcon} />
                        </span>
                      </Tooltip>
                    )}
                  </div>
                ) : editingEntryId === entry.id ? (
                  <div key={`rate-${entry.id}`} className={style.historyEditRow}>
                    <div className={style.historyEditFields}>
                      <input
                        type="text"
                        inputMode="numeric"
                        className={style.historyEditInput}
                        value={editRateValue}
                        onChange={e =>
                          setEditRateValue(e.target.value.replace(/\D/g, ''))
                        }
                      />
                      <select
                        className={style.historyEditSelect}
                        value={editCurrency}
                        onChange={e => setEditCurrency(e.target.value)}
                      >
                        {currencyOptions.map(option => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                      <DatePicker
                        selected={editRateDate}
                        onChange={date => setEditRateDate(date)}
                        dateFormat="dd.MM.yyyy"
                        locale="uk"
                        className={style.historyEditInput}
                        wrapperClassName={style.historyEditDateWrapper}
                      />
                    </div>
                    <div className={style.historyEditActions}>
                      <button
                        type="button"
                        className={style.historyConfirmBtn}
                        disabled={editSaving}
                        onClick={() => handleSaveEntryEdit(entry.id)}
                      >
                        <Icon id="check" className={style.historyActionIcon} />
                      </button>
                      <button
                        type="button"
                        className={style.historyCancelBtn}
                        disabled={editSaving}
                        onClick={cancelEditingEntry}
                      >
                        <Icon id="close" className={style.historyActionIcon} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div key={`rate-${entry.id}`} className={style.historyItem}>
                    <span className={style.historyRate}>
                      {formatRate(entry.rate, entry.currency)}
                    </span>
                    <span className={style.historyMeta}>
                      {dayjs(entry.effective_date).format('DD.MM.YY')}
                      {' • '}
                      {entry.created_by_name
                        ? `Внесено: ${entry.created_by_name}`
                        : 'Автор невідомий'}
                    </span>
                    {entry.is_editable ? (
                      <Tooltip title="Редагувати запис" arrow>
                        <button
                          type="button"
                          className={style.historyActionBtn}
                          onClick={() => startEditingEntry(entry)}
                        >
                          <Icon id="edit" className={style.historyActionIcon} />
                        </button>
                      </Tooltip>
                    ) : (
                      <Tooltip title="Редагування недоступне" arrow>
                        <span className={style.historyLockBtn}>
                          <Icon id="lock" className={style.historyActionIcon} />
                        </span>
                      </Tooltip>
                    )}
                  </div>
                )
              )}
            </div>
          ) : (
            <p className={style.historyText}>
              Записів ще немає.
            </p>
          )}
        </div>

        <div className={style.buttonsRow}>
          <button
            type="button"
            className={style.saveBtn}
            disabled={!canSave || saving}
            onClick={() => handleSave()}
          >
            {saving ? 'Зберігаю...' : 'Зберегти зміни'}
          </button>
          <button type="button" className={style.cancelBtn} onClick={onClose}>
            Скасувати
          </button>
        </div>
      </div>

      <ModalWindow
        isModalOpen={showUnsavedConfirm}
        onCloseModal={handleContinueEditing}
        closeBtn={false}
      >
        <div className={style.unsavedConfirm}>
          <div className={style.unsavedConfirmHeader}>
            <p className={style.unsavedConfirmTitle}>Незбережені зміни</p>
            <button
              type="button"
              className={style.unsavedConfirmCloseBtn}
              onClick={handleContinueEditing}
            >
              <Icon id="close" className={style.unsavedConfirmCloseIcon} />
            </button>
          </div>
          <p className={style.unsavedConfirmText}>
            {pendingTabIndex !== null
              ? 'Ви ввели нову ставку для цього керівника, але не зберегли її. Якщо перейдете до іншого керівника, ці дані буде втрачено.'
              : 'Ви внесли зміни в картку співробітника, але не зберегли їх. Якщо ви закриєте панель, усі нові дані буде втрачено.'}
          </p>
          <div className={style.unsavedConfirmActions}>
            <button
              type="button"
              className={style.unsavedConfirmPrimaryBtn}
              onClick={handleContinueEditing}
            >
              Продовжити редагування
            </button>
            <button
              type="button"
              className={style.unsavedConfirmSecondaryBtn}
              onClick={handleDiscardClose}
            >
              {pendingTabIndex !== null
                ? 'Перейти без збереження'
                : 'Закрити без збереження'}
            </button>
          </div>
        </div>
      </ModalWindow>

      <ModalWindow
        isModalOpen={!!retroactiveWarning}
        onCloseModal={() => setRetroactiveWarning(null)}
        closeBtn={false}
      >
        <div className={style.unsavedConfirm}>
          <div className={style.unsavedConfirmHeader}>
            <p className={style.unsavedConfirmTitle}>Місяць уже оброблено</p>
            <button
              type="button"
              className={style.unsavedConfirmCloseBtn}
              onClick={() => setRetroactiveWarning(null)}
            >
              <Icon id="close" className={style.unsavedConfirmCloseIcon} />
            </button>
          </div>
          <p className={style.unsavedConfirmText}>{retroactiveWarning?.message}</p>
          <div className={style.unsavedConfirmActions}>
            <button
              type="button"
              className={style.unsavedConfirmSecondaryBtn}
              onClick={() => setRetroactiveWarning(null)}
            >
              Скасувати
            </button>
            <button
              type="button"
              className={style.unsavedConfirmPrimaryBtn}
              onClick={() => retroactiveWarning?.onConfirm()}
            >
              Все одно зберегти
            </button>
          </div>
        </div>
      </ModalWindow>
    </ModalWindow>
  );
};

export default StaffRateDrawer;
