import { Tooltip } from '@mui/material';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { formatMoney, getEffectiveCurrencyRate } from '../../helpers/amounts';

const UahAmount = ({ amount, entity }) => {
  const { t } = useTranslation();
  const text = formatMoney(amount);
  const rate = getEffectiveCurrencyRate(entity);
  if (!text || rate == null) return text;

  const date = entity?.currency_rate_date
    ? dayjs(entity.currency_rate_date).format('DD.MM.YYYY')
    : null;
  const title = date
    ? t('labels.rateOnDate', { rate, date })
    : t('labels.rateValue', { rate });

  return (
    <Tooltip title={title} arrow>
      <span>{text}</span>
    </Tooltip>
  );
};

export default UahAmount;
