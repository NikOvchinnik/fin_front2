import { useState, useEffect, useCallback, useMemo } from 'react';
import DocTitle from '../../components/DocTitle/DocTitle';
import style from './MyRefundsPage.module.css';
import { Notify } from 'notiflix';
import Loader from '../../components/Loader/Loader';
import { getMyRefunds, sendRequest } from '../../helpers/axios/requests';
import { useMediaQuery } from '@mui/material';
import Icon from '../../components/Icon/Icon';
import Table from '../../components/Table/Table';
import ModalWindow from '../../components/ModalWindow/ModalWindow';
import ExpandableText from '../../components/ExpandableText/ExpandableText';
import dayjs from 'dayjs';
import {
  getActiveStatus,
  getStatusStyle,
  statusSelectorUser,
  FILTER_ALL,
  FILTER_DELETED,
  FinancialStatusFilter,
} from '../../helpers/status';
import DateNavigator from '../../components/DateNavigator/DateNavigator';
import { selectUserId, selectUserRole } from '../../redux/auth/selectors';
import { useSelector } from 'react-redux';
import ConfirmModal from '../../components/ConfirmModal/ConfirmModal';
import { useNavigate } from 'react-router-dom';
import EditRequestForm from '../../components/Forms/EditRequestForm/EditRequestForm';
import NewRequestForm from '../../components/Forms/NewRequestForm/NewRequestForm';
import WatchRequestForm from '../../components/Forms/WatchRequestForm/WatchRequestForm';
import { exportToCSV } from '../../helpers/exportToCSV';
import ModalColumnsForm from '../../components/Forms/ModalColumnsForm/ModalColumnsForm';
import SendFilesForm from '../../components/Forms/SendFilesForm/SendFilesForm';
import { getUnits } from '../../helpers/axios/units';
import {
  getCurrencies,
  getExpenseCategories,
  getPaymentForms,
} from '../../helpers/axios/payments';
import { getContractors } from '../../helpers/axios/contractors';
import Form from '../../components/Form/Form';
import { getRequestAmountUah } from '../../helpers/amounts';
import { isDeletedRecord } from '../../helpers/softDelete';
import { useTranslation } from 'react-i18next';
import {
  translateFinancialStatus,
  translateOptions,
} from '../../helpers/i18nOptions';
import { FinancialRequestStatus } from '../../helpers/enums';
import {
  filterDepartmentColumns,
  getSubdivisionName,
  normalizeDepartmentVisibleColumns,
} from '../../helpers/departmentField';
import UahAmount from '../../components/UahAmount/UahAmount';

const MyRefundsPage = () => {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [loadingTable, setLoadingTable] = useState(false);
  const [UnitOptions, setUnitOptions] = useState([]);
  const [currenciesOptions, setCurrenciesOptions] = useState([]);
  const [paymentFormOptions, setPaymentFormOptions] = useState([]);
  const [contractorsOptions, setContractorsOptions] = useState([]);
  const [expenseCategoriesOptions, setExpenseCategoriesOptions] = useState([]);
  const [selectedUnit, setSelectedUnit] = useState(FILTER_ALL);
  const [selectedCurrency, setSelectedCurrency] = useState(FILTER_ALL);
  const [selectedContractor, setSelectedContractor] = useState(FILTER_ALL);
  const [selectedPaymentForm, setSelectedPaymentForm] = useState(FILTER_ALL);
  const [selectedExpenseCategorie, setSelectedExpenseCategorie] =
    useState(FILTER_ALL);
  const [dataRequests, setDataRequests] = useState([]);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [filters, setFilters] = useState({
    applicant: '',
    payer: '',
    purpose: '',
    paymentForm: '',
    contractor: '',
    request_id: '',
  });
  const [sortConfig, setSortConfig] = useState({
    key: 'created_at',
    direction: 'desc',
  });
  const [isModalOpen, setModalIsOpen] = useState(false);
  const [isModalEditOpen, setModalEditIsOpen] = useState(false);
  const [isModalSendOpen, setModalSendIsOpen] = useState(false);
  const [isModalSendFilesOpen, setModalSendFilesIsOpen] = useState(false);
  const [isModalWatchOpen, setModalWatchIsOpen] = useState(false);
  const [isModalColumnsOpen, setModalColumnsIsOpen] = useState(false);
  const [startDate, setStartDate] = useState(dayjs().startOf('month'));
  const [endDate, setEndDate] = useState(dayjs().endOf('month'));
  const [activeStatus, setActiveStatus] = useState(FILTER_ALL);
  const [showAllFilters, setShowAllFilters] = useState(false);
  const userRole = useSelector(selectUserRole);
  const [visibleColumns, setVisibleColumns] = useState(() => {
    const saved = localStorage.getItem('visibleMyRefundsColumns');
    if (!saved) return 'All';

    return normalizeDepartmentVisibleColumns(JSON.parse(saved), userRole);
  });
  const userSelectorId = useSelector(selectUserId);
  const userId = userSelectorId;
  const navigate = useNavigate();

  const canSendRequestStatus = useCallback(request => {
    if (isDeletedRecord(request)) return false;
    const statusId = Number(request?.status_id ?? request?.status?.id);
    if (
      statusId === FinancialRequestStatus.DRAFT ||
      statusId === FinancialRequestStatus.NEEDS_REVISION
    ) {
      return true;
    }

    return [FinancialStatusFilter.DRAFT, FinancialStatusFilter.NEEDS_REVISION].includes(
      getActiveStatus(request?.status_id, request?.status)
    );
  }, []);

  const canSendFilesForStatus = useCallback(request =>
    !isDeletedRecord(request) &&
    getActiveStatus(request?.status_id, request?.status) ===
      FinancialStatusFilter.AWAITING_DOCUMENTS,
  []);

  const fetchData = useCallback(async () => {
    try {
      setLoadingTable(true);
      const requests = await getMyRefunds({
        userId,
        startDate: startDate ? startDate.format('YYYY-MM-DD') : null,
        endDate: endDate ? endDate.format('YYYY-MM-DD') : null,
        deleted: activeStatus === FILTER_DELETED ? 'true' : 'false',
      });
      setDataRequests(requests);

      const units = await getUnits();
      const UnitSelector = [
        { value: FILTER_ALL, label: t('filters.all') },
        ...(units || []).map(p => ({
          value: p.id,
          label: p.name,
        })),
      ];
      setUnitOptions(UnitSelector);

      const currencies = await getCurrencies();
      const currencySelector = [
        { value: FILTER_ALL, label: t('filters.all') },
        ...(currencies || []).map(c => ({
          value: c.id,
          label: c.name,
        })),
      ];
      setCurrenciesOptions(currencySelector);

      const contractors = await getContractors();
      const contractorSelector = [
        { value: FILTER_ALL, label: t('filters.all') },
        ...(contractors || []).map(e => ({
          value: e.id,
          label: e.name,
        })),
      ];
      setContractorsOptions(contractorSelector);

      const paymentForms = await getPaymentForms();
      const paymentFormSelector = [
        { value: FILTER_ALL, label: t('filters.all') },
        ...(paymentForms || []).map(p => ({
          value: p.id,
          label: p.name,
        })),
      ];
      setPaymentFormOptions(paymentFormSelector);

      const expenseCategories = await getExpenseCategories();
      const expenseCategoriesSelector = [
        { value: FILTER_ALL, label: t('filters.all') },
        ...(expenseCategories || [])
          .filter(c => c.is_active)
          .map(c => ({
            value: c.id,
            label: c.name,
          })),
      ];
      setExpenseCategoriesOptions(expenseCategoriesSelector);
    } catch {
      Notify.failure('Сталася помилка, спробуйте ще раз');
    } finally {
      setLoadingTable(false);
      setLoading(false);
    }
  }, [userId, startDate, endDate, activeStatus, t]);

  useEffect(() => {
    if (!userSelectorId) {
      navigate('/');
    } else {
      fetchData();
    }
  }, [fetchData, navigate, userSelectorId]);

  const handleSort = key => {
    setSortConfig(prev => {
      if (prev.key === key) {
        return {
          key,
          direction: prev.direction === 'asc' ? 'desc' : 'asc',
        };
      } else {
        return { key, direction: 'asc' };
      }
    });
  };

  const handleSearchChange = event => {
    const { name, value } = event.target;
    setFilters(prevFilters => ({
      ...prevFilters,
      [name]: value.toLowerCase().trim(),
    }));
  };

  const handleColumnToggle = accessorKey => {
    setVisibleColumns(prev => {
      let updated;
      if (prev === 'All') {
        updated = tableColumns
          .map(c => c.accessorKey)
          .filter(key => key !== accessorKey);
      } else {
        if (prev.includes(accessorKey)) {
          updated = prev.filter(key => key !== accessorKey);
        } else {
          updated = [...prev, accessorKey];
        }
        updated = normalizeDepartmentVisibleColumns(updated, userRole);
        if (updated.length === tableColumns.length) updated = 'All';
      }
      localStorage.setItem('visibleMyRefundsColumns', JSON.stringify(updated));
      return updated;
    });
  };

  const requestsRows = useMemo(() => {
    if (!dataRequests) return [];

    let filteredRows = dataRequests;

    if (selectedUnit && selectedUnit !== FILTER_ALL) {
      filteredRows = filteredRows.filter(
        row => row.unit_id === selectedUnit
      );
    }

    if (selectedCurrency && selectedCurrency !== FILTER_ALL) {
      filteredRows = filteredRows.filter(
        row => row.currency?.id === selectedCurrency
      );
    }

    if (selectedExpenseCategorie && selectedExpenseCategorie !== FILTER_ALL) {
      filteredRows = filteredRows.filter(
        row => row.expense_category_id === selectedExpenseCategorie
      );
    }

    if (filters.request_id) {
      filteredRows = filteredRows.filter(row =>
        String(row.id).includes(filters.request_id)
      );
    }

    if (
      activeStatus &&
      activeStatus !== FILTER_ALL &&
      activeStatus !== FILTER_DELETED
    ) {
      filteredRows = filteredRows.filter(
        row => getActiveStatus(row.status_id, row.status) === activeStatus
      );
    }

    if (selectedContractor && selectedContractor !== FILTER_ALL) {
      filteredRows = filteredRows.filter(
        row => row.contractor_id === selectedContractor
      );
    }

    if (selectedPaymentForm && selectedPaymentForm !== FILTER_ALL) {
      filteredRows = filteredRows.filter(
        row => row.payment_form_id === selectedPaymentForm
      );
    }

    if (filters.purpose) {
      filteredRows = filteredRows.filter(row =>
        row.purpose?.toLowerCase().includes(filters.purpose)
      );
    }

    if (filters.payment_details) {
      filteredRows = filteredRows.filter(row =>
        row.payment_details?.toLowerCase().includes(filters.payment_details)
      );
    }

    if (filters.payment_date_await) {
      filteredRows = filteredRows.filter(row =>
        row.payment_date_await
          ?.toLowerCase()
          .includes(filters.payment_date_await)
      );
    }

    let sortedRows = [...filteredRows];

    if (sortConfig.key) {
      const getFieldValue = (req, key) => {
        switch (key) {
          case 'request_id':
            return req.id || '';
          case 'created_at':
            return req.created_at || '';
          case 'payment_date_await':
            return req.payment_date_await || '';
          case 'unit':
            return req.unit || '';
          case 'subdivision':
            return getSubdivisionName(req);
          case 'contractor':
            return req.contractor || '';
          case 'purpose':
            return req.purpose || '';
          case 'payment_period':
            return req.payment_period || '';
          case 'currency':
            return req.currency?.name || '';
          case 'amount':
            return req.amount ?? 0;
          case 'amount_uah':
            return getRequestAmountUah(req) ?? 0;
          case 'expense_category':
            return req.expense_category || '';
          case 'payment_details':
            return req.payment_details || '';
          case 'payment_form':
            return req.payment_form || '';
          case 'planned_balance_optimistic':
            return req.planned_balance_optimistic ?? 0;
          case 'planned_balance_pessimistic':
            return req.planned_balance_pessimistic ?? 0;
          case 'status':
            return req.status || '';
          case 'file1':
            return req.file1 && req.file1.length > 0 ? 1 : 0;
          case 'file2':
            return req.file2 && req.file2.length > 0 ? 1 : 0;
          default:
            return req[key] ?? '';
        }
      };

      const normalize = v => {
        if (v == null) return '';
        if (typeof v === 'number') return v;
        if (typeof v === 'object' && v.props) {
          const child = v.props.children;
          return normalize(
            Array.isArray(child)
              ? child
                  .map(c =>
                    typeof c === 'string' ? c : c?.props?.children ?? ''
                  )
                  .join(' ')
              : child
          );
        }
        if (typeof v === 'string') {
          const s = v.trim();
          if (s.endsWith('%')) {
            const num = parseFloat(
              s.replace('%', '').replace(/\s/g, '').replace(',', '.')
            );
            return isNaN(num) ? s.toLowerCase() : num;
          }
          const numeric = s.replace(/\s/g, '').replace(/,/g, '.');
          if (numeric !== '' && !isNaN(Number(numeric))) return Number(numeric);
          return s.toLowerCase();
        }
        return String(v);
      };

      sortedRows.sort((a, b) => {
        const valA = normalize(getFieldValue(a, sortConfig.key));
        const valB = normalize(getFieldValue(b, sortConfig.key));

        if (typeof valA === 'number' && typeof valB === 'number') {
          return sortConfig.direction === 'asc' ? valA - valB : valB - valA;
        }

        const isDateA =
          typeof valA === 'string' && dayjs(valA, 'YYYY-MM-DD', true).isValid();
        const isDateB =
          typeof valB === 'string' && dayjs(valB, 'YYYY-MM-DD', true).isValid();
        if (isDateA && isDateB) {
          const dA = dayjs(valA);
          const dB = dayjs(valB);
          return sortConfig.direction === 'asc'
            ? dA.unix() - dB.unix()
            : dB.unix() - dA.unix();
        }

        return sortConfig.direction === 'asc'
          ? String(valA).localeCompare(String(valB), 'uk', {
              numeric: true,
              sensitivity: 'base',
            })
          : String(valB).localeCompare(String(valA), 'uk', {
              numeric: true,
              sensitivity: 'base',
            });
      });
    }

    if (activeStatus === FILTER_DELETED) {
      sortedRows.sort((a, b) => {
        const aTs = a.deleted_at ? dayjs(a.deleted_at).valueOf() : 0;
        const bTs = b.deleted_at ? dayjs(b.deleted_at).valueOf() : 0;
        return bTs - aTs;
      });
    }

    return sortedRows.map(request => ({
      is_deleted_plain: isDeletedRecord(request),
      request_id: request.id,
      request_id_plain: request.id,
      created_at: (
        <p className={style.fullWidthText}>
          {dayjs(request.created_at).format('YYYY-MM-DD') || ''}
        </p>
      ),
      created_at_plain: request.created_at
        ? dayjs(request.created_at).format('YYYY-MM-DD')
        : '',
      payment_date_await: (
        <p className={style.fullWidthText}>
          {request.payment_date_await || ''}
        </p>
      ),
      payment_date_await_plain: request.payment_date_await || '',
      unit: request.unit || '',
      unit_plain: request.unit || '',
      subdivision: getSubdivisionName(request),
      subdivision_plain: getSubdivisionName(request),
      contractor: request.contractor || '',
      contractor_plain: request.contractor || '',
      purpose: (
        <p className={style.breakText}>
          <ExpandableText text={request.purpose || ''} limit={20} />
        </p>
      ),
      purpose_plain: request.purpose || '',
      payment_period: request.payment_period || '',
      payment_period_plain: request.payment_period || '',
      amount: request.amount
        ? request.amount.toLocaleString('uk-UA', {
            minimumFractionDigits: 0,
            maximumFractionDigits: 2,
          })
        : '',
      amount_plain: request.amount ? request.amount : 0,
      amount_uah: (
        <UahAmount amount={getRequestAmountUah(request)} entity={request} />
      ),
      amount_uah_plain: getRequestAmountUah(request) ?? 0,
      currency: request.currency?.name || '',
      currency_plain: request.currency?.name || '',
      expense_category: request.expense_category || '',
      expense_category_plain: request.expense_category || '',
      payment_details: (
        <p className={style.breakText}>
          <span
            className={style.copyText}
            onClick={() => {
              navigator.clipboard.writeText(request.payment_details || '');
              Notify.success('Текст скопійовано!');
            }}
          >
            <Icon id="copy" className={style.sortIcon} />
          </span>
          <ExpandableText text={request.payment_details || ''} limit={20} />
        </p>
      ),
      payment_details_plain: request.payment_details || '',
      payment_form: request.payment_form || '',
      payment_form_plain: request.payment_form || '',
      planned_balance_optimistic:
        request.planned_balance_optimistic != null
          ? request.planned_balance_optimistic.toLocaleString('uk-UA', {
              minimumFractionDigits: 0,
              maximumFractionDigits: 2,
            })
          : '0',
      planned_balance_optimistic_plain: request.planned_balance_optimistic ?? 0,

      planned_balance_pessimistic:
        request.planned_balance_pessimistic != null
          ? request.planned_balance_pessimistic.toLocaleString('uk-UA', {
              minimumFractionDigits: 0,
              maximumFractionDigits: 2,
            })
          : '0',
      planned_balance_pessimistic_plain:
        request.planned_balance_pessimistic ?? 0,
      file1: (
        <div className={style.linkContainer}>
          {request.file1?.map((file, index) => (
            <a
              key={file.id || index}
              href={file.file_url}
              target="_blank"
              rel="noopener noreferrer"
            >
              Link {index + 1}
            </a>
          ))}
        </div>
      ),
      file1_plain: request.file1?.map(file => file.file_url) || '',
      file2: (
        <div className={style.linkContainer}>
          {request.file2?.map((file, index) => (
            <a
              key={file.id || index}
              href={file.file_url}
              target="_blank"
              rel="noopener noreferrer"
            >
              Link {index + 1}
            </a>
          ))}
        </div>
      ),
      file2_plain: request.file2?.map(file => file.file_url) || '',
      status: (
        <span
          style={{
            borderLeft: `4px solid ${getStatusStyle(request.status).color}`,
            paddingLeft: '6px',
            fontWeight: '700',
            color: getStatusStyle(request.status).color,
          }}
        >
          {translateFinancialStatus(request.status, t)}
        </span>
      ),
      status_plain: request.status || '',
      action: (
        <div className={style.actionContainer}>
          <button
            className={style.editBtn}
            onClick={() => {
              const isDeleted = isDeletedRecord(request);
              if (isDeleted) {
                setSelectedRequest(request);
                openModalEdit();
                return;
              }
              if (canSendRequestStatus(request)) {
                setSelectedRequest(request);
                openModalEdit();
              } else {
                Notify.warning(
                  `Ви не можете редагувати статус ${request.status}!`
                );
              }
            }}
          >
            <Icon id="edit" className={style.editIcon} />
          </button>
          <button
            className={style.editBtn}
            onClick={() => {
              setSelectedRequest(request);
              openModalWatch();
            }}
          >
            <Icon id="eye" className={style.editIcon} />
          </button>
          {canSendRequestStatus(request) && (
            <button
              className={style.sendBtn}
              onClick={() => {
                if (canSendRequestStatus(request)) {
                  setSelectedRequest(request);
                  setModalSendIsOpen(true);
                }
              }}
            >
              <Icon id="paper-plane" className={style.editIcon} />
            </button>
          )}
          {canSendFilesForStatus(request) && (
            <button
              className={style.sendBtn}
              onClick={() => {
                if (canSendFilesForStatus(request)) {
                  setSelectedRequest(request);
                  setModalSendFilesIsOpen(true);
                }
              }}
            >
              <Icon id="send-files" className={style.editIcon} />
            </button>
          )}
        </div>
      ),
    }));
  }, [
    dataRequests,
    activeStatus,
    sortConfig,
    selectedUnit,
    selectedCurrency,
    selectedContractor,
    selectedPaymentForm,
    filters,
    selectedExpenseCategorie,
    canSendRequestStatus,
    canSendFilesForStatus,
  ]);

  const totals = useMemo(() => {
    if (!requestsRows.length) return null;

    const totalsByCurrency = requestsRows.reduce((acc, row) => {
      const currency = row.currency_plain || 'N/A';
      const amount = row.amount_plain || 0;

      if (!acc[currency]) {
        acc[currency] = 0;
      }
      acc[currency] += amount;

      return acc;
    }, {});

    const totalUAH = requestsRows.reduce(
      (acc, row) => acc + (row.amount_uah_plain || 0),
      0
    );

    return { totalsByCurrency, totalUAH };
  }, [requestsRows]);

  const columns = [
    {
      accessorKey: 'request_id',
      header: (
        <div className={style.sortContainer}>
          <p>{t('labels.id')}</p>
          <button
            className={style.btnContainer}
            onClick={() => handleSort('request_id')}
          >
            <Icon id="sort" className={style.sortIcon} />
          </button>
        </div>
      ),
    },
    {
      accessorKey: 'created_at',
      header: (
        <div className={style.sortContainer}>
          <p>{t('labels.requestDate')}</p>
          <button
            className={style.btnContainer}
            onClick={() => handleSort('created_at')}
          >
            <Icon id="sort" className={style.sortIcon} />
          </button>
        </div>
      ),
    },
    {
      accessorKey: 'payment_date_await',
      header: (
        <div className={style.sortContainer}>
          <p>{t('labels.paymentDeadline')}</p>
          <button
            className={style.btnContainer}
            onClick={() => handleSort('payment_date_await')}
          >
            <Icon id="sort" className={style.sortIcon} />
          </button>
        </div>
      ),
    },
    {
      accessorKey: 'unit',
      header: (
        <div className={style.sortContainer}>
          <p>{t('labels.department')}</p>
          <button
            className={style.btnContainer}
            onClick={() => handleSort('unit')}
          >
            <Icon id="sort" className={style.sortIcon} />
          </button>
        </div>
      ),
    },
    {
      accessorKey: 'subdivision',
      header: (
        <div className={style.sortContainer}>
          <p>{t('labels.subdivision')}</p>
          <button
            className={style.btnContainer}
            onClick={() => handleSort('subdivision')}
          >
            <Icon id="sort" className={style.sortIcon} />
          </button>
        </div>
      ),
    },
    {
      accessorKey: 'payment_form',
      header: (
        <div className={style.sortContainer}>
          <p>{t('labels.paymentForm')}</p>
          <button
            className={style.btnContainer}
            onClick={() => handleSort('payment_form')}
          >
            <Icon id="sort" className={style.sortIcon} />
          </button>
        </div>
      ),
    },
    {
      accessorKey: 'contractor',
      header: (
        <div className={style.sortContainer}>
          <p>{t('labels.contractor')}</p>
          <button
            className={style.btnContainer}
            onClick={() => handleSort('contractor')}
          >
            <Icon id="sort" className={style.sortIcon} />
          </button>
        </div>
      ),
    },
    {
      accessorKey: 'payment_details',
      header: (
        <div className={style.sortContainer}>
          <p>{t('labels.paymentDetails')}</p>
          <button
            className={style.btnContainer}
            onClick={() => handleSort('payment_details')}
          >
            <Icon id="sort" className={style.sortIcon} />
          </button>
        </div>
      ),
    },
    {
      accessorKey: 'purpose',
      header: (
        <div className={style.sortContainer}>
          <p>{t('labels.purpose')}</p>
          <button
            className={style.btnContainer}
            onClick={() => handleSort('purpose')}
          >
            <Icon id="sort" className={style.sortIcon} />
          </button>
        </div>
      ),
    },
    {
      accessorKey: 'payment_period',
      header: (
        <div className={style.sortContainer}>
          <p>{t('labels.paymentPeriod')}</p>
          <button
            className={style.btnContainer}
            onClick={() => handleSort('payment_period')}
          >
            <Icon id="sort" className={style.sortIcon} />
          </button>
        </div>
      ),
    },
    {
      accessorKey: 'amount',
      header: (
        <div className={style.sortContainer}>
          <p>{t('labels.amount')}</p>
          <button
            className={style.btnContainer}
            onClick={() => handleSort('amount')}
          >
            <Icon id="sort" className={style.sortIcon} />
          </button>
        </div>
      ),
    },
    {
      accessorKey: 'currency',
      header: (
        <div className={style.sortContainer}>
          <p>{t('labels.currency')}</p>
          <button
            className={style.btnContainer}
            onClick={() => handleSort('currency')}
          >
            <Icon id="sort" className={style.sortIcon} />
          </button>
        </div>
      ),
    },
    {
      accessorKey: 'amount_uah',
      header: (
        <div className={style.sortContainer}>
          <p>{t('labels.amountUah')}</p>
          <button
            className={style.btnContainer}
            onClick={() => handleSort('amount_uah')}
          >
            <Icon id="sort" className={style.sortIcon} />
          </button>
        </div>
      ),
    },
    {
      accessorKey: 'expense_category',
      header: (
        <div className={style.sortContainer}>
          <p>{t('labels.expenseCategory')}</p>
          <button
            className={style.btnContainer}
            onClick={() => handleSort('expense_category')}
          >
            <Icon id="sort" className={style.sortIcon} />
          </button>
        </div>
      ),
    },
    {
      accessorKey: 'planned_balance_optimistic',
      header: (
        <div className={style.sortContainer}>
          <p>{t('labels.optimisticBalance')}</p>
          <button
            className={style.btnContainer}
            onClick={() => handleSort('planned_balance_optimistic')}
          >
            <Icon id="sort" className={style.sortIcon} />
          </button>
        </div>
      ),
    },
    {
      accessorKey: 'planned_balance_pessimistic',
      header: (
        <div className={style.sortContainer}>
          <p>{t('labels.pessimisticBalance')}</p>
          <button
            className={style.btnContainer}
            onClick={() => handleSort('planned_balance_pessimistic')}
          >
            <Icon id="sort" className={style.sortIcon} />
          </button>
        </div>
      ),
    },
    {
      accessorKey: 'file1',
      header: (
        <div className={style.sortContainer}>
          <p>{t('labels.file1')}</p>
          <button
            className={style.btnContainer}
            onClick={() => handleSort('file1')}
          >
            <Icon id="sort" className={style.sortIcon} />
          </button>
        </div>
      ),
      headerTooltip: t('labels.file1Tooltip'),
    },
    {
      accessorKey: 'file2',
      header: (
        <div className={style.sortContainer}>
          <p>{t('labels.file2')}</p>
          <button
            className={style.btnContainer}
            onClick={() => handleSort('file2')}
          >
            <Icon id="sort" className={style.sortIcon} />
          </button>
        </div>
      ),
      headerTooltip: t('labels.file2Tooltip'),
    },
    {
      accessorKey: 'status',
      header: (
        <div className={style.sortContainer}>
          <p>{t('labels.status')}</p>
          <button
            className={style.btnContainer}
            onClick={() => handleSort('status')}
          >
            <Icon id="sort" className={style.sortIcon} />
          </button>
        </div>
      ),
    },
    {
      accessorKey: 'action',
      header: t('labels.action'),
    },
  ];

  const tableColumns = filterDepartmentColumns(columns, userRole);

  const hiddenColumnsCount =
    visibleColumns === 'All' ? 0 : tableColumns.length - visibleColumns.length;

  const filteredColumns = useMemo(() => {
    if (visibleColumns === 'All') return tableColumns;
    return tableColumns.filter(col => visibleColumns.includes(col.accessorKey));
  }, [tableColumns, visibleColumns]);

  const isMobile = useMediaQuery('(max-width: 1024px)');

  const openModal = () => {
    setModalIsOpen(true);
  };

  const closeModal = () => {
    setModalIsOpen(false);
  };

  const openModalEdit = () => {
    setModalEditIsOpen(true);
  };

  const closeModalEdit = () => {
    setModalEditIsOpen(false);
  };

  const openModalWatch = () => {
    setModalWatchIsOpen(true);
  };

  const closeModalWatch = () => {
    setModalWatchIsOpen(false);
  };

  const closeModalConfirm = () => {
    setModalSendIsOpen(false);
  };

  const closeModalSendFiles = () => {
    setModalSendFilesIsOpen(false);
  };

  const openModalColumns = () => {
    setModalColumnsIsOpen(true);
  };

  const closeModalColumns = () => {
    setModalColumnsIsOpen(false);
  };

  const handleSend = async () => {
    if (isDeletedRecord(selectedRequest)) {
      Notify.warning('Видалену заявку не можна змінювати');
      return;
    }
    try {
      await sendRequest(selectedRequest.id);
      fetchData();
      closeModalConfirm();
      Notify.success('Заявку відправлено!');
    } catch (error) {
      Notify.failure(
        error?.response?.data?.message || 'Сталася помилка, спробуйте ще раз'
      );
      console.error('Error: ', error);
    }
  };

  return (
    <>
      {loading ? (
        <Loader />
      ) : (
        <section className={style.mainContainer}>
          <DocTitle>MyRefunds</DocTitle>
          <div className={style.filterContainer}>
            <div className={style.dateContainer}>
              <DateNavigator
                startDate={startDate}
                endDate={endDate}
                setStartDate={setStartDate}
                setEndDate={setEndDate}
                onLoading={setLoadingTable}
              />
              <div className={style.btnsContainer}>
                <button className={style.newBtn} onClick={openModal}>
                  {t('nav.refunds')} <span>+</span>
                </button>
                <button
                  className={style.csvBtn}
                  onClick={() =>
                    exportToCSV({
                      rows: requestsRows,
                      columns: filteredColumns,
                      filePrefix: 'my_refunds',
                    })
                  }
                >
                  {t('common.exportCsv')}
                </button>
              </div>
            </div>
            <div>
              <button
                className={style.filterBtn}
                type="button"
                onClick={() => setShowAllFilters(prev => !prev)}
              >
                <Icon id="filter_list" className={style.filterIcon} />
                {showAllFilters ? t('common.hideFilters') : t('common.allFilters')}
              </button>
            </div>
            <div className={style.formsContainer}>
              <Form
                fields={[
                  {
                    type: 'select',
                    name: 'unit',
                    label: t('labels.department'),
                    options: UnitOptions,
                    onChange: value => setSelectedUnit(value),
                  },
                ]}
                defaultValues={{
                  unit: selectedUnit,
                }}
              />
              <Form
                fields={[
                  {
                    type: 'autocomplete-select',
                    name: 'expense_category',
                    label: t('labels.expenseCategory'),
                    options: expenseCategoriesOptions,
                    onChange: option =>
                      setSelectedExpenseCategorie(option?.value || ''),
                  },
                ]}
                defaultValues={{
                  expense_category: selectedExpenseCategorie,
                }}
              />
              <Form
                fields={[
                  {
                    type: 'autocomplete-select',
                    name: 'contractor',
                    label: t('labels.contractor'),
                    options: contractorsOptions,
                    onChange: option =>
                      setSelectedContractor(option?.value || ''),
                  },
                ]}
                defaultValues={{
                  contractor: selectedContractor,
                }}
              />
              <Form
                fields={[
                  {
                    type: 'autocomplete-select',
                    name: 'payment_form',
                    label: t('labels.paymentForm'),
                    options: paymentFormOptions,
                    onChange: option =>
                      setSelectedPaymentForm(option?.value || ''),
                  },
                ]}
                defaultValues={{
                  payment_form: selectedPaymentForm,
                }}
              />
            </div>
            {showAllFilters && (
              <>
                <div className={style.formsContainer}>
                  <form className={style.searchContainer}>
                    <label className={style.labelContainer}>
                      <input
                        type="text"
                        name="request_id"
                        className={style.inputContainer}
                        placeholder={t('labels.id') + ' заявки'}
                        onChange={handleSearchChange}
                      />
                    </label>
                  </form>
                  <form className={style.searchContainer}>
                    <label className={style.labelContainer}>
                      <input
                        type="text"
                        name="payment_date_await"
                        className={style.inputContainer}
                        placeholder={t('labels.paymentDeadline')}
                        onChange={handleSearchChange}
                      />
                    </label>
                  </form>
                  <form className={style.searchContainer}>
                    <label className={style.labelContainer}>
                      <input
                        type="text"
                        name="purpose"
                        className={style.inputContainer}
                        placeholder={t('labels.purpose')}
                        onChange={handleSearchChange}
                      />
                    </label>
                  </form>
                </div>
                <div className={style.formsContainer}>
                  <Form
                    fields={[
                      {
                        type: 'select',
                        name: 'currency',
                        label: t('labels.currency'),
                        options: currenciesOptions,
                        onChange: value => setSelectedCurrency(value),
                      },
                    ]}
                    defaultValues={{
                      currency: selectedCurrency,
                    }}
                  />
                  <form className={style.searchContainer}>
                    <label className={style.labelContainer}>
                      <input
                        type="text"
                        name="payment_details"
                        className={style.inputContainer}
                        placeholder={t('labels.paymentDetails')}
                        onChange={handleSearchChange}
                      />
                    </label>
                  </form>
                </div>
              </>
            )}
            <ul className={style.statuscontainer}>
              {translateOptions(statusSelectorUser, t).map(status => (
                <li key={status.value}>
                  <button
                    className={`${style.statusBtn} ${
                      activeStatus === status.value ? style.activeBtn : ''
                    }`}
                    onClick={() => setActiveStatus(status.value)}
                  >
                    {status.label}
                  </button>
                </li>
              ))}
            </ul>
            <div>
              <button className={style.filterBtn} onClick={openModalColumns}>
                <Icon id="filter_list" className={style.filterIcon} />
                {t('common.columnsFilter')}
                {hiddenColumnsCount > 0 && (
                  <span className={style.filterCountBadge}>
                    {hiddenColumnsCount}
                  </span>
                )}
              </button>
            </div>
          </div>
          {loadingTable ? (
            <Loader />
          ) : requestsRows.length === 0 ? (
            <div className={style.noDataContainer}>
              <p className={style.noDataText}>
                {t('messages.noRequestsForPeriod')}
              </p>
            </div>
          ) : (
            <>
              <Table
                data={requestsRows}
                columns={filteredColumns}
                styles="analyticTable"
                fixedFirstColumn={isMobile ? true : 2}
                visibleColumns={25}
                visibleColumnsMobile={2}
                rowsPerPage={30}
                enableHorizontalScroll={isMobile ? false : true}
              />
              {totals && (
                <div className={style.totalsContainer}>
                  <div className={style.totalContainer}>
                    <p className={style.totalTitle}>{t('common.totalCurrency')}</p>
                    <ul className={style.totalList}>
                      {Object.entries(totals.totalsByCurrency).map(
                        ([cur, sum]) => (
                          <li key={cur} className={style.totalText}>
                            <span>{cur}:</span>{' '}
                            {sum.toLocaleString('uk-UA', {
                              minimumFractionDigits: 0,
                              maximumFractionDigits: 2,
                            })}
                          </li>
                        )
                      )}
                    </ul>
                  </div>
                  <div className={style.totalContainer}>
                    <p className={style.totalTitle}>{t('common.totalAmountUah')}</p>
                    <p className={style.totalText}>
                      {totals.totalUAH.toLocaleString('uk-UA', {
                        minimumFractionDigits: 0,
                        maximumFractionDigits: 2,
                      })}
                    </p>
                  </div>
                </div>
              )}
            </>
          )}
          <ModalWindow
            isModalOpen={isModalEditOpen}
            onCloseModal={closeModalEdit}
          >
            <EditRequestForm
              request={selectedRequest}
              closeModal={closeModalEdit}
              onRefresh={fetchData}
              formType="refund"
            />
          </ModalWindow>
          <ModalWindow
            isModalOpen={isModalWatchOpen}
            onCloseModal={closeModalWatch}
          >
            <WatchRequestForm
              request={selectedRequest}
              closeModal={closeModalWatch}
              onRefresh={fetchData}
              formType="refund"
            />
          </ModalWindow>
          <ModalWindow isModalOpen={isModalOpen} onCloseModal={closeModal}>
            <NewRequestForm
              closeModal={closeModal}
              onRefresh={fetchData}
              formType="refund"
            />
          </ModalWindow>
          <ModalWindow
            isModalOpen={isModalSendOpen}
            onCloseModal={closeModalConfirm}
          >
            <ConfirmModal
              title="Відправити заявку"
              message={`Ви впевнені, що хочете відправити заявку на оплату ${selectedRequest?.contractor}?`}
              onConfirm={handleSend}
              onClose={closeModalConfirm}
            />
          </ModalWindow>
          <ModalWindow
            isModalOpen={isModalColumnsOpen}
            onCloseModal={closeModalColumns}
          >
            <ModalColumnsForm
              columns={tableColumns}
              closeModal={closeModalColumns}
              visibleColumns={visibleColumns}
              handleColumnToggle={handleColumnToggle}
            />
          </ModalWindow>
          <ModalWindow
            isModalOpen={isModalSendFilesOpen}
            onCloseModal={closeModalSendFiles}
          >
            <SendFilesForm
              request={selectedRequest}
              closeModal={closeModalSendFiles}
              onRefresh={fetchData}
              formType="myRequest"
              userRole={userRole}
            />
          </ModalWindow>
        </section>
      )}
    </>
  );
};

export default MyRefundsPage;


