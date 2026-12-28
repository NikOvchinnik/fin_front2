import axios from './axiosConfig';

export const getEmployees = async () => {
  try {
    return await axios.get('/api/employees');
  } catch (error) {
    throw error;
  }
};

export const getEmployeeLookups = async () => {
  try {
    return await axios.get('/api/employees/lookups');
  } catch (error) {
    throw error;
  }
};

export const getPayrollExpenseItems = async () => {
  try {
    return await axios.get('/api/employees/payroll-expense-items');
  } catch (error) {
    throw error;
  }
};

export const getPayrollReview = async month => {
  try {
    return await axios.get('/api/employees/payroll-review', {
      params: month ? { month } : {},
    });
  } catch (error) {
    throw error;
  }
};

export const getPayrollMonthSettings = async month => {
  try {
    return await axios.get('/api/employees/payroll-month-settings', {
      params: { month },
    });
  } catch (error) {
    throw error;
  }
};

export const updatePayrollMonthSettings = async payload => {
  try {
    return await axios.put('/api/employees/payroll-month-settings', payload);
  } catch (error) {
    throw error;
  }
};

export const getNbuRates = async (month, refresh = false) => {
  try {
    const params = {};
    if (month) params.month = month;
    if (refresh) params.refresh = 'true';
    return await axios.get('/api/employees/nbu-rates', { params });
  } catch (error) {
    throw error;
  }
};

export const exportPayrollReviewToGoogle = async payload => {
  try {
    return await axios.post('/api/employees/payroll-review/export-to-google', payload);
  } catch (error) {
    throw error;
  }
};

export const getMyTeamEmployees = async month => {
  try {
    return await axios.get('/api/employees/my-team', {
      params: month ? { month } : {},
    });
  } catch (error) {
    throw error;
  }
};

export const updateEmployeePayrollEntry = async (id, payload) => {
  try {
    return await axios.put(`/api/employees/${id}/payroll-entry`, payload);
  } catch (error) {
    throw error;
  }
};

export const deleteEmployeePayrollSplit = async (id, payload) =>
  axios.delete(`/api/employees/${id}/payroll-entry/split`, { data: payload });

export const updateEmployeePayrollExpenseValue = async (id, payload) => {
  try {
    return await axios.put(`/api/employees/${id}/payroll-expense-value`, payload);
  } catch (error) {
    throw error;
  }
};

// Разові рядки відомості (людина поза підлеглими, один місяць, лише бонус).
export const getPayrollExtraRowEmployeeOptions = async () =>
  axios.get('/api/employees/payroll-extra-rows/employee-options');

export const createPayrollExtraRow = async payload =>
  axios.post('/api/employees/payroll-extra-rows', payload);

export const updatePayrollExtraRow = async (id, payload) =>
  axios.put(`/api/employees/payroll-extra-rows/${id}`, payload);

export const deletePayrollExtraRow = async id =>
  axios.delete(`/api/employees/payroll-extra-rows/${id}`);

export const updatePayrollExtraRowStatus = async (id, payload) =>
  axios.put(`/api/employees/payroll-extra-rows/${id}/status`, payload);

export const updateEmployeePayrollEntryStatus = async (id, payload) => {
  try {
    return await axios.put(`/api/employees/${id}/payroll-entry/status`, payload);
  } catch (error) {
    throw error;
  }
};

export const postEmployee = async payload => {
  try {
    return await axios.post('/api/employees', payload);
  } catch (error) {
    throw error;
  }
};

export const patchEmployee = async (id, payload) => {
  try {
    return await axios.put(`/api/employees/${id}`, payload);
  } catch (error) {
    throw error;
  }
};

export const postEmployeeAssignment = async (id, payload) => {
  try {
    return await axios.post(`/api/employees/${id}/assignments`, payload);
  } catch (error) {
    throw error;
  }
};

export const patchEmployeeAssignment = async (id, assignmentId, payload) => {
  try {
    return await axios.put(
      `/api/employees/${id}/assignments/${assignmentId}`,
      payload
    );
  } catch (error) {
    throw error;
  }
};

export const deleteEmployeeAssignment = async (id, assignmentId) => {
  try {
    return await axios.delete(`/api/employees/${id}/assignments/${assignmentId}`);
  } catch (error) {
    throw error;
  }
};

export const postEmployeeRate = async (id, assignmentId, payload) => {
  try {
    return await axios.post(
      `/api/employees/${id}/assignments/${assignmentId}/rate`,
      payload
    );
  } catch (error) {
    throw error;
  }
};

export const putEmployeeRate = async (id, assignmentId, rateId, payload) => {
  try {
    return await axios.put(
      `/api/employees/${id}/assignments/${assignmentId}/rate/${rateId}`,
      payload
    );
  } catch (error) {
    throw error;
  }
};

export const postEmployeeTax = async (id, assignmentId, payload) =>
  axios.post(`/api/employees/${id}/assignments/${assignmentId}/tax`, payload);

export const putEmployeeTax = async (id, assignmentId, taxId, payload) =>
  axios.put(`/api/employees/${id}/assignments/${assignmentId}/tax/${taxId}`, payload);
