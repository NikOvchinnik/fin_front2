import style from './LoginForm.module.css';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as Yup from 'yup';
import { NavLink } from 'react-router-dom';
import Icon from '../Icon/Icon';
import { useState } from 'react';
import { Notify } from 'notiflix/build/notiflix-notify-aio';
import { useDispatch } from 'react-redux';
import { loginSuccess } from '../../redux/auth/slice';
import { loginUser } from '../../helpers/axios/users';
import ResetPassword from '../Forms/ResetPassword/ResetPassword';
import ModalWindow from '../../components/ModalWindow/ModalWindow';
import { useTranslation } from 'react-i18next';

const defaultValues = {
  login: '',
  password: '',
};

const LoginForm = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [isPasswordVisible, setPasswordVisible] = useState(false);
  const [showEmailTooltip, setShowEmailTooltip] = useState(false);
  const [isModalOpen, setModalIsOpen] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: defaultValues,
    resolver: yupResolver(
      Yup.object().shape({
        login: Yup.string().required(t('validation.emailRequired')),
        password: Yup.string().required(t('validation.passwordRequired')),
      })
    ),
  });

  const onSubmit = async data => {
    try {
      const formData = new FormData();
      formData.append('email', data.login);
      formData.append('password', data.password);
      const res = await loginUser(formData);
      dispatch(loginSuccess(res));
      setShowEmailTooltip(false);
      setPasswordVisible(false);
    } catch (err) {
      if (err.response?.status === 401) {
        Notify.failure(t('notifications.invalidCredentials'));
      } else {
        Notify.failure(t('notifications.genericError'));
      }
    }
  };

  const openModal = () => {
    setModalIsOpen(true);
  };

  const closeModal = () => {
    setModalIsOpen(false);
  };

  return (
    <div className={style.loginContainer}>
      <div className={style.loginContent}>
        <NavLink to="/">
          <img src="/bettered_black.svg" alt="BetterED" className={style.logo} />
        </NavLink>
        <form onSubmit={handleSubmit(onSubmit)} className={style.formContainer}>
          <h2 className={style.formTitle}>{t('auth.loginTitle')}</h2>
          <div className={style.inputContainer}>
            <label className={style.formLabel}>
              <input
                data-hw-login-input
                className={style.formInput}
                type="text"
                placeholder={t('auth.emailPlaceholder')}
                {...register('login')}
              />
              <button
                onClick={() => setShowEmailTooltip(!showEmailTooltip)}
                type="button"
                className={style.formBtnIcon}
              >
                <Icon id="info" className={style.formIcon} />
              </button>
            </label>
            {showEmailTooltip && (
              <p className={style.tooltipText}>
                {t('auth.emailHelp')}
              </p>
            )}
            {errors.login && (
              <p className={style.errorText}>{errors.login.message}</p>
            )}
          </div>
          <div className={style.inputContainer}>
            <label className={style.formLabel}>
              <input
                data-hw-login-password
                className={style.formInput}
                type={isPasswordVisible ? 'text' : 'password'}
                placeholder={t('auth.passwordPlaceholder')}
                {...register('password')}
              />
              <button
                data-hw-login-eye
                onClick={() => setPasswordVisible(!isPasswordVisible)}
                type="button"
                className={style.formBtnIcon}
              >
                <Icon id="eye" className={style.formIcon} />
              </button>
            </label>
            {errors.password && (
              <p className={style.errorText}>{errors.password.message}</p>
            )}
          </div>
          <button type="submit" className={style.formBtnSubmit}>
            {t('auth.loginButton')}
          </button>
        </form>
        <button
          onClick={openModal}
          type="button"
          className={style.formBtnReset}
        >
          {t('auth.forgotPassword')}
        </button>
      </div>
      <ModalWindow isModalOpen={isModalOpen} onCloseModal={closeModal}>
        <ResetPassword closeModal={closeModal} />
      </ModalWindow>
    </div>
  );
};

export default LoginForm;
