import { useEffect, useState } from 'react';
import Form from '../../Form/Form';
import style from './EditRequestForm.module.css';
import { Notify } from 'notiflix';
import { getUnits } from '../../../helpers/axios/units';
import {
  getCurrencies,
  getExpenseCategories,
  getPaymentForms,
} from '../../../helpers/axios/payments';
import { periodOptions } from '../../../helpers/paymentPeriods';
import dayjs from 'dayjs';
import {
  deleteLink,
  deleteRequest,
  restoreRequest,
  updateRequest,
} from '../../../helpers/axios/requests';
import ConfirmModal from '../../ConfirmModal/ConfirmModal';
import ModalWindow from '../../ModalWindow/ModalWindow';
import {
  getContractors,
  postContractors,
} from '../../../helpers/axios/contractors';
import Icon from '../../Icon/Icon';
import Loader from '../../Loader/Loader';
import { isDeletedRecord } from '../../../helpers/softDelete';
import { useTranslation } from 'react-i18next';
import { translateOptions } from '../../../helpers/i18nOptions';
import { useSelector } from 'react-redux';
import { selectUserRole } from '../../../redux/auth/selectors';
import { getSubdivisions } from '../../../helpers/axios/subdivisions';
import {
  getSubdivisionId,
  mapSubdivisionOptions,
} from '../../../helpers/departmentField';
import { isFinanceRole } from '../../../helpers/roles';
import { isCategoryAvailableOn } from '../../../helpers/expenseCategories';

const refundIds = [15, 16, 17, 18, 19];

const EditRequestForm = ({ request, closeModal, onRefresh, formType }) => {
  const { t } = useTranslation();
  const userRole = useSelector(selectUserRole);
  const canViewSubdivision = isFinanceRole(userRole);
  const canPickAnyPaymentDate = isFinanceRole(userRole);
  const [UnitOptions, setUnitOptions] = useState([]);
  const [paymentFormOptions, setPaymentFormOptions] = useState([]);
  const [subdivisionOptions, setSubdivisionOptions] = useState([]);
  const [currencyOptions, setCurrencyOptions] = useState([]);
  const [expenseCategories, setExpenseCategories] = useState([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState(
    request.expense_category_id || ''
  );
  const [paymentDate, setPaymentDate] = useState(
    request.payment_date_await || dayjs().format('YYYY-MM-DD')
  );
  const [contractorsOptions, setContractorsOptions] = useState([]);
  const [isModalConfirmOpen, setModalConfirmOpen] = useState(false);
  const [isModalLinkOpen, setModalLinkOpen] = useState(false);
  const [selectedLink, setSelectedLink] = useState(null);
  const [loading, setLoading] = useState(true);
  const [requestData, setRequestData] = useState(request);
  const isDeleted = isDeletedRecord(requestData || request);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setRequestData(request);
        const units = await getUnits();
        const UnitSelector = units.map(p => ({
          value: p.id,
          label: p.name,
        }));
        setUnitOptions(UnitSelector);

        const paymentForms = await getPaymentForms();
        const paymentFormSelector = paymentForms.map(p => ({
          value: p.id,
          label: p.name,
        }));
        setPaymentFormOptions(paymentFormSelector);

        if (canViewSubdivision) {
          const subdivisions = await getSubdivisions();
          setSubdivisionOptions(mapSubdivisionOptions(subdivisions));
        }

        const currencies = await getCurrencies();
        const currencySelector = currencies.map(c => ({
          value: c.id,
          label: c.name,
        }));
        setCurrencyOptions(currencySelector);

        const expenseCategories = await getExpenseCategories();
        let filteredExpenseCategories;
        if (formType === 'refund') {
          filteredExpenseCategories = expenseCategories.filter(
            e => e.is_active && refundIds.includes(e.id)
          );
        } else if (formType === 'request') {
          filteredExpenseCategories = expenseCategories.filter(
            e => e.is_active && !refundIds.includes(e.id)
          );
        } else {
          filteredExpenseCategories = expenseCategories.filter(
            e => e.is_active
          );
        }

        const categories = [...filteredExpenseCategories];
        if (
          request.expense_category &&
          !request.expense_category_active
        ) {
          categories.push({
            id: request.expense_category_id,
            name: request.expense_category,
          });
        }

        setExpenseCategories(categories);

        const contractors = await getContractors();
        const contractorSelector = contractors.map(e => ({
          value: e.id,
          label: e.name,
        }));
        setContractorsOptions(contractorSelector);
      } catch {
        Notify.failure(t('notifications.genericError'));
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [canViewSubdivision, request]);

  const closeModalConfirm = () => {
    setModalConfirmOpen(false);
  };

  const closeModalLink = () => {
    setModalLinkOpen(false);
  };

  const handleDelete = async () => {
    try {
      await deleteRequest(request.id);
      setModalConfirmOpen(false);
      onRefresh();
      closeModal();
      Notify.success(t('notifications.requestDeleted'));
    } catch (error) {
      Notify.failure(t('notifications.genericError'));
      console.error('Error: ', error);
    }
  };

  const handleRestore = async () => {
    try {
      await restoreRequest(request.id);
      onRefresh();
      closeModal();
      Notify.success(t('notifications.requestRestored'));
    } catch (error) {
      Notify.failure(t('notifications.genericError'));
      console.error('Error: ', error);
    }
  };

  const handleDeleteLink = async () => {
    if (isDeleted) {
      Notify.warning(t('notifications.deletedRequestCannotChange'));
      return;
    }
    try {
      await deleteLink(selectedLink.id);
      closeModalLink();
      setRequestData(prev => ({
        ...prev,
        files: prev.files.filter(f => f.id !== selectedLink.id),
      }));
      setSelectedLink(null);
      onRefresh();
      Notify.success(t('notifications.infoChanged'));
    } catch (error) {
      Notify.failure(t('notifications.genericError'));
      console.error('Error: ', error);
    }
  };

  const findCategory = id => expenseCategories.find(e => e.id === id);

  // Обрану статтю лишаємо в списку, щоб було видно, чому поле не проходить валідацію.
  const expenseCategoryOptions = expenseCategories
    .filter(
      e => isCategoryAvailableOn(e, paymentDate) || e.id === selectedCategoryId
    )
    .map(e => ({ value: e.id, label: e.name }));

  const handlePaymentDateChange = (value, setValue) => {
    setPaymentDate(value);
    const selected = findCategory(selectedCategoryId);
    if (selected && !isCategoryAvailableOn(selected, value)) {
      setSelectedCategoryId('');
      setValue('expense_category_id', '', { shouldValidate: true });
    }
  };

  const fields = [
    {
      type: 'autocomplete-select',
      name: 'unit_id',
      label: t('labels.department'),
      options: UnitOptions,
      validation: { required: t('validation.required') },
    },
    {
      type: 'autocomplete-select',
      name: 'expense_category_id',
      label: t('labels.expenseCategory'),
      options: expenseCategoryOptions,
      validation: {
        required: t('validation.required'),
        validate: id =>
          isCategoryAvailableOn(findCategory(id), paymentDate) ||
          t('validation.expenseCategoryUnavailable'),
      },
      onChange: option => setSelectedCategoryId(option?.value ?? ''),
    },
    {
      type: 'autocomplete-select',
      name: 'payment_form_id',
      label: t('labels.paymentForm'),
      options: paymentFormOptions,
      validation: { required: t('validation.required') },
    },
    ...(canViewSubdivision
      ? [
          {
            type: 'autocomplete-select',
            name: 'subdivision_id',
            label: t('labels.subdivision'),
            options: subdivisionOptions,
          },
        ]
      : []),
    {
      type: 'autocomplete-input',
      name: 'contractor_id',
      label: t('labels.contractor'),
      options: contractorsOptions,
      validation: { required: t('validation.required') },
    },
    {
      type: 'text',
      name: 'payment_details',
      label: t('labels.paymentDetails'),
      validation: { required: t('validation.required') },
    },
    {
      type: 'textarea',
      name: 'purpose',
      label: t('labels.purpose'),
      validation: { required: t('validation.required') },
    },
    {
      type: 'date',
      name: 'payment_date_await',
      onChange: handlePaymentDateChange,
      label: canPickAnyPaymentDate
        ? t('labels.paymentDate')
        : t('labels.paymentDateRestricted'),
      validation:
        formType === 'all' || canPickAnyPaymentDate
          ? { required: t('validation.required') }
          : {
              required: t('validation.required'),
              validate: value => {
                if (!value) return t('validation.dateRequired');
                // "YYYY-MM-DD" парситься new Date() як UTC-північ, а не
                // локальна — на позитивних часових поясах (Україна) це
                // зсуває час на 2-3 год вперед і ламає порівняння з
                // "сьогодні". Будуємо дату вручну з компонентів.
                const [year, month, dayOfMonth] = value.split('-').map(Number);
                const selected = new Date(year, month - 1, dayOfMonth);
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                if (selected < today) return t('validation.pastDateNotAllowed');
                if (selected.getTime() === today.getTime())
                  return t('validation.todayNotAllowed');
                const day = selected.getDay();
                if (day !== 2 && day !== 4)
                  return t('validation.onlyTueOrThu');
                return true;
              },
            },
      min: canPickAnyPaymentDate
        ? ''
        : dayjs().add(1, 'day').format('YYYY-MM-DD'),
    },
    {
      type: 'autocomplete-select',
      name: 'payment_period',
      label: t('labels.paymentPeriod'),
      options: translateOptions(periodOptions, t),
      validation: { required: t('validation.required') },
    },
    {
      type: 'number-select-group',
      number: {
        name: 'amount',
        label: t('labels.amount'),
        validation: { required: t('validation.required') },
      },
      select: {
        name: 'currency_id',
        label: t('labels.currency'),
        options: currencyOptions,
        validation: { required: t('validation.required') },
      },
    },
    {
      type: 'textarea',
      name: 'comment',
      label: t('labels.comment'),
    },
    {
      type: 'file',
      name: 'files',
      label: t('labels.files'),
    },
  ];

  const mappedFields = isDeleted
    ? fields.map(field => {
        if (field.type === 'number-select-group') {
          return {
            ...field,
            number: { ...field.number, readOnly: true },
            select: { ...field.select, readOnly: true },
          };
        }
        return { ...field, readOnly: true };
      })
    : fields;

  const buttons = isDeleted
    ? [
        {
          label: t('actions.restore'),
          className: 'submitBtn',
          type: 'button',
          onClick: handleRestore,
        },
      ]
    : [
        {
          label: t('actions.delete'),
          className: 'deleteBtn',
          onClick: () => setModalConfirmOpen(true),
        },
        {
          label: t('actions.save'),
          className: 'submitBtn',
          type: 'submit',
        },
      ];

  return (
    <>
      {loading ? (
        <Loader />
      ) : (
        <div className={style.editContainer}>
          {requestData.files?.length > 0 && (
            <ul className={style.linkContainer}>
              {requestData.files.map((file, index) => (
                <li key={file.id}>
                  <a href={file.file_url} target="_blank" rel="noreferrer">
                    Link {index + 1}
                  </a>
                  <button
                    className={style.deleteBtn}
                    onClick={() => {
                      setSelectedLink(file);
                      setModalLinkOpen(true);
                    }}
                    disabled={isDeleted}
                  >
                    <Icon id="trash" className={style.deleteIcon} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <ul className={style.commentsList}>
            {request.comment && (
              <li className={style.commentApplicant}>
                {t('labels.applicantComment')}: {request.comment}
              </li>
            )}
            {request.finance_comment && (
              <li className={style.commentFinance}>
                {t('labels.financeComment')}: {request.finance_comment}
              </li>
            )}
            {request.accounting_comment && (
              <li className={style.commentBuh}>
                {t('labels.accountingComment')}: {request.accounting_comment}
              </li>
            )}
          </ul>
          <Form
            title={t('forms.editRequest')}
            fields={mappedFields}
            buttons={buttons}
            onSubmit={async data => {
              if (isDeleted) {
                Notify.warning(t('notifications.deletedRequestCannotEdit'));
                return;
              }
              try {
                setLoading(true);
                let contractorId = data.contractor_id;

                const existingContractor = contractorsOptions.find(c => {
                  if (String(c.value) === String(contractorId)) return true;

                  if (typeof contractorId === 'string') {
                    return c.label.toLowerCase() === contractorId.toLowerCase();
                  }

                  return false;
                });

                if (existingContractor) {
                  contractorId = existingContractor.value;
                } else {
                  const newContractor = await postContractors({
                    name: contractorId,
                  });
                  contractorId = newContractor.id;
                }

                const formData = new FormData();

                Object.entries({
                  ...data,
                  contractor_id: contractorId,
                }).forEach(([key, value]) => {
                  if (key === 'files' && value) {
                    if (value instanceof FileList || Array.isArray(value)) {
                      Array.from(value).forEach(file =>
                        formData.append('files', file)
                      );
                    }
                  } else {
                    if (typeof value === 'string') value = value.trim();
                    formData.append(key, value ?? '');
                  }
                });

                formData.append('id', request.id);

                await updateRequest(formData);
                onRefresh();
                closeModal();
                Notify.success(t('notifications.infoChanged'));
              } catch (error) {
                Notify.failure(t('notifications.genericError'));
                console.error('Error: ', error);
              } finally {
                setLoading(false);
              }
            }}
            defaultValues={{
              unit_id: requestData.unit_id || '',
              expense_category_id: requestData.expense_category_id || '',
              payment_form_id: requestData.payment_form_id || '',
              subdivision_id: getSubdivisionId(requestData),
              contractor_id: requestData.contractor_id || '',
              payment_details: requestData.payment_details || '',
              purpose: requestData.purpose || '',
              payment_date_await:
                requestData.payment_date_await || dayjs().format('YYYY-MM-DD'),
              payment_period: requestData.payment_period || '',
              amount: requestData.amount ?? 0,
              currency_id: requestData.currency?.id || '',
              comment: requestData.comment || '',
              files: [],
            }}
          />
          <ModalWindow
            isModalOpen={isModalConfirmOpen}
            onCloseModal={closeModalConfirm}
          >
            <ConfirmModal
              title={t('modals.deleteRequestTitle')}
              message={t('modals.deleteRequestMessage', {
                name: request.contractor,
              })}
              onConfirm={handleDelete}
              onClose={closeModalConfirm}
            />
          </ModalWindow>
          <ModalWindow
            isModalOpen={isModalLinkOpen}
            onCloseModal={closeModalLink}
          >
            <ConfirmModal
              title={t('modals.deleteFileTitle')}
              message={t('modals.deleteFileMessage', {
                name: selectedLink?.file_url,
              })}
              onConfirm={handleDeleteLink}
              onClose={closeModalLink}
            />
          </ModalWindow>
        </div>
      )}
    </>
  );
};

export default EditRequestForm;
