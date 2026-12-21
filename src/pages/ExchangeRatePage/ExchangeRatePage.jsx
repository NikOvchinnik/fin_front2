import { useState, useEffect, useCallback, useMemo } from 'react';
import DocTitle from '../../components/DocTitle/DocTitle';
import style from './ExchangeRatePage.module.css';
import { Notify } from 'notiflix';
import Loader from '../../components/Loader/Loader';
import {
  getCurrencies,
  getCurrencyHistory,
  updateCurrencies,
} from '../../helpers/axios/payments';
import dayjs from 'dayjs';
import ReactCountryFlag from 'react-country-flag';
import Icon from '../../components/Icon/Icon';
import { useSelector } from 'react-redux';
import { selectUserId } from '../../redux/auth/selectors';
import { useTranslation } from 'react-i18next';

const ExchangeRatePage = () => {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [currencies, setCurrencies] = useState([]);
  const [updatedRates, setUpdatedRates] = useState({});
  const [history, setHistory] = useState([]);
  const userId = useSelector(selectUserId);

  const fetchData = useCallback(async () => {
    try {
      const data = await getCurrencies();
      setCurrencies(data);
      const initialRates = {};
      data.forEach(c => {
        initialRates[c.id] = c.rate;
      });
      setUpdatedRates(initialRates);
      setHistory(await getCurrencyHistory());
    } catch {
      Notify.failure(t('notifications.genericError'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleRateChange = (id, value) => {
    setUpdatedRates(prev => ({
      ...prev,
      [id]: value,
    }));
  };

  const handleSaveAll = async () => {
    try {
      const payload = {
        updated_by: userId,
        currencies: currencies.map(c => ({
          name: c.name,
          rate: parseFloat(updatedRates[c.id]),
        })),
      };
      await updateCurrencies(payload);
      Notify.success(t('notifications.ratesUpdated'));
      fetchData();
    } catch {
      Notify.failure(t('notifications.ratesSaveFailed'));
    }
  };

  const historyDates = useMemo(
    () => [...new Set(history.map(entry => entry.rate_date))],
    [history]
  );
  const historyRates = useMemo(() => {
    const map = {};
    history.forEach(entry => {
      map[`${entry.rate_date}|${entry.currency_id}`] = entry.rate;
    });
    return map;
  }, [history]);

  const CURRENCY_TO_COUNTRY = {
    UAH: 'UA', // Україна
    USD: 'US', // США
    EUR: 'EU', // ЄС
    PLN: 'PL', // Польща
    MXN: 'MX', // Мексика
    CHF: 'CH', // Швейцарія
    GBP: 'GB', // Британія
    INR: 'IN', // Індія
    RON: 'RO', // Румунія
    PHP: 'PH', // Філіппіни
    AED: 'AE', // ОАЕ
    TRY: 'TR', // Туреччина
    USDT: null, // немає прапора (крипта)
  };

  return (
    <>
      {loading ? (
        <Loader />
      ) : (
        <section className={style.mainContainer}>
          <DocTitle>ExchangeRate</DocTitle>
          <h1 className={style.title}>{t('exchangeRate.title')}</h1>
          <div className={style.cardsContainer}>
            {currencies.map(currency => (
              <div key={currency.id} className={style.card}>
                <div className={style.currencyHeader}>
                  <span className={style.currencyName}>{currency.name}</span>
                  {CURRENCY_TO_COUNTRY[currency.name] ? (
                    <ReactCountryFlag
                      countryCode={CURRENCY_TO_COUNTRY[currency.name]}
                      svg
                      style={{ width: '16px', height: '16px' }}
                    />
                  ) : (
                    <Icon id="sphere" className={style.sphereIcon} />
                  )}
                </div>
                <input
                  type="number"
                  step="0.01"
                  value={updatedRates[currency.id]}
                  onChange={e => handleRateChange(currency.id, e.target.value)}
                  className={style.rateInput}
                />
                <div className={style.rateDate}>
                  {t('exchangeRate.date', { date: currency.rate_date })}
                </div>
              </div>
            ))}
          </div>
          <button className={style.saveButton} onClick={handleSaveAll}>
            {t('actions.saveAll')}
          </button>
          {historyDates.length > 0 && (
            <div className={style.historyContainer}>
              <h2 className={style.historyTitle}>
                {t('exchangeRate.historyTitle')}
              </h2>
              <table className={style.historyTable}>
                <thead>
                  <tr>
                    <th>{t('exchangeRate.historyDate')}</th>
                    {currencies.map(currency => (
                      <th key={currency.id}>{currency.name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {historyDates.map(date => (
                    <tr key={date}>
                      <td>{dayjs(date).format('DD.MM.YYYY')}</td>
                      {currencies.map(currency => (
                        <td key={currency.id}>
                          {historyRates[`${date}|${currency.id}`] ?? '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </>
  );
};

export default ExchangeRatePage;
